// Feed 场景：按住拖动连续擦洗（手指划过的地方才被擦掉）。
// 结算态的按钮仍用单击；详情页入口在擦洗中也能点。
import {
  game, startLevel, nextLevel, restart, retryLevel,
  tick, strokeScrub, layoutOf, inside, insideCarpet, brushSize,
  drawBackground, drawCarpet, drawHud, drawSpecks, drawFoam, drawBrush, drawButton, drawAssist,
} from '../carpet.js';

export function createScene() {
  let app = null;
  let dragId = null;
  let lastPt = null;
  let pressed = null;

  function rects() {
    const geo = layoutOf(app.box, 'feed');
    const main = app.placeCenteredHitbox({
      width: geo.mainBtn.width, height: geo.mainBtn.height,
      preferredY: geo.mainBtn.y, hardMinWidth: 280, bottomGap: 6,
    });
    const enter = app.placeCenteredHitbox({
      width: geo.subBtn.width, height: geo.subBtn.height,
      preferredY: geo.subBtn.y, hardMinWidth: 280, bottomGap: 6,
    });
    return { geo: geo, main: main, enter: enter };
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
    if (game.state === 'play') return '擦到 100% 才过关，边角会自动收干净';
    if (game.state === 'cleared') return '第 ' + (game.level + 1) + ' 关完成，+' + game.gained + ' 分';
    if (game.state === 'over') return '时间到，只擦到 ' + Math.round(game.ratio * 100) + '%，最高 ' + best + ' 分';
    return '全部洗完，总分 ' + game.score + ' 分，最高 ' + best + ' 分';
  }

  return {
    mount(hostApp) {
      app = hostApp;
      dragId = null;
      lastPt = null;
      pressed = null;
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
        // 详情页入口随时可用
        if (inside(p, r.enter)) {
          pressed = 'enter';
          app.enterDetail();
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
        // 擦洗中：新按下直接接管，避免旧触点丢 up/cancel 把拖动锁死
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

      // pointerup / pointercancel
      if (id === dragId) {
        dragId = null;
        lastPt = null;
      }
      pressed = null;
    },

    render(ctx) {
      if (!app) return;
      drawBackground(ctx, app.canvas, 'feed');
      if (!app.box) return;
      const r = rects();
      app.applyDesignTransform(ctx);

      drawCarpet(ctx);
      drawHud(ctx, app, r.geo);
      drawSpecks(ctx);
      drawAssist(ctx);
      drawFoam(ctx);
      drawBrush(ctx, brushSize());

      app.drawFittedText(ctx, hint(), r.geo.cx, r.geo.hintY, Math.min(560, r.geo.carpet.w + 40), 30, 'rgba(255,238,220,0.82)');

      if (game.state !== 'play') drawButton(ctx, app, r.main, mainLabel(), pressed === 'main');
      drawButton(ctx, app, r.enter, '进详情页 洗到底', pressed === 'enter', 'ghost');
    },
  };
}
