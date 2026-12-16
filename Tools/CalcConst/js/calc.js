(function () {
  const SW = window.SW;
  const t = SW.i18n.t;
  const STORE = 'calc';
  const TOOL = 'calc';
  const P = SW.calcParser;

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
      if (!Array.isArray(it.blocks)) { it.blocks = []; changed = true; }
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
    if (typeof v !== 'number' || !isFinite(v)) return '—';
    const r = Math.round(v * 1e10) / 1e10;
    return String(r);
  }

  function pluralBlocks(n) {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return 'блок';
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return 'блока';
    return 'блоков';
  }

  function blocksLabel(n) {
    return t('calc.blocks_count', { n, word: pluralBlocks(n) });
  }

  // ---------- ВЫЧИСЛЕНИЕ ПРОГРАММЫ ----------
  function evaluateProgram(item) {
    const env = {};
    const results = new Map();

    for (const block of item.blocks) {
      if (block.type === 'assign') {
        const expr = (block.expr || '').trim();
        const name = (block.name || '').trim();
        if (!expr && !name) {
          results.set(block.id, {});
          continue;
        }
        try {
          if (!P.isValidName(name)) throw new Error('Некорректное имя переменной');
          if (!expr) throw new Error('Пустое выражение');
          const v = P.evalExpr(expr, env);
          env[name] = v;
          results.set(block.id, { value: v });
        } catch (e) {
          results.set(block.id, { error: e.message });
        }
      } else if (block.type === 'show') {
        const expr = (block.expr || '').trim();
        if (!expr) {
          results.set(block.id, {});
          continue;
        }
        try {
          const v = P.evalExpr(expr, env);
          results.set(block.id, { value: v });
        } catch (e) {
          results.set(block.id, { error: e.message });
        }
      }
    }
    return results;
  }

  function recalculateAndUpdateUI(item) {
    const results = evaluateProgram(item);
    document.querySelectorAll('.calc-block-result').forEach(el => {
      const blockId = el.dataset.blockId;
      const r = results.get(blockId);
      if (!r || (r.value === undefined && !r.error)) {
        el.textContent = '';
        el.classList.remove('error');
        return;
      }
      if (r.error) {
        el.textContent = '⚠ ' + r.error;
        el.classList.add('error');
      } else {
        el.textContent = '= ' + formatNum(r.value);
        el.classList.remove('error');
      }
    });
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
        if ((i.blocks || []).some(b =>
          (b.expr && b.expr.toLowerCase().includes(q)) ||
          (b.name && b.name.toLowerCase().includes(q))
        )) return true;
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
      container.appendChild(SW.ui.el('div', { class: 'sw-empty', text: t('calc.empty_list') }));
      return;
    }
    items.forEach(item => {
      const card = SW.ui.el('div', {
        class: 'sw-list-item calc-card' + (item.id === state.activeItemId ? ' active' : '')
      });
      card.appendChild(SW.ui.el('div', {
        class: 'calc-card-title',
        text: item.title || t('calc.untitled')
      }));
      card.appendChild(SW.ui.el('div', {
        class: 'calc-card-caption',
        text: blocksLabel(item.blocks.length)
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
        class: 'calc-editor-empty',
        text: t('calc.empty_editor')
      }));
      return;
    }

    // Название
    const titleInput = SW.ui.el('input', {
      class: 'calc-editor-title',
      type: 'text',
      placeholder: t('calc.title_placeholder')
    });
    titleInput.value = item.title || '';
    titleInput.addEventListener('input', () => {
      item.title = titleInput.value;
      scheduleSave(item);
    });

    // Папка
    const meta = SW.ui.el('div', { class: 'calc-editor-meta' });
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
    meta.appendChild(folderSel);

    // Блоки
    const blocksHost = SW.ui.el('div', { class: 'calc-blocks' });
    if (!item.blocks.length) {
      blocksHost.appendChild(SW.ui.el('div', {
        class: 'calc-blocks-empty',
        text: t('calc.no_blocks')
      }));
    } else {
      item.blocks.forEach((block, idx) => {
        blocksHost.appendChild(renderBlock(item, block, idx));
      });
    }

    // Кнопки добавления
    const addBtns = SW.ui.el('div', { class: 'calc-add-buttons' });

    const addAssignBtn = SW.ui.el('button', {
      class: 'btn btn-primary',
      text: t('calc.add_assign')
    });
    addAssignBtn.addEventListener('click', () => addBlock(item, 'assign'));

    const addShowBtn = SW.ui.el('button', {
      class: 'btn',
      text: t('calc.add_show')
    });
    addShowBtn.addEventListener('click', () => addBlock(item, 'show'));

    addBtns.appendChild(addAssignBtn);
    addBtns.appendChild(addShowBtn);

    // Нижние действия
    const actions = SW.ui.el('div', { class: 'calc-editor-actions' });

    const exportBtn = SW.ui.el('button', { class: 'btn btn-ghost', text: '📤 ' + t('common.export') });
    exportBtn.addEventListener('click', () => {
      const folder = item.folderId ? state.folders.find(f => f.id === item.folderId) : null;
      SW.exporter.exportItem(TOOL, item, folder ? folder.name : null);
    });

    const delBtn = SW.ui.el('button', { class: 'btn btn-danger', text: '🗑 ' + t('common.delete') });
    delBtn.addEventListener('click', async () => {
      const ok = await SW.ui.confirm(t('calc.delete_confirm', {
        name: item.title || t('calc.untitled')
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
    container.appendChild(blocksHost);
    container.appendChild(addBtns);
    container.appendChild(actions);

    // Первый пересчёт
    recalculateAndUpdateUI(item);
  }

  // ---------- RENDER: блок ----------
  function renderBlock(item, block, index) {
    const row = SW.ui.el('div', { class: 'calc-block' });

    const typeSel = SW.ui.el('select', { class: 'calc-block-type' });
    typeSel.appendChild(SW.ui.el('option', { value: 'assign', text: t('calc.block.assign') }));
    typeSel.appendChild(SW.ui.el('option', { value: 'show', text: t('calc.block.show') }));
    typeSel.value = block.type;
    typeSel.addEventListener('change', () => {
      block.type = typeSel.value;
      scheduleSave(item);
      renderEditor();
    });

    const fields = SW.ui.el('div', { class: 'calc-block-fields' });

    if (block.type === 'assign') {
      const nameInput = SW.ui.el('input', {
        class: 'calc-block-name',
        type: 'text',
        placeholder: t('calc.block.name_placeholder')
      });
      nameInput.value = block.name || '';
      nameInput.addEventListener('input', () => {
        block.name = nameInput.value;
        recalculateAndUpdateUI(item);
        scheduleSave(item);
      });
      fields.appendChild(nameInput);
      fields.appendChild(SW.ui.el('span', { class: 'calc-block-eq', text: '=' }));
    }

    const exprInput = SW.ui.el('input', {
      class: 'calc-block-expr',
      type: 'text',
      placeholder: t('calc.block.expr_placeholder')
    });
    exprInput.value = block.expr || '';
    exprInput.addEventListener('input', () => {
      block.expr = exprInput.value;
      recalculateAndUpdateUI(item);
      scheduleSave(item);
    });
    fields.appendChild(exprInput);

    // Кнопки ↑ ↓ 🗑
    const upBtn = SW.ui.el('button', {
      class: 'btn btn-ghost calc-block-btn',
      text: '↑',
      title: 'Вверх',
      disabled: index === 0
    });
    const downBtn = SW.ui.el('button', {
      class: 'btn btn-ghost calc-block-btn',
      text: '↓',
      title: 'Вниз',
      disabled: index === item.blocks.length - 1
    });
    const delBtn = SW.ui.el('button', {
      class: 'btn btn-ghost calc-block-btn',
      text: '🗑',
      title: 'Удалить'
    });

    upBtn.addEventListener('click', () => moveBlock(item, index, -1));
    downBtn.addEventListener('click', () => moveBlock(item, index, 1));
    delBtn.addEventListener('click', () => {
      item.blocks.splice(index, 1);
      scheduleSave(item);
      renderEditor();
    });

    // Результат (пустой изначально, заполнится в recalculateAndUpdateUI)
    const result = SW.ui.el('div', {
      class: 'calc-block-result',
      dataset: { blockId: block.id }
    });

    row.appendChild(typeSel);
    row.appendChild(fields);
    row.appendChild(upBtn);
    row.appendChild(downBtn);
    row.appendChild(delBtn);
    row.appendChild(result);
    return row;
  }

  // ---------- ДЕЙСТВИЯ С БЛОКАМИ ----------
  function addBlock(item, type) {
    const block = {
      id: SW.util.uuid(),
      type,
      expr: ''
    };
    if (type === 'assign') block.name = '';
    item.blocks.push(block);
    scheduleSave(item);
    renderEditor();
    setTimeout(() => {
      // Фокус в последний input блока (name для assign, expr для show)
      const rows = document.querySelectorAll('.calc-block');
      if (!rows.length) return;
      const lastRow = rows[rows.length - 1];
      const target = lastRow.querySelector(
        type === 'assign' ? '.calc-block-name' : '.calc-block-expr'
      );
      if (target) target.focus();
    }, 0);
  }

  function moveBlock(item, index, dir) {
    const j = index + dir;
    if (j < 0 || j >= item.blocks.length) return;
    const tmp = item.blocks[index];
    item.blocks[index] = item.blocks[j];
    item.blocks[j] = tmp;
    scheduleSave(item);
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
      blocks: [],
      createdAt: now,
      updatedAt: now
    };
    await SW.db.put(STORE, item);
    state.items.push(item);
    state.activeItemId = item.id;
    renderAll();
    setTimeout(() => {
      const inp = document.querySelector('.calc-editor-title');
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
    input.accept = '.cccsw,.swb,.json';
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

    document.getElementById('btn-new').textContent = t('calc.new');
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
    document.querySelector('.tool-title').textContent = '🧮 ' + t('tool.calc.title');

    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();