(function () {
  const SW = window.SW;
  const t = SW.i18n.t;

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
  }

  document.addEventListener('DOMContentLoaded', init);
})();