(function () {
  const SW = window.SW;
  const KEY = 'sw.settings';
  const DEFAULTS = { theme: 'auto', lang: 'ru', lastTool: null };

  let cache = null;
  const listeners = [];

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return { ...DEFAULTS };
      return { ...DEFAULTS, ...JSON.parse(raw) };
    } catch (e) {
      return { ...DEFAULTS };
    }
  }

  function get() {
    if (!cache) cache = read();
    return { ...cache };
  }

  function set(partial) {
    cache = { ...get(), ...partial };
    try {
      localStorage.setItem(KEY, JSON.stringify(cache));
    } catch (e) {}
    listeners.forEach(fn => { try { fn(get()); } catch (_) {} });
    return get();
  }

  function onChange(cb) {
    listeners.push(cb);
    return () => {
      const i = listeners.indexOf(cb);
      if (i >= 0) listeners.splice(i, 1);
    };
  }

  SW.settings = { get, set, onChange, DEFAULTS };
})();