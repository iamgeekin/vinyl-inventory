/*
 * What the three options share: icons, the tab bar, the screens and sheets of the
 * wishlist feature, and gestures. Each option supplies only its home screen.
 *
 * The wishlist-sharing mockups reuse this file. For them `start` also takes optional
 * `screens`, `sheets`, `alerts`, `menu`, `colors`, `submit`, `tabFor` and `extraTabs`.
 * None of them changes what the first three options do.
 */
window.Wish = (() => {
  const { themeFor } = window.Theme;
  const query = new URLSearchParams(location.search);
  const MODES = ['light', 'dark', 'night'];
  const PRIORITY = { grail: 'Grail', want: 'Wanted', maybe: 'Maybe' };
  const GRADES = ['', 'M', 'NM', 'VG+', 'VG', 'G+', 'G', 'F', 'P'];

  /* ---------- Icons, drawn like src/components/Icons.tsx ---------- */
  const draw = (body, width = 1.8) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const books = '<rect x="3.5" y="4" width="4" height="16" rx="1.2"/><rect x="9.5" y="4" width="4" height="16" rx="1.2"/><path d="M15.4 6.300l3-.8a.9.9 0 0 1 1.100.6l3 12.100a.9.9 0 0 1-.7 1.100l-2.500.6a.9.9 0 0 1-1.100-.6l-3.200-12a.9.9 0 0 1 .4-1z"/>';
  const bars = '<rect x="3.5" y="12" width="4.2" height="8" rx="1.1"/><rect x="9.9" y="4" width="4.2" height="16" rx="1.1"/><rect x="16.3" y="9" width="4.2" height="11" rx="1.1"/>';
  const heart = '<path d="M12 20.300C7 16.900 3.200 13.500 3.200 9.300A4.600 4.600 0 0 1 12 7.200a4.600 4.600 0 0 1 8.800 2.100c0 4.200-3.800 7.600-8.800 11z"/>';
  const glass = '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.500 15.500l5 5"/>';
  const I = {
    shelf: draw(books), shelfFill: draw(`<g fill="currentColor">${books}</g>`),
    heart: draw(heart), heartFill: draw(`<g fill="currentColor">${heart}</g>`),
    add: draw('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
    stats: draw(bars),
    search: draw(glass), searchBold: draw(glass, 2.7),
    plus: draw('<path d="M12 5v14M5 12h14"/>', 2.4),
    back: draw('<path d="M14.500 5l-7 7 7 7"/>', 2.4),
    gear: draw('<circle cx="12" cy="12" r="3.200"/><path d="M10.300 2.800h3.400l.5 2.500 1.600.9 2.400-.8 1.700 3-1.900 1.700v1.800l1.900 1.700-1.700 3-2.400-.8-1.600.9-.5 2.500h-3.400l-.5-2.500-1.600-.9-2.400.8-1.700-3 1.900-1.700v-1.800L4.100 8.400l1.700-3 2.400.8 1.600-.9z"/>'),
    light: draw('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19"/>'),
    dark: draw('<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>'),
    night: draw('<path d="M18 15.500A8 8 0 0 1 8.500 6a8 8 0 1 0 9.500 9.500z" fill="currentColor"/><path d="M17 3v5M14.500 5.500h5"/>'),
    play: draw('<path d="M8 5.500v13l11-6.500z" fill="currentColor"/>'),
    handle: draw('<path d="M4 8h16M4 12h16M4 16h16"/>'),
    minus: draw('<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M7 12h10" stroke="var(--bg)" stroke-width="2.400"/>'),
  };

  /* ---------- Words and numbers ---------- */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const money = (n) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
  const date = (iso) => new Date(`${iso}T00:00`).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const limit = (w) => (w.max === null ? 'No price limit' : `Up to ${money(w.max)}`);
  const pressing = (w) => (w.any || !w.pressing ? 'Any pressing' : w.pressing);
  /** "Up to $233 for all 6 · 1 has no limit" */
  function budget(list) {
    const priced = list.filter((w) => w.max !== null);
    const open = list.length - priced.length;
    if (!priced.length) return 'No price limits set';
    const total = money(priced.reduce((sum, w) => sum + w.max, 0));
    return open ? `Up to ${total} for ${priced.length} · ${open} with no limit` : `Up to ${total} for all ${list.length}`;
  }

  /* ---------- State ---------- */
  const state = {
    mode: MODES.includes(query.get('mode')) ? query.get('mode') : 'dark',
    wishes: window.DATA.wishes.map((w) => ({ ...w })),
    ownedCount: window.DATA.owned.length,
    stack: [{ name: 'home' }],
    sheet: null, menu: null, alert: null, toast: null,
    colors: null,
  };
  let config;
  let nodes = {};
  const find = (id) => state.wishes.find((w) => w.id === id);
  const top = () => state.stack[state.stack.length - 1];

  /* ---------- Chrome ---------- */
  const TABS = { shelf: ['Shelf', I.shelf, I.shelfFill], wishlist: ['Wishlist', I.heart, I.heartFill], add: ['Add', I.add, I.add], stats: ['Stats', I.stats, I.stats] };
  function tabBar() {
    const named = { search: 'search', scan: 'add' }[top().name];
    // `tabFor` and `extraTabs` are for mockups with a tab of their own.
    const on = named ?? config.tabFor?.(top()) ?? config.selectedTab;
    const tab = (key, label, icon, selected) =>
      `<button type="button" class="tab" data-act="tab" data-id="${key}" ${on === key ? 'aria-current="page"' : ''}>${on === key ? selected : icon}<span>${label}</span></button>`;
    return `<nav class="tabbar" aria-label="Main"><div class="tab-group glass">${config.tabs.map((k) => tab(k, ...(config.extraTabs?.[k] ?? TABS[k]))).join('')}</div><div class="tab-search glass">${tab('search', 'Search', I.search, I.searchBold)}</div></nav>`;
  }

  const modeButton = () => `<button type="button" class="mode-button" data-act="mode" aria-label="Appearance: ${state.mode}. Change it">${I[state.mode]}</button>`;
  const roundButton = (act, label, icon) => `<button type="button" class="round-button" data-act="${act}" aria-label="${label}">${icon}</button>`;

  const largeTitle = (title, actions, children = '') =>
    `<div class="compact-bar" aria-hidden="true"><span>${title}</span></div><header class="large-head"><div class="large-row"><h1>${title}</h1><div class="head-actions">${actions}</div></div>${children}</header>`;

  const segmented = (act, current, options, label, full = true) =>
    `<div class="segmented${full ? ' full' : ''}" role="group" aria-label="${label}">${Object.entries(options).map(([k, text]) => `<button type="button" data-act="${act}" data-id="${k}" aria-pressed="${k === current}">${text}</button>`).join('')}</div>`;

  const cover = (w, cls = '', alt = '') =>
    w.cover
      ? `<img class="cover ${cls}" src="${w.cover}" alt="${esc(alt)}" draggable="false">`
      : `<span class="cover cover-blank ${cls}" style="background:${w.spine}"${alt ? ` role="img" aria-label="${esc(alt)}"` : ' aria-hidden="true"'}><span class="cover-blank-title">${esc(w.title)}</span><span class="cover-blank-artist">${esc(w.artist)}</span></span>`;

  /* ---------- Empty ---------- */
  const emptyState = () => `<div class="empty wish-empty">
    <span class="empty-sleeve" aria-hidden="true">${I.heart}</span>
    <h2>No wishes yet</h2>
    <p class="muted">Tap the heart on any search result to save a record you are hunting for.</p>
    <button type="button" class="button primary" data-act="search">Search Discogs</button>
    <button type="button" class="button" data-act="scan">Scan a barcode</button>
  </div>`;

  /* ---------- Record page of a wish ---------- */
  function detail({ id }) {
    const w = find(id);
    if (!w) return config.home(state);
    const details = [['Label', w.label], ['Country', w.country], ['Format', '12", 33 rpm'], ['Looking for', pressing(w)]];
    return `<div class="screen detail">
      <div class="hero"><div class="disc is-wanted" aria-hidden="true"></div>${cover(w, '', `${w.title} cover`)}
        <div class="hero-bar">${roundButton('back', 'Back', I.back)}<button type="button" class="button" data-act="edit" data-id="${w.id}">Edit</button></div></div>
      <div class="detail-body">
        <div class="title-block"><h1>${esc(w.title)}</h1><p class="muted">${esc(w.artist)} · ${w.year} · 12"</p></div>
        <p class="edition">${I.heartFill}<span>On your wishlist, not on your shelf yet</span></p>
        <button type="button" class="button primary wide" data-act="bought" data-id="${w.id}">Mark as Bought</button>
        <dl class="tiles"><div><dt>Max price</dt><dd>${w.max === null ? 'No limit' : money(w.max)}</dd></div><div><dt>Priority</dt><dd>${PRIORITY[w.priority]}</dd></div><div><dt>Added</dt><dd>${date(w.added)}</dd></div></dl>
        ${w.note ? `<section class="side"><h2>Note</h2><p class="notes">${esc(w.note)}</p></section>` : ''}
        <section class="side"><h2>Listen first</h2><ol>${w.tracks.map((t) => `<li><button type="button" class="play" data-act="play" aria-label="Preview ${esc(t.title)}" aria-pressed="false">${I.play}</button><span class="pos muted">${t.pos}</span><span class="track-title">${esc(t.title)}</span><span class="muted small">${t.time}</span></li>`).join('')}</ol></section>
        <section class="side"><h2>Details</h2><dl class="details">${details.map(([k, v]) => `<div><dt class="muted">${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>
        <div class="actions in-card"><button type="button" class="button" data-act="link">Find copies on Discogs</button><button type="button" class="button" data-act="share">Share</button></div>
        <button type="button" class="button danger wide" data-act="remove" data-id="${w.id}">Remove from Wishlist</button>
      </div></div>`;
  }

  /* ---------- Adding from search ---------- */
  function search() {
    const result = (r) => {
      const wished = state.wishes.find((w) => w.rid === r.rid);
      return `<li class="with-action two-actions"><button type="button" class="result" data-act="link">
        <span class="result-main">${cover(r)}<span><span class="result-title">${esc(r.title)}</span><span class="muted small">${esc(r.artist)}</span><span class="accent small">${esc(r.format)}</span><span class="muted small">${esc(r.meta)}</span>${wished ? '<span class="accent small">On your wishlist</span>' : ''}</span></span></button>
        <span class="result-actions"><button type="button" class="button primary" data-act="collect" aria-label="Add ${esc(r.title)} to your collection">Add</button>
        <button type="button" class="round-button heart" data-act="heart" data-id="${r.rid}" aria-pressed="${Boolean(wished)}" aria-label="Wishlist ${esc(r.title)}, ${r.year}">${wished ? I.heartFill : I.heart}</button></span></li>`;
    };
    return `<div class="screen">${largeTitle('Search', segmented('noop', 'discogs', { collection: 'Collection', discogs: 'Discogs' }, 'Where to search', false),
      `<div class="search-field" role="search">${I.search}<input type="search" aria-label="Search Discogs" value="comet"></div>`)}
      <div class="results"><section><h2 class="section-label">Discogs releases of “comet”</h2><ul class="candidates">${window.DATA.results.map(result).join('')}</ul></section></div></div>`;
  }

  /* ---------- Checking a record in a shop ---------- */
  function scan() {
    const w = find('tidal-charts');
    const barcode = Array.from({ length: 38 }, (_, i) => `<i style="width:${[2, 4, 2, 6, 3][i % 5]}px"></i>`).join('');
    return `<div class="screen">${largeTitle('Add a record', '', segmented('noop', 'barcode', { barcode: 'Barcode', photo: 'Cover photo', type: 'Type' }, 'How to find it'))}
      <div class="page-body">
        <div class="viewfinder short"><div class="fake-barcode" aria-hidden="true">${barcode}</div><div class="frame"></div><p>Found 5 012345 678900</p></div>
        ${w ? `<section class="card match" aria-label="Match on your wishlist">
          <p class="match-flag" role="status">${I.heartFill}<span>On your wishlist</span></p>
          <div class="match-row">${cover(w, 'match-cover')}<div><p class="result-title">${esc(w.title)}</p><p class="muted small">${esc(w.artist)} · ${w.year}</p><p class="match-price">${limit(w)}</p><p class="muted small">${esc(pressing(w))}</p></div></div>
          ${w.note ? `<p class="small">${esc(w.note)}</p>` : ''}
          <button type="button" class="button primary wide" data-act="bought" data-id="${w.id}">Mark as Bought</button>
          <button type="button" class="button wide" data-act="open" data-id="${w.id}">View Wish</button>
        </section>` : '<p class="muted" role="status">Tidal Charts is no longer on your wishlist.</p>'}
      </div></div>`;
  }

  /* A stand-in for the shelf, for the options that change it. */
  function shelfHead(extra = '') {
    return largeTitle(`Collection <span class="muted">${state.ownedCount}</span>`, `${modeButton()}${extra}${roundButton('noop', 'Settings', I.gear)}`);
  }

  /* ---------- Sheets ---------- */
  const sheetShell = (name, id, title, confirm, body) => `<div class="scrim" data-act="close"></div>
    <form class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" data-form="${name}" data-id="${id}" tabindex="-1" novalidate>
      <div class="grabber" aria-hidden="true"></div>
      <header class="sheet-bar"><button type="button" class="button" data-act="close">Cancel</button><h2 id="sheet-title">${title}</h2><button type="submit" class="button primary">${confirm}</button></header>
      <div class="sheet-body">${body}</div></form>`;
  const item = (w) => `<div class="sheet-item">${cover(w)}<div><p class="result-title">${esc(w.title)}</p><p class="muted small">${esc(w.artist)} · ${w.year}</p></div></div>`;
  const select = (name, label) => `<label class="field"><span>${label}</span><select name="${name}">${GRADES.map((g) => `<option value="${g}">${g || 'Not graded'}</option>`).join('')}</select></label>`;

  const SHEETS = {
    bought: (w) => sheetShell('bought', w.id, 'Add to Collection', 'Add', `${item(w)}
      <fieldset><legend class="sr-only">Purchase</legend>
        <label class="field"><span>Price paid</span><input name="price" inputmode="decimal" autocomplete="off" placeholder="0.00" data-max="${w.max ?? ''}"></label>
        <label class="field"><span>Bought</span><input name="date" type="date" value="${today()}"></label>
        <label class="field"><span>Store</span><input name="store" autocomplete="off" placeholder="Optional"></label>
      </fieldset>
      <p class="footnote" data-over role="status">${w.max === null ? '' : `Your limit was ${money(w.max)}.`}</p>
      <fieldset><legend class="sr-only">Condition</legend>${select('media', 'Media')}${select('sleeve', 'Sleeve')}</fieldset>
      <p class="footnote">Artwork, tracklist, pressing details and your note come with it. It leaves your wishlist.</p>`),
    edit: (w) => sheetShell('edit', w.id, 'Edit Wish', 'Save', `${item(w)}
      ${config.ranked ? '' : segmented('priority', w.priority, PRIORITY, 'Priority')}
      <fieldset><legend class="sr-only">Wish</legend>
        <label class="field"><span>Max price</span><input name="max" inputmode="decimal" autocomplete="off" placeholder="No limit" value="${w.max ?? ''}"></label>
        <label class="check"><span>Any pressing will do</span><input type="checkbox" role="switch" class="switch" switch name="any" ${w.any ? 'checked' : ''}></label>
        <label class="field"><span>Note</span><textarea name="note" rows="3" placeholder="Where you saw it, what to check">${esc(w.note)}</textarea></label>
      </fieldset>
      <p class="footnote">${w.pressing ? `Turn the switch off to hold out for: ${esc(w.pressing)}.` : 'Turn the switch off to hold out for this pressing.'}</p>
      <button type="button" class="button danger wide" data-act="remove" data-id="${w.id}">Remove from Wishlist</button>`),
    /* A half-height look at a wish, used by the shelf option. */
    peek: (w) => `<div class="scrim" data-act="close"></div>
      <section class="sheet is-medium" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1">
        <div class="grabber" aria-hidden="true"></div>
        <header class="sheet-bar"><button type="button" class="button" data-act="edit" data-id="${w.id}">Edit</button><span></span><button type="button" class="button" data-act="close">Done</button></header>
        <div class="sheet-body">
          <div class="peek-head">${cover(w, 'peek-cover')}<div><h2 id="sheet-title">${esc(w.title)}</h2><p class="muted small">${esc(w.artist)} · ${w.year}</p><p class="small accent">${PRIORITY[w.priority]}</p></div></div>
          <dl class="tiles"><div><dt>Max price</dt><dd>${w.max === null ? 'No limit' : money(w.max)}</dd></div><div><dt>Looking for</dt><dd class="small">${esc(pressing(w))}</dd></div></dl>
          ${w.note ? `<p class="small">${esc(w.note)}</p>` : ''}
          <button type="button" class="button primary wide" data-act="bought" data-id="${w.id}">Mark as Bought</button>
          <div class="row grow"><button type="button" class="button flex" data-act="details" data-id="${w.id}">Tracks and Details</button></div>
        </div></section>`,
  };

  function menu({ id }) {
    const w = find(id);
    return `<div class="scrim blur" data-act="close"></div><div class="menu is-open" role="dialog" aria-modal="true" aria-label="${esc(w.title)}" tabindex="-1">
      <div class="menu-preview">${cover(w)}<p class="menu-title">${esc(w.title)}</p><p class="muted small">${esc(w.artist)} · ${limit(w)}</p></div>
      <div class="menu-list"><button type="button" data-act="bought" data-id="${id}">Mark as Bought</button><button type="button" data-act="edit" data-id="${id}">Edit</button><button type="button" data-act="share">Share</button><button type="button" class="destructive" data-act="remove" data-id="${id}">Remove from Wishlist</button></div></div>`;
  }

  const alert_ = ({ id }) => {
    const w = find(id);
    return `<div class="scrim"></div><div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="alert-title" tabindex="-1"><h2 id="alert-title">Remove from wishlist?</h2><p class="muted">“${esc(w.title)}” by ${esc(w.artist)}, with its price limit and note, will be removed.</p><div class="row"><button type="button" class="button" data-act="close">Cancel</button><button type="button" class="button danger" data-act="do-remove" data-id="${id}">Remove</button></div></div>`;
  };

  /* ---------- Drawing ---------- */
  const SCREENS = { detail, search, scan };

  function applyTheme() {
    const shown = state.sheet?.id ?? state.menu?.id ?? top().id;
    const w = find(shown) ?? (top().name === 'home' ? config.focus?.(state) : null);
    // Screens with no record of their own keep the last colours.
    if (w) state.colors = [w.spine, w.pop];
    else state.colors = config.colors?.(top(), state) ?? state.colors;
    const [main, pop] = state.colors ?? ['#161618', '#7fd1d9'];
    const root = document.documentElement;
    for (const [name, value] of Object.entries(themeFor(main, pop, state.mode))) root.style.setProperty(`--${name}`, value);
    root.style.colorScheme = state.mode === 'light' ? 'light' : 'dark';
  }

  let drawn = '';
  function render({ enter } = {}) {
    const screen = top();
    const key = `${screen.name}:${screen.id ?? ''}:${config.screenKey?.(state) ?? ''}`;
    const scroll = key === drawn ? nodes.app.querySelector('.screen')?.scrollTop : 0;
    drawn = key;
    const body = screen.name === 'home' ? config.home(state) : (config.screens?.[screen.name] ?? SCREENS[screen.name])(screen);
    nodes.app.innerHTML = `<main><div class="route"${enter ? ` data-enter="${enter}"` : ''}>${body}</div></main>${tabBar()}`;
    const el = nodes.app.querySelector('.screen');
    if (el) el.scrollTop = scroll;

    const w = state.sheet && find(state.sheet.id);
    // `alerts`, `sheets` and `menu` let a mockup draw layers about things other than a wish.
    const layer = state.alert ? (config.alerts?.[state.alert.name]?.(state.alert) ?? alert_(state.alert))
      : state.sheet && config.sheets?.[state.sheet.name] ? config.sheets[state.sheet.name](state.sheet)
      : state.sheet && w ? SHEETS[state.sheet.name](w)
      : state.menu ? (config.menu?.(state.menu) ?? menu(state.menu)) : '';
    const same = nodes.overlay.dataset.layer === layerKey();
    nodes.overlay.innerHTML = layer;
    nodes.overlay.dataset.layer = layerKey();
    nodes.overlay.classList.toggle('is-still', same);
    nodes.app.inert = Boolean(layer);
    if (layer && !same) nodes.overlay.querySelector('[role$="dialog"]')?.focus({ preventScroll: true });
    applyTheme();
    watchTitle();
  }
  // An alert drawn `over` a sheet is the same layer, so that the sheet does not slide in again beneath it.
  const layerKey = () => JSON.stringify(state.alert && !state.alert.over ? ['alert', state.alert.name, state.alert.id] : state.sheet ? [state.sheet.name, state.sheet.id] : state.menu ? ['menu', state.menu.id] : []);

  /* The large title shrinks into the bar once it has scrolled away. */
  let watcher;
  function watchTitle() {
    watcher?.disconnect();
    const title = nodes.app.querySelector('.large-row h1');
    const bar = nodes.app.querySelector('.compact-bar');
    if (!title || !bar) return;
    watcher = new IntersectionObserver(([e]) => bar.classList.toggle('is-shown', !e.isIntersecting), { root: title.closest('.screen'), rootMargin: '-44px 0px 0px 0px' });
    watcher.observe(title);
  }

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(text, action, run) {
    clearTimeout(toastTimer);
    nodes.toast.innerHTML = `<div class="toast glass"><span>${esc(text)}</span>${action ? `<button type="button" class="link">${action}</button>` : ''}</div>`;
    nodes.toast.querySelector('button')?.addEventListener('click', () => { nodes.toast.innerHTML = ''; run(); });
    toastTimer = setTimeout(() => (nodes.toast.innerHTML = ''), action ? 5000 : 2000);
  }

  /* ---------- Actions ---------- */
  const closeLayers = () => { state.sheet = null; state.menu = null; state.alert = null; };
  function push(screen) { closeLayers(); state.stack.push(screen); render({ enter: 'push' }); }
  function back() { if (state.stack.length > 1) state.stack.pop(); closeLayers(); render(); }

  function takeOut(id) {
    const index = state.wishes.findIndex((w) => w.id === id);
    const [gone] = state.wishes.splice(index, 1);
    if (top().name === 'detail' && top().id === id) state.stack.pop();
    return () => { state.wishes.splice(index, 0, gone); render(); };
  }

  const ACTIONS = {
    noop: () => toast('Not part of this mockup'),
    mode: () => { state.mode = MODES[(MODES.indexOf(state.mode) + 1) % MODES.length]; render(); },
    back,
    open: (id) => (config.open ? config.open(id) : push({ name: 'detail', id })),
    details: (id) => push({ name: 'detail', id }),
    search: () => push({ name: 'search' }),
    scan: () => push({ name: 'scan' }),
    bought: (id) => { closeLayers(); state.sheet = { name: 'bought', id }; render(); },
    edit: (id) => { closeLayers(); state.sheet = { name: 'edit', id }; render(); },
    close: () => { closeLayers(); render(); },
    menu: (id) => { closeLayers(); state.menu = { id }; render(); },
    remove: (id) => { closeLayers(); state.alert = { id }; render(); },
    'do-remove': (id) => { closeLayers(); takeOut(id); render(); },
    share: () => { closeLayers(); render(); toast('Opens the iPhone share sheet'); },
    link: () => toast('Opens the release on Discogs'),
    collect: () => toast('Adds it to your collection, as today'),
    play: (_, el) => el.setAttribute('aria-pressed', el.getAttribute('aria-pressed') !== 'true'),
    priority: (_, el) => el.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === el)),
    heart: (rid) => {
      const wished = state.wishes.find((w) => w.rid === rid);
      if (wished) return ACTIONS.remove(wished.id);
      const r = window.DATA.results.find((x) => x.rid === rid);
      state.wishes.push({ id: rid, rid, artist: r.artist, title: r.title, year: r.year, priority: 'want', max: null, any: true, pressing: r.format, vinyl: r.vinyl, label: r.meta, country: 'US', added: today(), note: '', spine: r.spine, pop: r.pop, cover: r.cover, tracks: [] });
      render();
      toast('Added to your wishlist', 'Set Price', () => ACTIONS.edit(rid));
    },
    tab: (key) => {
      closeLayers();
      if (key === 'search') { state.stack = [{ name: 'home' }, { name: 'search' }]; return render(); }
      if (key === 'add') { state.stack = [{ name: 'home' }, { name: 'scan' }]; return render(); }
      if (key === config.selectedTab) {
        const atRoot = state.stack.length === 1;
        state.stack = [{ name: 'home' }];
        config.onTab?.(state, atRoot);
        render();
        if (atRoot) nodes.app.querySelector('.screen')?.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      toast(`Opens ${TABS[key][0]}, as today`);
    },
  };

  const decimal = (text) => { const n = Number.parseFloat(String(text).replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };

  function submit(form) {
    if (config.submit?.(form)) return;
    const w = find(form.dataset.id);
    const field = (name) => form.elements[name];
    if (form.dataset.form === 'bought') {
      closeLayers();
      const undo = takeOut(w.id);
      state.ownedCount += 1;
      render();
      return toast(`${w.title} is on your shelf`, 'Undo', () => { state.ownedCount -= 1; undo(); });
    }
    w.max = decimal(field('max').value);
    w.any = field('any').checked;
    w.note = field('note').value.trim();
    const priority = form.querySelector('[data-act="priority"][aria-pressed="true"]');
    if (priority) w.priority = priority.dataset.id;
    closeLayers();
    render();
  }

  /* ---------- Gestures ---------- */
  function gestures(root) {
    let g = null;
    let swallow = false;
    const openRows = () => root.querySelectorAll('.swipe-row.is-open');
    const shut = (row) => { row.classList.remove('is-open'); row.querySelector('.swipe-content').style.transform = ''; row.querySelector('.swipe-actions').style.visibility = 'hidden'; };

    root.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      swallow = false;
      openRows().forEach((row) => !row.contains(e.target) && shut(row));
      const held = e.target.closest('[data-hold]');
      const row = e.target.closest('.swipe-row');
      const bar = e.target.closest('.sheet-bar, .grabber');
      const handle = e.target.closest('.handle');
      g = { x: e.clientX, y: e.clientY, kind: null, row, from: row?.classList.contains('is-open') ? -row.querySelector('.swipe-actions').offsetWidth : 0, sheet: bar && !e.target.closest('button') ? bar.closest('.sheet') : null, handle };
      if (held && !handle) g.timer = setTimeout(() => { if (!g || g.kind) return; swallow = true; g = null; ACTIONS.menu(held.dataset.hold); }, 500);
      if (handle) { g.kind = 'sort'; g.item = handle.closest('li'); g.item.classList.add('is-lifted'); e.preventDefault(); }
    });

    addEventListener('pointermove', (e) => {
      if (!g) return;
      if (e.pointerType === 'mouse' && !e.buttons) return end();
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (!g.kind) {
        if (Math.hypot(dx, dy) < 8) return;
        clearTimeout(g.timer);
        g.kind = g.sheet && dy > Math.abs(dx) ? 'sheet' : g.row && Math.abs(dx) > Math.abs(dy) ? 'swipe' : 'scroll';
        swallow = true;
      }
      if (g.kind === 'swipe') {
        const width = g.row.querySelector('.swipe-actions').offsetWidth;
        g.offset = Math.max(-width, Math.min(0, g.from + dx));
        g.row.classList.add('is-dragging');
        g.row.querySelector('.swipe-actions').style.visibility = 'visible';
        g.row.querySelector('.swipe-content').style.transform = `translateX(${g.offset}px)`;
      } else if (g.kind === 'sheet') {
        g.drop = Math.max(0, dy);
        g.sheet.style.transform = `translateY(${g.drop}px)`;
      } else if (g.kind === 'sort') {
        const others = [...g.item.parentElement.children].filter((li) => li !== g.item);
        const next = others.find((li) => e.clientY < li.getBoundingClientRect().top + li.offsetHeight / 2);
        if (next !== g.item.nextElementSibling) g.item.parentElement.insertBefore(g.item, next ?? null);
      }
    });

    function end() {
      if (!g) return;
      const done = g;
      g = null;
      clearTimeout(done.timer);
      if (done.kind === 'swipe') {
        const width = done.row.querySelector('.swipe-actions').offsetWidth;
        done.row.classList.remove('is-dragging');
        if (done.offset < -width / 2) { done.row.classList.add('is-open'); done.row.querySelector('.swipe-content').style.transform = `translateX(${-width}px)`; }
        else shut(done.row);
      } else if (done.kind === 'sheet') {
        if (done.drop > 110) ACTIONS.close();
        else done.sheet.style.transform = '';
      } else if (done.kind === 'sort') {
        done.item.classList.remove('is-lifted');
        config.onReorder([...done.item.parentElement.children].map((li) => li.dataset.id));
        render();
      }
    }
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);

    root.addEventListener('contextmenu', (e) => {
      const held = e.target.closest('[data-hold]');
      if (held) { e.preventDefault(); clearTimeout(g?.timer); g = null; ACTIONS.menu(held.dataset.hold); }
    });

    root.addEventListener('click', (e) => {
      if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); return; }
      const open = e.target.closest('.swipe-row.is-open');
      if (open && !e.target.closest('.swipe-actions')) { shut(open); return; }
      const el = e.target.closest('[data-act]');
      if (!el) return;
      const act = el.dataset.act;
      (config.actions?.[act] ?? ACTIONS[act])?.(el.dataset.id, el);
    }, true);

    root.addEventListener('submit', (e) => { e.preventDefault(); submit(e.target); });
    root.addEventListener('input', (e) => {
      if (e.target.name !== 'price') return;
      const max = decimal(e.target.dataset.max), paid = decimal(e.target.value);
      if (max === null) return;
      e.target.form.querySelector('[data-over]').textContent = paid !== null && paid > max ? `${money(Math.round((paid - max) * 100) / 100)} over your limit of ${money(max)}.` : `Your limit was ${money(max)}.`;
    });

    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && (state.sheet || state.menu || state.alert)) ACTIONS.close();
      // Reordering without a drag, for keyboards.
      const handle = e.target.closest?.('.handle');
      if (!handle || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      const li = handle.closest('li'), ids = [...li.parentElement.children].map((x) => x.dataset.id);
      const at = ids.indexOf(li.dataset.id), to = at + (e.key === 'ArrowUp' ? -1 : 1);
      if (to < 0 || to >= ids.length) return;
      ids.splice(to, 0, ...ids.splice(at, 1));
      config.onReorder(ids);
      render();
      nodes.app.querySelector(`li[data-id="${li.dataset.id}"] .handle`)?.focus();
    });
  }

  /* ---------- Start ---------- */
  function start(options) {
    config = options;
    if (query.get('text') === 'large') document.documentElement.style.fontSize = '23px';
    // ?still=1 draws without movement, for screenshots.
    document.documentElement.classList.toggle('still', query.has('still'));
    document.documentElement.classList.toggle('native-switch', 'switch' in HTMLInputElement.prototype);
    document.addEventListener('touchstart', () => {}, { passive: true });
    const root = document.getElementById('root');
    root.innerHTML = `<div class="statusbar" aria-hidden="true"><span>9:41</span><i class="island"></i><span class="signal"><b></b><b></b><b></b><b></b><em></em></span></div>
      <div class="app has-tabs"></div><div class="overlay"></div><div class="toast-zone" role="status" aria-live="polite"></div><i class="homebar" aria-hidden="true"></i>`;
    nodes = { app: root.querySelector('.app'), overlay: root.querySelector('.overlay'), toast: root.querySelector('.toast-zone') };
    gestures(root);

    // ?screen= opens a shared screen directly, for the overview page and screenshots.
    const id = query.get('id') ?? 'tidal-charts';
    const screen = query.get('screen');
    if (screen === 'search' || screen === 'scan') state.stack.push({ name: screen });
    if (screen === 'detail') state.stack.push({ name: 'detail', id });
    if (screen === 'bought' || screen === 'edit' || screen === 'peek') { state.sheet = { name: screen, id }; state.colors = [find(id).spine, find(id).pop]; }
    if (screen === 'menu') state.menu = { id };
    if (screen === 'remove') state.alert = { id };
    if (screen === 'empty') state.wishes = [];
    config.start?.(state, screen);
    render();
    if (screen === 'swipe') {
      const row = nodes.app.querySelector('.swipe-row');
      row.classList.add('is-open');
      row.querySelector('.swipe-actions').style.visibility = 'visible';
      row.querySelector('.swipe-content').style.transform = `translateX(${-row.querySelector('.swipe-actions').offsetWidth}px)`;
    }
  }

  return { start, render, push, back, closeLayers, find, state, I, esc, money, date, limit, pressing, budget, PRIORITY, cover, largeTitle, segmented, modeButton, roundButton, shelfHead, emptyState, toast };
})();
