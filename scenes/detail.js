// 详情页场景：宿主切到详情页才挂载。从 Feed 进来接着这一局（game 是共享的）；
// 从别处直接打开详情页是冷启动，从「开始」玩起。
// 按住拖动连续擦洗，安全区内可以自由滑动。
import {
  game, startLevel, nextLevel, restart, retryLevel,
  tick, strokeScrub, layoutOf, inside, insideCarpet, brushSize, resetEffects,
  drawBackground, drawCarpet, drawHud, drawSpecks, drawFoam, drawBrush, drawButton, drawStars, drawAssist,
} from '../carpet.js';

export function createScene() {
  let app = null;
  let dragId = null;      // 正在擦的手
  let lastPt = null;
  let pressed = null;     // 'main' | 'back' | null

  function rects() {
    const geo = layoutOf(app.box, 'detail');
    const main = app.placeCenteredHitbox({
      width: geo.mainBtn.width, height: geo.mainBtn.height,
      preferredY: geo.mainBtn.y, hardMinWidth: 280, bottomGap: 6,
    });
    return { geo: geo, main: main };
  }

  function mainLabel() {
    if (game.state === 'cleared') return '下一关';
    if (game.state === 'over') return '重来这关';
    if (game.state === 'done') return '再来一局';
    return '开始擦洗';
  }

  function hint() {
    const best = app && app.store ? app.store.best : 0;
    if (game.state === 'ready') return '按住地毯来回擦，一点污渍都不剩';
    if (game.state === 'play') return '擦到 100% 才过关，越快越省时间分';
    if (game.state === 'cleared') return '第 ' + (game.level + 1) + ' 关完成，+' + game.gained + ' 分';
    if (game.state === 'over') return '时间到，只擦到 ' + Math.round(game.ratio * 100) + '%，最高 ' + best + ' 分';
    return '全部洗完，总分 ' + game.score + ' 分，最高 ' + best + ' 分';
  }

  // 只有浏览器直接打开（没有宿主返回键）时才需要这个本地返回入口
  function backRect() {
    const b = app.box;
    return { x: b.left + 8, y: b.top + 4, w: 128, h: 88 };
  }

  return {
    mount(hostApp) {
      app = hostApp;
      dragId = null;
      lastPt = null;
      pressed = null;
      resetEffects();
    },
    unmount() {
      app = null;
      dragId = null;
      lastPt = null;
      pressed = null;
    },
    onLayout() {
      dragId = null;
      lastPt = null;
      pressed = null;
    },
    update(dt) {
      if (app) tick(dt, app.store);
      return true;
    },

    onPointer(type, p, e) {
      if (!app) return;
      const id = e && e.pointerId;
      const r = rects();

      if (type === 'pointerdown') {
        if (app.localMode && inside(p, backRect())) {
          pressed = 'back';
          dragId = null;
          lastPt = null;
          app.backToFeed();
          return;
        }
        if (game.state !== 'play') {
          if (inside(p, r.main)) {
            pressed = 'main';
            if (game.state === 'cleared') nextLevel(app.store);
            else if (game.state === 'over') retryLevel(app.store);
            else if (game.state === 'done') restart(app.store);
            else startLevel(0, app.store);
            app.vibrate();
            return;
          }
          if (game.state === 'ready' && insideCarpet(p) && app.isPointInteractive(p)) {
            startLevel(0, app.store);
            dragId = id;
            lastPt = p;
            strokeScrub(null, p);
            app.vibrate();
          }
          return;
        }
        // 擦洗中：新按下直接接管
        if (app.isPointInteractive(p)) {
          dragId = id;
          lastPt = p;
          strokeScrub(null, p);
          app.vibrate();
        }
        return;
      }

      if (type === 'pointermove') {
        if (id !== dragId || !lastPt) return;
        if (!app.isPointInteractive(p)) return;
        strokeScrub(lastPt, p);
        lastPt = p;
        return;
      }

      if (id === dragId) {
        dragId = null;
        lastPt = null;
      }
      pressed = null;
    },

    render(ctx) {
      if (!app) return;
      drawBackground(ctx, app.canvas, 'detail');
      if (!app.box) return;
      const r = rects();
      app.applyDesignTransform(ctx);

      drawCarpet(ctx);
      drawHud(ctx, app, r.geo);
      drawSpecks(ctx);
      drawAssist(ctx);
      drawFoam(ctx);
      drawBrush(ctx, brushSize());

      app.drawFittedText(ctx, hint(), r.geo.cx, r.geo.hintY, Math.min(600, r.geo.carpet.w + 60), 32, 'rgba(255,238,220,0.82)');
      if (game.state === 'done') drawStars(ctx, r.geo.cx, r.geo.hintY + 62, game.stars);
      if (game.state !== 'play') drawButton(ctx, app, r.main, mainLabel(), pressed === 'main');
      if (app.localMode) drawButton(ctx, app, backRect(), '返回', pressed === 'back', 'ghost');
    },
  };
}
