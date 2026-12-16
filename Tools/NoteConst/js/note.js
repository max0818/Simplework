(function () {
  const SW = window.SW;
  const t = SW.i18n.t;
  const STORE = 'notes';
  const TOOL = 'note';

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
    state.items = await SW.db.getAll(STORE);
    state.folders = await SW.folders.list(TOOL);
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
        if (i.title && i.title.toLowerCase().includes(q)) return true;
        if (i.text && i.text.toLowerCase().includes(q)) return true;
        if (i.tags && i.tags.some(tag => tag.toLowerCase().includes(q))) return true;
        return false;
      });
    }

    const cmps = {
      updated_desc: (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0),
      updated_asc:  (a, b) => (a.updatedAt || 0) - (b.updatedAt || 0),
      title_asc:    (a, b) => (a.title || '').localeCompare(b.title || ''),
      title_desc:   (a, b) => (b.title || '').localeCompare(a.title || '')
    };
    const cmp = cmps[state.sortBy] || cmps.updated_desc;

    list.sort((a, b) => {
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      return cmp(a, b);
    });
    return list;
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
      onSelect: (id) => { state.activeFolderId = id; renderList(); renderFolders(); },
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
      container.appendChild(SW.ui.el('div', { class: 'sw-empty', text: t('note.empty_list') }));
      return;
    }
    items.forEach(item => {
      const card = SW.ui.el('div', { class: 'sw-list-item' + (item.id === state.activeItemId ? ' active' : '') });
      const head = SW.ui.el('div', { class: 'note-item-head' });
      if (item.pinned) head.appendChild(SW.ui.el('span', { class: 'note-item-pin', text: '📌' }));
      head.appendChild(SW.ui.el('span', { class: 'note-item-title', text: item.title || '(без названия)' }));
      card.appendChild(head);
      if (item.text) card.appendChild(SW.ui.el('div', { class: 'note-item-preview', text: item.text }));
      if (item.tags && item.tags.length) {
        const tags = SW.ui.el('div', { class: 'note-item-tags' });
        item.tags.forEach(tag => tags.appendChild(SW.ui.el('span', { class: 'note-tag', text: tag })));
        card.appendChild(tags);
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

    const item = state.activeItemId ? state.items.find(i => i.id === state.activeItemId) : null;
    if (!item) {
      container.appendChild(SW.ui.el('div', { class: 'note-editor-empty', text: t('note.empty_editor') }));
      return;
    }

    // Title
    const titleInput = SW.ui.el('input', {
      class: 'note-editor-title', type: 'text', placeholder: t('note.title_placeholder')
    });
    titleInput.value = item.title || '';
    titleInput.addEventListener('input', () => { item.title = titleInput.value; scheduleSave(item); });

    // Meta
    const meta = SW.ui.el('div', { class: 'note-editor-meta' });

    const pinBtn = SW.ui.el('button', {
      class: 'btn btn-ghost',
      text: item.pinned ? '📌 ' + t('note.unpin') : '📍 ' + t('note.pin')
    });
    pinBtn.addEventListener('click', () => {
      item.pinned = !item.pinned;
      scheduleSave(item);
      renderList();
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

    const tagsInput = SW.ui.el('input', {
      class: 'sw-input tags-input', type: 'text', placeholder: t('note.tags_placeholder')
    });
    tagsInput.value = (item.tags || []).join(', ');
    tagsInput.addEventListener('input', () => {
      item.tags = tagsInput.value.split(',').map(s => s.trim()).filter(Boolean);
      scheduleSave(item);
    });

    meta.appendChild(pinBtn);
    meta.appendChild(folderSel);
    meta.appendChild(tagsInput);

    // Text
    const textArea = SW.ui.el('textarea', { class: 'note-editor-text', placeholder: t('note.text_placeholder') });
    textArea.value = item.text || '';
    textArea.addEventListener('input', () => { item.text = textArea.value; scheduleSave(item); });

    // Actions
    const actions = SW.ui.el('div', { class: 'note-editor-actions' });

    const exportBtn = SW.ui.el('button', { class: 'btn btn-ghost', text: '📤 ' + t('common.export') });
    exportBtn.addEventListener('click', () => {
      const folder = item.folderId ? state.folders.find(f => f.id === item.folderId) : null;
      SW.exporter.exportItem(TOOL, item, folder ? folder.name : null);
    });

    const delBtn = SW.ui.el('button', { class: 'btn btn-danger', text: t('common.delete') });
    delBtn.addEventListener('click', async () => {
      const ok = await SW.ui.confirm(t('note.delete_confirm'));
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
    container.appendChild(textArea);
    container.appendChild(actions);
  }

  // ---------- AUTOSAVE ----------
  const persist = SW.util.debounce(async (item) => {
    item.updatedAt = Date.now();
    await SW.db.put(STORE, item);
    renderList();
    renderFolders();
  }, 400);

  function scheduleSave(item) { persist(item); }

  // ---------- ACTIONS ----------
  async function createItem() {
    const folderId = (state.activeFolderId === '__all__' || state.activeFolderId === '__nofolder__')
      ? null : state.activeFolderId;
    const now = Date.now();
    const item = {
      id: SW.util.uuid(),
      folderId,
      title: '',
      text: '',
      tags: [],
      pinned: false,
      createdAt: now,
      updatedAt: now
    };
    await SW.db.put(STORE, item);
    state.items.push(item);
    state.activeItemId = item.id;
    renderAll();
    setTimeout(() => {
      const inp = document.querySelector('.note-editor-title');
      if (inp) inp.focus();
    }, 0);
  }

  async function createFolder() {
    const input = SW.ui.el('input', { class: 'sw-input', type: 'text', placeholder: t('folders.name_placeholder') });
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
    state.items = await SW.db.getAll(STORE);
    if (state.activeFolderId === folder.id) state.activeFolderId = '__all__';
    renderAll();
  }

  // ---------- EXPORT / IMPORT ----------
  function setupImport() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.ncsw,.swb,.json';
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

    // Локализация статических частей шапки
    const back = document.querySelector('.tool-back');
    if (back) back.textContent = t('tool.back');
    document.querySelector('.tool-title').textContent = '📝 ' + t('tool.note.title');

    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();