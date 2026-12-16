(function () {
  const SW = window.SW;

  function evalExpr(src, env) {
    const s = String(src == null ? '' : src).replace(/,/g, '.');
    let pos = 0;
    const n = s.length;

    function skipWs() {
      while (pos < n && /\s/.test(s[pos])) pos++;
    }

    function parseExpr() {
      let left = parseTerm();
      while (true) {
        skipWs();
        const c = s[pos];
        if (c === '+' || c === '-') {
          pos++;
          const right = parseTerm();
          left = c === '+' ? left + right : left - right;
        } else break;
      }
      return left;
    }

    function parseTerm() {
      let left = parseFactor();
      while (true) {
        skipWs();
        const c = s[pos];
        if (c === '*' || c === '/' || c === '%') {
          pos++;
          const right = parseFactor();
          if ((c === '/' || c === '%') && right === 0) {
            throw new Error('Деление на 0');
          }
          left = c === '*'
            ? left * right
            : (c === '/' ? left / right : left % right);
        } else break;
      }
      return left;
    }

    function parseFactor() {
      skipWs();
      if (s[pos] === '+') { pos++; return parseFactor(); }
      if (s[pos] === '-') { pos++; return -parseFactor(); }
      return parsePrimary();
    }

    function parsePrimary() {
      skipWs();
      if (pos >= n) throw new Error('Ожидается значение');

      if (s[pos] === '(') {
        pos++;
        const v = parseExpr();
        skipWs();
        if (s[pos] !== ')') throw new Error('Ожидается «)»');
        pos++;
        return v;
      }

      const numMatch = s.slice(pos).match(/^\d+(\.\d+)?/);
      if (numMatch) {
        pos += numMatch[0].length;
        return parseFloat(numMatch[0]);
      }

      const idMatch = s.slice(pos).match(/^[\p{L}_][\p{L}\p{N}_]*/u);
      if (idMatch) {
        const name = idMatch[0];
        pos += name.length;
        if (!(name in env)) throw new Error('Неизвестная переменная: ' + name);
        return env[name];
      }

      throw new Error('Неожиданный символ: ' + s[pos]);
    }

    if (!s.trim()) throw new Error('Пустое выражение');
    const value = parseExpr();
    skipWs();
    if (pos < n) throw new Error('Лишние символы в выражении');
    if (!isFinite(value)) throw new Error('Результат — не число');
    return value;
  }

  function isValidName(name) {
    return typeof name === 'string' && /^[\p{L}_][\p{L}\p{N}_]*$/u.test(name);
  }

  SW.calcParser = { evalExpr, isValidName };
})();