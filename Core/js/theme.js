(function () {
  const SW = window.SW;
  const MODES = ['auto', 'light', 'dark'];
  let mqHandler = null;

  function resolve(mode) {
    if (mode === 'auto') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return mode === 'dark' ? 'dark' : 'light';
  }

  function apply() {
    const mode = SW.settings.get().theme || 'auto';
    const resolved = resolve(mode);
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.setAttribute('data-theme-mode', mode);

    if (mqHandler) {
      window.matchMedia('(prefers-color-scheme: dark)').removeEventListener('change', mqHandler);
      mqHandler = null;
    }
    if (mode === 'auto') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mqHandler = () => apply();
      mq.addEventListener('change', mqHandler);
    }
  }

  function cycle() {
    const cur = SW.settings.get().theme || 'auto';
    const next = MODES[(MODES.indexOf(cur) + 1) % MODES.length];
    SW.settings.set({ theme: next });
    apply();
    return next;
  }

  SW.theme = { apply, cycle, resolve, MODES };
})();