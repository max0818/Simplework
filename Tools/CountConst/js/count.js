(function () {
  const SW = window.SW;
  const t = SW.i18n.t;
  const STORE = 'counters';
  const TOOL = 'count';

  const state = {
    items: [],
    folders: [],
    activeFolderId: '__all__',
    searchQuery: '',
    sortBy: 'updated_desc',
    activeItemId: null
  };

  // ---------- LOAD (с миграцией) ----------
  async function load() {
    const raw = await SW.db.getAll(STORE);
    let changed = false;
    raw.forEach(it => {
      if (it.value === undefined) { it.value = 0; changed = true; }
      if (!it.mode) { it.mode = 'standard'; changed = true; }
      if (it.step === undefined) { it.step = it.mode === 'multiplier' ? 2 : 1; changed = true; }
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

  function formatValue(v) {
    if (typeof v !== 'number' || !isFinite(v)) return '0';
    // Аккуратно с плавающей точкой
    const rounded = Math.round(v * 1e10) / 1e10;
    return String(rounded);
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
      list = list.filter(i => (i.title || '').toLowerCase().includes(q));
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
      container.appendChild(SW.ui.el('div', { class: 'sw-empty', text: t('count.empty_list') }));
      return;
    }
    items.forEach(item => {
      const card = SW.ui.el('div', {
        class: 'sw-list-item count-card' + (item.id === state.activeItemId ? ' active' : '')
      });

      const head = SW.ui.el('div', { class: 'count-card-head' });
      head.appendChild(SW.ui.el('span', {
        class: 'count-card-title',
        text: item.title || t('count.untitled')
      }));
      head.appendChild(SW.ui.el('span', {
        class: 'count-card-value',
        text: formatValue(item.value)
      }));
      card.appendChild(head);

      const modeLabel = item.mode === 'multiplier'
        ? '×/÷ ' + formatValue(item.step)
        : '+/− ' + formatValue(item.step);
      card.appendChild(SW.ui.el('div', { class: 'count-card-mode', text: modeLabel }));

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
        class: 'count-editor-empty',
        text: t('count.empty_editor')
      }));
      return;
    }

    // Название
    const titleInput = SW.ui.el('input', {
      class: 'count-editor-title',
      type: 'text',
      placeholder: t('count.title_placeholder')
    });
    titleInput.value = item.title || '';
    titleInput.addEventListener('input', () => {
      item.title = titleInput.value;
      scheduleSave(item);
    });

    // Мета: режим, шаг, папка
    const meta = SW.ui.el('div', { class: 'count-editor-meta' });

    const modeSel = SW.ui.el('select', { class: 'sw-select' });
    modeSel.appendChild(SW.ui.el('option', { value: 'standard', text: t('count.mode.standard') }));
    modeSel.appendChild(SW.ui.el('option', { value: 'multiplier', text: t('count.mode.multiplier') }));
    modeSel.value = item.mode;
    modeSel.addEventListener('change', () => {
      item.mode = modeSel.value;
      // Автоподстановка разумного значения шага при смене режима,
      // если поле шага выглядит как дефолт старого режима
      if (item.mode === 'multiplier' && item.step === 1) item.step = 2;
      if (item.mode === 'standard' && item.step === 2) item.step = 1;
      scheduleSave(item);
      renderEditor();
    });

    const stepLabel = SW.ui.el('label', {
      text: item.mode === 'multiplier' ? t('count.step_multiplier') : t('count.step_standard')
    });
    const stepInput = SW.ui.el('input', {
      class: 'count-step-input',
      type: 'number',
      step: 'any'
    });
    stepInput.value = formatValue(item.step);
    stepInput.addEventListener('input', () => {
      const v = parseFloat(stepInput.value.replace(',', '.'));
      if (isFinite(v)) {
        item.step = v;
        scheduleSave(item);
        renderList();
      }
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
    meta.appendChild(stepLabel);
    meta.appendChild(stepInput);
    meta.appendChild(folderSel);

    // Большое значение (клик → инлайн-редактирование)
    const valueBox = SW.ui.el('div', { class: 'count-value-box' });
    const valueDisplay = SW.ui.el('div', {
      class: 'count-value-display',
      text: formatValue(item.value),
      title: 'Нажмите, чтобы изменить значение'
    });
    valueDisplay.style.cursor = 'pointer';
    valueDisplay.addEventListener('click', () => startValueEdit(item, valueBox));

    const valueHint = SW.ui.el('div', {
      class: 'count-value-hint',
      text: 'Клик по числу — ручной ввод'
    });
    valueBox.appendChild(valueDisplay);
    valueBox.appendChild(valueHint);

    // Кнопки действий
    const controls = SW.ui.el('div', { class: 'count-controls' });

    const btnA = SW.ui.el('button', { class: 'count-btn apply' });
    const btnB = SW.ui.el('button', { class: 'count-btn apply negative' });

    if (item.mode === 'standard') {
      // + step | − step
      btnA.innerHTML = '+ ' + formatValue(item.step) +
        '<span class="count-btn-label">прибавить</span>';
      btnB.innerHTML = '− ' + formatValue(item.step) +
        '<span class="count-btn-label">вычесть</span>';

      btnA.addEventListener('click', () => applyOp(item, (v) => v + item.step));
      btnB.addEventListener('click', () => applyOp(item, (v) => v - item.step));
    } else {
      // × step | ÷ step
      btnA.innerHTML = '× ' + formatValue(item.step) +
        '<span class="count-btn-label">умножить</span>';
      btnB.innerHTML = '÷ ' + formatValue(item.step) +
        '<span class="count-btn-label">разделить</span>';

      btnA.addEventListener('click', () => applyOp(item, (v) => v * item.step));
      btnB.addEventListener('click', () => {
        if (item.step === 0) {
          SW.ui.toast(t('count.err_div_zero'), 'error');
          return;
        }
        applyOp(item, (v) => v / item.step);
      });
    }

    controls.appendChild(btnA);
    controls.appendChild(btnB);

    // Нижние действия
    const actions = SW.ui.el('div', { class: 'count-editor-actions' });

    const resetBtn = SW.ui.el('button', {
      class: 'btn btn-ghost count-reset',
      text: '↺ ' + t('count.reset')
    });
    resetBtn.addEventListener('click', () => {
      item.value = 0;
      scheduleSave(item);
      renderEditor();
      renderList();
    });

    const exportBtn = SW.ui.el('button', { class: 'btn btn-ghost', text: '📤 ' + t('common.export') });
    exportBtn.addEventListener('click', () => {
      const folder = item.folderId ? state.folders.find(f => f.id === item.folderId) : null;
      SW.exporter.exportItem(TOOL, item, folder ? folder.name : null);
    });

    const delBtn = SW.ui.el('button', { class: 'btn btn-danger', text: '🗑 ' + t('common.delete') });
    delBtn.addEventListener('click', async () => {
      const ok = await SW.ui.confirm(t('count.delete_confirm', {
        name: item.title || t('count.untitled')
      }));
      if (!ok) return;
      await SW.db.delete(STORE, item.id);
      state.items = state.items.filter(i => i.id !== item.id);
      state.activeItemId = null;
      renderAll();
      SW.ui.toast('Удалено', 'success');
    });

    actions.appendChild(resetBtn);
    actions.appendChild(exportBtn);
    actions.appendChild(delBtn);

    container.appendChild(titleInput);
    container.appendChild(meta);
    container.appendChild(valueBox);
    container.appendChild(controls);
    container.appendChild(actions);
  }

  // ---------- Инлайн-редактирование значения ----------
  function startValueEdit(item, valueBox) {
    SW.ui.clear(valueBox);
    const input = SW.ui.el('input', {
      class: 'count-value-edit',
      type: 'text',
      value: formatValue(item.value)
    });
    const hint = SW.ui.el('div', {
      class: 'count-value-hint',
      text: 'Enter — сохранить, Esc — отмена'
    });

    function commit() {
      const raw = input.value.trim().replace(',', '.');
      const v = parseFloat(raw);
      if (!isFinite(v)) {
        SW.ui.toast(t('count.err_not_number'), 'error');
        input.focus();
        return;
      }
      item.value = v;
      scheduleSave(item);
      renderEditor();
      renderList();
    }

    function cancel() {
      renderEditor();
    }

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); commit(); }
      else if (e.key === 'Escape') { e.preventDefault(); cancel(); }
    });
    input.addEventListener('blur', () => {
      // При потере фокуса — тоже сохраняем (как Enter)
      commit();
    });

    valueBox.appendChild(input);
    valueBox.appendChild(hint);
    setTimeout(() => { input.focus(); input.select(); }, 0);
  }

  // ---------- Арифметика ----------
  function applyOp(item, fn) {
    const next = fn(item.value || 0);
    if (!isFinite(next)) {
      SW.ui.toast(t('count.err_not_number'), 'error');
      return;
    }
    // округление, чтобы 0.1 + 0.2 не превращалось в 0.30000000000000004
    item.value = Math.round(next * 1e10) / 1e10;
    item.updatedAt = Date.now();
    SW.db.put(STORE, item).then(() => {
      renderEditor();
      renderList();
    });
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
      value: 0,
      mode: 'standard',
      step: 1,
      createdAt: now,
      updatedAt: now
    };
    await SW.db.put(STORE, item);
    state.items.push(item);
    state.activeItemId = item.id;
    renderAll();
    setTimeout(() => {
      const inp = document.querySelector('.count-editor-title');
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
    input.accept = '.ctcsw,.swb,.json';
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

    document.getElementById('btn-new').textContent = t('count.new');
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
    document.querySelector('.tool-title').textContent = '🔢 ' + t('tool.count.title');

    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();