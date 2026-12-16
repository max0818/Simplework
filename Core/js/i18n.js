(function () {
  const SW = window.SW;
  const locales = {};
  let currentLang = 'ru';

  function registerLocale(lang, obj) {
    locales[lang] = Object.assign(locales[lang] || {}, obj);
  }

  function setLang(lang) {
    if (locales[lang]) {
      currentLang = lang;
      SW.settings.set({ lang });
    }
  }

  function getLang() {
    return currentLang;
  }

  function t(key, vars) {
    const dict = locales[currentLang] || {};
    let str = dict[key];
    if (str == null) return key;
    if (vars) {
      str = str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : '{' + k + '}'));
    }
    return str;
  }

  SW.i18n = { registerLocale, setLang, getLang, t };
})();