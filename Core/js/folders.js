(function () {
  const SW = window.SW;

  async function list(tool) {
    return SW.db.getFoldersByTool(tool);
  }

  async function create(tool, name) {
    const f = { id: SW.util.uuid(), tool, name: String(name).trim() };
    await SW.db.put('folders', f);
    return f;
  }

  async function rename(id, name) {
    const f = await SW.db.get('folders', id);
    if (!f) return null;
    f.name = String(name).trim();
    await SW.db.put('folders', f);
    return f;
  }

  async function remove(id, storeName) {
    await SW.db.delete('folders', id);
    if (storeName) {
      const items = await SW.db.getAll(storeName);
      const changed = [];
      items.forEach(it => {
        if (it.folderId === id) {
          it.folderId = null;
          changed.push(it);
        }
      });
      if (changed.length) await SW.db.bulkPut(storeName, changed);
    }
  }

  async function ensure(tool, name) {
    const all = await list(tool);
    const clean = String(name).trim();
    const found = all.find(f => f.name === clean);
    if (found) return found;
    return create(tool, clean);
  }

  SW.folders = { list, create, rename, remove, ensure };
})();