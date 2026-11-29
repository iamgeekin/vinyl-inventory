/* Invented records only. The covers are drawn here so that the mockups need no downloads. */
window.DATA = (() => {
  const svg = (bg, art, title, titleColor, artist, artistColor) =>
    'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><rect width="400" height="400" fill="${bg}"/>${art}` +
      `<text x="28" y="344" font-family="Georgia, serif" font-size="36" font-weight="700" fill="${titleColor}">${title}</text>` +
      `<text x="28" y="374" font-family="Helvetica, Arial, sans-serif" font-size="15" letter-spacing="3" fill="${artistColor}">${artist}</text></svg>`);

  const covers = {
    'tidal-charts': svg('#1d5b82',
      [150, 118, 86, 54].map((r) => `<ellipse cx="232" cy="150" rx="${r * 1.25}" ry="${r}" fill="none" stroke="#a8d3e6" stroke-width="5"/>`).join('') + '<circle cx="232" cy="150" r="22" fill="#ffcf56"/>',
      'Tidal Charts', '#fff7e2', 'NORTH PIER', '#cfe8f3'),
    'cafe-minuit': svg('#3b0d11',
      '<circle cx="286" cy="104" r="54" fill="#f2d7b6"/><circle cx="262" cy="88" r="50" fill="#3b0d11"/><path d="M86 168h150v34a75 75 0 0 1-150 0z" fill="#e57a7a"/><path d="M236 182h14a26 26 0 0 1 0 52h-22" fill="none" stroke="#e57a7a" stroke-width="12"/><rect x="62" y="282" width="210" height="9" rx="4" fill="#f2d7b6"/>',
      'Café Minuit', '#fbeed3', 'RUE MARCHAND', '#f0b9b9'),
    'saudade-nova': svg('#44603a',
      [170, 130, 90, 50].map((r, i) => `<path d="M${200 - r} 250a${r} ${r} 0 0 1 ${r * 2} 0z" fill="${['#e9c46a', '#44603a', '#e9c46a', '#d9772f'][i]}"/>`).join('') + '<rect x="0" y="250" width="400" height="10" fill="#f6ecd0"/>',
      'Saudade Nova', '#f6ecd0', 'YARA MENDES', '#e9c46a'),
    'low-orbit': svg('#101820',
      '<circle cx="190" cy="150" r="70" fill="#f2aa4c"/><ellipse cx="190" cy="150" rx="150" ry="42" fill="none" stroke="#f4efe4" stroke-width="5" transform="rotate(-18 190 150)"/><circle cx="326" cy="92" r="11" fill="#f4efe4"/><circle cx="56" cy="62" r="3" fill="#f4efe4"/><circle cx="98" cy="262" r="4" fill="#f4efe4"/><circle cx="340" cy="244" r="3" fill="#f4efe4"/>',
      'Low Orbit', '#f4efe4', 'EVERYDAY COMET', '#f2aa4c'),
    'northern-line': svg('#e8dcc4',
      [60, 112, 164].map((x, i) => `<path d="M${x} 0v150l70 70v66" fill="none" stroke="${['#a63d40', '#2f3e46', '#d9772f'][i]}" stroke-width="22"/>`).join('') + '<circle cx="182" cy="220" r="17" fill="#e8dcc4" stroke="#2f3e46" stroke-width="8"/>',
      'Northern Line', '#2f3e46', 'KESTREL BAY', '#a63d40'),
    greenhouse: svg('#006d77',
      [[130, 140, -34], [214, 106, 8], [276, 170, 42], [186, 206, -6]].map(([x, y, a], i) => `<ellipse cx="${x}" cy="${y}" rx="34" ry="82" fill="${['#83c5be', '#edf6f9', '#83c5be', '#4aa39d'][i]}" transform="rotate(${a} ${x} ${y})"/>`).join('') + '<rect x="196" y="206" width="9" height="84" fill="#edf6f9"/>',
      'Greenhouse', '#edf6f9', 'THE GLASS FERNS', '#bfe3df'),
  };

  const side = (...rows) => rows.map(([pos, title, time]) => ({ pos, title, time }));

  const wishes = [
    { id: 'tidal-charts', artist: 'North Pier', title: 'Tidal Charts', year: 2016, priority: 'grail', max: 60, any: false, pressing: '2016 first pressing, blue vinyl', vinyl: 'Blue', label: 'Harbour Works · HW-011', country: 'UK', added: '2026-08-02', note: 'Passed on a copy at $75. Hold out for the blue one.', spine: '#1d5b82', pop: '#ffcf56',
      tracks: side(['A1', 'Spring Tide', '4:08'], ['A2', 'Sounding Line', '3:52'], ['A3', 'Shipping Forecast', '5:17'], ['B1', 'Slack Water', '4:40'], ['B2', 'Lighthouse Keeper', '6:03']) },
    { id: 'cafe-minuit', artist: 'Rue Marchand', title: 'Café Minuit', year: 1974, priority: 'grail', max: 80, any: false, pressing: '1974 original pressing', vinyl: 'Black', label: 'Disques Lune · DL-4402', country: 'France', added: '2026-05-19', note: 'Check the sleeve for the gatefold insert.', spine: '#3b0d11', pop: '#e57a7a',
      tracks: side(['A1', 'Minuit passé', '3:44'], ['A2', 'La dernière tasse', '4:21'], ['B1', 'Rue des Tanneurs', '5:02']) },
    { id: 'saudade-nova', artist: 'Yara Mendes', title: 'Saudade Nova', year: 2022, priority: 'want', max: 35, any: false, pressing: 'Green vinyl', vinyl: 'Green', label: 'Maré Alta · MA-017', country: 'Portugal', added: '2026-10-11', note: '', spine: '#44603a', pop: '#e9c46a',
      tracks: side(['A1', 'Primeiro Sol', '3:18'], ['A2', 'Janela', '4:07'], ['B1', 'Saudade Nova', '5:25']) },
    { id: 'low-orbit', artist: 'Everyday Comet', title: 'Low Orbit', year: 2020, priority: 'want', max: 30, any: true, pressing: '', vinyl: 'Black', label: 'Tailwind · TW-08', country: 'US', added: '2026-09-27', note: '', spine: '#101820', pop: '#f2aa4c',
      tracks: side(['A1', 'Apogee', '2:59'], ['A2', 'Static Drift', '4:36'], ['B1', 'Re-entry', '3:48']) },
    { id: 'northern-line', artist: 'Kestrel Bay', title: 'Northern Line', year: 2019, priority: 'want', max: null, any: true, pressing: '', vinyl: 'Black', label: 'Platform Four · PF-02', country: 'UK', added: '2026-07-06', note: 'Seen at the Sunday market.', spine: '#e8dcc4', pop: '#a63d40',
      tracks: side(['A1', 'First Train', '3:30'], ['B1', 'Terminus', '4:55']) },
    { id: 'greenhouse', artist: 'The Glass Ferns', title: 'Greenhouse', year: 2023, priority: 'maybe', max: 28, any: true, pressing: '', vinyl: 'Clear', label: 'Frond · FR-05', country: 'Canada', added: '2026-11-20', note: '', spine: '#006d77', pop: '#edf6f9',
      tracks: side(['A1', 'Condensation', '3:12'], ['A2', 'Understory', '4:01'], ['B1', 'Open Vents', '3:37']) },
  ];

  /* What a Discogs search for “comet” might return. */
  const results = [
    { rid: 'low-orbit', artist: 'Everyday Comet', title: 'Low Orbit', year: 2020, format: 'LP, Album', meta: '2020 · US · Tailwind · TW-08', cover: covers['low-orbit'], spine: '#101820', pop: '#f2aa4c', vinyl: 'Black' },
    { rid: 'low-orbit-orange', artist: 'Everyday Comet', title: 'Low Orbit', year: 2023, format: 'LP, Reissue, Orange', meta: '2023 · US · Tailwind · TW-08R', cover: covers['low-orbit'], spine: '#101820', pop: '#f2aa4c', vinyl: 'Orange' },
    { rid: 'perihelion', artist: 'Everyday Comet', title: 'Perihelion', year: 2018, format: 'LP, Album', meta: '2018 · US · Tailwind · TW-03', cover: '', spine: '#24143f', pop: '#f26d5b', vinyl: 'Black' },
    { rid: 'long-tail', artist: 'Comet Gospel', title: 'Long Tail', year: 2015, format: '12", EP', meta: '2015 · UK · Night Mail · NM-12', cover: '', spine: '#161618', pop: '#7fd1d9', vinyl: 'Black' },
  ];

  const owned = ['night-tides', 'paper-lanterns', 'concrete-garden', 'orange-hour', 'halcyon-drive', 'small-weather', 'monsoon-radio', 'glass-orchard'].map((slug) => ({
    slug,
    title: slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' '),
    cover: `../../public/samples/${slug}.svg`,
  }));

  wishes.forEach((w) => { w.rid = w.id; w.cover = covers[w.id]; });
  return { wishes, results, owned };
})();
