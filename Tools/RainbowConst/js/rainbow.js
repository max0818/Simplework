(function () {
  const SW = window.SW;
  const t = SW.i18n.t;
  const STORE = 'rainbow';
  const TOOL = 'rainbow';
  const C = SW.colorUtils;

  const PALETTE_MODES = ['analogous', 'complementary', 'triad', 'monochrome', 'random'];

  const state = {
    items: [],
    folders: [],
    activeFolderId: '__all__',
    searchQuery: '',
    sortBy: 'updated_desc',
    activeItemId: null
  };

  // ---------- LOAD ----------
  async function load() {
    const raw = await SW.db.getAll(STORE);
    let changed = false;
    raw.forEach(it => {
      if (!it.kind) { it.kind = 'color'; changed = true; }
      if (!Array.isArray(it.colors)) { it.colors = []; changed = true; }
      if (it.kind === 'color') {
        if (it.colors.length !== 1) {
          it.colors = [C.randomColor()];
          changed = true;
        }
      }
    });
    if (changed) await SW.db.bulkPut(STORE, raw);
    state.items = raw;
    state.folders = await SW.folders.list(TOOL);
  }

  // ---------- HELPERS ----------
  function getActiveItem() {
    if (!state.activeItemId) return null;
    return state.items.find(i => i.id === state.activeItemId) || null;
  }

  // ---------- VIEW ----------
  function visibleItems() {
    let list = state.items.slice();

    if (state.activeFolderId === '__nofolder__') {
      list = list.filter(i => !i.folderId);
    } else if (state.activeFolderId !== '__all__') {
      list = list.filter(i => i.folderId === state.activeFolderId);
    }

    const q = state.searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(i => {
        if ((i.title || '').toLowerCase().includes(q)) return true;
        if ((i.colors || []).some(c => c.toLowerCase().includes(q))) return true;
        return false;
      });
    }

    const cmps = {
      updated_desc: (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0),
      updated_asc:  (a, b) => (a.updatedAt || 0) - (b.updatedAt || 0),
      title_asc:    (a, b) => (a.title || '').localeCompare(b.title || ''),
      title_desc:   (a, b) => (b.title || '').localeCompare(a.title || '')
    };
    return list.sort(cmps[state.sortBy] || cmps.updated_desc);
  }

  // ---------- RENDER: папки ----------
  function renderFolders() {
    const container = document.getElementById('folders-bar');
    const foldersWithCount = state.folders.map(f => ({
      ...f,
      count: state.items.filter(i => i.folderId === f.id).length
    }));

    SW.ui.renderFolderBar({
      container,
      folders: foldersWithCount,
      activeFolderId: state.activeFolderId,
      allCount: state.items.length,
      noFolderCount: state.items.filter(i => !i.folderId).length,
      onSelect: (id) => {
        state.activeFolderId = id;
        state.activeItemId = null;
        renderAll();
      },
      onCreate: createFolder,
      onRename: renameFolder,
      onDelete: deleteFolder
    });
  }

  // ---------- RENDER: список ----------
  function renderList() {
    const container = document.getElementById('list');
    SW.ui.clear(container);
    const items = visibleItems();
    if (!items.length) {
      container.appendChild(SW.ui.el('div', { class: 'sw-empty', text: t('rainbow.empty_list') }));
      return;
    }
    items.forEach(item => {
      const card = SW.ui.el('div', {
        class: 'sw-list-item rainbow-card' + (item.id === state.activeItemId ? ' active' : '')
      });
      card.appendChild(SW.ui.el('div', {
        class: 'rainbow-card-title',
        text: item.title || t('rainbow.untitled')
      }));

      if (item.kind === 'color') {
        const sw = SW.ui.el('div', { class: 'rainbow-card-preview-color' });
        sw.style.background = item.colors[0] || '#000';
        card.appendChild(sw);
      } else {
        const strip = SW.ui.el('div', { class: 'rainbow-card-preview-palette' });
        (item.colors.length ? item.colors : ['#ddd']).forEach(col => {
          const d = document.createElement('div');
          d.style.background = col;
          strip.appendChild(d);
        });
        card.appendChild(strip);
      }

      card.addEventListener('click', () => {
        state.activeItemId = item.id;
        renderList();
        renderEditor();
      });
      container.appendChild(card);
    });
  }

  // ---------- RENDER: сортировка ----------
  function renderSort() {
    const wrap = document.getElementById('sort-wrap');
    SW.ui.renderSort(wrap, [
      { value: 'updated_desc', label: t('sort.updated_desc') },
      { value: 'updated_asc',  label: t('sort.updated_asc') },
      { value: 'title_asc',    label: t('sort.title_asc') },
      { value: 'title_desc',   label: t('sort.title_desc') }
    ], state.sortBy, (v) => { state.sortBy = v; renderList(); });
  }

  // ---------- RENDER: редактор ----------
  function renderEditor() {
    const container = document.getElementById('editor');
    SW.ui.clear(container);

    const item = getActiveItem();
    if (!item) {
      container.appendChild(SW.ui.el('div', {
        class: 'rainbow-editor-empty',
        text: t('rainbow.empty_editor')
      }));
      return;
    }

    // Название
    const titleInput = SW.ui.el('input', {
      class: 'rainbow-editor-title',
      type: 'text',
      placeholder: t('rainbow.title_placeholder')
    });
    titleInput.value = item.title || '';
    titleInput.addEventListener('input', () => {
      item.title = titleInput.value;
      scheduleSave(item);
    });

    // Мета
    const meta = SW.ui.el('div', { class: 'rainbow-editor-meta' });

    const kindSel = SW.ui.el('select', { class: 'sw-select' });
    kindSel.appendChild(SW.ui.el('option', { value: 'color', text: t('rainbow.kind.color') }));
    kindSel.appendChild(SW.ui.el('option', { value: 'palette', text: t('rainbow.kind.palette') }));
    kindSel.value = item.kind;
    kindSel.addEventListener('change', () => {
      const next = kindSel.value;
      if (next === 'color' && item.colors.length !== 1) {
        item.colors = [item.colors[0] || C.randomColor()];
      } else if (next === 'palette' && !item.colors.length) {
        item.colors = [C.randomColor()];
      }
      item.kind = next;
      scheduleSave(item);
      renderEditor();
      renderList();
    });

    const folderSel = SW.ui.el('select', { class: 'sw-select' });
    folderSel.appendChild(SW.ui.el('option', { value: '', text: t('folders.nofolder') }));
    state.folders.forEach(f => {
      const opt = SW.ui.el('option', { value: f.id, text: f.name });
      if (item.folderId === f.id) opt.selected = true;
      folderSel.appendChild(opt);
    });
    folderSel.addEventListener('change', () => {
      item.folderId = folderSel.value || null;
      scheduleSave(item);
      renderFolders();
      renderList();
    });

    meta.appendChild(kindSel);
    meta.appendChild(folderSel);

    // Основной блок по типу
    const body = item.kind === 'color'
      ? renderColorEditor(item)
      : renderPaletteEditor(item);

    // Действия
    const actions = SW.ui.el('div', { class: 'rainbow-editor-actions' });

    const exportBtn = SW.ui.el('button', { class: 'btn btn-ghost', text: '📤 ' + t('common.export') });
    exportBtn.addEventListener('click', () => {
      const folder = item.folderId ? state.folders.find(f => f.id === item.folderId) : null;
      SW.exporter.exportItem(TOOL, item, folder ? folder.name : null);
    });

    const delBtn = SW.ui.el('button', { class: 'btn btn-danger', text: '🗑 ' + t('common.delete') });
    delBtn.addEventListener('click', async () => {
      const ok = await SW.ui.confirm(t('rainbow.delete_confirm', {
        name: item.title || t('rainbow.untitled')
      }));
      if (!ok) return;
      await SW.db.delete(STORE, item.id);
      state.items = state.items.filter(i => i.id !== item.id);
      state.activeItemId = null;
      renderAll();
      SW.ui.toast('Удалено', 'success');
    });

    actions.appendChild(exportBtn);
    actions.appendChild(delBtn);

    container.appendChild(titleInput);
    container.appendChild(meta);
    container.appendChild(body);
    container.appendChild(actions);
  }

  // ---------- РЕДАКТОР ЦВЕТА ----------
  function renderColorEditor(item) {
    const wrap = SW.ui.el('div');
    const hex = item.colors[0] || '#000000';

    // Превью
    const preview = SW.ui.el('div', { class: 'rainbow-color-preview' });
    preview.style.background = hex;
    wrap.appendChild(preview);

    // Поля
    const fields = SW.ui.el('div', { class: 'rainbow-color-fields' });

    const hexInput = SW.ui.el('input', { type: 'text' });
    const rgbInput = SW.ui.el('input', { type: 'text' });
    const hslInput = SW.ui.el('input', { type: 'text' });

    function syncFromHex() {
      const rgb = C.parseHex(hexInput.value);
      if (!rgb) { hexInput.classList.add('invalid'); return; }
      hexInput.classList.remove('invalid');
      const norm = C.rgbToHex(rgb.r, rgb.g, rgb.b);
      const hsl = C.rgbToHsl(rgb.r, rgb.g, rgb.b);
      rgbInput.value = C.formatRgb(rgb);
      hslInput.value = C.formatHsl(hsl);
      rgbInput.classList.remove('invalid');
      hslInput.classList.remove('invalid');
      preview.style.background = norm;
      item.colors[0] = norm;
      scheduleSave(item);
      renderList();
    }

    function syncFromRgb() {
      const rgb = C.parseRgbString(rgbInput.value);
      if (!rgb) { rgbInput.classList.add('invalid'); return; }
      rgbInput.classList.remove('invalid');
      const hexStr = C.rgbToHex(rgb.r, rgb.g, rgb.b);
      const hsl = C.rgbToHsl(rgb.r, rgb.g, rgb.b);
      hexInput.value = hexStr;
      hslInput.value = C.formatHsl(hsl);
      hexInput.classList.remove('invalid');
      hslInput.classList.remove('invalid');
      preview.style.background = hexStr;
      item.colors[0] = hexStr;
      scheduleSave(item);
      renderList();
    }

    function syncFromHsl() {
      const hsl = C.parseHslString(hslInput.value);
      if (!hsl) { hslInput.classList.add('invalid'); return; }
      hslInput.classList.remove('invalid');
      const rgb = C.hslToRgb(hsl.h, hsl.s, hsl.l);
      const hexStr = C.rgbToHex(rgb.r, rgb.g, rgb.b);
      hexInput.value = hexStr;
      rgbInput.value = C.formatRgb(rgb);
      hexInput.classList.remove('invalid');
      rgbInput.classList.remove('invalid');
      preview.style.background = hexStr;
      item.colors[0] = hexStr;
      scheduleSave(item);
      renderList();
    }

    hexInput.value = hex;
    const rgb0 = C.parseHex(hex) || { r: 0, g: 0, b: 0 };
    rgbInput.value = C.formatRgb(rgb0);
    hslInput.value = C.formatHsl(C.rgbToHsl(rgb0.r, rgb0.g, rgb0.b));

    hexInput.addEventListener('input', syncFromHex);
    rgbInput.addEventListener('input', syncFromRgb);
    hslInput.addEventListener('input', syncFromHsl);

    // Возврат к валидному значению на blur, если поле сейчас невалидно
    hexInput.addEventListener('blur', () => {
      if (hexInput.classList.contains('invalid')) {
        hexInput.value = item.colors[0];
        hexInput.classList.remove('invalid');
      }
    });
    rgbInput.addEventListener('blur', () => {
      if (rgbInput.classList.contains('invalid')) {
        const c = C.parseHex(item.colors[0]);
        rgbInput.value = C.formatRgb(c);
        rgbInput.classList.remove('invalid');
      }
    });
    hslInput.addEventListener('blur', () => {
      if (hslInput.classList.contains('invalid')) {
        hslInput.value = C.formatHsl(C.hexToHsl(item.colors[0]));
        hslInput.classList.remove('invalid');
      }
    });

    const mkField = (label, input) => {
      const f = SW.ui.el('div', { class: 'rainbow-field' });
      f.appendChild(SW.ui.el('label', { text: label }));
      f.appendChild(input);
      return f;
    };
    fields.appendChild(mkField(t('rainbow.hex'), hexInput));
    fields.appendChild(mkField(t('rainbow.rgb'), rgbInput));
    fields.appendChild(mkField(t('rainbow.hsl'), hslInput));
    wrap.appendChild(fields);

    // Кнопка "Случайный цвет"
    const actions = SW.ui.el('div', { class: 'rainbow-color-actions' });
    const rndBtn = SW.ui.el('button', { class: 'btn btn-primary', text: t('rainbow.random_color') });
    rndBtn.addEventListener('click', () => {
      item.colors[0] = C.randomColor();
      scheduleSave(item);
      renderEditor();
      renderList();
    });
    actions.appendChild(rndBtn);
    wrap.appendChild(actions);

    return wrap;
  }

  // ---------- РЕДАКТОР ПАЛИТРЫ ----------
  function renderPaletteEditor(item) {
    const wrap = SW.ui.el('div');

    // Полоса-превью
    if (item.colors.length) {
      const strip = SW.ui.el('div', { class: 'rainbow-palette-strip' });
      item.colors.forEach(col => {
        const d = document.createElement('div');
        d.style.background = col;
        strip.appendChild(d);
      });
      wrap.appendChild(strip);
    } else {
      wrap.appendChild(SW.ui.el('div', {
        class: 'rainbow-palette-empty',
        text: t('rainbow.palette_empty')
      }));
    }

    // Список цветов
    const list = SW.ui.el('div', { class: 'rainbow-palette-list' });
    item.colors.forEach((col, idx) => {
      const row = SW.ui.el('div', { class: 'rainbow-palette-row' });

      const swatch = SW.ui.el('div', { class: 'rainbow-palette-swatch' });
      swatch.style.background = col;

      const hexInput = SW.ui.el('input', {
        class: 'rainbow-palette-hex',
        type: 'text',
        value: col
      });

      hexInput.addEventListener('input', () => {
        const norm = C.normalizeHex(hexInput.value);
        if (!norm) {
          hexInput.classList.add('invalid');
          return;
        }
        hexInput.classList.remove('invalid');
        item.colors[idx] = norm;
        swatch.style.background = norm;
        // обновить полосу-превью
        const strip = wrap.querySelector('.rainbow-palette-strip');
        if (strip && strip.children[idx]) strip.children[idx].style.background = norm;
        scheduleSave(item);
        renderList();
      });
      hexInput.addEventListener('blur', () => {
        if (hexInput.classList.contains('invalid')) {
          hexInput.value = item.colors[idx];
          hexInput.classList.remove('invalid');
        }
      });

      const del = SW.ui.el('button', {
        class: 'btn btn-ghost rainbow-palette-del',
        text: '🗑',
        title: t('common.delete')
      });
      del.addEventListener('click', () => {
        item.colors.splice(idx, 1);
        scheduleSave(item);
        renderEditor();
        renderList();
      });

      row.appendChild(swatch);
      row.appendChild(hexInput);
      row.appendChild(del);
      list.appendChild(row);
    });
    wrap.appendChild(list);

    // Кнопки над списком цветов
    const paletteActions = SW.ui.el('div', { class: 'rainbow-palette-actions' });
    const addColorBtn = SW.ui.el('button', { class: 'btn', text: t('rainbow.add_color') });
    addColorBtn.addEventListener('click', () => {
      item.colors.push(C.randomColor());
      scheduleSave(item);
      renderEditor();
      renderList();
    });
    paletteActions.appendChild(addColorBtn);
    wrap.appendChild(paletteActions);

    // Генератор палитры
    const gen = SW.ui.el('div', { class: 'rainbow-palette-generator' });
    gen.appendChild(SW.ui.el('div', { class: 'rainbow-gen-title', text: t('rainbow.palette_generator') }));

    const genRow = SW.ui.el('div', { class: 'rainbow-gen-row' });

    const baseField = SW.ui.el('div', { class: 'rainbow-gen-field' });
    baseField.appendChild(SW.ui.el('label', { text: t('rainbow.palette_base') }));
    const baseInput = SW.ui.el('input', { type: 'text', value: item.colors[0] || C.randomColor() });
    baseField.appendChild(baseInput);
    genRow.appendChild(baseField);

    const modeField = SW.ui.el('div', { class: 'rainbow-gen-field' });
    modeField.appendChild(SW.ui.el('label', { text: t('rainbow.palette_mode') }));
    const modeSel = SW.ui.el('select');
    PALETTE_MODES.forEach(m => {
      modeSel.appendChild(SW.ui.el('option', { value: m, text: t('rainbow.mode.' + m) }));
    });
    modeField.appendChild(modeSel);
    genRow.appendChild(modeField);

    const genBtn = SW.ui.el('button', { class: 'btn btn-primary', text: t('rainbow.generate') });
    genBtn.addEventListener('click', () => {
      const base = C.normalizeHex(baseInput.value) || C.randomColor();
      item.colors = C.generatePalette(base, modeSel.value);
      scheduleSave(item);
      renderEditor();
      renderList();
    });
    genRow.appendChild(genBtn);

    gen.appendChild(genRow);
    wrap.appendChild(gen);

    return wrap;
  }

  // ---------- AUTOSAVE ----------
  const pending = new Map();

  function scheduleSave(item) {
    item.updatedAt = Date.now();
    const prev = pending.get(item.id);
    if (prev) clearTimeout(prev);
    const timer = setTimeout(async () => {
      pending.delete(item.id);
      await SW.db.put(STORE, item);
      renderList();
      renderFolders();
    }, 400);
    pending.set(item.id, timer);
  }

  // ---------- ACTIONS ----------
  async function createItem() {
    const folderId = (state.activeFolderId === '__all__' || state.activeFolderId === '__nofolder__')
      ? null : state.activeFolderId;

    const now = Date.now();
    const item = {
      id: SW.util.uuid(),
      folderId,
      title: '',
      kind: 'color',
      colors: [C.randomColor()],
      createdAt: now,
      updatedAt: now
    };
    await SW.db.put(STORE, item);
    state.items.push(item);
    state.activeItemId = item.id;
    renderAll();
    setTimeout(() => {
      const inp = document.querySelector('.rainbow-editor-title');
      if (inp) inp.focus();
    }, 0);
  }

  // ---------- папки ----------
  async function createFolder() {
    const input = SW.ui.el('input', {
      class: 'sw-input', type: 'text', placeholder: t('folders.name_placeholder')
    });
    const res = await SW.ui.modal({
      title: t('folders.new'),
      content: input,
      actions: [
        { label: t('common.cancel'), value: null },
        { label: t('common.save'), kind: 'primary', value: 'save' }
      ]
    });
    if (res !== 'save') return;
    const name = input.value.trim();
    if (!name) return;
    const f = await SW.folders.create(TOOL, name);
    state.folders.push(f);
    renderFolders();
  }

  async function renameFolder(folder) {
    const input = SW.ui.el('input', { class: 'sw-input', type: 'text' });
    input.value = folder.name;
    const res = await SW.ui.modal({
      title: t('folders.rename'),
      content: input,
      actions: [
        { label: t('common.cancel'), value: null },
        { label: t('common.save'), kind: 'primary', value: 'save' }
      ]
    });
    if (res !== 'save') return;
    const name = input.value.trim();
    if (!name || name === folder.name) return;
    await SW.folders.rename(folder.id, name);
    state.folders = state.folders.map(f => f.id === folder.id ? Object.assign({}, f, { name }) : f);
    renderAll();
  }

  async function deleteFolder(folder) {
    const ok = await SW.ui.confirm(t('folders.delete_confirm', { name: folder.name }));
    if (!ok) return;
    await SW.folders.remove(folder.id, STORE);
    state.folders = state.folders.filter(f => f.id !== folder.id);
    await load();
    if (state.activeFolderId === folder.id) state.activeFolderId = '__all__';
    renderAll();
  }

  // ---------- EXPORT / IMPORT ----------
  function setupImport() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.rwcsw,.swb,.json';
    input.addEventListener('change', async () => {
      const file = input.files[0];
      if (!file) return;
      try {
        const data = await SW.exporter.readFile(file);

        if (data.scope === 'all') {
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

        } else if (data.scope === 'tool' && data.tool === TOOL) {
          const mode = await SW.ui.modal({
            title: t('import.title'),
            content: t('import.scope_tool'),
            actions: [
              { label: t('common.cancel'), value: null },
              { label: t('common.add_mode'), value: 'merge' },
              { label: t('common.replace_mode'), kind: 'danger', value: 'replace' }
            ]
          });
          if (!mode) return;
          const n = await SW.exporter.applyToolImport(TOOL, data, mode);
          SW.ui.toast(t('import.done', { n }), 'success');

        } else if (data.scope === 'item' && data.tool === TOOL) {
          const item = await SW.exporter.applyItemImport(TOOL, data);
          await load();
          state.activeItemId = item.id;
          renderAll();
          SW.ui.toast(t('import.done_single'), 'success');
          return;

        } else {
          SW.ui.toast(t('import.wrong_file'), 'error');
          return;
        }

        await load();
        renderAll();
      } catch (e) {
        console.error(e);
        SW.ui.toast(t('import.error', { msg: e.message }), 'error');
      }
      input.value = '';
    });
    input.click();
  }

  // ---------- RENDER ALL ----------
  function renderAll() {
    renderFolders();
    renderSort();
    renderList();
    renderEditor();
  }

  // ---------- INIT ----------
  async function init() {
    await load();

    document.getElementById('btn-new').textContent = t('rainbow.new');
    document.getElementById('btn-new').addEventListener('click', createItem);
    document.getElementById('btn-export-tool').addEventListener('click', () => {
      SW.exporter.exportTool(TOOL).catch(e => SW.ui.toast('Ошибка экспорта: ' + e.message, 'error'));
    });
    document.getElementById('btn-import').addEventListener('click', setupImport);

    const searchEl = document.getElementById('search');
    searchEl.placeholder = t('search.placeholder');
    searchEl.addEventListener('input', SW.util.debounce(() => {
      state.searchQuery = searchEl.value;
      renderList();
    }, 150));

    const back = document.querySelector('.tool-back');
    if (back) back.textContent = t('tool.back');
    document.querySelector('.tool-title').textContent = '🎨 ' + t('tool.rainbow.title');

    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();