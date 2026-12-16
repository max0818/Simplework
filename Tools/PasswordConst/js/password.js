(function () {
  const SW = window.SW;
  const t = SW.i18n.t;

  const STORAGE_KEY = 'sw.password';

  const CHARSETS = {
    lower:   'abcdefghijklmnopqrstuvwxyz',
    upper:   'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    digits:  '0123456789',
    symbols: '!@#$%^&*()-_=+[]{}|;:\'",.<>?/`~'
  };

  const EXCLUDE_SIMILAR   = ['0','O','o','I','l','1'];
  const EXCLUDE_AMBIGUOUS = ['{','}','[',']','(',')','/','\\','\'','"','`','~',',',';',':','.','<','>'];

  const LENGTH_MIN = 4;
  const LENGTH_MAX = 128;

  const DEFAULTS = {
    length: 16,
    useLower: true,
    useUpper: true,
    useDigits: true,
    useSymbols: true,
    excludeSimilar: true,
    excludeAmbiguous: false,
    ensureAll: true
  };

  let opts = readSettings();
  let currentPassword = '';

  // ---------- SETTINGS ----------
  function readSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULTS };
      return { ...DEFAULTS, ...JSON.parse(raw) };
    } catch (e) {
      return { ...DEFAULTS };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(opts));
    } catch (e) {}
  }

  // ---------- ALPHABET ----------
  function buildAlphabet() {
    const parts = [];
    if (opts.useLower)   parts.push(CHARSETS.lower);
    if (opts.useUpper)   parts.push(CHARSETS.upper);
    if (opts.useDigits)  parts.push(CHARSETS.digits);
    if (opts.useSymbols) parts.push(CHARSETS.symbols);

    let chars = parts.join('').split('');

    if (opts.excludeSimilar) {
      chars = chars.filter(c => EXCLUDE_SIMILAR.indexOf(c) === -1);
    }
    if (opts.excludeAmbiguous) {
      chars = chars.filter(c => EXCLUDE_AMBIGUOUS.indexOf(c) === -1);
    }
    return chars.join('');
  }

  function buildTypeSets() {
    // Возвращает массив отфильтрованных наборов по типам (только включённые)
    const result = [];
    const applyExcl = (str) => {
      let chars = str.split('');
      if (opts.excludeSimilar) {
        chars = chars.filter(c => EXCLUDE_SIMILAR.indexOf(c) === -1);
      }
      if (opts.excludeAmbiguous) {
        chars = chars.filter(c => EXCLUDE_AMBIGUOUS.indexOf(c) === -1);
      }
      return chars.join('');
    };
    if (opts.useLower)   result.push(applyExcl(CHARSETS.lower));
    if (opts.useUpper)   result.push(applyExcl(CHARSETS.upper));
    if (opts.useDigits)  result.push(applyExcl(CHARSETS.digits));
    if (opts.useSymbols) result.push(applyExcl(CHARSETS.symbols));
    return result.filter(s => s.length > 0);
  }

  // ---------- CRYPTO RANDOM ----------
  function secureRandomIndex(max) {
    if (max <= 0) return 0;
    if (window.crypto && crypto.getRandomValues) {
      const limit = Math.floor(0xFFFFFFFF / max) * max;
      const arr = new Uint32Array(1);
      let x;
      do {
        crypto.getRandomValues(arr);
        x = arr[0];
      } while (x >= limit);
      return x % max;
    }
    return Math.floor(Math.random() * max);
  }

  // ---------- GENERATION ----------
  function generate() {
    const alphabet = buildAlphabet();
    if (!alphabet.length) {
      SW.ui.toast(t('password.err_no_charset'), 'error');
      return null;
    }
    if (alphabet.length < opts.length && opts.ensureAll) {
      // Теоретически возможно, только если алфавит меньше длины — редко
    }
    if (opts.ensureAll) {
      const sets = buildTypeSets();
      if (sets.length > opts.length) {
        SW.ui.toast(t('password.err_types_too_many'), 'error');
        return null;
      }
      const chars = [];
      // По одному из каждого типа
      for (const set of sets) {
        chars.push(set[secureRandomIndex(set.length)]);
      }
      // Добираем остальное
      while (chars.length < opts.length) {
        chars.push(alphabet[secureRandomIndex(alphabet.length)]);
      }
      // Перемешиваем (Fisher-Yates)
      for (let i = chars.length - 1; i > 0; i--) {
        const j = secureRandomIndex(i + 1);
        const tmp = chars[i]; chars[i] = chars[j]; chars[j] = tmp;
      }
      return chars.join('');
    } else {
      const chars = [];
      for (let i = 0; i < opts.length; i++) {
        chars.push(alphabet[secureRandomIndex(alphabet.length)]);
      }
      return chars.join('');
    }
  }

  // ---------- STRENGTH ----------
  function calcStrength() {
    const alphabet = buildAlphabet();
    const size = alphabet.length;
    const len = opts.length;
    const entropy = size > 0 ? len * Math.log2(size) : 0;

    let level, pct;
    if (entropy < 40)       { level = 'weak';        pct = Math.min(25, entropy / 40 * 25); }
    else if (entropy < 60)  { level = 'medium';      pct = 25 + (entropy - 40) / 20 * 25; }
    else if (entropy < 80)  { level = 'strong';      pct = 50 + (entropy - 60) / 20 * 25; }
    else if (entropy < 100) { level = 'very_strong'; pct = 75 + (entropy - 80) / 20 * 25; }
    else                    { level = 'max';         pct = 100; }

    return { level, pct: Math.round(pct), entropy: Math.round(entropy) };
  }

  // ---------- RENDER: настройки ----------
  function renderSettings() {
    const host = document.getElementById('settings-panel');
    SW.ui.clear(host);

    host.appendChild(SW.ui.el('h2', { class: 'password-panel-title', text: t('password.settings') }));

    // Длина
    const lenRow = SW.ui.el('div', { class: 'password-length-row' });
    const lenLabel = SW.ui.el('div', { class: 'password-length-label' });
    lenLabel.appendChild(SW.ui.el('span', { text: t('password.length') }));
    const lenValue = SW.ui.el('span', {
      class: 'password-length-value',
      text: String(opts.length)
    });
    lenLabel.appendChild(lenValue);
    lenRow.appendChild(lenLabel);

    const range = SW.ui.el('input', {
      class: 'password-range',
      type: 'range',
      min: String(LENGTH_MIN),
      max: String(LENGTH_MAX),
      step: '1'
    });
    range.value = String(opts.length);
    range.addEventListener('input', () => {
      opts.length = parseInt(range.value, 10);
      lenValue.textContent = String(opts.length);
      updatePresetsState();
      saveSettings();
      renderStrength();
    });
    lenRow.appendChild(range);

    // Пресеты
    const presets = SW.ui.el('div', { class: 'password-length-presets' });
    const presetValues = [8, 12, 16, 24, 32];
    const presetBtns = [];
    presetValues.forEach(v => {
      const btn = SW.ui.el('button', { class: 'password-preset', text: String(v) });
      btn.addEventListener('click', () => {
        opts.length = v;
        range.value = String(v);
        lenValue.textContent = String(v);
        updatePresetsState();
        saveSettings();
        renderStrength();
      });
      presets.appendChild(btn);
      presetBtns.push({ v, btn });
    });
    function updatePresetsState() {
      presetBtns.forEach(({ v, btn }) => {
        btn.classList.toggle('active', v === opts.length);
      });
    }
    updatePresetsState();
    lenRow.appendChild(presets);

    host.appendChild(lenRow);

    // Чекбоксы типов
    const cbHost = SW.ui.el('div', { class: 'password-checkboxes' });

    function mkCheckbox(labelKey, prop) {
      const label = SW.ui.el('label', { class: 'password-checkbox' });
      const cb = SW.ui.el('input', { type: 'checkbox' });
      cb.checked = !!opts[prop];
      cb.addEventListener('change', () => {
        opts[prop] = cb.checked;
        saveSettings();
        renderStrength();
      });
      label.appendChild(cb);
      label.appendChild(document.createTextNode(' ' + t(labelKey)));
      return label;
    }

    cbHost.appendChild(mkCheckbox('password.use_lower', 'useLower'));
    cbHost.appendChild(mkCheckbox('password.use_upper', 'useUpper'));
    cbHost.appendChild(mkCheckbox('password.use_digits', 'useDigits'));
    cbHost.appendChild(mkCheckbox('password.use_symbols', 'useSymbols'));

    host.appendChild(cbHost);

    host.appendChild(SW.ui.el('hr', { class: 'password-divider' }));

    // Доп. чекбоксы
    const cbHost2 = SW.ui.el('div', { class: 'password-checkboxes' });
    cbHost2.appendChild(mkCheckbox('password.exclude_similar', 'excludeSimilar'));
    cbHost2.appendChild(mkCheckbox('password.exclude_ambiguous', 'excludeAmbiguous'));
    cbHost2.appendChild(mkCheckbox('password.ensure_all', 'ensureAll'));
    host.appendChild(cbHost2);

    host.appendChild(SW.ui.el('hr', { class: 'password-divider' }));

    // Кнопка генерации
    const genBtn = SW.ui.el('button', {
      class: 'password-generate-btn',
      text: t('password.generate')
    });
    genBtn.addEventListener('click', () => {
      const pw = generate();
      if (pw == null) return;
      currentPassword = pw;
      renderResult();
    });
    host.appendChild(genBtn);
  }

  // ---------- RENDER: результат ----------
  function renderResult() {
    const host = document.getElementById('result-panel');
    SW.ui.clear(host);

    host.appendChild(SW.ui.el('h2', { class: 'password-panel-title', text: t('password.result') }));

    // Вывод
    const outputBox = SW.ui.el('div', { class: 'password-output-box' });
    const output = SW.ui.el('div', { class: 'password-output' });
    if (currentPassword) {
      output.textContent = currentPassword;
    } else {
      output.textContent = '—';
      output.classList.add('password-output-empty');
    }
    outputBox.appendChild(output);
    host.appendChild(outputBox);

    // Копировать
    const copyBtn = SW.ui.el('button', {
      class: 'password-copy-btn',
      text: t('password.copy')
    });
    if (!currentPassword) copyBtn.disabled = true;
    copyBtn.addEventListener('click', async () => {
      if (!currentPassword) return;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(currentPassword);
        } else {
          // fallback
          const ta = document.createElement('textarea');
          ta.value = currentPassword;
          ta.style.position = 'fixed';
          ta.style.left = '-9999px';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        }
        SW.ui.toast(t('password.copied'), 'success');
      } catch (e) {
        SW.ui.toast('Ошибка копирования: ' + e.message, 'error');
      }
    });
    host.appendChild(copyBtn);

    // Стойкость (перерисовываем отдельно)
    renderStrengthInto(host);
  }

  // ---------- RENDER: стойкость (в отдельный контейнер) ----------
  function renderStrength() {
    // Найти существующий блок стойкости в result-panel и обновить
    const host = document.getElementById('result-panel');
    if (!host) return;
    const existing = host.querySelector('.password-strength');
    if (existing) {
      existing.remove();
      renderStrengthInto(host);
    }
  }

  function renderStrengthInto(host) {
    const s = calcStrength();
    const block = SW.ui.el('div', { class: 'password-strength' });

    const head = SW.ui.el('div', { class: 'password-strength-head' });
    head.appendChild(SW.ui.el('span', {
      class: 'password-strength-label',
      text: t('password.strength_label')
    }));
    head.appendChild(SW.ui.el('span', {
      class: 'password-strength-text ' + s.level,
      text: t('password.strength.' + s.level)
    }));
    block.appendChild(head);

    const bar = SW.ui.el('div', { class: 'password-strength-bar' });
    const fill = SW.ui.el('div', {
      class: 'password-strength-bar-fill ' + s.level
    });
    fill.style.width = s.pct + '%';
    bar.appendChild(fill);
    block.appendChild(bar);

    block.appendChild(SW.ui.el('div', {
      class: 'password-strength-entropy',
      text: t('password.entropy', { bits: s.entropy })
    }));

    host.appendChild(block);
  }

  // ---------- INIT ----------
  function init() {
    renderSettings();

    // Автогенерация при загрузке, если алфавит не пустой
    const alphabet = buildAlphabet();
    if (alphabet.length) {
      const pw = generate();
      if (pw != null) currentPassword = pw;
    }
    renderResult();

    const back = document.querySelector('.tool-back');
    if (back) back.textContent = t('tool.back');
    document.querySelector('.tool-title').textContent = '🔐 ' + t('tool.password.title');
  }

  document.addEventListener('DOMContentLoaded', init);
})();