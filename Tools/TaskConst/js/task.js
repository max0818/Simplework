(function () {
  const SW = window.SW;
  const t = SW.i18n.t;
  const STORE = 'tasks';
  const TOOL = 'task';

  const FAV_ID = '__fav__';

  const state = {
    lists: [],
    folders: [],
    activeFolderId: '__all__',
    searchQuery: '',
    sortBy: 'updated_desc',
    activeListId: null
  };

  // ---------- LOAD (с миграцией старого формата) ----------
  async function load() {
    const raw = await SW.db.getAll(STORE);
    const migrated = [];
    let changed = false;

    for (const item of raw) {
      if (item.status && !item.tasks) {
        // Старый формат (плоская задача) → список из одной задачи
        changed = true;
        const now = Date.now();
        migrated.push({
          id: item.id,
          folderId: item.folderId || null,
          title: item.title || t('task.list_untitled'),
          tasks: [{
            id: SW.util.uuid(),
            title: item.title || '',
            note: item.note || '',
            status: item.status,
            pinned: !!item.pinned,
            createdAt: item.createdAt || now,
            updatedAt: item.updatedAt || now
          }],
          createdAt: item.createdAt || now,
          updatedAt: item.updatedAt || now
        });
      } else {
        if (!Array.isArray(item.tasks)) { item.tasks = []; changed = true; }
        migrated.push(item);
      }
    }

    if (changed) await SW.db.bulkPut(STORE, migrated);

    state.lists = migrated;
    state.folders = await SW.folders.list(TOOL);
  }

  // ---------- HELPERS ----------
  function getActiveList() {
    if (!state.activeListId) return null;
    return state.lists.find(l => l.id === state.activeListId) || null;
  }

  function statsOf(list) {
    const total = list.tasks.length;
    const done = list.tasks.filter(x => x.status === 'done').length;
    const fav = list.tasks.filter(x => x.pinned).length;
    return { total, done, fav };
  }

  function allFavTasks() {
    const out = [];
    for (const list of state.lists) {
      for (const task of list.tasks) {
        if (task.pinned) out.push({ task, list });
      }
    }
    return out;
  }

  function pluralTasks(n) {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return 'задача';
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return 'задачи';
    return 'задач';
  }

  // ---------- VIEW: списки задач ----------
  function visibleLists() {
    let list = state.lists.slice();

    if (state.activeFolderId === '__nofolder__') {
      list = list.filter(l => !l.folderId);
    } else if (state.activeFolderId !== '__all__' && state.activeFolderId !== FAV_ID) {
      list = list.filter(l => l.folderId === state.activeFolderId);
    }

    const q = state.searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(l => {
        if (l.title && l.title.toLowerCase().includes(q)) return true;
        if (l.tasks.some(task =>
          (task.title && task.title.toLowerCase().includes(q)) ||
          (task.note && task.note.toLowerCase().includes(q))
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

  // ---------- VIEW: избранные задачи ----------
  function visibleFavTasks() {
    let list = allFavTasks();

    const q = state.searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(({ task }) => {
        if (task.title && task.title.toLowerCase().includes(q)) return true;
        if (task.note && task.note.toLowerCase().includes(q)) return true;
        return false;
      });
    }

    const cmps = {
      updated_desc: (a, b) => (b.task.updatedAt || 0) - (a.task.updatedAt || 0),
      updated_asc:  (a, b) => (a.task.updatedAt || 0) - (b.task.updatedAt || 0),
      title_asc:    (a, b) => (a.task.title || '').localeCompare(b.task.title || ''),
      title_desc:   (a, b) => (b.task.title || '').localeCompare(a.task.title || '')
    };
    return list.sort(cmps[state.sortBy] || cmps.updated_desc);
  }

  // ---------- RENDER: папки ----------
  function renderFolders() {
    const container = document.getElementById('folders-bar');
    const favCount = allFavTasks().length;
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
      virtualChips: [
        { id: FAV_ID, label: t('task.fav_folder'), count: favCount }
      ],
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

    if (state.activeFolderId === FAV_ID) {
      renderFavList(container);
    } else {
      renderListsList(container);
    }
  }

  function renderListsList(container) {
    const lists = visibleLists();
    if (!lists.length) {
      container.appendChild(SW.ui.el('div', { class: 'sw-empty', text: t('task.empty_list') }));
      return;
    }
    lists.forEach(list => {
      const st = statsOf(list);
      const card = SW.ui.el('div', {
        class: 'sw-list-item task-list-card' + (list.id === state.activeListId ? ' active' : '')
      });

      const head = SW.ui.el('div', { class: 'task-list-head' });
      if (st.fav > 0) head.appendChild(SW.ui.el('span', { class: 'task-list-fav', text: '⭐' + st.fav }));
      head.appendChild(SW.ui.el('span', {
        class: 'task-list-title',
        text: list.title || t('task.list_untitled')
      }));
      card.appendChild(head);

      card.appendChild(SW.ui.el('div', {
        class: 'task-list-stats',
        text: st.total + ' ' + pluralTasks(st.total) + ' · ' + st.done + ' ' + t('task.status.done').toLowerCase()
      }));

      card.addEventListener('click', () => {
        state.activeListId = list.id;
        renderList();
        renderEditor();
      });
      container.appendChild(card);
    });
  }

  function renderFavList(container) {
    const favs = visibleFavTasks();
    if (!favs.length) {
      container.appendChild(SW.ui.el('div', { class: 'sw-empty', text: t('task.fav_empty') }));
      return;
    }
    favs.forEach(({ task, list }) => {
      const done = task.status === 'done';
      const card = SW.ui.el('div', { class: 'sw-list-item task-fav-card' });

      const head = SW.ui.el('div', { class: 'task-fav-head' });
      head.appendChild(SW.ui.el('span', {
        class: 'task-fav-title' + (done ? ' done' : ''),
        text: task.title || t('task.task_untitled')
      }));
      card.appendChild(head);

      if (task.note) {
        card.appendChild(SW.ui.el('div', { class: 'task-fav-note', text: task.note }));
      }
      card.appendChild(SW.ui.el('div', {
        class: 'task-fav-source',
        text: '📋 ' + (list.title || t('task.list_untitled'))
      }));

      card.addEventListener('click', () => {
        state.activeListId = list.id;
        state.activeFolderId = '__all__';
        renderAll();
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

    if (state.activeFolderId === FAV_ID) {
      container.appendChild(SW.ui.el('div', {
        class: 'task-editor-empty',
        text: t('task.fav_hint')
      }));
      return;
    }

    const list = getActiveList();
    if (!list) {
      container.appendChild(SW.ui.el('div', {
        class: 'task-editor-empty',
        text: t('task.empty_editor')
      }));
      return;
    }

    // Название списка
    const titleInput = SW.ui.el('input', {
      class: 'task-editor-title',
      type: 'text',
      placeholder: t('task.list_placeholder')
    });
    titleInput.value = list.title || '';
    titleInput.addEventListener('input', () => {
      list.title = titleInput.value;
      scheduleSaveList(list);
    });

    // Папка
    const meta = SW.ui.el('div', { class: 'task-editor-meta' });
    const folderSel = SW.ui.el('select', { class: 'sw-select' });
    folderSel.appendChild(SW.ui.el('option', { value: '', text: t('folders.nofolder') }));
    state.folders.forEach(f => {
      const opt = SW.ui.el('option', { value: f.id, text: f.name });
      if (list.folderId === f.id) opt.selected = true;
      folderSel.appendChild(opt);
    });
    folderSel.addEventListener('change', () => {
      list.folderId = folderSel.value || null;
      scheduleSaveList(list);
      renderFolders();
      renderList();
    });
    meta.appendChild(folderSel);

    // Задачи внутри
    const tasksHost = SW.ui.el('div', { class: 'task-tasks-host' });
    renderTasksInList(tasksHost, list);

    // Кнопка добавить задачу
    const addTaskBtn = SW.ui.el('button', { class: 'btn btn-primary', text: t('task.add_task') });
    addTaskBtn.addEventListener('click', () => addTaskToList(list));

    // Экспорт/удалить список
    const actions = SW.ui.el('div', { class: 'task-editor-actions' });

    const exportBtn = SW.ui.el('button', { class: 'btn btn-ghost', text: '📤 ' + t('common.export') });
    exportBtn.addEventListener('click', () => {
      const folder = list.folderId ? state.folders.find(f => f.id === list.folderId) : null;
      SW.exporter.exportItem(TOOL, list, folder ? folder.name : null);
    });

    const delBtn = SW.ui.el('button', { class: 'btn btn-danger', text: '🗑 ' + t('common.delete') });
    delBtn.addEventListener('click', async () => {
      const ok = await SW.ui.confirm(t('task.delete_list_confirm', {
        name: list.title || t('task.list_untitled')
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
    container.appendChild(tasksHost);
    container.appendChild(addTaskBtn);
    container.appendChild(actions);
  }

  // ---------- RENDER: задачи внутри редактора ----------
  function renderTasksInList(host, list) {
    SW.ui.clear(host);

    if (!list.tasks.length) {
      host.appendChild(SW.ui.el('div', { class: 'task-tasks-empty', text: t('task.empty_tasks') }));
      return;
    }

    const sorted = list.tasks.slice().sort((a, b) => {
      if (a.status !== b.status) return a.status === 'doing' ? -1 : 1;
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

    sorted.forEach(task => host.appendChild(renderTaskRow(list, task, host)));
  }

  function renderTaskRow(list, task, host) {
    const row = SW.ui.el('div', {
      class: 'task-row' + (task.status === 'done' ? ' done' : '')
    });

    const line = SW.ui.el('div', { class: 'task-row-line' });

    // Чекбокс
    const cb = SW.ui.el('button', {
      class: 'task-checkbox',
      title: t('task.status.' + task.status),
      text: task.status === 'done' ? '✓' : ''
    });
    cb.addEventListener('click', () => {
      task.status = task.status === 'done' ? 'doing' : 'done';
      task.updatedAt = Date.now();
      scheduleSaveList(list);
      renderTasksInList(host, list);
    });

    // Input названия
    const titleInput = SW.ui.el('input', {
      class: 'task-row-title',
      type: 'text',
      placeholder: t('task.task_placeholder')
    });
    titleInput.value = task.title || '';
    titleInput.addEventListener('input', () => {
      task.title = titleInput.value;
      task.updatedAt = Date.now();
      scheduleSaveList(list);
    });

    // Pin
    const pinBtn = SW.ui.el('button', {
      class: 'btn btn-ghost task-row-pin',
      text: task.pinned ? '⭐' : '☆',
      title: task.pinned ? t('task.unpin') : t('task.pin')
    });
    pinBtn.addEventListener('click', () => {
      task.pinned = !task.pinned;
      task.updatedAt = Date.now();
      scheduleSaveList(list);
      renderFolders();
      renderList();
      renderEditor();
    });

    // Удалить задачу
    const delBtn = SW.ui.el('button', {
      class: 'btn btn-ghost task-row-del',
      text: '🗑',
      title: t('common.delete')
    });
    delBtn.addEventListener('click', async () => {
      const ok = await SW.ui.confirm(t('task.delete_task_confirm', {
        name: task.title || t('task.task_untitled')
      }));
      if (!ok) return;
      list.tasks = list.tasks.filter(x => x.id !== task.id);
      list.updatedAt = Date.now();
      await SW.db.put(STORE, list);
      renderAll();
    });

    line.appendChild(cb);
    line.appendChild(titleInput);
    line.appendChild(pinBtn);
    line.appendChild(delBtn);

    // Описание
    const noteArea = SW.ui.el('textarea', {
      class: 'task-row-note',
      placeholder: t('task.note_placeholder'),
      rows: 2
    });
    noteArea.value = task.note || '';
    noteArea.addEventListener('input', () => {
      task.note = noteArea.value;
      task.updatedAt = Date.now();
      scheduleSaveList(list);
    });

    row.appendChild(line);
    row.appendChild(noteArea);
    return row;
  }

  // ---------- AUTOSAVE ----------
  const pending = new Map();

  function scheduleSaveList(list) {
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
    const folderId = (state.activeFolderId === '__all__'
      || state.activeFolderId === '__nofolder__'
      || state.activeFolderId === FAV_ID)
      ? null : state.activeFolderId;

    const now = Date.now();
    const list = {
      id: SW.util.uuid(),
      folderId,
      title: '',
      tasks: [],
      createdAt: now,
      updatedAt: now
    };
    await SW.db.put(STORE, list);
    state.lists.push(list);
    state.activeListId = list.id;
    if (state.activeFolderId === FAV_ID) state.activeFolderId = '__all__';
    renderAll();
    setTimeout(() => {
      const inp = document.querySelector('.task-editor-title');
      if (inp) inp.focus();
    }, 0);
  }

  async function addTaskToList(list) {
    const now = Date.now();
    const task = {
      id: SW.util.uuid(),
      title: '',
      note: '',
      status: 'doing',
      pinned: false,
      createdAt: now,
      updatedAt: now
    };
    list.tasks.push(task);
    list.updatedAt = now;
    await SW.db.put(STORE, list);
    renderEditor();
    renderList();
    setTimeout(() => {
      const inputs = document.querySelectorAll('.task-row-title');
      if (inputs.length) inputs[inputs.length - 1].focus();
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
    input.accept = '.tcsw,.swb,.json';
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

    document.getElementById('btn-new').textContent = t('task.new');
    document.getElementById('btn-new').addEventListener('click', createList);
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
    document.querySelector('.tool-title').textContent = '✅ ' + t('tool.task.title');

    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();