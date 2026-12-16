(function () {
  const SW = window.SW;

  function el(tag, props, children) {
    const e = document.createElement(tag);
    if (props) {
      for (const k in props) {
        const v = props[k];
        if (k === 'class') e.className = v;
        else if (k === 'html') e.innerHTML = v;
        else if (k === 'text') e.textContent = v;
        else if (k === 'style' && v && typeof v === 'object') Object.assign(e.style, v);
        else if (k === 'dataset' && v && typeof v === 'object') Object.assign(e.dataset, v);
        else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v === true) e.setAttribute(k, '');
        else if (v !== false && v != null) e.setAttribute(k, v);
      }
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach(c => {
        if (c == null) return;
        e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      });
    }
    return e;
  }

  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  function toast(msg, kind) {
    kind = kind || 'info';
    let host = document.getElementById('sw-toast-host');
    if (!host) {
      host = el('div', { id: 'sw-toast-host', class: 'sw-toast-host' });
      document.body.appendChild(host);
    }
    const t = el('div', { class: 'sw-toast sw-toast-' + kind, text: msg });
    host.appendChild(t);
    setTimeout(() => {
      t.classList.add('sw-toast-out');
      setTimeout(() => t.remove(), 300);
    }, 2500);
  }

  function modal(opts) {
    return new Promise(resolve => {
      const overlay = el('div', { class: 'sw-modal-overlay' });
      const box = el('div', { class: 'sw-modal' });
      if (opts.title) box.appendChild(el('div', { class: 'sw-modal-title', text: opts.title }));
      const body = el('div', { class: 'sw-modal-body' });
      if (typeof opts.content === 'string') body.innerHTML = opts.content;
      else if (opts.content instanceof Node) body.appendChild(opts.content);
      box.appendChild(body);
      const footer = el('div', { class: 'sw-modal-actions' });
      const actions = opts.actions || [{ label: SW.i18n.t('common.close'), value: null }];
      actions.forEach(a => {
        const cls = a.kind === 'primary' ? 'btn btn-primary' : a.kind === 'danger' ? 'btn btn-danger' : 'btn';
        const btn = el('button', { class: cls, text: a.label });
        btn.addEventListener('click', () => { close(); resolve(a.value); });
        footer.appendChild(btn);
      });
      box.appendChild(footer);
      overlay.appendChild(box);
      document.body.appendChild(overlay);

      function close() { overlay.remove(); }
      overlay.addEventListener('mousedown', e => {
        if (e.target === overlay) { close(); resolve(null); }
      });
      const first = box.querySelector('input, textarea');
      if (first) setTimeout(() => first.focus(), 0);
    });
  }

  function confirm(message, okLabel) {
    return modal({
      content: message,
      actions: [
        { label: SW.i18n.t('common.cancel'), value: false },
        { label: okLabel || SW.i18n.t('common.yes'), kind: 'primary', value: true }
      ]
    });
  }

  // Меню (popup). items = [{ label, value, kind? }]
  function menu(anchor, items) {
    return new Promise(resolve => {
      const rect = anchor.getBoundingClientRect();
      const m = el('div', { class: 'sw-menu' });
      items.forEach(it => {
        const b = el('button', {
          class: 'sw-menu-item' + (it.kind === 'danger' ? ' danger' : ''),
          text: it.label
        });
        b.addEventListener('click', () => { cleanup(); resolve(it.value); });
        m.appendChild(b);
      });
      m.style.left = rect.left + 'px';
      m.style.top = (rect.bottom + 4) + 'px';
      document.body.appendChild(m);

      function outside(e) {
        if (!m.contains(e.target)) { cleanup(); resolve(null); }
      }
      function cleanup() {
        if (m.parentNode) m.remove();
        document.removeEventListener('mousedown', outside);
      }
      setTimeout(() => document.addEventListener('mousedown', outside), 0);
    });
  }

  // Полоса папок
  function renderFolderBar(opts) {
    const t = SW.i18n.t;
    const container = opts.container;
    clear(container);

    function addChip(label, id, count, isActive, extra) {
      extra = extra || {};
      const chip = el('button', {
        class: 'sw-chip' + (isActive ? ' active' : '') + (extra.virtual ? ' sw-chip-virtual' : ''),
        text: count != null ? label + ' (' + count + ')' : label
      });
      chip.addEventListener('click', () => opts.onSelect(id));
      if (extra.onContext) chip.addEventListener('contextmenu', e => { e.preventDefault(); extra.onContext(chip); });
      container.appendChild(chip);
    }

    addChip(t('folders.all'), '__all__', opts.allCount, opts.activeFolderId === '__all__');

    // Виртуальные встроенные папки (например, «Избранные» у задач)
    (opts.virtualChips || []).forEach(vc => {
      addChip(vc.label, vc.id, vc.count, opts.activeFolderId === vc.id, { virtual: true });
    });

    if ((opts.noFolderCount || 0) > 0 || opts.activeFolderId === '__nofolder__') {
      addChip(t('folders.nofolder'), '__nofolder__', opts.noFolderCount, opts.activeFolderId === '__nofolder__');
    }

    (opts.folders || []).forEach(f => {
      addChip(f.name, f.id, f.count, opts.activeFolderId === f.id, {
        onContext: async (chip) => {
          const choice = await menu(chip, [
            { label: t('folders.rename'), value: 'rename' },
            { label: t('folders.delete'), value: 'delete', kind: 'danger' }
          ]);
          if (choice === 'rename') opts.onRename(f);
          else if (choice === 'delete') opts.onDelete(f);
        }
      });
    });

    if (opts.onCreate) {
      const addBtn = el('button', { class: 'sw-chip sw-chip-add', text: t('folders.new') });
      addBtn.addEventListener('click', () => opts.onCreate());
      container.appendChild(addBtn);
    }
  }

  // Сортировка
  function renderSort(container, options, value, onChange) {
    clear(container);
    const sel = el('select', { class: 'sw-select' });
    options.forEach(o => {
      const opt = el('option', { value: o.value, text: o.label });
      if (o.value === value) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', () => onChange(sel.value));
    container.appendChild(sel);
  }

  SW.ui = { el, clear, toast, modal, confirm, menu, renderFolderBar, renderSort };
})();