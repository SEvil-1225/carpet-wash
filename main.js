// 入口：画布尺寸与设计坐标、安全区、生命周期、首屏 Ready、场景切换。
// 玩法本身在 scenes/feed.js、scenes/detail.js，共用规则和画法在 carpet.js。
import { pointerToCanvasUV } from './pointer-coordinates.js';
import { DESIGN, fallbackSafe, safeBox, centeredBand, placeCenteredHitbox, drawFittedText } from './safe-layout.js';
import { createBestScore } from './cloud-progress.js';
import { createScene as createFeedScene } from './scenes/feed.js';
import { preparePreview, stopSound } from './carpet.js';

const W = DESIGN.W;
const H = DESIGN.H;
// 包内字体缺失时退回系统字体，保证本地能看到中文
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const dyApi = typeof dy !== 'undefined' ? dy : null;
const ready = dyApi && typeof dyApi.deferFeedReady === 'function' ? dyApi.deferFeedReady() : null;

const store = createBestScore();
store.start();

let dpr = 1;
let scale = 1;
let ox = 0;
let oy = 0;

let sceneName = 'feed';
let safeSnapshot = null;      // 设计坐标下的安全区，null 时按场景用保守留边
let avoid = [];               // 设计坐标下的避让区
let safe = fallbackSafe('feed');
let box = safeBox(safe);

let frameId = null;
let lastTs = 0;
let paused = false;
let readySent = false;

let app = null;
let feedScene = null;
let detailScene = null;
let detailLoading = null;
let active = null;

function applyCanvasSize() {
  dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const w = Math.max(1, Math.round(window.innerWidth * dpr));
  const h = Math.max(1, Math.round(window.innerHeight * dpr));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  scale = Math.min(canvas.width / W, canvas.height / H);
  ox = (canvas.width - W * scale) / 2;
  oy = (canvas.height - H * scale) / 2;
}

function applyDesignTransform(c) {
  c.setTransform(scale, 0, 0, scale, ox, oy);
}

// 逻辑像素 → 设计坐标
function toDesign(x, y) {
  return { x: (x * dpr - ox) / scale, y: (y * dpr - oy) / scale };
}

function pointerToDesign(e) {
  const uv = pointerToCanvasUV(e, canvas);
  if (!uv) return null;
  return { x: (uv.x * canvas.width - ox) / scale, y: (uv.y * canvas.height - oy) / scale };
}

function rectToDesign(r) {
  if (!r) return null;
  const x = r.left != null ? r.left : r.x;
  const y = r.top != null ? r.top : r.y;
  const w = r.width != null ? r.width : (r.right != null && x != null ? r.right - x : null);
  const h = r.height != null ? r.height : (r.bottom != null && y != null ? r.bottom - y : null);
  if (x == null || y == null || !(w > 0) || !(h > 0)) return null;
  const a = toDesign(x, y);
  const b = toDesign(x + w, y + h);
  return { left: a.x, top: a.y, right: b.x, bottom: b.y };
}

function effectiveSafe() {
  return safeSnapshot || fallbackSafe(sceneName);
}

function relayout() {
  applyCanvasSize();
  safe = effectiveSafe();
  box = safeBox(safe);
  if (active && active.onLayout) active.onLayout();
  invalidate();
}

// ---------- 主循环 ----------

function invalidate() {
  if (paused || frameId !== null) return;
  lastTs = performance.now();
  frameId = requestAnimationFrame(frame);
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (active && active.render) active.render(ctx);
  if (!readySent) {
    readySent = true;
    if (ready) ready();
  }
}

function frame(now) {
  frameId = null;
  if (paused) return;
  const dt = Math.min(0.05, (now - lastTs) / 1000) || 0;
  lastTs = now;
  if (active && active.update) active.update(dt);
  draw();
  if (frameId === null) frameId = requestAnimationFrame(frame);
}

// ---------- 场景 ----------

function mountActive() {
  safe = effectiveSafe();
  box = safeBox(safe);
  if (active) {
    if (active.mount) active.mount(app);
    if (active.onLayout) active.onLayout();
  }
  invalidate();
}

function setScene(name) {
  const next = name === 'detail' ? 'detail' : 'feed';
  sceneName = next;
  if (next === 'detail' && !detailScene) {
    preloadDetail();
    return;
  }
  if (active && active.unmount) active.unmount();
  active = next === 'detail' ? detailScene : feedScene;
  mountActive();
}

function preloadDetail() {
  if (detailScene || detailLoading) return;
  detailLoading = import('./scenes/detail.js')
    .then(function (mod) {
      detailScene = mod.createScene();
      if (sceneName === 'detail') {
        active = detailScene;
        mountActive();
      }
    })
    .catch(function (err) {
      if (typeof console !== 'undefined') console.error('详情页场景加载失败', err);
    })
    .then(function () {
      detailLoading = null;
    });
}

app = {
  canvas: canvas,
  ctx: ctx,
  design: DESIGN,
  font: FONT,
  store: store,
  localMode: !dyApi,   // 浏览器直接打开时用本地场景切换，方便看详情页
  get box() {
    return box;
  },
  get safe() {
    return safe;
  },
  get scene() {
    return sceneName;
  },
  applyDesignTransform: applyDesignTransform,
  centeredBand: function (yTop, yBottom) {
    return centeredBand(safe, avoid, yTop, yBottom);
  },
  placeCenteredHitbox: function (opts) {
    return placeCenteredHitbox(safe, avoid, opts);
  },
  drawFittedText: function (c, str, cx, cy, maxWidth, size, color) {
    return drawFittedText(c, str, cx, cy, maxWidth, size, FONT, color);
  },
  isPointInteractive: function (p) {
    if (p.x < safe.left || p.x > safe.right || p.y < safe.top || p.y > safe.bottom) return false;
    for (let i = 0; i < avoid.length; i++) {
      const a = avoid[i];
      if (p.x >= a.left && p.x <= a.right && p.y >= a.top && p.y <= a.bottom) return false;
    }
    return true;
  },
  vibrate: function () {
    if (dyApi && typeof dyApi.vibrateShort === 'function') dyApi.vibrateShort({});
  },
  invalidate: invalidate,
  enterDetail: function () {
    if (dyApi && typeof dyApi.enterDetail === 'function') dyApi.enterDetail();
    else setScene('detail');   // 没有宿主时（浏览器直接打开）本地切到详情页看效果
  },
  backToFeed: function () {
    setScene('feed');
  },
};

// ---------- 输入 ----------

for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
  canvas.addEventListener(type, function (e) {
    if (paused || !active || !active.onPointer) return;
    const p = pointerToDesign(e);
    if (!p) return;
    active.onPointer(type, p, e);
    invalidate();
  }, { passive: true });
}

// ---------- 安全区与生命周期 ----------

if (dyApi && typeof dyApi.watchSafeArea === 'function') {
  dyApi.watchSafeArea(function (snapshot) {
    safeSnapshot = snapshot && snapshot.safeArea ? rectToDesign(snapshot.safeArea) : null;
    avoid = (snapshot && snapshot.avoidAreas ? snapshot.avoidAreas : [])
      .map(rectToDesign)
      .filter(Boolean);
    relayout();
  });
}

window.addEventListener('resize', relayout);

function onHide() {
  paused = true;
  stopSound();
  if (frameId !== null) cancelAnimationFrame(frameId);
  frameId = null;
}

function onShow() {
  paused = false;
  lastTs = performance.now();
  invalidate();
}

if (dyApi && typeof dyApi.onLifecycleChange === 'function') {
  dyApi.onLifecycleChange(function (state) {
    if (!state) return;
    if (state.type === 'hide') {
      onHide();
      return;
    }
    if (state.type === 'show') {
      onShow();
      return;
    }
    if (state.type === 'scene' || state.type === 'init') {
      if (state.visible === false) onHide();
      else {
        paused = false;
        setScene(state.scene === 'detail' ? 'detail' : 'feed');
      }
    }
  });
} else {
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) onHide();
    else onShow();
  });
}

// ---------- 启动 ----------

applyCanvasSize();
safe = effectiveSafe();
box = safeBox(safe);
feedScene = createFeedScene();
active = feedScene;
if (active.mount) active.mount(app);
if (active.onLayout) active.onLayout();
preparePreview();
draw();
preloadDetail();
invalidate();
