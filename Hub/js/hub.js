(function () {
  const SW = window.SW;
  const t = SW.i18n.t;

  function renderCards(container) {
    SW.ui.clear(container);
    SW.manifest.forEach(item => {
      const a = SW.ui.el('a', { class: 'hub-card', href: item.href });
      a.appendChild(SW.ui.el('div', { class: 'hub-card-icon', text: item.icon }));
      a.appendChild(SW.ui.el('div', { class: 'hub-card-title', text: t(item.titleKey) }));
      a.addEventListener('click', () => SW.settings.set({ lastTool: item.id }));
      container.appendChild(a);
    });
  }

  function setupImport() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.swb,.json';
    input.addEventListener('change', async () => {
      const file = input.files[0];
      if (!file) return;
      try {
        const data = await SW.exporter.readFile(file);
        if (data.scope !== 'all') {
          SW.ui.toast(t('import.hub_only_all'), 'error');
          return;
        }
        const mode = await SW.ui.modal({
          title: t('import.title'),
          content: t('import.scope_all'),
          actions: [
            { label: t('common.cancel'), value: null },
            { label: t('common.add_mode'), value: 'merge' },
            { label: t('common.replace_mode'), kind: 'danger', value: 'replace' }
          ]
        });
        if (!mode) return;
        const n = await SW.exporter.applyAllImport(data, mode);
        SW.ui.toast(t('import.done', { n }), 'success');
        // не перерисовываем сетку — она не зависит от данных
      } catch (e) {
        console.error(e);
        SW.ui.toast(t('import.error', { msg: e.message }), 'error');
      }
      input.value = '';
    });
    input.click();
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
    themeBtn.addEventListener('click', () => { SW.theme.cycle(); updateThemeBtn(); });

    document.getElementById('hub-export-all').addEventListener('click', () => {
      SW.exporter.exportAll().catch(e => {
        console.error(e);
        SW.ui.toast('Ошибка экспорта: ' + e.message, 'error');
      });
    });

    document.getElementById('hub-import').addEventListener('click', setupImport);

    try { await SW.db.open(); }
    catch (e) { console.warn('DB open failed', e); }
  }

  document.addEventListener('DOMContentLoaded', init);
})();