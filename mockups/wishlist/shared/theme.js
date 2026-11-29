/* The colour rules, copied from src/theme/color.ts and palette.ts, and the disc colours from src/components/colors.ts. */
window.Theme = (() => {
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const toHex = (c) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
  const mix = (from, to, amount) => { const t = rgb(to); return toHex(rgb(from).map((c, i) => c + (t[i] - c) * amount)); };
  const linear = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const curved = (c) => 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
  const luminance = (h) => { const [r, g, b] = rgb(h).map(linear); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => { const [l, d] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (l + 0.05) / (d + 0.05); };

  function toOklch(hex) {
    const [r, g, b] = rgb(hex).map(linear);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return [L, Math.hypot(A, B), Math.atan2(B, A)];
  }
  function linearRgb(L, C, h) {
    const a = C * Math.cos(h), b = C * Math.sin(h);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  }
  function fromOklch(L, C, h) {
    const light = Math.min(1, Math.max(0, L));
    const shows = (c) => linearRgb(light, c, h).every((v) => v >= -0.0005 && v <= 1.0005);
    let chroma = C;
    if (!shows(chroma)) {
      let low = 0, high = C;
      for (let i = 0; i < 24; i++) { const mid = (low + high) / 2; if (shows(mid)) low = mid; else high = mid; }
      chroma = low;
    }
    return toHex(linearRgb(light, chroma, h).map((c) => curved(Math.min(1, Math.max(0, c)))));
  }
  const relight = (hex, L) => { const [l, c, h] = toOklch(hex); return Math.abs(L - l) < 0.001 ? hex : fromOklch(L, c, h); };
  function readable(colour, step, backgrounds, min) {
    const passes = (c) => backgrounds.every((bg) => contrast(c, bg) >= min);
    if (passes(colour)) return colour;
    for (let l = toOklch(colour)[0] + step * 0.01; l > 0 && l < 1; l += step * 0.01) { const c = relight(colour, l); if (passes(c)) return c; }
    return step > 0 ? '#ffffff' : '#000000';
  }

  function themeFor(main, pop, mode) {
    const [l, chroma, hue] = toOklch(main);
    const light = mode === 'light', night = mode === 'night';
    const strength = Math.min(1, chroma / 0.12);
    const L = light ? Math.min(0.95, Math.max(0.93 - 0.13 * strength, l)) : night ? Math.min(0.14 + 0.09 * strength, l * 0.8) : Math.min(0.26 + 0.18 * strength, l);
    const bg = relight(main, L);
    const surface = light ? mix(bg, '#ffffff', 0.5) : L > 0.32 ? mix(bg, '#000000', 0.18) : mix(bg, '#ffffff', night ? 0.05 : 0.09);
    const backs = [bg, surface], toward = light ? -1 : 1;
    const text = readable(light ? fromOklch(0.22, Math.min(chroma, 0.05), hue) : night ? mix(mix(bg, '#ffe2bd', 0.82), '#000000', 0.16) : fromOklch(0.97, Math.min(chroma, 0.02), hue), toward, backs, light ? 9 : 4.6);
    const fill = night ? mix(pop, '#000000', 0.25) : pop;
    return {
      bg, surface,
      line: mix(bg, light ? '#000000' : '#ffffff', light ? 0.1 : night ? 0.08 : 0.13),
      'line-strong': mix(bg, light ? '#000000' : '#ffffff', light ? 0.2 : night ? 0.16 : 0.25),
      text,
      muted: readable(mix(text, bg, 0.22), toward, backs, 4.6),
      accent: readable(fill, toward, backs, 4.6),
      fill,
      'fill-ink': contrast(bg, fill) >= 4.6 ? bg : contrast('#000000', fill) > contrast('#ffffff', fill) ? '#000000' : '#ffffff',
      glow: night ? mix(pop, '#000000', 0.45) : pop,
      danger: readable(light ? '#8c1d12' : '#ff9d94', toward, backs, 4.6),
      art: night ? 'brightness(0.72) saturate(0.9)' : 'none',
    };
  }

  const DISCS = [[/clear|transparent/i, '#b9c9cc'], [/white|cream/i, '#e8e4d8'], [/red/i, '#b3261e'], [/orange|amber/i, '#e07b24'], [/green/i, '#2f7d4a'], [/blue/i, '#2f86a6'], [/purple/i, '#6b48b0'], [/pink/i, '#d7788f']];
  const discColor = (text) => (DISCS.find(([p]) => p.test(text)) || [0, '#202026'])[1];
  const grooves = (c) => `repeating-radial-gradient(circle, ${c} 0 3px, color-mix(in srgb, ${c} 78%, #fff) 3px 4px, ${c} 4px 6px)`;

  return { themeFor, contrast, discColor, grooves };
})();
