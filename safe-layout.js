// 安全区与对称居中布局：按 SDK 快照（逻辑像素，已在 main.js 换算成设计坐标）计算。
// 没有宿主快照时使用 container.md 的保守留边（设计尺寸 720×1560，左右对称）。

export const DESIGN = { W: 720, H: 1560 };

// 竖屏保守留边：Feed 左右各 20%、上 15%、下 25%；详情页左右各 12%、上 15%、下 10%
export function fallbackSafe(scene) {
  const W = DESIGN.W;
  const H = DESIGN.H;
  if (scene === 'detail') {
    return { left: W * 0.12, top: H * 0.15, right: W * 0.88, bottom: H * 0.9 };
  }
  return { left: W * 0.2, top: H * 0.15, right: W * 0.8, bottom: H * 0.75 };
}

// 主舞台参考框：以屏幕水平中轴对称，取安全区能给出的最大对称宽度
export function safeBox(safe) {
  const cx = DESIGN.W / 2;
  const half = Math.max(120, Math.min(cx - safe.left, safe.right - cx));
  return { left: cx - half, right: cx + half, top: safe.top, bottom: safe.bottom };
}

function overlapsY(a, yTop, yBottom) {
  return a.bottom > yTop && a.top < yBottom;
}

// 展示类 UI 用的对称居中带：只被同一纵向区间的避让区按侧边收窄，不会被右侧局部避让区整块拉偏
export function centeredBand(safe, avoid, yTop, yBottom, gap) {
  const cx = DESIGN.W / 2;
  const half = Math.max(120, Math.min(cx - safe.left, safe.right - cx));
  let left = cx - half;
  let right = cx + half;
  const pad = gap == null ? 24 : gap;
  for (let i = 0; i < (avoid || []).length; i++) {
    const a = avoid[i];
    if (!overlapsY(a, yTop, yBottom)) continue;
    if (a.left > cx && a.left < right) right = Math.min(right, a.left - pad);
    else if (a.right < cx && a.right > left) left = Math.max(left, a.right + pad);
  }
  if (right - left < 160) {
    left = cx - half;
    right = cx + half;
  }
  return { left: left, right: right, width: right - left, cx: cx, yTop: yTop, yBottom: yBottom };
}

// 交互控件：优先原位对称居中；原位放不下就对称收窄；中轴被挡或尺寸锁定时纵向移出局部避让带
export function placeCenteredHitbox(safe, avoid, opts) {
  const cx = DESIGN.W / 2;
  const width = opts.width;
  const height = opts.height;
  const hardMin = Math.min(width, opts.hardMinWidth == null ? 240 : opts.hardMinWidth);
  const gap = opts.avoidGap == null ? 24 : opts.avoidGap;
  const locked = !!opts.lockSize;
  const minY = safe.top + 8;
  const maxY = safe.bottom - height - (opts.bottomGap == null ? 8 : opts.bottomGap);
  let y = Math.max(minY, Math.min(maxY, opts.preferredY == null ? maxY : opts.preferredY));

  for (let step = 0; step < 8; step++) {
    const band = centeredBand(safe, avoid, y, y + height, gap);
    if (band.width >= width || (!locked && band.width >= hardMin)) {
      const w = Math.min(width, band.width);
      return {
        x: cx - w / 2, y: y, w: w, h: height, cx: cx, cy: y + height / 2,
        reason: w === width ? 'fit' : 'narrowed', collided: false,
      };
    }
    const blocking = (avoid || []).filter(function (a) { return overlapsY(a, y, y + height); });
    if (!blocking.length) break;
    const down = Math.max.apply(null, blocking.map(function (a) { return a.bottom + gap; }));
    const up = Math.min.apply(null, blocking.map(function (a) { return a.top - gap; })) - height;
    const tryDown = down <= maxY ? down : null;
    const tryUp = up >= minY ? up : null;
    let next = null;
    if (tryDown != null && tryUp != null) next = Math.abs(tryDown - y) <= Math.abs(tryUp - y) ? tryDown : tryUp;
    else next = tryDown != null ? tryDown : tryUp;
    if (next == null || next === y) break;
    y = next;
  }

  const band = centeredBand(safe, avoid, y, y + height, gap);
  const w = Math.max(hardMin, Math.min(width, band.width));
  return {
    x: cx - w / 2, y: y, w: w, h: height, cx: cx, cy: y + height / 2,
    reason: 'below-min-width', collided: true,
  };
}

// 不压扁字形：放不下时等比缩字，缩到下限还放不下就折成两行
export function drawFittedText(ctx, str, cx, cy, maxWidth, size, family, color) {
  const text = String(str);
  let px = size;
  ctx.fillStyle = color || '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  while (px > 22) {
    ctx.font = px + 'px ' + family;
    if (ctx.measureText(text).width <= maxWidth) {
      ctx.fillText(text, cx, cy);
      return px;
    }
    px -= 2;
  }
  ctx.font = '22px ' + family;
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, cx, cy);
    return 22;
  }
  const mid = Math.ceil(text.length / 2);
  ctx.fillText(text.slice(0, mid), cx, cy - 15);
  ctx.fillText(text.slice(mid), cx, cy + 15);
  return 22;
}
