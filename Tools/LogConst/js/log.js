(function () {
  const SW = window.SW;
  const t = SW.i18n.t;
  const STORE = 'logs';
  const TOOL = 'log';

  const LEVELS = ['info', 'warn', 'error'];

  const state = {
    lists: [],
    folders: [],
    activeFolderId: '__all__',
    searchQuery: '',
    sortBy: 'updated_desc',
    activeListId: null
  };

  // ---------- LOAD ----------
  async function load() {
    const raw = await SW.db.getAll(STORE);
    raw.forEach(l => { if (!Array.isArray(l.entries)) l.entries = []; });
    state.lists = raw;
    state.folders = await SW.folders.list(TOOL);
  }

  // ---------- HELPERS ----------
  function getActiveList() {
    if (!state.activeListId) return null;
    return state.lists.find(l => l.id === state.activeListId) || null;
  }

  function pluralEntries(n) {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return 'запись';
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return 'записи';
    return 'записей';
  }

  function entriesLabel(n) {
    return t('log.entries_count', { n, word: pluralEntries(n) });
  }

  // ---------- VIEW: список логов ----------
  function visibleLists() {
    let list = state.lists.slice();

    if (state.activeFolderId === '__nofolder__') {
      list = list.filter(l => !l.folderId);
    } else if (state.activeFolderId !== '__all__') {
      list = list.filter(l => l.folderId === state.activeFolderId);
    }

    const q = state.searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(l => {
        if (l.title && l.title.toLowerCase().includes(q)) return true;
        if (l.entries.some(e => e.text && e.text.toLowerCase().includes(q))) return true;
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
      count: state.lists.filter(l => l.folderId === f.id).length
    }));

    SW.ui.renderFolderBar({
      container,
      folders: foldersWithCount,
      activeFolderId: state.activeFolderId,
      allCount: state.lists.length,
      noFolderCount: state.lists.filter(l => !l.folderId).length,
      onSelect: (id) => {
        state.activeFolderId = id;
        state.activeListId = null;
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
    const lists = visibleLists();
    if (!lists.length) {
      container.appendChild(SW.ui.el('div', { class: 'sw-empty', text: t('log.empty_list') }));
      return;
    }
    lists.forEach(list => {
      const card = SW.ui.el('div', {
        class: 'sw-list-item log-list-card' + (list.id === state.activeListId ? ' active' : '')
      });

      card.appendChild(SW.ui.el('div', {
        class: 'log-list-title',
        text: list.title || t('log.list_untitled')
      }));
      card.appendChild(SW.ui.el('div', {
        class: 'log-list-stats',
        text: entriesLabel(list.entries.length)
      }));

      card.addEventListener('click', () => {
        state.activeListId = list.id;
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

    const list = getActiveList();
    if (!list) {
      container.appendChild(SW.ui.el('div', {
        class: 'log-editor-empty',
        text: t('log.empty_editor')
      }));
      return;
    }

    // Название
    const titleInput = SW.ui.el('input', {
      class: 'log-editor-title',
      type: 'text',
      placeholder: t('log.list_placeholder')
    });
    titleInput.value = list.title || '';
    titleInput.addEventListener('input', () => {
      list.title = titleInput.value;
      scheduleSave(list);
    });

    // Папка
    const meta = SW.ui.el('div', { class: 'log-editor-meta' });
    const folderSel = SW.ui.el('select', { class: 'sw-select' });
    folderSel.appendChild(SW.ui.el('option', { value: '', text: t('folders.nofolder') }));
    state.folders.forEach(f => {
      const opt = SW.ui.el('option', { value: f.id, text: f.name });
      if (list.folderId === f.id) opt.selected = true;
      folderSel.appendChild(opt);
    });
    folderSel.addEventListener('change', () => {
      list.folderId = folderSel.value || null;
      scheduleSave(list);
      renderFolders();
      renderList();
    });
    meta.appendChild(folderSel);

    // Форма быстрого добавления
    const addForm = SW.ui.el('div', { class: 'log-add-form' });
    const addLevel = SW.ui.el('select', { class: 'log-add-level' });
    LEVELS.forEach(lv => {
      addLevel.appendChild(SW.ui.el('option', { value: lv, text: t('log.level.' + lv) }));
    });
    const addInput = SW.ui.el('input', {
      class: 'log-add-input',
      type: 'text',
      placeholder: t('log.entry_placeholder')
    });
    const addBtn = SW.ui.el('button', { class: 'btn btn-primary', text: t('common.add') });
    addForm.appendChild(addLevel);
    addForm.appendChild(addInput);
    addForm.appendChild(addBtn);

    async function submitEntry() {
      const text = addInput.value.trim();
      if (!text) return;
      const now = Date.now();
      list.entries.push({
        id: SW.util.uuid(),
        ts: now,
        level: addLevel.value,
        text
      });
      list.updatedAt = now;
      await SW.db.put(STORE, list);
      addInput.value = '';
      addInput.focus();
      renderEditor();
      renderList();
    }

    addBtn.addEventListener('click', submitEntry);
    addInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); submitEntry(); }
    });

    // Записи (новые сверху)
    const entriesHost = SW.ui.el('div', { class: 'log-entries' });
    renderEntries(entriesHost, list);

    // Действия
    const actions = SW.ui.el('div', { class: 'log-editor-actions' });

    const exportBtn = SW.ui.el('button', { class: 'btn btn-ghost', text: '📤 ' + t('common.export') });
    exportBtn.addEventListener('click', () => {
      const folder = list.folderId ? state.folders.find(f => f.id === list.folderId) : null;
      SW.exporter.exportItem(TOOL, list, folder ? folder.name : null);
    });

    const delBtn = SW.ui.el('button', { class: 'btn btn-danger', text: '🗑 ' + t('common.delete') });
    delBtn.addEventListener('click', async () => {
      const ok = await SW.ui.confirm(t('log.delete_list_confirm', {
        name: list.title || t('log.list_untitled')
      }));
      if (!ok) return;
      await SW.db.delete(STORE, list.id);
      state.lists = state.lists.filter(l => l.id !== list.id);
      state.activeListId = null;
      renderAll();
      SW.ui.toast('Удалено', 'success');
    });

    actions.appendChild(exportBtn);
    actions.appendChild(delBtn);

    container.appendChild(titleInput);
    container.appendChild(meta);
    container.appendChild(addForm);
    container.appendChild(entriesHost);
    container.appendChild(actions);

    setTimeout(() => addInput.focus(), 0);
  }

  // ---------- RENDER: записи ----------
  function renderEntries(host, list) {
    SW.ui.clear(host);

    if (!list.entries.length) {
      host.appendChild(SW.ui.el('div', { class: 'log-entries-empty', text: t('log.empty_entries') }));
      return;
    }

    const sorted = list.entries.slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
    sorted.forEach(entry => host.appendChild(renderEntry(list, entry, host)));
  }

  function renderEntry(list, entry, host) {
    const row = SW.ui.el('div', {
      class: 'log-entry level-' + (entry.level || 'info')
    });

    const head = SW.ui.el('div', { class: 'log-entry-head' });

    const levelSel = SW.ui.el('select', { class: 'log-entry-level' });
    LEVELS.forEach(lv => {
      const opt = SW.ui.el('option', { value: lv, text: t('log.level.' + lv) });
      if (lv === entry.level) opt.selected = true;
      levelSel.appendChild(opt);
    });
    levelSel.addEventListener('change', () => {
      entry.level = levelSel.value;
      row.className = 'log-entry level-' + entry.level;
      list.updatedAt = Date.now();
      scheduleSave(list);
    });

    const tsEl = SW.ui.el('span', {
      class: 'log-entry-ts',
      text: SW.util.formatDate(entry.ts)
    });

    const delBtn = SW.ui.el('button', {
      class: 'btn btn-ghost log-entry-del',
      text: '🗑',
      title: t('common.delete')
    });
    delBtn.addEventListener('click', async () => {
      const ok = await SW.ui.confirm(t('log.delete_entry_confirm'));
      if (!ok) return;
      list.entries = list.entries.filter(e => e.id !== entry.id);
      list.updatedAt = Date.now();
      await SW.db.put(STORE, list);
      renderEditor();
      renderList();
    });

    head.appendChild(levelSel);
    head.appendChild(tsEl);
    head.appendChild(delBtn);

    const textArea = SW.ui.el('textarea', {
      class: 'log-entry-text',
      placeholder: t('log.entry_placeholder'),
      rows: 2
    });
    textArea.value = entry.text || '';
    textArea.addEventListener('input', () => {
      entry.text = textArea.value;
      list.updatedAt = Date.now();
      scheduleSave(list);
    });

    row.appendChild(head);
    row.appendChild(textArea);
    return row;
  }

  // ---------- AUTOSAVE ----------
  const pending = new Map();

  function scheduleSave(list) {
    list.updatedAt = Date.now();
    const prev = pending.get(list.id);
    if (prev) clearTimeout(prev);
    const timer = setTimeout(async () => {
      pending.delete(list.id);
      await SW.db.put(STORE, list);
      renderList();
      renderFolders();
    }, 400);
    pending.set(list.id, timer);
  }

  // ---------- ACTIONS ----------
  async function createList() {
    const folderId = (state.activeFolderId === '__all__' || state.activeFolderId === '__nofolder__')
      ? null : state.activeFolderId;

    const now = Date.now();
    const list = {
      id: SW.util.uuid(),
      folderId,
      title: '',
      entries: [],
      createdAt: now,
      updatedAt: now
    };
    await SW.db.put(STORE, list);
    state.lists.push(list);
    state.activeListId = list.id;
    renderAll();
    setTimeout(() => {
      const inp = document.querySelector('.log-editor-title');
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
    input.accept = '.lcsw,.swb,.json';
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
          state.activeListId = item.id;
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

    document.getElementById('btn-new').textContent = t('log.new');
    document.getElementById('btn-new').addEventListener('click', createList);
    document.getElementById('btn-export-tool').addEventListener('click', () => {
      SW.exporter.exportTool(TOOL).catch(e => SW.ui.toast('Ошибка экспорта: ' + e.message, 'error'));
    });
    document.getElementById('btn-import').addEventListener('click', setupImport);

    const searchEl = document.getElementById('search');
    searchEl.placeholder = t('log.search_placeholder');
    searchEl.addEventListener('input', SW.util.debounce(() => {
      state.searchQuery = searchEl.value;
      renderList();
    }, 150));

    const back = document.querySelector('.tool-back');
    if (back) back.textContent = t('tool.back');
    document.querySelector('.tool-title').textContent = '📋 ' + t('tool.log.title');

    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();