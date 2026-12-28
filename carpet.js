// 洗地毯：Feed 与详情页共用的规则、题材画法、擦洗特效。
// 模块只执行一次，两个场景拿到同一个 game：Feed 里擦到一半进详情页，这一局接着擦。
import { createAudio } from './audio.js';

// 必须擦到一点污渍都不剩才算过关
export const TARGET = 1;

// ---------- 关卡 ----------
// 每局从题材池里抽，越往后刷子越小、污渍越多、时间越紧、越需要来回多擦几遍
// grip 是单次擦洗的去除强度，< 1 表示一遍擦不干净，得来回蹭
export const LEVELS = [
  { brush: 124, time: 60, dirt: 18, grip: 1.0 },
  { brush: 118, time: 58, dirt: 22, grip: 1.0 },
  { brush: 112, time: 56, dirt: 26, grip: 1.0 },
  { brush: 106, time: 54, dirt: 30, grip: 0.95 },
  { brush: 100, time: 52, dirt: 34, grip: 0.92 },
  { brush: 94, time: 50, dirt: 38, grip: 0.9 },
  { brush: 88, time: 48, dirt: 42, grip: 0.86 },
  { brush: 82, time: 46, dirt: 46, grip: 0.84 },
  { brush: 76, time: 44, dirt: 50, grip: 0.82 },
  { brush: 70, time: 42, dirt: 55, grip: 0.8 },
  { brush: 64, time: 40, dirt: 60, grip: 0.78 },
  { brush: 58, time: 38, dirt: 66, grip: 0.76 },
];

// ---------- 通用绘制小工具 ----------
function rrPath(c, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function shapePath(c, w, h, shape, radius) {
  if (shape === 'ellipse') {
    c.beginPath();
    c.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    return;
  }
  rrPath(c, 0, 0, w, h, h * (radius || 0.03));
}

// 编织纹理：让每张地毯都有布面颗粒
function weave(c, W, H, light) {
  c.globalAlpha = 0.12;
  c.strokeStyle = light || '#ffffff';
  c.lineWidth = 1;
  for (let y = 6; y < H; y += 7) {
    c.beginPath();
    c.moveTo(0, y + 0.5);
    c.lineTo(W, y + 0.5);
    c.stroke();
  }
  c.globalAlpha = 0.07;
  for (let x = 6; x < W; x += 11) {
    c.beginPath();
    c.moveTo(x + 0.5, 0);
    c.lineTo(x + 0.5, H);
    c.stroke();
  }
  c.globalAlpha = 1;
}

function tri(c, x1, y1, x2, y2, x3, y3) {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.lineTo(x3, y3);
  c.closePath();
  c.fill();
}

function star(c, cx, cy, r, color) {
  c.fillStyle = color;
  c.beginPath();
  for (let k = 0; k < 10; k++) {
    const rr = k % 2 === 0 ? r : r * 0.42;
    const a = -Math.PI / 2 + (Math.PI * k) / 5;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (k === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
}

// ---------- 题材画法（都画满整张地毯，擦干净后露出完整图案） ----------
function paintCat(c, W, H) {
  c.fillStyle = '#f7e4c4';
  c.fillRect(0, 0, W, H);
  weave(c, W, H, '#b98a52');

  const cx = W / 2;
  const cy = H * 0.45;
  const r = Math.min(W, H) * 0.27;

  // 耳朵
  c.fillStyle = '#ef9f4a';
  tri(c, cx - r * 1.05, cy - r * 0.35, cx - r * 0.55, cy - r * 1.35, cx - r * 0.12, cy - r * 0.6);
  tri(c, cx + r * 1.05, cy - r * 0.35, cx + r * 0.55, cy - r * 1.35, cx + r * 0.12, cy - r * 0.6);
  c.fillStyle = '#f7c6a0';
  tri(c, cx - r * 0.85, cy - r * 0.5, cx - r * 0.6, cy - r * 1.1, cx - r * 0.3, cy - r * 0.62);
  tri(c, cx + r * 0.85, cy - r * 0.5, cx + r * 0.6, cy - r * 1.1, cx + r * 0.3, cy - r * 0.62);

  // 脸
  c.fillStyle = '#f6ab55';
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fill();
  // 头顶条纹
  c.strokeStyle = '#dd8b34';
  c.lineWidth = Math.max(3, r * 0.12);
  c.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    c.beginPath();
    c.moveTo(cx + i * r * 0.34, cy - r * 0.86);
    c.lineTo(cx + i * r * 0.24, cy - r * 0.5);
    c.stroke();
  }
  // 眼睛
  c.fillStyle = '#3c2a1c';
  c.beginPath();
  c.ellipse(cx - r * 0.36, cy - r * 0.08, r * 0.11, r * 0.15, 0, 0, Math.PI * 2);
  c.ellipse(cx + r * 0.36, cy - r * 0.08, r * 0.11, r * 0.15, 0, 0, Math.PI * 2);
  c.fill();
  // 鼻、嘴
  c.fillStyle = '#e8798f';
  c.beginPath();
  c.moveTo(cx, cy + r * 0.2);
  c.lineTo(cx - r * 0.1, cy + r * 0.08);
  c.lineTo(cx + r * 0.1, cy + r * 0.08);
  c.closePath();
  c.fill();
  c.strokeStyle = '#8a5a34';
  c.lineWidth = Math.max(2, r * 0.045);
  c.beginPath();
  c.arc(cx - r * 0.12, cy + r * 0.24, r * 0.14, 0, Math.PI);
  c.arc(cx + r * 0.12, cy + r * 0.24, r * 0.14, 0, Math.PI);
  c.stroke();
  // 胡须
  c.strokeStyle = 'rgba(120,80,44,0.55)';
  c.lineWidth = Math.max(1.5, r * 0.03);
  for (let i = -1; i <= 1; i++) {
    c.beginPath();
    c.moveTo(cx - r * 0.42, cy + r * 0.18 + i * r * 0.14);
    c.lineTo(cx - r * 1.05, cy + r * 0.12 + i * r * 0.26);
    c.moveTo(cx + r * 0.42, cy + r * 0.18 + i * r * 0.14);
    c.lineTo(cx + r * 1.05, cy + r * 0.12 + i * r * 0.26);
    c.stroke();
  }
  // 毛线球
  c.strokeStyle = '#8fbf8a';
  c.lineWidth = Math.max(3, r * 0.09);
  const bx = cx - r * 1.05;
  const by = cy + r * 1.35;
  c.beginPath();
  c.arc(bx, by, r * 0.35, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.arc(bx, by, r * 0.18, 0.4, Math.PI * 1.7);
  c.stroke();
  // 边框小爪印
  c.fillStyle = 'rgba(200,140,80,0.55)';
  for (let x = W * 0.12; x < W * 0.9; x += W * 0.16) {
    c.beginPath();
    c.arc(x, H * 0.08, W * 0.014, 0, Math.PI * 2);
    c.arc(x, H * 0.92, W * 0.014, 0, Math.PI * 2);
    c.fill();
  }
}

function paintDog(c, W, H) {
  c.fillStyle = '#d7e8f7';
  c.fillRect(0, 0, W, H);
  weave(c, W, H, '#8fb3d0');

  const cx = W / 2;
  const cy = H * 0.46;
  const r = Math.min(W, H) * 0.26;

  // 耳朵
  c.fillStyle = '#c07f4c';
  c.beginPath();
  c.ellipse(cx - r * 1.06, cy - r * 0.15, r * 0.3, r * 0.7, -0.35, 0, Math.PI * 2);
  c.ellipse(cx + r * 1.06, cy - r * 0.15, r * 0.3, r * 0.7, 0.35, 0, Math.PI * 2);
  c.fill();
  // 脸
  c.fillStyle = '#f0b478';
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fill();
  // 白色嘴套
  c.fillStyle = '#fdf6ec';
  c.beginPath();
  c.ellipse(cx, cy + r * 0.42, r * 0.62, r * 0.46, 0, 0, Math.PI * 2);
  c.fill();
  // 眼睛
  c.fillStyle = '#33261c';
  c.beginPath();
  c.arc(cx - r * 0.35, cy - r * 0.16, r * 0.11, 0, Math.PI * 2);
  c.arc(cx + r * 0.35, cy - r * 0.16, r * 0.11, 0, Math.PI * 2);
  c.fill();
  // 鼻子 + 舌头
  c.fillStyle = '#3a2b22';
  c.beginPath();
  c.ellipse(cx, cy + r * 0.28, r * 0.14, r * 0.1, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#f2798a';
  c.beginPath();
  c.ellipse(cx, cy + r * 0.72, r * 0.16, r * 0.2, 0, 0, Math.PI * 2);
  c.fill();
  // 骨头
  c.fillStyle = 'rgba(255,255,255,0.75)';
  const bones = [[W * 0.16, H * 0.14], [W * 0.84, H * 0.82], [W * 0.82, H * 0.16]];
  bones.forEach(function (b) {
    const s = Math.min(W, H) * 0.05;
    c.fillRect(b[0] - s * 1.4, b[1] - s * 0.32, s * 2.8, s * 0.64);
    c.beginPath();
    c.arc(b[0] - s * 1.5, b[1] - s * 0.34, s * 0.38, 0, Math.PI * 2);
    c.arc(b[0] - s * 1.5, b[1] + s * 0.34, s * 0.38, 0, Math.PI * 2);
    c.arc(b[0] + s * 1.5, b[1] - s * 0.34, s * 0.38, 0, Math.PI * 2);
    c.arc(b[0] + s * 1.5, b[1] + s * 0.34, s * 0.38, 0, Math.PI * 2);
    c.fill();
  });
}

function paintStarry(c, W, H) {
  c.fillStyle = '#16244a';
  c.fillRect(0, 0, W, H);
  weave(c, W, H, '#7fa6d8');

  // 星月夜的漩涡
  c.strokeStyle = 'rgba(150,190,240,0.5)';
  c.lineWidth = Math.max(4, W * 0.018);
  for (let i = 0; i < 4; i++) {
    const cx = W * (0.24 + 0.18 * i);
    const cy = H * (0.3 + 0.12 * (i % 2));
    c.beginPath();
    for (let a = 0; a < Math.PI * 3.4; a += 0.18) {
      const rad = a * W * 0.026;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad * 0.82;
      if (a === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.stroke();
  }
  // 月亮
  c.fillStyle = '#ffe9a8';
  c.beginPath();
  c.arc(W * 0.76, H * 0.16, W * 0.1, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#16244a';
  c.beginPath();
  c.arc(W * 0.7, H * 0.13, W * 0.09, 0, Math.PI * 2);
  c.fill();
  // 星星
  const stars = [[0.14, 0.12], [0.34, 0.2], [0.52, 0.12], [0.2, 0.62], [0.62, 0.58], [0.86, 0.44], [0.3, 0.86], [0.7, 0.8]];
  stars.forEach(function (s, i) {
    star(c, W * s[0], H * s[1], W * (0.012 + 0.008 * (i % 3)), 'rgba(255,231,168,0.9)');
  });
  // 远山
  c.fillStyle = '#1d3b63';
  c.beginPath();
  c.moveTo(0, H);
  c.lineTo(0, H * 0.78);
  c.quadraticCurveTo(W * 0.3, H * 0.62, W * 0.55, H * 0.8);
  c.quadraticCurveTo(W * 0.8, H * 0.94, W, H * 0.74);
  c.lineTo(W, H);
  c.closePath();
  c.fill();
}

function paintMelon(c, W, H) {
  c.fillStyle = '#2f6b34';
  c.fillRect(0, 0, W, H);
  // 瓜皮纹
  c.fillStyle = '#3f8a42';
  c.beginPath();
  c.ellipse(W / 2, H / 2, W * 0.46, H * 0.46, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.25)';
  c.lineWidth = Math.max(4, W * 0.02);
  for (let i = -3; i <= 3; i++) {
    c.beginPath();
    c.ellipse(W / 2, H / 2, W * 0.44, H * 0.44, 0, Math.PI * (0.1 + i * 0.13), Math.PI * (0.16 + i * 0.13));
    c.stroke();
  }
  // 红瓤
  c.fillStyle = '#ef5c5c';
  c.beginPath();
  c.ellipse(W / 2, H / 2, W * 0.38, H * 0.38, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ffd9d9';
  c.beginPath();
  c.ellipse(W / 2, H / 2, W * 0.35, H * 0.35, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ef5c5c';
  c.beginPath();
  c.ellipse(W / 2, H / 2, W * 0.32, H * 0.32, 0, 0, Math.PI * 2);
  c.fill();
  // 籽
  c.fillStyle = '#2b1a14';
  const seeds = [[0.5, 0.3], [0.35, 0.42], [0.65, 0.42], [0.42, 0.58], [0.58, 0.58], [0.5, 0.7], [0.28, 0.55], [0.72, 0.55]];
  seeds.forEach(function (s) {
    c.beginPath();
    c.ellipse(W * s[0], H * s[1], W * 0.017, H * 0.026, 0.4, 0, Math.PI * 2);
    c.fill();
  });
  weave(c, W, H, '#ffffff');
}

function paintSheep(c, W, H) {
  c.fillStyle = '#e9f1fb';
  c.fillRect(0, 0, W, H);
  weave(c, W, H, '#9fb8d4');
  // 云朵羊毛
  c.fillStyle = 'rgba(255,255,255,0.95)';
  const puffs = [[0.28, 0.22], [0.62, 0.2], [0.78, 0.34], [0.22, 0.46], [0.7, 0.56], [0.34, 0.68], [0.58, 0.76], [0.82, 0.7]];
  puffs.forEach(function (p, i) {
    c.beginPath();
    c.arc(W * p[0], H * p[1], Math.min(W, H) * (0.1 + 0.02 * (i % 3)), 0, Math.PI * 2);
    c.fill();
  });
  // 小羊脸
  const cx = W / 2;
  const cy = H * 0.44;
  const r = Math.min(W, H) * 0.17;
  c.fillStyle = '#4a4a5c';
  c.beginPath();
  c.ellipse(cx, cy, r * 0.85, r, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(cx - r * 0.3, cy - r * 0.15, r * 0.16, 0, Math.PI * 2);
  c.arc(cx + r * 0.3, cy - r * 0.15, r * 0.16, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#f2a7b8';
  c.beginPath();
  c.ellipse(cx, cy + r * 0.32, r * 0.22, r * 0.16, 0, 0, Math.PI * 2);
  c.fill();
  // 爱心
  c.fillStyle = 'rgba(242,167,184,0.75)';
  [[0.16, 0.14], [0.85, 0.16], [0.14, 0.84], [0.86, 0.85]].forEach(function (p) {
    const s = Math.min(W, H) * 0.028;
    c.beginPath();
    c.moveTo(W * p[0], H * p[1] + s);
    c.quadraticCurveTo(W * p[0] - s * 1.6, H * p[1] - s * 0.6, W * p[0], H * p[1] - s * 0.9);
    c.quadraticCurveTo(W * p[0] + s * 1.6, H * p[1] - s * 0.6, W * p[0], H * p[1] + s);
    c.fill();
  });
}

function paintTile(c, W, H) {
  c.fillStyle = '#1f3f5c';
  c.fillRect(0, 0, W, H);
  const cell = Math.min(W, H) * 0.24;
  c.strokeStyle = 'rgba(127,199,217,0.5)';
  c.lineWidth = Math.max(2, W * 0.006);
  // 八角花砖格
  for (let y = 0; y < H + cell; y += cell) {
    for (let x = (Math.floor(y / cell) % 2) * cell * 0.5; x < W + cell; x += cell) {
      c.save();
      c.translate(x, y);
      c.rotate(Math.PI / 8);
      c.strokeRect(-cell * 0.34, -cell * 0.34, cell * 0.68, cell * 0.68);
      c.fillStyle = 'rgba(242,209,107,0.55)';
      c.beginPath();
      c.arc(0, 0, cell * 0.14, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }
  // 中心菱形
  c.fillStyle = 'rgba(242,209,107,0.35)';
  c.beginPath();
  c.moveTo(W / 2, H / 2 - H * 0.16);
  c.lineTo(W / 2 + W * 0.18, H / 2);
  c.lineTo(W / 2, H / 2 + H * 0.16);
  c.lineTo(W / 2 - W * 0.18, H / 2);
  c.closePath();
  c.fill();
  weave(c, W, H, '#ffffff');
}

function paintSpace(c, W, H) {
  c.fillStyle = '#1b1236';
  c.fillRect(0, 0, W, H);
  // 星点
  for (let i = 0; i < 40; i++) {
    const x = ((i * 137) % 100) / 100 * W;
    const y = ((i * 71) % 100) / 100 * H;
    c.fillStyle = 'rgba(255,255,255,' + (0.25 + 0.5 * ((i % 5) / 5)).toFixed(2) + ')';
    c.beginPath();
    c.arc(x, y, W * (0.004 + 0.004 * (i % 3)), 0, Math.PI * 2);
    c.fill();
  }
  // 土星
  const px = W * 0.62;
  const py = H * 0.32;
  c.fillStyle = '#e46a5a';
  c.beginPath();
  c.arc(px, py, W * 0.13, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(242,209,107,0.85)';
  c.lineWidth = Math.max(3, W * 0.016);
  c.beginPath();
  c.ellipse(px, py, W * 0.22, H * 0.055, -0.35, 0, Math.PI * 2);
  c.stroke();
  // 火箭
  const rx = W * 0.3;
  const ry = H * 0.68;
  c.fillStyle = '#eef2f7';
  c.beginPath();
  c.moveTo(rx, ry - H * 0.12);
  c.quadraticCurveTo(rx + W * 0.07, ry, rx, ry + H * 0.1);
  c.quadraticCurveTo(rx - W * 0.07, ry, rx, ry - H * 0.12);
  c.fill();
  c.fillStyle = '#7fc7d9';
  c.beginPath();
  c.arc(rx, ry - H * 0.01, W * 0.026, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#f2d16b';
  tri(c, rx - W * 0.03, ry + H * 0.1, rx + W * 0.03, ry + H * 0.1, rx, ry + H * 0.18);
  c.fillStyle = '#e46a5a';
  tri(c, rx - W * 0.06, ry + H * 0.04, rx - W * 0.11, ry + H * 0.1, rx - W * 0.02, ry + H * 0.1);
  tri(c, rx + W * 0.06, ry + H * 0.04, rx + W * 0.11, ry + H * 0.1, rx + W * 0.02, ry + H * 0.1);
  weave(c, W, H, '#b9a7e8');
}

function paintLeaf(c, W, H) {
  c.fillStyle = '#1d5c3c';
  c.fillRect(0, 0, W, H);
  weave(c, W, H, '#8fd9a8');
  function leaf(cx, cy, len, wid, rot) {
    c.save();
    c.translate(cx, cy);
    c.rotate(rot);
    c.fillStyle = '#3f9b62';
    c.beginPath();
    c.moveTo(0, -len);
    c.quadraticCurveTo(wid, -len * 0.1, 0, len);
    c.quadraticCurveTo(-wid, -len * 0.1, 0, -len);
    c.fill();
    c.strokeStyle = 'rgba(20,60,40,0.7)';
    c.lineWidth = Math.max(2, wid * 0.1);
    c.beginPath();
    c.moveTo(0, -len);
    c.lineTo(0, len);
    c.stroke();
    for (let i = -3; i <= 3; i++) {
      c.beginPath();
      c.moveTo(0, i * len * 0.22);
      c.lineTo(wid * 0.7, i * len * 0.22 - wid * 0.28);
      c.moveTo(0, i * len * 0.22);
      c.lineTo(-wid * 0.7, i * len * 0.22 - wid * 0.28);
      c.stroke();
    }
    c.restore();
  }
  const s = Math.min(W, H);
  leaf(W * 0.32, H * 0.36, s * 0.24, s * 0.13, -0.4);
  leaf(W * 0.68, H * 0.3, s * 0.2, s * 0.11, 0.5);
  leaf(W * 0.5, H * 0.68, s * 0.26, s * 0.14, 0.12);
  leaf(W * 0.76, H * 0.74, s * 0.17, s * 0.1, -0.7);
  c.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 8; i++) {
    c.beginPath();
    c.arc(W * (0.12 + 0.1 * (i % 5)), H * (0.1 + 0.11 * Math.floor(i / 5)), s * 0.012, 0, Math.PI * 2);
    c.fill();
  }
}

// ---------- 题材池 ----------
export const THEMES = [
  { id: 'cat', name: '小猫', aspect: 1.0, shape: 'rect', radius: 0.06, scale: 1.0, paint: paintCat },
  { id: 'dog', name: '小狗', aspect: 0.78, shape: 'rect', radius: 0.05, scale: 1.0, paint: paintDog },
  { id: 'starry', name: '星月夜', aspect: 1.28, shape: 'rect', radius: 0.03, scale: 1.0, paint: paintStarry },
  { id: 'melon', name: '西瓜', aspect: 0.84, shape: 'ellipse', radius: 0, scale: 1.0, paint: paintMelon },
  { id: 'sheep', name: '小羊', aspect: 1.12, shape: 'rect', radius: 0.22, scale: 0.94, paint: paintSheep },
  { id: 'tile', name: '花砖', aspect: 1.42, shape: 'rect', radius: 0.02, scale: 1.0, paint: paintTile },
  { id: 'space', name: '太空', aspect: 1.3, shape: 'rect', radius: 0.05, scale: 0.96, paint: paintSpace },
  { id: 'leaf', name: '叶子', aspect: 0.92, shape: 'ellipse', radius: 0, scale: 0.98, paint: paintLeaf },
];

function shuffled(arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    const t = out[i];
    out[i] = out[j];
    out[j] = t;
  }
  return out;
}

// ---------- 游戏状态 ----------
export const game = {
  state: 'ready',   // ready 待开始 / play 擦洗中 / cleared 过关 / over 没洗完 / done 全部完成
  level: 0,
  score: 0,
  time: 0,
  ratio: 0,
  gained: 0,
  stars: 0,
  newBest: false,
  reason: '',
  assist: false,
  theme: THEMES[0],
  order: shuffled(THEMES.map(function (t) { return t.id; })),
  lastPoint: null,
  scrubbing: false,
};

let dirt = null;
let dirtCtx = null;
let clean = null;
let cleanKey = '';
let carpet = { x: 0, y: 0, w: 520, h: 738 };
let shape = 'rect';
let radiusRatio = 0.03;
let dirtTotal = 1;
let foam = [];
let wet = [];
let specks = [];
let sparks = [];
let assistFx = [];
let lastWet = null;
let sinceCheck = 0;
let previewed = false;
let audio = createAudio();

const MAX_FOAM = 56;
const MAX_WET = 22;
const MAX_SPECKS = 80;

export function setAudio(next) {
  audio = next || createAudio();
}

export function stopSound() {
  audio.stopAll();
}

// 换场景时清掉上一屏残留的泡沫/水痕/颗粒
export function resetEffects() {
  foam = [];
  wet = [];
  specks = [];
  lastWet = null;
}

function themeById(id) {
  for (let i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i];
  return THEMES[0];
}

export function newRun() {
  game.order = shuffled(THEMES.map(function (t) { return t.id; }));
  game.score = 0;
  game.stars = 0;
}

// ---------- 污渍层 ----------
function ensureDirt(w, h) {
  const dw = 180;
  const dh = Math.max(80, Math.min(256, Math.round((180 * h) / w)));
  if (!dirt) {
    dirt = document.createElement('canvas');
    dirtCtx = dirt.getContext('2d');
  }
  if (dirt.width !== dw || dirt.height !== dh) {
    dirt.width = dw;
    dirt.height = dh;
  }
  return dirt;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function paintDirt(index) {
  const c = dirtCtx;
  const w = dirt.width;
  const h = dirt.height;
  const cfg = LEVELS[Math.min(index, LEVELS.length - 1)];
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, w, h);

  c.fillStyle = 'rgba(104,82,54,0.95)';
  c.fillRect(0, 0, w, h);

  const rnd = mulberry32(4211 + index * 977);
  for (let i = 0; i < cfg.dirt; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 6 + rnd() * 20;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(56,38,20,0.96)');
    g.addColorStop(0.6, 'rgba(74,52,30,0.82)');
    g.addColorStop(1, 'rgba(74,52,30,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  const stains = 4 + index * 2;
  for (let i = 0; i < stains; i++) {
    const x = 12 + rnd() * (w - 24);
    const y = 16 + rnd() * (h - 32);
    c.fillStyle = 'rgba(50,34,18,0.62)';
    c.beginPath();
    c.ellipse(x, y, 5 + rnd() * 9, 3 + rnd() * 5, rnd() * Math.PI, 0, Math.PI * 2);
    c.fill();
  }
  // 污渍颗粒：暗色细点，脏的地方看着是「糊住的粗糙」而不是一块平色
  const grains = Math.round((w * h) / 9);
  for (let i = 0; i < grains; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    c.fillStyle = rnd() > 0.5 ? 'rgba(38,26,14,0.55)' : 'rgba(126,102,70,0.45)';
    c.beginPath();
    c.arc(x, y, 0.6 + rnd() * 1.1, 0, Math.PI * 2);
    c.fill();
  }
  // 只保留地毯形状内的污渍
  c.globalCompositeOperation = 'destination-in';
  shapePath(c, w, h, shape, radiusRatio);
  c.fillStyle = '#000';
  c.fill();
  c.globalCompositeOperation = 'source-over';

  dirtTotal = Math.max(1, countDirty());
}

function countDirty() {
  const data = dirtCtx.getImageData(0, 0, dirt.width, dirt.height).data;
  let n = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 28) n++;
  }
  return n;
}

// ---------- 关卡流程 ----------
export function preparePreview() {
  if (previewed) return;
  game.theme = themeById(game.order[0]);
  layoutOf(appBox, lastScene);
  ensureDirt(carpet.w, carpet.h);
  paintDirt(0);
  previewed = true;
}

export function startLevel(index, store) {
  const lv = Math.min(index, LEVELS.length - 1);
  game.level = lv;
  game.theme = themeById(game.order[lv % game.order.length]);
  layoutOf(appBox, lastScene);
  ensureDirt(carpet.w, carpet.h);
  paintDirt(lv);
  game.state = 'play';
  game.time = LEVELS[lv].time;
  game.ratio = 0;
  game.gained = 0;
  game.reason = '';
  game.newBest = false;
  game.lastPoint = null;
  foam = [];
  wet = [];
  specks = [];
  lastWet = null;
  sinceCheck = 0;
  game.assist = false;
  audio.water();
}

export function nextLevel(store) {
  startLevel(game.level + 1, store);
}

export function retryLevel(store) {
  startLevel(game.level, store);
}

export function restart(store) {
  newRun();
  startLevel(0, store);
}

// ---------- 擦洗 ----------
function addFoam(p, brush) {
  const n = 2 + ((Math.random() * 2) | 0);
  for (let i = 0; i < n; i++) {
    if (foam.length >= MAX_FOAM) foam.shift();
    const a = Math.random() * Math.PI * 2;
    const d = Math.random() * brush * 0.75;
    foam.push({
      x: p.x + Math.cos(a) * d,
      y: p.y + Math.sin(a) * d,
      vx: Math.cos(a) * 26,
      vy: Math.sin(a) * 26 - 48,
      r: 5 + Math.random() * 12,
      t: 0,
      life: 0.55 + Math.random() * 0.35,
    });
  }
}

function addWet(p, brush) {
  // 水痕按距离节流：一路擦过去是连续的水膜，不是一层层叠白
  if (lastWet && Math.hypot(p.x - lastWet.x, p.y - lastWet.y) < brush * 0.45) return;
  lastWet = { x: p.x, y: p.y };
  if (wet.length >= MAX_WET) wet.shift();
  wet.push({ x: p.x, y: p.y, r: brush * (0.55 + Math.random() * 0.2), t: 0, life: 1.5 });
}

function addSpecks(p, brush) {
  const n = 2 + ((Math.random() * 3) | 0);
  for (let i = 0; i < n; i++) {
    if (specks.length >= MAX_SPECKS) specks.shift();
    const a = Math.random() * Math.PI * 2;
    specks.push({
      x: p.x + Math.cos(a) * brush * 0.6,
      y: p.y + Math.sin(a) * brush * 0.6,
      vx: Math.cos(a) * (120 + Math.random() * 200),
      vy: Math.sin(a) * (120 + Math.random() * 160) - 90,
      r: 2 + Math.random() * 4,
      t: 0,
      life: 0.4 + Math.random() * 0.3,
    });
  }
}

export function scrub(p, brushSize) {
  if (game.state !== 'play' || !dirtCtx) return false;
  const cfg = LEVELS[game.level];
  const size = brushSize || cfg.brush;
  const s = dirt.width / carpet.w;
  const x = (p.x - carpet.x) * s;
  const y = (p.y - carpet.y) * s;
  const r = size * s;
  if (x < -r || y < -r || x > dirt.width + r || y > dirt.height + r) return false;

  const c = dirtCtx;
  const grip = cfg.grip == null ? 1 : cfg.grip;
  c.save();
  c.globalCompositeOperation = 'destination-out';
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  // 后面的关卡一遍擦不透，要靠来回多蹭几次
  g.addColorStop(0, 'rgba(0,0,0,' + grip + ')');
  g.addColorStop(0.78, 'rgba(0,0,0,' + (grip * 0.92).toFixed(3) + ')');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.restore();

  addFoam(p, size);
  addSpecks(p, size);
  addWet(p, size);
  game.lastPoint = { x: p.x, y: p.y };
  audio.scrub(1);
  if (Math.random() < 0.25) audio.foam();
  return true;
}

// 连续擦洗：把上一个点到当前点之间补上触点，手指划多快都不会断
export function strokeScrub(from, to, brushSize) {
  if (game.state !== 'play') return;
  const size = brushSize || LEVELS[game.level].brush;
  if (!from) {
    scrub(to, size);
    return;
  }
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.min(16, Math.round(dist / (size * 0.35))));
  for (let i = 1; i <= steps; i++) {
    scrub({ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps }, size);
  }
}

function measure() {
  if (!dirtCtx) return;
  const w = dirt.width;
  const h = dirt.height;
  const img = dirtCtx.getImageData(0, 0, w, h);
  const d = img.data;
  let dirty = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 28) dirty++;
  let ratio = 1 - dirty / dirtTotal;

  // 残污辅助：擦到 92% 之后才介入，负责把擦不动的虚边、孤立残点收干净，
  // 最后只剩极少量时一次性吸走——保证真能到 100%，但前面 92% 全靠手擦
  if (dirty > 0 && ratio >= 0.92) {
    const res = assistClean(d, w, h);
    if (res.cleared > 0) {
      dirtCtx.putImageData(img, 0, 0);
      dirty = Math.max(0, dirty - res.cleared);
      ratio = 1 - dirty / dirtTotal;
      game.assist = true;
      addAssistFx(res.cx, res.cy);
    }
  }
  if (ratio > game.ratio) game.ratio = Math.min(1, ratio);
}

// 返回被清掉的像素数，以及它们的重心（用来放吸附特效）
function assistClean(d, w, h) {
  const total = w * h;
  const isDirty = new Uint8Array(total);
  let count = 0;
  for (let p = 0; p < total; p++) {
    if (d[p * 4 + 3] > 28) {
      isDirty[p] = 1;
      count++;
    }
  }
  if (!count) return { cleared: 0, cx: 0, cy: 0 };

  // 只剩不到 0.4% 时一次收干净；否则只收半透明的虚边、轮廓边带和孤立残点
  const vacuum = count / total <= 0.004;
  const edgeBand = edgeBandMask(w, h);
  const clear = [];
  let cx = 0;
  let cy = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!isDirty[p]) continue;
      if (vacuum || edgeBand[p] || d[p * 4 + 3] < 64) {
        clear.push(p);
        continue;
      }
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ax = x + dx;
          const ay = y + dy;
          if (ax < 0 || ay < 0 || ax >= w || ay >= h) continue;
          if (isDirty[ay * w + ax]) n++;
        }
      }
      if (n <= 3) clear.push(p);
    }
  }

  for (let i = 0; i < clear.length; i++) {
    const p = clear[i];
    d[p * 4 + 3] = 0;
    cx += p % w;
    cy += (p / w) | 0;
  }
  const n2 = clear.length;
  return { cleared: n2, cx: n2 ? cx / n2 : 0, cy: n2 ? cy / n2 : 0 };
}

// 轮廓边上约 2px 的边带：圆头刷子本来就碰不到这圈，划给辅助处理
let edgeMask = null;
let edgeMaskKey = '';

function edgeBandMask(w, h) {
  const key = w + 'x' + h + shape;
  if (edgeMask && edgeMaskKey === key) return edgeMask;
  const mask = new Uint8Array(w * h);
  const band = Math.max(1.6, w * 0.012);
  const cx = w / 2;
  const cy = h / 2;
  if (shape === 'ellipse') {
    const minR = Math.min(cx, cy);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const nx = (x + 0.5 - cx) / cx;
        const ny = (y + 0.5 - cy) / cy;
        const d = Math.sqrt(nx * nx + ny * ny);
        if (d > 1 || Math.abs(d - 1) * minR < band) mask[y * w + x] = 1;
      }
    }
  } else {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = Math.min(x + 0.5, w - x - 0.5);
        const dy = Math.min(y + 0.5, h - y - 0.5);
        if (Math.min(dx, dy) < band) mask[y * w + x] = 1;
      }
    }
  }
  edgeMask = mask;
  edgeMaskKey = key;
  return mask;
}

function addAssistFx(dx, dy) {  if (!dirt || !dirt.width) return;
  const sx = carpet.x + (dx / dirt.width) * carpet.w;
  const sy = carpet.y + (dy / dirt.height) * carpet.h;
  if (assistFx.length >= 5) assistFx.shift();
  assistFx.push({ x: sx, y: sy, t: 0, life: 0.55 });
  for (let i = 0; i < 4; i++) {
    const a = Math.random() * Math.PI * 2;
    if (sparks.length >= 24) sparks.shift();
    sparks.push({
      x: sx + Math.cos(a) * 16,
      y: sy + Math.sin(a) * 16,
      vx: Math.cos(a) * 34,
      vy: Math.sin(a) * 34 - 46,
      r: 2 + Math.random() * 3,
      t: 0,
      life: 0.45 + Math.random() * 0.2,
    });
  }
}

function settle(store) {
  if (!store) return;
  game.newBest = game.score > store.best;
  if (game.newBest) store.recordBest(game.score);
}

function finishLevel(store) {
  const gain = 300 + Math.round(game.time * 10) + Math.round((game.ratio - TARGET) * 500);
  game.gained = gain;
  game.score += gain;
  audio.clear();
  if (game.level + 1 < LEVELS.length) {
    game.state = 'cleared';
    return;
  }
  game.state = 'done';
  game.stars = game.score >= 7000 ? 3 : game.score >= 5000 ? 2 : 1;
  settle(store);
}

function failLevel(store) {
  game.state = 'over';
  game.reason = 'timeout';
  game.stars = 0;
  settle(store);
}

export function tick(dt, store) {
  for (let i = foam.length - 1; i >= 0; i--) {
    const f = foam[i];
    f.t += dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vy -= 30 * dt;
    if (f.t >= f.life) foam.splice(i, 1);
  }
  for (let i = specks.length - 1; i >= 0; i--) {
    const s = specks[i];
    s.t += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 420 * dt;
    if (s.t >= s.life) specks.splice(i, 1);
  }
  for (let i = wet.length - 1; i >= 0; i--) {
    const w = wet[i];
    w.t += dt;
    if (w.t >= w.life) wet.splice(i, 1);
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.t += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 260 * dt;
    if (s.t >= s.life) sparks.splice(i, 1);
  }
  for (let i = assistFx.length - 1; i >= 0; i--) {
    const a = assistFx[i];
    a.t += dt;
    if (a.t >= a.life) assistFx.splice(i, 1);
  }

  if (game.state !== 'play') return true;
  game.time = Math.max(0, game.time - dt);
  sinceCheck += dt;
  if (sinceCheck >= 0.15) {
    sinceCheck = 0;
    measure();
  }
  if (game.ratio >= TARGET) {
    measure();
    finishLevel(store);
  } else if (game.time <= 0) {
    measure();
    if (game.ratio >= TARGET) finishLevel(store);
    else failLevel(store);
  }
  return true;
}

// ---------- 布局 ----------
let appBox = { left: 86, top: 234, right: 634, bottom: 1404 };
let lastScene = 'feed';

export function layoutOf(box, scene) {
  appBox = box;
  lastScene = scene === 'detail' ? 'detail' : 'feed';
  const theme = game.theme;
  const bh = box.bottom - box.top;
  const isDetail = lastScene === 'detail';
  const hudH = 160;
  const footH = isDetail ? 210 : 310;
  const availH = Math.max(120, bh - hudH - footH);
  const availW = Math.min(520, box.right - box.left);
  const a = theme.aspect;
  const w = Math.min(availW, availH * a) * (theme.scale || 1);
  const h = w / a;
  const cx = (box.left + box.right) / 2;
  // 形状偏宽时把地毯在可用高度里居中，避免上方留一大块空
  carpet = { x: cx - w / 2, y: box.top + hudH + Math.max(0, (availH - h) / 2), w: w, h: h };
  shape = theme.shape;
  radiusRatio = theme.radius;

  return {
    cx: cx,
    hudY: box.top + 14,
    carpet: carpet,
    hintY: carpet.y + carpet.h + 30,
    mainBtn: { width: Math.min(460, box.right - box.left), y: box.bottom - 124, height: 108 },
    subBtn: isDetail ? null : { width: Math.min(460, box.right - box.left), y: box.bottom - 236, height: 96 },
  };
}

export function inside(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

export function insideCarpet(p) {
  const dx = (p.x - carpet.x) / (carpet.w / 2) - 1;
  const dy = (p.y - carpet.y) / (carpet.h / 2) - 1;
  return dx * dx + dy * dy <= 1;
}

// ---------- 画法 ----------
export function text(ctx, font, str, x, y, size, color) {
  ctx.fillStyle = color || '#fff';
  ctx.font = size + 'px ' + font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// 沿轮廓取点，带朝外的法线，用来画毛边
function perimeterPoints(w, h, theme) {
  const pts = [];
  if (theme.shape === 'ellipse') {
    const rx = w / 2;
    const ry = h / 2;
    for (let i = 0; i < 110; i++) {
      const a = (i / 110) * Math.PI * 2;
      pts.push({ x: w / 2 + Math.cos(a) * rx, y: h / 2 + Math.sin(a) * ry, nx: Math.cos(a), ny: Math.sin(a) });
    }
    return pts;
  }
  const step = Math.max(5, Math.round(Math.min(w, h) / 70));
  for (let x = 0; x <= w; x += step) {
    pts.push({ x: x, y: 0, nx: 0, ny: -1 });
    pts.push({ x: x, y: h, nx: 0, ny: 1 });
  }
  for (let y = 0; y <= h; y += step) {
    pts.push({ x: 0, y: y, nx: -1, ny: 0 });
    pts.push({ x: w, y: y, nx: 1, ny: 0 });
  }
  return pts;
}

function paintFringe(c, w, h, theme) {
  const pts = perimeterPoints(w, h, theme);
  c.lineCap = 'round';
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const len = 2 + (i % 3) * 1.8;
    c.strokeStyle = i % 2 ? 'rgba(255,255,255,0.20)' : 'rgba(0,0,0,0.15)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(p.x, p.y);
    c.lineTo(p.x + p.nx * len, p.y + p.ny * len);
    c.stroke();
  }
  // 边缘内侧一圈浅影，让毛边有厚度而不是贴纸
  c.strokeStyle = 'rgba(0,0,0,0.12)';
  c.lineWidth = 5;
  shapePath(c, w, h, theme.shape, theme.radius);
  c.stroke();
}

function ensureClean(w, h, theme) {
  const cw = Math.max(1, Math.round(w));
  const ch = Math.max(1, Math.round(h));
  const key = cw + 'x' + ch + theme.id;
  if (clean && cleanKey === key) return clean;
  if (!clean) clean = document.createElement('canvas');
  clean.width = cw;
  clean.height = ch;
  cleanKey = key;

  const c = clean.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';
  theme.paint(c, cw, ch);

  // 短绒颗粒：干净毯面是细密毛圈，不是平色块
  const rnd = mulberry32(31 + cw);
  const dots = Math.round((cw * ch) / 26);
  for (let i = 0; i < dots; i++) {
    const x = rnd() * cw;
    const y = rnd() * ch;
    c.fillStyle = rnd() > 0.45 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.07)';
    c.beginPath();
    c.arc(x, y, 0.7 + rnd() * 0.9, 0, Math.PI * 2);
    c.fill();
  }
  // 左上打光：绒面有方向性的光泽
  const sheen = c.createLinearGradient(0, 0, cw * 0.9, ch);
  sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0.04)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.12)');
  c.fillStyle = sheen;
  c.fillRect(0, 0, cw, ch);

  // 按题材形状裁出地毯外轮廓
  c.globalCompositeOperation = 'destination-in';
  shapePath(c, cw, ch, theme.shape, theme.radius);
  c.fillStyle = '#000';
  c.fill();
  c.globalCompositeOperation = 'source-over';

  // 毛边：轮廓外的细毛 + 内侧浅影
  paintFringe(c, cw, ch, theme);
  return clean;
}

export function drawBackground(ctx, canvas, scene) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = scene === 'detail' ? '#161a1d' : '#1d1712';
  ctx.fillRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w / 2, h * 0.44, 0, w / 2, h * 0.44, Math.max(w, h) * 0.72);
  g.addColorStop(0, 'rgba(255,214,150,0.18)');
  g.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function drawCarpet(ctx) {
  const c = carpet;
  const theme = game.theme;

  // 影子
  ctx.save();
  ctx.translate(c.x + 10, c.y + 16);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  shapePath(ctx, c.w, c.h, theme.shape, theme.radius);
  ctx.fill();
  ctx.restore();

  // 干净地毯
  const base = ensureClean(c.w, c.h, theme);
  ctx.drawImage(base, c.x, c.y, c.w, c.h);

  // 污渍层
  if (dirt) ctx.drawImage(dirt, c.x, c.y, c.w, c.h);

  // 水痕：擦过的地方留下湿亮的水渍，慢慢干掉
  for (let i = 0; i < wet.length; i++) {
    const w = wet[i];
    const k = 1 - w.t / w.life;
    const g = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, w.r * (1.1 - 0.2 * k));
    g.addColorStop(0, 'rgba(214,240,255,' + (0.11 * k).toFixed(3) + ')');
    g.addColorStop(0.75, 'rgba(170,214,246,' + (0.06 * k).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(170,214,246,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r * (1.1 - 0.2 * k), 0, Math.PI * 2);
    ctx.fill();
  }

  // 边沿高光
  ctx.save();
  ctx.translate(c.x + 1.5, c.y + 1.5);
  ctx.strokeStyle = 'rgba(255,236,200,0.3)';
  ctx.lineWidth = 3;
  shapePath(ctx, c.w - 3, c.h - 3, theme.shape, theme.radius);
  ctx.stroke();
  ctx.restore();
}

// 被带走的污渍颗粒
export function drawSpecks(ctx) {
  for (let i = 0; i < specks.length; i++) {
    const s = specks[i];
    const k = 1 - s.t / s.life;
    ctx.fillStyle = 'rgba(64,46,26,' + (0.85 * k).toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r * k, 0, Math.PI * 2);
    ctx.fill();
  }
}

// 泡沫：白色泡泡 + 高光
export function drawFoam(ctx) {
  for (let i = 0; i < foam.length; i++) {
    const f = foam[i];
    const k = 1 - f.t / f.life;
    if (k <= 0) continue;
    const r = f.r * (0.5 + 0.8 * (1 - k));
    ctx.fillStyle = 'rgba(255,255,255,' + (0.72 * k).toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,' + (0.5 * k).toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(f.x - r * 0.3, f.y - r * 0.32, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
}

// 刷子光圈：手指下面那圈微光，让「擦」有落点
export function drawBrush(ctx, brush) {
  if (!game.lastPoint || game.state !== 'play') return;
  const p = game.lastPoint;
  // 手指离开地毯就不画光圈，避免在地毯外留一个孤立的圆
  if (!insideCarpet(p)) return;
  const g = ctx.createRadialGradient(p.x, p.y, brush * 0.2, p.x, p.y, brush);
  g.addColorStop(0, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, brush, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, brush * 0.92, 0, Math.PI * 2);
  ctx.stroke();
}

// 残污被吸附收走时的光圈和亮点
export function drawAssist(ctx) {
  for (let i = 0; i < assistFx.length; i++) {
    const a = assistFx[i];
    const k = a.t / a.life;
    if (k >= 1) continue;
    ctx.strokeStyle = 'rgba(255,246,214,' + (0.42 * (1 - k)).toFixed(2) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(a.x, a.y, 8 + 20 * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < sparks.length; i++) {
    const s = sparks[i];
    const k = 1 - s.t / s.life;
    if (k <= 0) continue;
    ctx.fillStyle = 'rgba(255,244,206,' + (0.85 * k).toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r * k, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawButton(ctx, app, r, label, pressed, kind) {
  const pad = pressed ? 4 : 0;
  const x = r.x + pad;
  const y = r.y + pad;
  const w = r.w - pad * 2;
  const h = r.h - pad * 2;
  if (kind === 'ghost') {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    rrPath(ctx, x, y, w, h, h / 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,232,200,0.5)';
    ctx.lineWidth = 3;
    rrPath(ctx, x, y, w, h, h / 2);
    ctx.stroke();
    app.drawFittedText(ctx, label, x + w / 2, y + h / 2, w - 56, 34, '#ffe8c8');
    return;
  }
  ctx.fillStyle = pressed ? '#dd2449' : '#fe2c55';
  rrPath(ctx, x, y, w, h, h / 2);
  ctx.fill();
  app.drawFittedText(ctx, label, x + w / 2, y + h / 2, w - 56, 40, '#ffffff');
}

export function drawHud(ctx, app, geo) {
  const font = app.font;
  const top = geo.hudY;
  const band = app.centeredBand(top, top + 160);
  const cx = band.cx;

  text(ctx, font, '第 ' + (game.level + 1) + ' / ' + LEVELS.length + ' 关 · ' + game.theme.name, cx, top + 14, 28, 'rgba(255,238,220,0.72)');
  // 没真擦满之前不显示 100%
  const pct = game.ratio >= 1 ? 100 : Math.min(99, Math.floor(game.ratio * 100));
  text(ctx, font, '清洁 ' + pct + '%', cx, top + 56, 38, '#ffe8c8');

  const bw = Math.min(520, band.width);
  const bh = 20;
  const bx = cx - bw / 2;
  const by = top + 84;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  rrPath(ctx, bx, by, bw, bh, bh / 2);
  ctx.fill();
  const p = Math.min(1, game.ratio / TARGET);
  if (p > 0.02) {
    ctx.fillStyle = p >= 1 ? '#5ee08e' : '#f2c14e';
    rrPath(ctx, bx, by, Math.max(bh, bw * p), bh, bh / 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(94,224,142,0.9)';
  ctx.fillRect(cx + bw / 2 - 3, by - 5, 3, bh + 10);

  const left = game.state === 'ready' ? LEVELS[game.level].time : game.time;
  const urgent = game.state === 'play' && left <= 10;
  text(ctx, font, '剩余 ' + Math.ceil(left) + 's', cx - 118, top + 126, 28, urgent ? '#ff8a8a' : 'rgba(255,238,220,0.85)');
  text(ctx, font, '得分 ' + game.score, cx + 118, top + 126, 28, 'rgba(255,238,220,0.85)');
}

export function drawStars(ctx, cx, cy, stars) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * 78;
    star(ctx, x, cy, 26, i < stars ? '#ffd166' : 'rgba(255,255,255,0.18)');
  }
}

export function brushSize() {
  return LEVELS[game.level].brush;
}
