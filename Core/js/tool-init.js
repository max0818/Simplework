(function () {
  const SW = window.SW;
  const t = SW.i18n.t;

  function syncHeaderHeight() {
    const header = document.querySelector('.tool-header');
    if (!header) return;
    const h = Math.round(header.getBoundingClientRect().height);
    if (h > 0) {
      document.documentElement.style.setProperty('--tool-header-h', h + 'px');
    }
  }

  function init() {
    SW.theme.apply();
    SW.i18n.setLang(SW.settings.get().lang);

    const themeBtn = document.querySelector('.theme-toggle');
    if (themeBtn) {
      const update = () => {
        const mode = SW.settings.get().theme;
        themeBtn.textContent = '🎨 ' + t('theme.' + mode);
      };
      update();
      themeBtn.addEventListener('click', () => {
        SW.theme.cycle();
        update();
      });
    }

    if (document.body.dataset.tool) {
      SW.settings.set({ lastTool: document.body.dataset.tool });
    }

    SW.db.open().catch(e => console.warn('DB open failed', e));

    // Sticky-шапка: держим CSS-переменную в актуальном состоянии
    syncHeaderHeight();
    window.addEventListener('resize', syncHeaderHeight);
    const header = document.querySelector('.tool-header');
    if (header && window.ResizeObserver) {
      const ro = new ResizeObserver(syncHeaderHeight);
      ro.observe(header);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();