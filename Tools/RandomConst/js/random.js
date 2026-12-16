(function () {
  const SW = window.SW;
  const t = SW.i18n.t;
  const STORE = 'random';
  const TOOL = 'random';

  const state = {
    items: [],
    folders: [],
    activeFolderId: '__all__',
    searchQuery: '',
    sortBy: 'updated_desc',
    activeItemId: null,
    results: {}   // { [itemId]: { value, isString } } — только в памяти
  };

  // ---------- LOAD (с миграцией) ----------
  async function load() {
    const raw = await SW.db.getAll(STORE);
    let changed = false;
    raw.forEach(it => {
      if (!it.mode) { it.mode = 'range'; changed = true; }
      if (!it.range || typeof it.range !== 'object') {
        it.range = { min: 1, max: 100, integer: true };
        changed = true;
      } else {
        if (it.range.min === undefined) it.range.min = 1;
        if (it.range.max === undefined) it.range.max = 100;
        if (it.range.integer === undefined) it.range.integer = true;
      }
      if (!it.roulette || !Array.isArray(it.roulette.items)) {
        it.roulette = { items: [] };
        changed = true;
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

  function formatNum(v) {
    if (typeof v !== 'number' || !isFinite(v)) return '0';
    const r = Math.round(v * 1e6) / 1e6;
    return String(r);
  }

  function captionOf(item) {
    if (item.mode === 'roulette') {
      return t('random.roulette_caption', { n: (item.roulette.items || []).length });
    }
    const min = formatNum(item.range.min);
    const max = formatNum(item.range.max);
    return item.range.integer
      ? t('random.range_caption_int', { min, max })
      : t('random.range_caption', { min, max });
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
        if (i.mode === 'roulette' && (i.roulette.items || []).some(s => s.toLowerCase().includes(q))) return true;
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
      container.appendChild(SW.ui.el('div', { class: 'sw-empty', text: t('random.empty_list') }));
      return;
    }
    items.forEach(item => {
      const card = SW.ui.el('div', {
        class: 'sw-list-item random-card' + (item.id === state.activeItemId ? ' active' : '')
      });

      const head = SW.ui.el('div', { class: 'random-card-head' });
      head.appendChild(SW.ui.el('span', {
        class: 'random-card-title',
        text: item.title || t('random.untitled')
      }));
      card.appendChild(head);
      card.appendChild(SW.ui.el('div', {
        class: 'random-card-caption',
        text: captionOf(item)
      }));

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
        class: 'random-editor-empty',
        text: t('random.empty_editor')
      }));
      return;
    }

    // Название
    const titleInput = SW.ui.el('input', {
      class: 'random-editor-title',
      type: 'text',
      placeholder: t('random.title_placeholder')
    });
    titleInput.value = item.title || '';
    titleInput.addEventListener('input', () => {
      item.title = titleInput.value;
      scheduleSave(item);
    });

    // Мета: режим, папка
    const meta = SW.ui.el('div', { class: 'random-editor-meta' });

    const modeSel = SW.ui.el('select', { class: 'sw-select' });
    modeSel.appendChild(SW.ui.el('option', { value: 'range', text: t('random.mode.range') }));
    modeSel.appendChild(SW.ui.el('option', { value: 'roulette', text: t('random.mode.roulette') }));
    modeSel.value = item.mode;
    modeSel.addEventListener('change', () => {
      item.mode = modeSel.value;
      scheduleSave(item);
      renderEditor();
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

    meta.appendChild(modeSel);
    meta.appendChild(folderSel);

    // Блок результата
    const resultBox = SW.ui.el('div', { class: 'random-result-box' });
    resultBox.appendChild(SW.ui.el('div', { class: 'random-result-label', text: t('random.last_result') }));
    const resultValue = SW.ui.el('div', { class: 'random-result-value' });
    const last = state.results[item.id];
    if (last) {
      resultValue.textContent = String(last.value);
      if (last.isString) resultValue.classList.add('string');
    } else {
      resultValue.textContent = t('random.result_default');
    }
    resultBox.appendChild(resultValue);

    // Кнопка "Крутить"
    const rollBtn = SW.ui.el('button', { class: 'random-roll-btn', text: '🎲 ' + t('random.roll') });
    rollBtn.addEventListener('click', () => doRoll(item));

    // Параметры в зависимости от режима
    let paramsHost;
    if (item.mode === 'range') {
      paramsHost = renderRangeParams(item);
    } else {
      paramsHost = renderRouletteParams(item);
    }

    // Нижние действия
    const actions = SW.ui.el('div', { class: 'random-editor-actions' });

    const exportBtn = SW.ui.el('button', { class: 'btn btn-ghost', text: '📤 ' + t('common.export') });
    exportBtn.addEventListener('click', () => {
      const folder = item.folderId ? state.folders.find(f => f.id === item.folderId) : null;
      SW.exporter.exportItem(TOOL, item, folder ? folder.name : null);
    });

    const delBtn = SW.ui.el('button', { class: 'btn btn-danger', text: '🗑 ' + t('common.delete') });
    delBtn.addEventListener('click', async () => {
      const ok = await SW.ui.confirm(t('random.delete_confirm', {
        name: item.title || t('random.untitled')
      }));
      if (!ok) return;
      await SW.db.delete(STORE, item.id);
      state.items = state.items.filter(i => i.id !== item.id);
      delete state.results[item.id];
      state.activeItemId = null;
      renderAll();
      SW.ui.toast('Удалено', 'success');
    });

    actions.appendChild(exportBtn);
    actions.appendChild(delBtn);

    container.appendChild(titleInput);
    container.appendChild(meta);
    container.appendChild(resultBox);
    container.appendChild(rollBtn);
    container.appendChild(paramsHost);
    container.appendChild(actions);
  }

  // ---------- Параметры: range ----------
  function renderRangeParams(item) {
    const row = SW.ui.el('div', { class: 'random-range-row' });

    const minField = SW.ui.el('div', { class: 'random-field' });
    minField.appendChild(SW.ui.el('label', { text: t('random.range_min') }));
    const minInput = SW.ui.el('input', { class: 'random-num-input', type: 'number', step: 'any' });
    minInput.value = formatNum(item.range.min);
    minInput.addEventListener('input', () => {
      const v = parseFloat(minInput.value.replace(',', '.'));
      if (isFinite(v)) {
        item.range.min = v;
        scheduleSave(item);
        renderList();
      }
    });
    minField.appendChild(minInput);

    const maxField = SW.ui.el('div', { class: 'random-field' });
    maxField.appendChild(SW.ui.el('label', { text: t('random.range_max') }));
    const maxInput = SW.ui.el('input', { class: 'random-num-input', type: 'number', step: 'any' });
    maxInput.value = formatNum(item.range.max);
    maxInput.addEventListener('input', () => {
      const v = parseFloat(maxInput.value.replace(',', '.'));
      if (isFinite(v)) {
        item.range.max = v;
        scheduleSave(item);
        renderList();
      }
    });
    maxField.appendChild(maxInput);

    const intLabel = SW.ui.el('label', { class: 'random-checkbox' });
    const intCheckbox = SW.ui.el('input', { type: 'checkbox' });
    intCheckbox.checked = !!item.range.integer;
    intCheckbox.addEventListener('change', () => {
      item.range.integer = intCheckbox.checked;
      scheduleSave(item);
      renderList();
    });
    intLabel.appendChild(intCheckbox);
    intLabel.appendChild(document.createTextNode(' ' + t('random.integer')));

    row.appendChild(minField);
    row.appendChild(maxField);
    row.appendChild(intLabel);
    return row;
  }

  // ---------- Параметры: roulette ----------
  function renderRouletteParams(item) {
    const host = SW.ui.el('div', { class: 'random-roulette-host' });
    host.appendChild(SW.ui.el('div', { class: 'random-roulette-title', text: t('random.roulette_items') }));

    const listEl = SW.ui.el('div', { class: 'random-roulette-list' });
    if (!item.roulette.items.length) {
      listEl.appendChild(SW.ui.el('div', { class: 'random-roulette-empty', text: t('random.roulette_empty') }));
    } else {
      item.roulette.items.forEach((val, idx) => {
        const row = SW.ui.el('div', { class: 'random-roulette-row' });
        const inp = SW.ui.el('input', {
          class: 'random-roulette-input',
          type: 'text',
          value: val
        });
        inp.addEventListener('input', () => {
          item.roulette.items[idx] = inp.value;
          scheduleSave(item);
        });
        const del = SW.ui.el('button', {
          class: 'btn btn-ghost random-roulette-del',
          text: '🗑',
          title: t('common.delete')
        });
        del.addEventListener('click', () => {
          item.roulette.items.splice(idx, 1);
          scheduleSave(item);
          renderEditor();
        });
        row.appendChild(inp);
        row.appendChild(del);
        listEl.appendChild(row);
      });
    }
    host.appendChild(listEl);

    // Форма добавления новой строки
    const addRow = SW.ui.el('div', { class: 'random-roulette-add' });
    const addInput = SW.ui.el('input', {
      type: 'text',
      placeholder: t('random.add_item_placeholder')
    });
    const addBtn = SW.ui.el('button', { class: 'btn btn-primary', text: t('random.add_item_btn') });

    function addItem() {
      const v = addInput.value.trim();
      if (!v) return;
      item.roulette.items.push(v);
      scheduleSave(item);
      addInput.value = '';
      addInput.focus();
      renderEditor();
    }

    addBtn.addEventListener('click', addItem);
    addInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); addItem(); }
    });

    addRow.appendChild(addInput);
    addRow.appendChild(addBtn);
    host.appendChild(addRow);

    setTimeout(() => addInput.focus(), 0);

    return host;
  }

  // ---------- Крутить ----------
  function doRoll(item) {
    let result;

    if (item.mode === 'range') {
      const { integer } = item.range;
      let min = item.range.min;
      let max = item.range.max;
      if (!isFinite(min) || !isFinite(max)) {
        SW.ui.toast(t('random.err_not_number'), 'error');
        return;
      }
      if (integer) {
        min = Math.ceil(min);
        max = Math.floor(max);
      }
      if (min > max) {
        SW.ui.toast(t('random.err_range'), 'error');
        return;
      }
      if (integer) {
        result = Math.floor(Math.random() * (max - min + 1)) + min;
      } else {
        result = Math.random() * (max - min) + min;
        result = Math.round(result * 1e6) / 1e6;
      }
    } else {
      const arr = item.roulette.items.filter(s => s.trim() !== '');
      if (!arr.length) {
        SW.ui.toast(t('random.err_empty_roulette'), 'error');
        return;
      }
      result = arr[Math.floor(Math.random() * arr.length)];
    }

    state.results[item.id] = {
      value: result,
      isString: item.mode === 'roulette'
    };

    renderEditor();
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
      mode: 'range',
      range: { min: 1, max: 100, integer: true },
      roulette: { items: [] },
      createdAt: now,
      updatedAt: now
    };
    await SW.db.put(STORE, item);
    state.items.push(item);
    state.activeItemId = item.id;
    renderAll();
    setTimeout(() => {
      const inp = document.querySelector('.random-editor-title');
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
    input.accept = '.rmcsw,.swb,.json';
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

    document.getElementById('btn-new').textContent = t('random.new');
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
    document.querySelector('.tool-title').textContent = '🎲 ' + t('tool.random.title');

    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();