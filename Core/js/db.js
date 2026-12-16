(function () {
  const SW = window.SW;
  const DB_NAME = 'Simplework';
  const DB_VERSION = 1;
  const STORES = ['notes', 'tasks', 'counters', 'logs', 'random', 'calc', 'rainbow', 'folders'];

  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        STORES.forEach(name => {
          if (!db.objectStoreNames.contains(name)) {
            const store = db.createObjectStore(name, { keyPath: 'id' });
            if (name === 'folders') {
              store.createIndex('tool', 'tool', { unique: false });
            }
          }
        });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  function reqToPromise(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function getAll(store) {
    const db = await open();
    return reqToPromise(db.transaction(store).objectStore(store).getAll());
  }

  async function get(store, id) {
    const db = await open();
    return reqToPromise(db.transaction(store).objectStore(store).get(id));
  }

  async function put(store, item) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(item);
      tx.oncomplete = () => resolve(item);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function del(store, id) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function bulkPut(store, items) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const os = tx.objectStore(store);
      items.forEach(it => os.put(it));
      tx.oncomplete = () => resolve(items);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function clear(store) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getFoldersByTool(tool) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const store = db.transaction('folders').objectStore('folders');
      const idx = store.index('tool');
      const req = idx.getAll(tool);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  SW.db = { open, getAll, get, put, delete: del, bulkPut, clear, getFoldersByTool, STORES };
})();