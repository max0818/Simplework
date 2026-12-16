(function () {
  const SW = window.SW;
  const t = SW.i18n.t;

  function renderCards(container) {
    container.innerHTML = '';
    SW.manifest.forEach(item => {
      const a = document.createElement('a');
      a.className = 'hub-card';
      a.href = item.href;
      a.innerHTML =
        '<div class="hub-card-icon">' + item.icon + '</div>' +
        '<div class="hub-card-title">' + SW.util.escapeHtml(t(item.titleKey)) + '</div>';
      a.addEventListener('click', () => {
        SW.settings.set({ lastTool: item.id });
      });
      container.appendChild(a);
    });
  }

  async function init() {
    SW.theme.apply();
    SW.i18n.setLang(SW.settings.get().lang);

    document.getElementById('hub-title').textContent = t('hub.title');
    document.getElementById('hub-subtitle').textContent = t('hub.subtitle');

    renderCards(document.getElementById('hub-cards'));

    const themeBtn = document.getElementById('hub-theme-btn');
    const updateThemeBtn = () => {
      const mode = SW.settings.get().theme;
      themeBtn.textContent = '🎨 ' + t('theme.' + mode);
    };
    updateThemeBtn();
    themeBtn.addEventListener('click', () => {
      SW.theme.cycle();
      updateThemeBtn();
    });

    try {
      await SW.db.open();
    } catch (e) {
      console.warn('DB open failed', e);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();