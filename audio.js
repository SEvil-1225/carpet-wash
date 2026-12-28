// 清洗音效：只播放包内预制 MP3（不在运行时合成）。
// 连续擦洗时按固定间隔触发刷刷声，避免每个触点都叠一个新声源。
const FILES = {
  scrub: 'assets/scrub.mp3',
  water: 'assets/water.mp3',
  foam: 'assets/foam.mp3',
  clear: 'assets/clear.mp3',
};

export function createAudio() {
  const pools = {};
  let enabled = true;
  let lastScrub = 0;
  let lastFoam = 0;

  function make(name, count, volume) {
    const list = [];
    for (let i = 0; i < count; i++) {
      const a = new Audio(FILES[name]);
      a.preload = 'auto';
      a.volume = volume;
      list.push(a);
    }
    pools[name] = { list: list, i: 0 };
  }

  try {
    make('scrub', 4, 0.35);
    make('foam', 2, 0.3);
    make('water', 1, 0.45);
    make('clear', 1, 0.5);
  } catch (e) {
    enabled = false;
  }

  function play(name, volume, rate) {
    if (!enabled) return;
    const pool = pools[name];
    if (!pool) return;
    const a = pool.list[pool.i % pool.list.length];
    pool.i++;
    try {
      // 还没拿到元数据时不要 seek，否则会中断上一次的加载
      if (a.readyState > 0) a.currentTime = 0;
      a.volume = volume;
      a.playbackRate = rate;
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) {
      // 播放失败不影响玩法
    }
  }

  function now() {
    return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  }

  return {
    // 擦洗：强弱影响音量，间隔约 100ms 起一声，连起来就是连续摩擦
    scrub(strength) {
      const t = now();
      if (t - lastScrub < 100) return;
      lastScrub = t;
      play('scrub', 0.22 + 0.24 * Math.min(1, strength == null ? 1 : strength), 0.9 + Math.random() * 0.22);
    },
    // 泡沫破裂
    foam() {
      const t = now();
      if (t - lastFoam < 240) return;
      lastFoam = t;
      play('foam', 0.22 + Math.random() * 0.12, 0.92 + Math.random() * 0.25);
    },
    water() {
      play('water', 0.4, 1);
    },
    clear() {
      play('clear', 0.5, 1);
    },
    stopAll() {
      for (const name in pools) {
        pools[name].list.forEach(function (a) {
          try {
            a.pause();
            a.currentTime = 0;
          } catch (e) {
            // 忽略
          }
        });
      }
    },
    get enabled() {
      return enabled;
    },
  };
}
