// 最高分存档：有 dy 云存档时走 dy.loadArchive / dy.saveArchive，本地浏览器里退回 localStorage。
// 先成功读档，再允许保存；读不到时游戏照常能玩。
const ARCHIVE_KEY = 'carpet-wash-best';
const LOCAL_KEY = 'carpet-wash-best-local';

function hasDy() {
  return typeof dy !== 'undefined' && dy && typeof dy.loadArchive === 'function';
}

export function createBestScore() {
  const api = {
    best: 0,
    loaded: false,
  };

  api.start = async function () {
    try {
      if (hasDy()) {
        const res = await dy.loadArchive();
        if (res && res.ok && res.exist && typeof res.archive === 'string') {
          const parsed = JSON.parse(res.archive);
          if (parsed && typeof parsed.best === 'number' && isFinite(parsed.best)) api.best = parsed.best;
        }
      } else if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(LOCAL_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.best === 'number' && isFinite(parsed.best)) api.best = parsed.best;
        }
      }
      api.loaded = true;
    } catch (e) {
      api.loaded = true;
    }
  };

  api.save = async function () {
    const text = JSON.stringify({ best: api.best });
    try {
      if (hasDy() && typeof dy.saveArchive === 'function') {
        await dy.saveArchive(text);
        return;
      }
      if (typeof localStorage !== 'undefined') localStorage.setItem(LOCAL_KEY, text);
    } catch (e) {
      // 存档失败不影响本局
    }
  };

  api.recordBest = function (score) {
    if (!(score > api.best)) return false;
    api.best = score;
    api.save();
    return true;
  };

  return api;
}

export { ARCHIVE_KEY };
