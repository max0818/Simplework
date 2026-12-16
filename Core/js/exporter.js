(function () {
  const SW = window.SW;

  const EXT = {
    note: 'ncsw', task: 'tcsw', count: 'ctcsw', log: 'lcsw',
    random: 'rmcsw', calc: 'cccsw', rainbow: 'rwcsw'
  };
  const STORE = {
    note: 'notes', task: 'tasks', count: 'counters', log: 'logs',
    random: 'random', calc: 'calc', rainbow: 'rainbow'
  };
  const ALL_TOOLS = Object.keys(EXT);

  function dateStamp() {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return '' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }

  function download(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 0);
  }

  async function exportAll() {
    const tools = {};
    for (const t of ALL_TOOLS) {
      const store = STORE[t];
      tools[t] = {
        folders: await SW.folders.list(t),
        items: await SW.db.getAll(store)
      };
    }
    download('simplework-' + dateStamp() + '.swb', {
      scope: 'all', version: 1, exportedAt: new Date().toISOString(), tools
    });
  }

  async function exportTool(tool) {
    if (!EXT[tool]) return;
    download(tool + '-' + dateStamp() + '.' + EXT[tool], {
      scope: 'tool', version: 1, tool, exportedAt: new Date().toISOString(),
      folders: await SW.folders.list(tool),
      items: await SW.db.getAll(STORE[tool])
    });
  }

  function exportItem(tool, item, folderName) {
    if (!EXT[tool]) return;
    download(tool + '-item-' + dateStamp() + '.' + EXT[tool], {
      scope: 'item', version: 1, tool, exportedAt: new Date().toISOString(),
      folder: folderName ? { name: folderName } : null,
      item
    });
  }

  function readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        try { resolve(JSON.parse(reader.result)); }
        catch (e) { reject(new Error('Некорректный JSON')); }
      };
      reader.onerror = () => reject(reader.error || new Error('Ошибка чтения файла'));
      reader.readAsText(file);
    });
  }

  // Применить импорт инструмента: mode = 'merge' | 'replace'
  async function applyToolImport(tool, data, mode) {
    if (!EXT[tool]) throw new Error('Неизвестный инструмент');
    if (data.tool !== tool) throw new Error('Файл от другого инструмента: ' + data.tool);
    const store = STORE[tool];

    if (mode === 'replace') {
      await SW.db.clear(store);
      const old = await SW.folders.list(tool);
      for (const f of old) await SW.db.delete('folders', f.id);
    }

    // Папки — по имени
    const existing = await SW.folders.list(tool);
    const byName = new Map(existing.map(f => [f.name, f]));
    const folderIdMap = new Map();
    for (const f of (data.folders || [])) {
      let target = byName.get(f.name);
      if (!target) {
        target = await SW.folders.create(tool, f.name);
        byName.set(f.name, target);
      }
      folderIdMap.set(f.id, target.id);
    }

    // Items — с новыми id
    const items = (data.items || []).map(it => Object.assign({}, it, {
      id: SW.util.uuid(),
      folderId: it.folderId && folderIdMap.has(it.folderId) ? folderIdMap.get(it.folderId) : null
    }));
    if (items.length) await SW.db.bulkPut(store, items);
    return items.length;
  }

  async function applyItemImport(tool, data) {
    if (!EXT[tool]) throw new Error('Неизвестный инструмент');
    if (data.tool !== tool) throw new Error('Файл от другого инструмента');
    const store = STORE[tool];
    let folderId = null;
    if (data.folder && data.folder.name) {
      const f = await SW.folders.ensure(tool, data.folder.name);
      folderId = f.id;
    }
    const item = Object.assign({}, data.item, { id: SW.util.uuid(), folderId });
    await SW.db.put(store, item);
    return item;
  }

  async function applyAllImport(data, mode) {
    let total = 0;
    for (const tool of ALL_TOOLS) {
      const tdata = data.tools && data.tools[tool];
      if (!tdata) continue;
      const store = STORE[tool];

      if (mode === 'replace') {
        await SW.db.clear(store);
        const old = await SW.folders.list(tool);
        for (const f of old) await SW.db.delete('folders', f.id);
      }

      const existing = await SW.folders.list(tool);
      const byName = new Map(existing.map(f => [f.name, f]));
      const folderIdMap = new Map();
      for (const f of (tdata.folders || [])) {
        let target = byName.get(f.name);
        if (!target) {
          target = await SW.folders.create(tool, f.name);
          byName.set(f.name, target);
        }
        folderIdMap.set(f.id, target.id);
      }

      const items = (tdata.items || []).map(it => Object.assign({}, it, {
        id: SW.util.uuid(),
        folderId: it.folderId && folderIdMap.has(it.folderId) ? folderIdMap.get(it.folderId) : null
      }));
      if (items.length) await SW.db.bulkPut(store, items);
      total += items.length;
    }
    return total;
  }

  SW.exporter = {
    exportAll, exportTool, exportItem,
    readFile, applyToolImport, applyItemImport, applyAllImport,
    EXT, STORE, ALL_TOOLS
  };
})();