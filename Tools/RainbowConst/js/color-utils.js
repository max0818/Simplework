(function () {
  const SW = window.SW;

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function parseHex(str) {
    if (typeof str !== 'string') return null;
    let s = str.trim().replace(/^#/, '').toLowerCase();
    if (s.length === 3 && /^[0-9a-f]{3}$/.test(s)) {
      s = s.split('').map(c => c + c).join('');
    }
    if (!/^[0-9a-f]{6}$/.test(s)) return null;
    const n = parseInt(s, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex(r, g, b) {
    const h = v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
    return '#' + h(r) + h(g) + h(b);
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h *= 60;
    }
    return { h, s: s * 100, l: l * 100 };
  }

  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = clamp(s, 0, 100) / 100;
    l = clamp(l, 0, 100) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r1, g1, b1;
    if (h < 60) { r1 = c; g1 = x; b1 = 0; }
    else if (h < 120) { r1 = x; g1 = c; b1 = 0; }
    else if (h < 180) { r1 = 0; g1 = c; b1 = x; }
    else if (h < 240) { r1 = 0; g1 = x; b1 = c; }
    else if (h < 300) { r1 = x; g1 = 0; b1 = c; }
    else { r1 = c; g1 = 0; b1 = x; }
    return {
      r: Math.round((r1 + m) * 255),
      g: Math.round((g1 + m) * 255),
      b: Math.round((b1 + m) * 255)
    };
  }

  function hexToHsl(hex) {
    const rgb = parseHex(hex);
    if (!rgb) return null;
    return rgbToHsl(rgb.r, rgb.g, rgb.b);
  }

  function hslToHex(h, s, l) {
    const rgb = hslToRgb(h, s, l);
    return rgbToHex(rgb.r, rgb.g, rgb.b);
  }

  function normalizeHex(hex) {
    const rgb = parseHex(hex);
    return rgb ? rgbToHex(rgb.r, rgb.g, rgb.b) : null;
  }

  // Парсит строку "r, g, b" или "rgb(r, g, b)"
  function parseRgbString(str) {
    if (typeof str !== 'string') return null;
    const m = str.trim().match(/^rgb\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i)
          || str.trim().match(/^(\d+)\s*,\s*(\d+)\s*,\s*(\d+)$/);
    if (!m) return null;
    const r = parseInt(m[1], 10), g = parseInt(m[2], 10), b = parseInt(m[3], 10);
    if (r > 255 || g > 255 || b > 255) return null;
    return { r, g, b };
  }

  // Парсит "h, s%, l%" или "hsl(h, s%, l%)"
  function parseHslString(str) {
    if (typeof str !== 'string') return null;
    const m = str.trim().match(/^hsl\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*%?\s*,\s*(-?\d+(?:\.\d+)?)\s*%?\s*\)$/i)
          || str.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*%?\s*,\s*(-?\d+(?:\.\d+)?)\s*%?$/);
    if (!m) return null;
    let h = parseFloat(m[1]); const s = parseFloat(m[2]), l = parseFloat(m[3]);
    h = ((h % 360) + 360) % 360;
    if (s < 0 || s > 100 || l < 0 || l > 100) return null;
    return { h, s, l };
  }

  function formatRgb(rgb) {
    return rgb.r + ', ' + rgb.g + ', ' + rgb.b;
  }

  function formatHsl(hsl) {
    return Math.round(hsl.h) + ', ' + Math.round(hsl.s) + '%, ' + Math.round(hsl.l) + '%';
  }

  function randomColor() {
    const h = Math.random() * 360;
    const s = 45 + Math.random() * 45;  // 45–90%
    const l = 35 + Math.random() * 30;  // 35–65%
    return hslToHex(h, s, l);
  }

  function generatePalette(baseHex, mode) {
    const base = normalizeHex(baseHex) || randomColor();
    const hsl = hexToHsl(base);
    if (!hsl) return [base];

    if (mode === 'analogous') {
      return [
        hslToHex(hsl.h - 30, hsl.s, hsl.l),
        base,
        hslToHex(hsl.h + 30, hsl.s, hsl.l)
      ];
    }
    if (mode === 'complementary') {
      return [base, hslToHex(hsl.h + 180, hsl.s, hsl.l)];
    }
    if (mode === 'triad') {
      return [
        base,
        hslToHex(hsl.h + 120, hsl.s, hsl.l),
        hslToHex(hsl.h + 240, hsl.s, hsl.l)
      ];
    }
    if (mode === 'monochrome') {
      return [15, 32, 50, 68, 85].map(l => hslToHex(hsl.h, hsl.s, l));
    }
    if (mode === 'random') {
      const out = [base];
      while (out.length < 5) out.push(randomColor());
      return out;
    }
    return [base];
  }

  SW.colorUtils = {
    parseHex, rgbToHex, rgbToHsl, hslToRgb,
    hexToHsl, hslToHex, normalizeHex,
    parseRgbString, parseHslString,
    formatRgb, formatHsl,
    randomColor, generatePalette
  };
})();