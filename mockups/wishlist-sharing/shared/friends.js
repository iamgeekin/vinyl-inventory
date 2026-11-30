/*
 * Wishlist sharing: the invented friends, and the screens, sheets and behaviour that all
 * three options share. An option supplies only its home screen and where the entry points
 * sit. This builds on ../../wishlist/shared (ui.js, data.js, theme.js), which does the
 * phone chrome, the colours from the cover, sheets, alerts, toasts and gestures.
 */
window.Friends = (() => {
  const W = window.Wish;
  const { I, esc } = W;
  const query = new URLSearchParams(location.search);
  // ?still=1 draws without movement or waiting, for screenshots.
  const still = query.has('still');
  const TODAY = '2026-11-29';
  const GROUPS = { grail: 'Grails', want: 'Wanted', maybe: 'Maybe' };

  /* ---------- Icons, drawn like src/components/Icons.tsx ---------- */
  const draw = (body, width = 1.8) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const people = '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.500c0-3.300 2.700-5.500 6-5.500s6 2.200 6 5.500"/><circle cx="17.200" cy="9.200" r="2.600"/><path d="M17 14c2.600.1 4 1.900 4 4.400"/>';
  const J = {
    share: draw('<path d="M12 15V3.500M8 7l4-3.500L16 7"/><path d="M7 10H6a1 1 0 0 0-1 1v8.500a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V11a1 1 0 0 0-1-1h-1"/>'),
    people: draw(people),
    peopleFill: draw(`<g fill="currentColor">${people}</g>`),
    personAdd: draw('<circle cx="10" cy="8" r="3.400"/><path d="M3.500 19.500c0-3.400 2.800-5.500 6.500-5.500 1.400 0 2.600.3 3.600 1"/><path d="M18 11v6M15 14h6"/>'),
    refresh: draw('<path d="M20 12a8 8 0 1 1-2.500-5.800"/><path d="M20 4v5h-5"/>'),
    lock: draw('<rect x="5" y="11" width="14" height="9.500" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    scan: draw('<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M8 12h8"/>'),
    paste: draw('<rect x="6" y="5" width="12" height="15.500" rx="2"/><path d="M9.500 5V4h5v1"/>'),
    more: draw('<circle cx="6" cy="12" r="1.200" fill="currentColor"/><circle cx="12" cy="12" r="1.200" fill="currentColor"/><circle cx="18" cy="12" r="1.200" fill="currentColor"/>', 2),
    check: draw('<path d="M5 12.500l4.500 4.500L19 7.500"/>', 2.400),
    offline: draw('<path d="M3 3l18 18"/><path d="M8.500 15.500a5 5 0 0 1 7 0M5 12a10 10 0 0 1 4-2.500M19 12a10 10 0 0 0-3.500-2.300"/>'),
  };

  /* ---------- Invented records, with covers drawn here so that nothing needs downloading ---------- */
  const lum = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  /** Black or white lettering, whichever reads better on this colour. */
  const ink = (bg) => (lum(bg) > 0.18 ? '#15151a' : '#fbf7ee');

  const art = (kind, [bg, fg, pop], title, artist) => {
    const shapes = {
      rings: [150, 118, 86, 54].map((r) => `<ellipse cx="236" cy="150" rx="${r * 1.2}" ry="${r}" fill="none" stroke="${fg}" stroke-width="5"/>`).join('') + `<circle cx="236" cy="150" r="22" fill="${pop}"/>`,
      sun: [170, 130, 90, 50].map((r, i) => `<path d="M${200 - r} 250a${r} ${r} 0 0 1 ${r * 2} 0z" fill="${[pop, bg, fg, pop][i]}"/>`).join('') + `<rect y="250" width="400" height="10" fill="${fg}"/>`,
      stripes: [40, 92, 130, 188, 236, 290, 334].map((x, i) => `<rect x="${x}" width="${[26, 12, 34, 14, 28, 10, 22][i]}" height="260" fill="${i % 2 ? pop : fg}"/>`).join(''),
      moon: `<circle cx="228" cy="140" r="84" fill="${fg}"/><circle cx="196" cy="116" r="78" fill="${bg}"/><circle cx="92" cy="72" r="5" fill="${fg}"/><circle cx="324" cy="236" r="4" fill="${fg}"/><circle cx="64" cy="210" r="3" fill="${pop}"/>`,
      grid: Array.from({ length: 16 }, (_, i) => `<rect x="${70 + (i % 4) * 68}" y="${34 + Math.floor(i / 4) * 52}" width="44" height="30" rx="4" fill="${(i * 7 + (i >> 2)) % 3 === 0 ? pop : fg}" opacity="${0.45 + ((i * 5) % 6) * 0.1}"/>`).join(''),
      wave: [0, 1, 2, 3].map((i) => `<path d="M0 ${90 + i * 34} q50 -36 100 0 t100 0 t100 0 t100 0" fill="none" stroke="${i === 1 ? pop : fg}" stroke-width="${i === 1 ? 9 : 6}"/>`).join(''),
      tri: `<path d="M60 262L170 70l110 192z" fill="${fg}"/><path d="M180 262L270 108l90 154z" fill="${pop}"/><path d="M116 262l54-90 54 90z" fill="${bg}"/>`,
      blocks: `<rect x="60" y="50" width="170" height="170" fill="${fg}"/><rect x="150" y="100" width="190" height="130" fill="${pop}" opacity="0.92"/><rect x="150" y="100" width="80" height="120" fill="${bg}" opacity="0.5"/>`,
    };
    const text = ink(bg);
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><rect width="400" height="400" fill="${bg}"/>${shapes[kind]}` +
      `<text x="28" y="344" font-family="Georgia, serif" font-size="34" font-weight="700" fill="${text}">${esc(title)}</text>` +
      `<text x="28" y="374" font-family="Helvetica, Arial, sans-serif" font-size="15" letter-spacing="3" fill="${text}" opacity="0.8">${esc(artist.toUpperCase())}</text></svg>`);
  };

  const track = (...titles) => titles.map((title, i) => ({ pos: i < 2 ? `A${i + 1}` : 'B1', title, time: ['3:41', '4:12', '5:03'][i] }));
  const CATALOGUE = {
    'slow-harvest': ['Lantern Fields', 'Slow Harvest', 2021, 'sun', ['#3a2410', '#f1d9a7', '#e08a2c'], 'Amber', track('First Cut', 'Threshing Floor', 'Slow Harvest')],
    lacquer: ['Bram Delacroix', 'Lacquer', 1971, 'sun', ['#590d22', '#ffccd5', '#ffb347'], 'Black', track('Gloss', 'Candle Smoke', 'The Long Varnish')],
    'quiet-machines': ['Oda Vance', 'Quiet Machines', 2017, 'grid', ['#16202c', '#8fb4d9', '#f2c94c'], 'Black', track('Idle Hum', 'Relay', 'Quiet Machines')],
    'ferry-weather': ['The Salt Lines', 'Ferry Weather', 2012, 'wave', ['#0f4c5c', '#e0fbfc', '#ee964b'], 'Black', track('Crossing', 'Salt on the Rail', 'Last Boat')],
    'after-hours-mass': ['Neon Parish', 'After Hours Mass', 1986, 'tri', ['#2a0f3d', '#f7a1d0', '#5ee6d0'], 'Black', track('Kyrie', 'Neon Psalm', 'Benediction')],
    fold: ['Sunday Static', 'Fold', 2020, 'blocks', ['#2d6a4f', '#d8f3dc', '#ffb703'], 'Green', track('Crease', 'Half Light', 'Unfolding')],
    'wet-paint': ['Marlow & Finch', 'Wet Paint', 1999, 'blocks', ['#f1e4cf', '#1f3a5f', '#d6452b'], 'Black', track('Primer', 'Do Not Touch', 'Wet Paint')],
    kagami: ['Tomo Arai', 'Kagami', 2019, 'rings', ['#7a1f2b', '#f6d6c9', '#ffd166'], 'Red', track('Hikari', 'Kagami', 'Yoru no Mado')],
    'open-windows': ['Dust & Daylight', 'Open Windows', 1978, 'stripes', ['#e9d8a6', '#005f73', '#ae2012'], 'Black', track('Morning Draught', 'Curtains', 'Open Windows')],
    'pale-shore': ['Hollow Coast', 'Pale Shore', 2014, 'wave', ['#33415c', '#c9d6df', '#e9c46a'], 'Clear', track('Low Tide', 'Driftwood', 'Pale Shore')],
    'ten-thousand-birds': ['Wren Ocampo', 'Ten Thousand Birds', 2023, 'moon', ['#264653', '#e9f5db', '#e76f51'], 'Black', track('Murmuration', 'Ten Thousand Birds', 'Roost')],
    'small-hours': ['Ivy Kessler', 'Small Hours', 2024, 'moon', ['#1b2a49', '#f4e6c3', '#f4a261'], 'Blue', track('Two A.M.', 'Streetlight', 'Small Hours')],
  };

  /** One friend's wish: a release, plus the four things the friend decided about it. */
  function wish(slug, priority, { max = null, any = true, pressing = '', note = '', added = '2026-08-01' } = {}) {
    if (slug === 'tidal-charts') {
      // The same release as one of yours, so that its heart shows it is on your wishlist.
      const mine = window.DATA.wishes.find((w) => w.id === slug);
      return { ...mine, priority, max, any, pressing, note, added };
    }
    const [artist, title, year, kind, colors, vinyl, tracks] = CATALOGUE[slug];
    return { id: slug, rid: slug, artist, title, year, priority, max, any, pressing, vinyl, label: 'Invented Records', country: 'UK', added, note, spine: colors[0], pop: colors[2], cover: art(kind, colors, title, artist), tracks };
  }

  const FRIENDS = () => [
    {
      id: 'sam', name: 'Sam', code: 'WISH-S4M12-8BQ7K-HT9RD-X3NVC', status: 'ok', updated: 'Yesterday', lastSeen: '2026-11-25', limits: true, notes: true,
      wishes: [
        wish('slow-harvest', 'grail', { max: 90, any: false, pressing: '2021 first pressing, amber vinyl', note: 'Check the lyric sleeve is there.', added: '2026-03-02' }),
        wish('lacquer', 'grail', { max: 120, any: false, pressing: '1971 original pressing', added: '2026-05-14' }),
        wish('tidal-charts', 'want', { max: 70, added: '2026-06-20', note: 'Would take any pressing, blue if possible.' }),
        wish('quiet-machines', 'want', { max: 30, added: '2026-08-09' }),
        wish('ferry-weather', 'want', { max: 25, added: '2026-11-26' }),
        wish('after-hours-mass', 'maybe', { added: '2026-09-17', note: 'Only if it is cheap.' }),
        wish('fold', 'maybe', { max: 22, added: '2026-11-28' }),
      ],
    },
    {
      // Priya hides her price limits and notes: the page and the sorting adapt.
      id: 'priya', name: 'Priya', code: 'WISH-P7R1Y-A2M5K-D9XQ3-T6HNB', status: 'ok', updated: '3 weeks ago', lastSeen: '2026-11-08', limits: false, notes: false,
      wishes: [
        wish('kagami', 'grail', { any: false, pressing: '2019 first pressing, red vinyl', added: '2026-04-11' }),
        wish('wet-paint', 'want', { added: '2026-06-01' }),
        wish('open-windows', 'want', { added: '2026-07-23' }),
        wish('slow-harvest', 'want', { added: '2026-09-30' }),
        wish('pale-shore', 'maybe', { added: '2026-10-12' }),
      ],
    },
    {
      id: 'marcus', name: 'Marcus', code: 'WISH-M4RC5-0Q8TZ-K2WD7-JN3VH', status: 'gone', updated: '12 Oct', lastSeen: '2026-10-12', limits: true, notes: true,
      wishes: [],
    },
  ];

  // Found by a code that is not yet on the list, and what comes back when Marcus makes a new one.
  const DANA = {
    id: 'dana', name: 'Dana', code: 'WISH-D4N4K-7TQ2M-X9HRB-3V6PC', status: 'ok', updated: 'Just now', lastSeen: null, limits: true, notes: false,
    wishes: [
      wish('ten-thousand-birds', 'grail', { max: 40, any: false, pressing: '2023 first pressing', added: '2026-10-01' }),
      wish('kagami', 'want', { max: 38, added: '2026-09-11' }),
      wish('small-hours', 'want', { max: 32, added: '2026-11-02' }),
      wish('ferry-weather', 'maybe', { max: 20, added: '2026-08-19' }),
      wish('pale-shore', 'maybe', { max: 24, added: '2026-07-04' }),
    ],
  };
  const MARCUS_BACK = [wish('fold', 'grail', { max: 30, added: '2026-06-06' }), wish('lacquer', 'want', { max: 100, added: '2026-07-07' }), wish('after-hours-mass', 'maybe', { max: 25, added: '2026-08-08' })];
  const MY_CODE = 'WISH-7K2QM-9XH4D-W3TRB-6PNVC';
  const MARCUS_NEW_CODE = 'WISH-M4RC9-2K7XQ-VD5TH-8BN3J';

  /* ---------- State ---------- */
  const clone = (f) => ({ ...f, wishes: f.wishes.map((w) => ({ ...w })) });
  const state = {
    friends: FRIENDS(),
    share: { on: true, name: 'Alex', limits: true, notes: false, code: MY_CODE },
    // Which list a home screen shows: your own or your friends'. The options decide how it is chosen.
    view: 'mine',
    fsort: 'priority',
    mine: { sort: 'priority' },
    lookup: null,
  };
  const friend = (id) => state.friends.find((f) => f.id === id);
  const split = (id) => { const [fid, wid] = id.split('~'); const f = friend(fid); return { f, w: f?.wishes.find((w) => w.id === wid) }; };
  const mineHas = (rid) => W.state.wishes.find((w) => w.rid === rid);
  const isNew = (f, w) => Boolean(f.lastSeen) && w.added > f.lastSeen;
  /** What this device holds of a friend's list: wishes added since the last visit only arrive with a fetch. */
  const visible = (f) => f.wishes.filter((w) => f.fetched || !isNew(f, w));
  const shortDate = (iso) => new Date(`${iso}T00:00`).toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
  const top = () => W.state.stack[W.state.stack.length - 1];
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const timers = new Map();

  /* ---------- Small pieces ---------- */
  const avatar = (f) => {
    const bg = f.wishes[0]?.spine ?? '#3a3a42';
    return `<span class="avatar" style="background:${bg};color:${ink(bg)}" aria-hidden="true">${esc(f.name[0])}</span>`;
  };
  const stack = (wishes) => wishes.length
    ? `<span class="cover-stack" aria-hidden="true">${wishes.slice(0, 3).reverse().map((w, i, a) => `<img src="${w.cover}" alt="" draggable="false" style="--i:${a.length - 1 - i}">`).join('')}</span>`
    : `<span class="cover-stack is-empty" aria-hidden="true">${J.lock}</span>`;
  const meta = (f) => f.refreshing ? 'Updating…'
    : f.status === 'gone' ? '<span class="error">Stopped sharing</span>'
    : `${plural(visible(f).length, 'wish', 'wishes')} · Updated ${esc(f.updated.toLowerCase())}`;

  /** A friend as a row of the list of friends. */
  const friendRow = (f) => `<div class="swipe-row">
    <div class="swipe-actions" style="visibility:hidden"><button type="button" class="swipe-edit" data-act="noop" data-id="${f.id}">Rename</button><button type="button" class="swipe-delete" data-act="unfollow" data-id="${f.id}">Remove</button></div>
    <div class="swipe-content"><div class="wish friend" data-hold="friend:${f.id}">
      <button type="button" class="wish-open" data-act="friend" data-id="${f.id}">${stack(f.wishes)}<span class="wish-words"><span class="result-title">${esc(f.name)}</span><span class="muted small">${meta(f)}</span></span></button>
    </div></div></div>`;

  /** Whether your own wishlist is shared, and the way to change that. */
  const shareCard = () => state.share.on
    ? `<section class="card share-card" aria-label="Your shared wishlist"><div class="row grow"><span class="share-badge">${J.share}</span>
        <div class="share-words"><p class="result-title">Your wishlist is shared</p><p class="muted small">As ${esc(state.share.name)} · ${plural(W.state.wishes.length, 'wish', 'wishes')}</p></div>
        <button type="button" class="button" data-act="share-sheet">Manage</button></div></section>`
    : `<section class="card share-card" aria-label="Share your wishlist"><div class="row grow"><span class="share-badge">${J.share}</span>
        <div class="share-words"><p class="result-title">Share your wishlist</p><p class="muted small">Friends get a code or link, and see what you want.</p></div></div>
        <button type="button" class="button primary wide" data-act="share-sheet">Share Wishlist</button></section>`;

  const friendsEmpty = () => `<div class="empty wish-empty">
    <span class="empty-sleeve" aria-hidden="true">${J.people}</span>
    <h2>No friends yet</h2>
    <p class="muted">Add a friend’s wishlist code to see what they are hunting for, or share yours.</p>
    <button type="button" class="button primary" data-act="follow-sheet">Add a Friend’s Wishlist</button>
    <button type="button" class="button" data-act="share-sheet">Share My Wishlist</button>
  </div>`;

  /** What the Friends view shows: your sharing card, then the lists you follow. */
  const friendsBody = () => !state.friends.length
    ? `<div class="wish-list">${shareCard()}</div>${friendsEmpty()}`
    : `<div class="wish-list">${shareCard()}
        <section class="group"><h2 class="section-label">Friends’ wishlists</h2><div class="rows">${state.friends.map(friendRow).join('')}</div></section>
        <p class="summary">Each list updates when you open it.</p></div>`;

  /* ---------- Your own wishlist, as the app shows it ---------- */
  const SORTS = { priority: 'Priority', price: 'Price', added: 'Added' };
  const ORDER = { price: (a, b) => (a.max ?? Infinity) - (b.max ?? Infinity), added: (a, b) => b.added.localeCompare(a.added) };
  function groups(wishes, sort, labels = GROUPS) {
    if (sort !== 'priority') return [[sort === 'price' ? 'Lowest limit first' : 'Newest first', [...wishes].sort(ORDER[sort])]];
    return Object.entries(labels).map(([key, label]) => [label, wishes.filter((w) => w.priority === key)]).filter(([, list]) => list.length);
  }
  const mineRow = (w) => `<div class="swipe-row">
    <div class="swipe-actions" style="visibility:hidden"><button type="button" class="swipe-edit" data-act="edit" data-id="${w.id}">Edit</button><button type="button" class="swipe-delete" data-act="remove" data-id="${w.id}">Remove</button></div>
    <div class="swipe-content"><div class="wish" data-hold="${w.id}">
      <button type="button" class="wish-open" data-act="open" data-id="${w.id}">${W.cover(w)}<span class="wish-words"><span class="result-title">${esc(w.title)}</span><span class="muted small">${esc(w.artist)} · ${w.year}</span><span class="wish-price">${W.limit(w)}</span><span class="muted small">${esc(W.pressing(w))}</span></span></button>
      <button type="button" class="button" data-act="bought" data-id="${w.id}" aria-label="Mark ${esc(w.title)} as bought">Bought</button>
    </div></div></div>`;
  const sortChips = () => `<div class="chips">${W.segmented('sort', state.mine.sort, SORTS, 'Sort by', false)}</div>`;
  const mineBody = () => {
    const wishes = W.state.wishes;
    if (!wishes.length) return W.emptyState();
    return `<div class="wish-list"><p class="summary">${W.budget(wishes)}</p>${groups(wishes, state.mine.sort)
      .map(([label, list]) => `<section class="group"><h2 class="section-label">${label}</h2><div class="rows">${list.map(mineRow).join('')}</div></section>`).join('')}</div>`;
  };

  /* ---------- A friend's wishlist ---------- */
  /** What arrived since the last visit goes first, under its own heading, while the sort is by priority. */
  function friendGroups(f, sort) {
    const shown = visible(f);
    const fresh = shown.filter((w) => isNew(f, w));
    if (sort !== 'priority' || !fresh.length) return groups(shown, sort);
    return [[`New since ${shortDate(f.lastSeen)}`, fresh], ...groups(shown.filter((w) => !isNew(f, w)), sort)];
  }

  const statusLine = (f) => {
    if (f.refreshing) return `<p class="sync-line" role="status"><span><span class="spin" aria-hidden="true"></span>Updating…</span></p>`;
    const fresh = visible(f).filter((w) => isNew(f, w)).length;
    const text = f.offline ? `Last updated ${esc(f.updated)}` : `Updated ${esc(f.updated.toLowerCase())}${fresh ? ` · ${fresh} new` : ''}`;
    return `<div class="sync-line" role="status"><span>${text}</span><button type="button" class="link" data-act="refresh" data-id="${f.id}" aria-label="Refresh ${esc(f.name)}’s wishlist">${J.refresh}Refresh</button></div>`;
  };

  const friendWishRow = (f, w) => {
    const mine = mineHas(w.rid);
    const id = `${f.id}~${w.id}`;
    const price = f.limits ? `<span class="wish-price">${w.max == null ? 'No price limit' : `Up to ${W.money(w.max)}`}</span>` : '';
    return `<div class="wish"><button type="button" class="wish-open" data-act="fopen" data-id="${id}">${W.cover(w)}<span class="wish-words">
        <span class="result-title">${esc(w.title)}${isNew(f, w) ? ' <span class="new-tag">New</span>' : ''}</span>
        <span class="muted small">${esc(w.artist)} · ${w.year}</span>${price}<span class="muted small">${esc(W.pressing(w))}</span></span></button>
      <button type="button" class="round-button heart" data-act="fheart" data-id="${id}" aria-pressed="${Boolean(mine)}" aria-label="${mine ? `${esc(w.title)} is on your wishlist` : `Add ${esc(w.title)} to your wishlist`}">${mine ? I.heartFill : I.heart}</button></div>`;
  };

  const navBar = (title, end = '') => `<header class="navbar"><div class="navbar-row"><div>${W.roundButton('back', 'Back', I.back)}</div><h1>${title}</h1><div class="end">${end}</div></div></header>`;

  function gonePage(f) {
    return `<div class="empty wish-empty"><span class="empty-sleeve" aria-hidden="true">${J.lock}</span>
      <h2>${esc(f.name)} stopped sharing</h2>
      <p class="muted">Their code no longer works, and their list has been taken off this device. They may have made a new code. Ask them, then enter it here.</p>
      <button type="button" class="button primary" data-act="enter-code" data-id="${f.id}">Enter a New Code</button>
      <button type="button" class="button danger" data-act="unfollow" data-id="${f.id}">Remove ${esc(f.name)}</button></div>`;
  }

  function friendPage({ id }) {
    const f = friend(id);
    if (!f) return '';
    const head = navBar(`${esc(f.name)}’s Wishlist`, W.roundButton('fmenu', `More about ${f.name}’s wishlist`, J.more));
    if (f.status === 'gone') return `<div class="screen friend-page">${head}${gonePage(f)}</div>`;
    const sorts = f.limits ? SORTS : { priority: SORTS.priority, added: SORTS.added };
    const sort = sorts[state.fsort] ? state.fsort : 'priority';
    const offline = f.offline ? `<div class="notice" role="status">${J.offline}<span>You are offline. This is ${esc(f.name)}’s wishlist as it was on ${esc(f.updated)}.</span></div>` : '';
    return `<div class="screen friend-page">${head}
      <div class="friend-controls">${W.segmented('fsort', sort, sorts, 'Sort by')}</div>
      <div class="wish-list">${offline}${statusLine(f)}
        ${f.limits ? `<p class="summary">${W.budget(visible(f))}</p>` : ''}
        ${friendGroups(f, sort).map(([label, list]) => `<section class="group"><h2 class="section-label">${label}</h2><div class="rows">${list.map((w) => friendWishRow(f, w)).join('')}</div></section>`).join('')}
      </div></div>`;
  }

  function fwishPage({ id }) {
    const { f, w } = split(id);
    if (!w) return '';
    const mine = mineHas(w.rid);
    const tiles = [['Priority', W.PRIORITY[w.priority]]];
    if (f.limits) tiles.push(['Max price', w.max == null ? 'No limit' : W.money(w.max)]);
    tiles.push(['Added', W.date(w.added)]);
    const details = [['Label', w.label], ['Country', w.country], ['Format', '12", 33 rpm'], ['Looking for', W.pressing(w)]];
    return `<div class="screen detail">
      <div class="hero"><div class="disc is-wanted" aria-hidden="true"></div>${W.cover(w, '', `${w.title} cover`)}
        <div class="hero-bar">${W.roundButton('back', 'Back', I.back)}<span></span></div></div>
      <div class="detail-body">
        <div class="title-block"><h1>${esc(w.title)}</h1><p class="muted">${esc(w.artist)} · ${w.year} · 12"</p></div>
        <p class="edition">${J.people}<span>${esc(f.name)} wants this</span></p>
        <button type="button" class="button${mine ? '' : ' primary'} wide" data-act="fheart" data-id="${id}">${mine ? `${I.heartFill}On Your Wishlist` : `${I.heart}Add to My Wishlist`}</button>
        <dl class="tiles">${tiles.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        ${f.notes && w.note ? `<section class="side"><h2>${esc(f.name)}’s note</h2><p class="notes">${esc(w.note)}</p></section>` : ''}
        <section class="side"><h2>Listen first</h2><ol>${w.tracks.map((t) => `<li><button type="button" class="play" data-act="play" aria-label="Preview ${esc(t.title)}" aria-pressed="false">${I.play}</button><span class="pos muted">${t.pos}</span><span class="track-title">${esc(t.title)}</span><span class="muted small">${t.time}</span></li>`).join('')}</ol></section>
        <section class="side"><h2>Details</h2><dl class="details">${details.map(([k, v]) => `<div><dt class="muted">${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>
        <div class="actions in-card"><button type="button" class="button" data-act="link">Find copies on Discogs</button><button type="button" class="button" data-act="share">Share</button></div>
      </div></div>`;
  }

  /* ---------- In a shop: friends who want what you scanned (an idea, not a decision) ---------- */
  function shop() {
    const barcode = Array.from({ length: 38 }, (_, i) => `<i style="width:${[2, 4, 2, 6, 3][i % 5]}px"></i>`).join('');
    const found = state.friends.filter((f) => f.status === 'ok').map((f) => ({ f, w: f.wishes.find((x) => x.id === 'slow-harvest') })).filter((x) => x.w);
    if (!found.length) return `<div class="screen">${W.largeTitle('Add a record', '', '')}<div class="empty"><p class="muted">No friend wants this record.</p></div></div>`;
    const row = ({ f, w }) => `<button type="button" class="friend-want" data-act="fopen" data-id="${f.id}~${w.id}">${avatar(f)}<span class="wish-words"><span class="result-title">${esc(f.name)}</span><span class="small">${W.PRIORITY[w.priority]}${f.limits ? ` · ${w.max == null ? 'no limit' : `up to ${W.money(w.max)}`}` : ''}</span><span class="muted small">${esc(W.pressing(w))}</span></span></button>`;
    return `<div class="screen">${W.largeTitle('Add a record', '', W.segmented('noop', 'barcode', { barcode: 'Barcode', photo: 'Cover photo', type: 'Type' }, 'How to find it'))}
      <div class="page-body">
        <div class="viewfinder short"><div class="fake-barcode" aria-hidden="true">${barcode}</div><div class="frame"></div><p>Found 5 012345 678911</p></div>
        <section class="card match" aria-label="Friends who want this">
          <p class="match-flag" role="status">${J.people}<span>${found.length === 1 ? `${esc(found[0].f.name)} wants this` : `${found.length} friends want this`}</span></p>
          <div class="match-row">${W.cover(found[0].w, 'match-cover')}<div><p class="result-title">${esc(found[0].w.title)}</p><p class="muted small">${esc(found[0].w.artist)} · ${found[0].w.year}</p></div></div>
          <div class="friend-wants">${found.map(row).join('')}</div>
          <p class="muted small">As of each friend’s last visit here. Nothing is fetched in the shop.</p>
        </section></div></div>`;
  }

  /* ---------- Layers ---------- */
  const shell = (name, title, left, right, body, extra = '') => `<div class="scrim" data-act="close"></div>
    <form class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" data-form="${name}" tabindex="-1" novalidate>
      <div class="grabber" aria-hidden="true"></div>
      <header class="sheet-bar">${left}<h2 id="sheet-title">${title}</h2>${right}</header>
      <div class="sheet-body">${body}</div></form>${extra}`;

  const toggles = (s) => `<fieldset><legend>What friends see</legend>
      <label class="check"><span>Price limits</span><input type="checkbox" role="switch" class="switch" switch name="limits" ${s.limits ? 'checked' : ''}></label>
      <label class="check"><span>Notes</span><input type="checkbox" role="switch" class="switch" switch name="notes" ${s.notes ? 'checked' : ''}></label>
    </fieldset>`;

  function shareSheet() {
    const s = state.share;
    const count = plural(W.state.wishes.length, 'wish', 'wishes');
    if (!s.on) {
      return shell('share', 'Share Wishlist', '<button type="button" class="button" data-act="close">Cancel</button>', '<span></span>', `
        <div class="share-intro"><span class="empty-sleeve" aria-hidden="true">${J.share}</span>
          <p>Let a friend see what you are looking for. They get a code or a link, and your list stays up to date as you change it.</p></div>
        <fieldset><legend class="sr-only">Name</legend><label class="field"><span>Your name</span><input name="name" value="${esc(s.name)}" autocomplete="off"></label></fieldset>
        <p class="footnote">Friends see this above your list.</p>
        ${toggles(s)}
        <p class="footnote">Always shared: cover, title, artist, year, pressing and priority. Friends can look but never change anything, and they never see your collection.</p>
        <button type="button" class="button primary wide" data-act="create-share">Create Share Link</button>
        <p class="footnote">Your list is encrypted on this device with a key made from the code before it is stored. Stopping later deletes it.</p>`);
    }
    return shell('share', 'Share Wishlist', '<span></span>', '<button type="button" class="button primary" data-act="close">Done</button>', `
      <section class="card sync-code"><p class="muted small">Anyone with this code or link can see your wishlist.</p>
        <img src="${window.QR}" alt="QR code for your wishlist link" width="200" height="200">
        <p class="sync-code-text">${esc(s.code)}</p></section>
      <button type="button" class="button primary wide" data-act="share">${J.share}Share Link…</button>
      <div class="row two"><button type="button" class="button flex" data-act="copy-code">Copy Code</button><button type="button" class="button flex" data-act="copy-link">Copy Link</button></div>
      ${toggles(s)}
      <p class="footnote">${count}. Friends see your changes the next time they open your list.</p>
      <fieldset><legend class="sr-only">Name</legend><label class="field"><span>Your name</span><input name="name" value="${esc(s.name)}" autocomplete="off"></label></fieldset>
      <div class="actions in-card"><button type="button" class="button" data-act="new-code">Make a New Code…</button><button type="button" class="button danger" data-act="stop-sharing">Stop Sharing…</button></div>
      <p class="footnote">You cannot see who has the code. To cut someone off, make a new code and send it to the friends you still want.</p>`);
  }

  /* Adding a friend: what the code or link turns out to be. */
  const ALPHABET = /^[0-9A-HJKMNP-TV-Z]+$/;
  const normalize = (text) => text.toUpperCase().replace(/^.*#\/FRIEND\//, '').replace(/[^0-9A-Z]/g, '');
  function resolve(text) {
    const n = normalize(text);
    if (!n) return { status: 'idle' };
    if (n.length < 24) return { status: 'typing' };
    if (n.startsWith('WISH') && n.length === 24 && ALPHABET.test(n.slice(4))) {
      const known = state.friends.find((f) => normalize(f.code) === n);
      if (known) return { status: 'have', friend: known };
      if (/^WISH0+$/.test(n)) return { status: 'notfound' };
      return { status: 'found' };
    }
    return n.length === 25 && ALPHABET.test(n) ? { status: 'sync' } : { status: 'bad' };
  }
  const MESSAGES = {
    bad: 'That is not a wishlist code. It starts with WISH and has 20 more letters and numbers.',
    sync: 'That is a sync code, which opens a whole collection. Keep it private. A wishlist code starts with WISH.',
    notfound: 'No wishlist has that code. Check it with your friend: they may have stopped sharing or made a new one.',
  };

  /** What sits under the code field. Drawn again, alone, as the code is typed. */
  function lookupHtml(L) {
    const target = L.replace ? { ...DANA, name: friend(L.replace).name, wishes: MARCUS_BACK } : DANA;
    if (L.status === 'looking') return `<p class="sync-line" role="status"><span><span class="spin" aria-hidden="true"></span>Looking for that wishlist…</span></p>`;
    if (MESSAGES[L.status]) return `<p class="error" role="alert">${MESSAGES[L.status]}</p>`;
    if (L.status === 'have') return `<p class="error" role="alert">You already have ${esc(L.friend.name)}’s wishlist.</p><button type="button" class="button wide" data-act="friend" data-id="${L.friend.id}">Open ${esc(L.friend.name)}’s Wishlist</button>`;
    if (L.status !== 'found') return '';
    return `<section class="card found" aria-label="Wishlist found">
        <p class="match-flag" role="status">${J.check}<span>${L.link ? `${esc(target.name)} shared a wishlist with you` : 'Wishlist found'}</span></p>
        <div class="match-row">${stack(target.wishes)}<div><p class="result-title">${esc(target.name)}’s wishlist</p><p class="muted small">${plural(target.wishes.length, 'wish', 'wishes')} · Updated just now</p></div></div></section>
      <fieldset><legend class="sr-only">Name</legend><label class="field"><span>Name</span><input name="name" value="${esc(L.name)}" autocomplete="off"></label></fieldset>
      <p class="footnote">Only you see this name. ${esc(target.name)}’s list is read-only and updates each time you open it.</p>`;
  }

  function followSheet() {
    const L = state.lookup ?? (state.lookup = { status: 'idle', text: '', name: 'Dana' });
    const left = `<button type="button" class="button" data-act="close">${L.link ? 'Not Now' : 'Cancel'}</button>`;
    const add = `<button type="submit" class="button primary" ${L.status === 'found' ? '' : 'disabled'}>Add</button>`;
    const entry = L.link ? '' : `<p class="small muted">Paste the code or link your friend sent you, or scan their QR code.</p>
        <fieldset><legend class="sr-only">Wishlist code</legend><label class="field"><span>Code or link</span><textarea name="code" rows="2" placeholder="WISH-…" autocomplete="off" autocapitalize="characters" spellcheck="false">${esc(L.text)}</textarea></label></fieldset>
        <div class="row two"><button type="button" class="button flex" data-act="paste-code">${J.paste}Paste</button><button type="button" class="button flex" data-act="scan-code">${J.scan}Scan QR Code</button></div>`;
    const foot = L.link ? '' : '<p class="footnote">A link opens in Safari, even if you use the app from your Home Screen. If it does, copy the link and paste it here.</p>';
    return shell('follow', L.replace ? 'New Code' : L.link ? 'Add Wishlist' : 'Add Friend’s Wishlist', left, add, `${entry}<div class="lookup" aria-live="polite">${lookupHtml(L)}</div>${foot}`);
  }

  function openFollow(options = {}) {
    const text = options.text ?? '';
    const target = options.replace ? friend(options.replace).name : DANA.name;
    state.lookup = { ...resolve(text), text, name: target, link: Boolean(options.link), replace: options.replace ?? null };
    W.closeLayers();
    W.state.sheet = { name: 'follow' };
    W.render();
  }

  /** The code field changed: look it up, then show what was found. */
  let lookupTimer;
  function typed(text) {
    const L = state.lookup;
    L.text = text;
    const next = resolve(text);
    clearTimeout(lookupTimer);
    const show = (result) => {
      Object.assign(L, { friend: null }, result);
      const lookup = document.querySelector('.sheet .lookup');
      if (lookup) lookup.innerHTML = lookupHtml(L);
      const add = document.querySelector('.sheet .sheet-bar [type="submit"]');
      if (add) add.disabled = L.status !== 'found';
    };
    if (next.status === 'found' && !still) {
      show({ status: 'looking' });
      lookupTimer = setTimeout(() => show(next), 700);
    } else show(next);
  }

  function addFriend() {
    const L = state.lookup;
    if (L?.status !== 'found') return;
    const name = L.name.trim() || DANA.name;
    let id;
    if (L.replace) {
      const f = friend(L.replace);
      Object.assign(f, { status: 'ok', wishes: MARCUS_BACK.map((w) => ({ ...w })), code: L.text, updated: 'Just now', lastSeen: null, name });
      id = f.id;
    } else {
      state.friends.push({ ...clone(DANA), name, code: L.text });
      id = 'dana';
    }
    state.lookup = null;
    W.closeLayers();
    openFriend(id);
    W.toast(`${name}’s wishlist added`);
  }

  /* Alerts: those with `over` are drawn on top of the sheet they came from, which stays put. */
  const dialog = (title, body, cancel, confirm, id = '') => `<div class="scrim"></div><div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="alert-title" tabindex="-1"><h2 id="alert-title">${title}</h2><p class="muted">${body}</p><div class="row"><button type="button" class="button" data-act="alert-cancel">${cancel}</button>${confirm.replace('{id}', id)}</div></div>`;
  const ALERTS = {
    stopShare: (a) => shareSheet() + dialog('Stop sharing your wishlist?', 'The shared copy is deleted, and the code stops working for everyone who has it. Your wishlist stays on this device.', 'Cancel', '<button type="button" class="button danger" data-act="do-stop-share">Stop Sharing</button>'),
    newCode: (a) => shareSheet() + dialog('Make a new code?', 'Friends with the old code lose access. Send the new code to the friends you still want to share with.', 'Cancel', '<button type="button" class="button primary" data-act="do-new-code">Make New Code</button>'),
    unfollow: (a) => dialog(`Remove ${esc(friend(a.id).name)}’s wishlist?`, 'Their list is taken off this device. You can add it again with their code, if they still share it.', 'Cancel', '<button type="button" class="button danger" data-act="do-unfollow" data-id="{id}">Remove</button>', a.id),
  };
  const openAlert = (name, extra = {}) => {
    W.state.alert = { name, ...extra };
    W.render();
    document.querySelector('.overlay [role="alertdialog"]')?.focus({ preventScroll: true });
  };

  function friendMenu({ id }) {
    if (!id.startsWith('friend:')) return null;
    const f = friend(id.slice(7));
    return `<div class="scrim blur" data-act="close"></div><div class="menu is-open" role="dialog" aria-modal="true" aria-label="${esc(f.name)}" tabindex="-1">
      <div class="menu-preview">${f.wishes[0] ? W.cover(f.wishes[0]) : ''}<p class="menu-title">${esc(f.name)}</p><p class="muted small">${meta(f)}</p></div>
      <div class="menu-list">${f.status === 'gone' ? '' : `<button type="button" data-act="friend" data-id="${f.id}">Open</button>`}<button type="button" data-act="noop">Rename</button><button type="button" class="destructive" data-act="unfollow" data-id="${f.id}">Remove Wishlist</button></div></div>`;
  }

  /* ---------- Behaviour ---------- */
  const onScreen = (id) => top().name === 'friend' && top().id === id;

  /** Opening a friend's list fetches it again. A short wait stands in for the network. */
  function refresh(id) {
    const f = friend(id);
    if (!f || f.status === 'gone') return;
    f.refreshing = true;
    clearTimeout(timers.get(id));
    timers.set(id, setTimeout(() => {
      f.refreshing = false;
      // Offline, the fetch fails and the list stays as it was.
      if (!f.offline) { f.updated = 'Just now'; f.fetched = true; }
      if (onScreen(id)) W.render();
    }, still ? 0 : 900));
    if (onScreen(id)) W.render();
  }

  function openFriend(id) {
    W.closeLayers();
    // Marked as fetching before it is drawn, so the first thing seen is "Updating…".
    refresh(id);
    if (onScreen(id)) W.render();
    else W.push({ name: 'friend', id });
  }

  function addToMine(rid, source) {
    W.state.wishes.push({ ...source, id: rid, priority: 'want', max: null, any: true, note: '', added: TODAY, pressing: source.pressing || '' });
    W.render();
    W.toast('Added to your wishlist', 'Set Price', () => { W.closeLayers(); W.state.sheet = { name: 'edit', id: rid }; W.render(); });
  }

  const ACTIONS = {
    friend: (id) => openFriend(id),
    fopen: (id) => { W.closeLayers(); W.push({ name: 'fwish', id }); },
    fheart: (id) => {
      const { w } = split(id);
      const existing = mineHas(w.rid);
      if (existing) { W.closeLayers(); W.state.alert = { id: existing.id }; return W.render(); }
      addToMine(w.rid, w);
    },
    refresh: (id) => refresh(id),
    fsort: (key) => { state.fsort = key; W.render(); },
    sort: (key) => { state.mine.sort = key; W.render(); },
    fmenu: () => { W.closeLayers(); W.state.menu = { id: `friend:${top().id}` }; W.render(); },
    back: () => {
      const t = top();
      // Whatever was new has now been seen.
      if (t.name === 'friend') friend(t.id).lastSeen = TODAY;
      if (W.state.stack.length > 1) W.state.stack.pop();
      W.closeLayers();
      W.render();
    },
    'share-sheet': () => { W.closeLayers(); W.state.sheet = { name: 'share' }; W.render(); },
    'create-share': (_, el) => {
      const done = () => { state.share.on = true; W.render(); W.toast('Your wishlist is shared'); };
      if (still) return done();
      el.disabled = true;
      el.textContent = 'Creating…';
      setTimeout(done, 700);
    },
    'copy-code': () => W.toast('Code copied'),
    'copy-link': () => W.toast('Link copied'),
    'new-code': () => openAlert('newCode', { over: 'share' }),
    'stop-sharing': () => openAlert('stopShare', { over: 'share' }),
    'alert-cancel': () => { W.state.alert = null; W.render(); },
    // Both answer an alert drawn over the share sheet, which stays and shows the result.
    'do-stop-share': () => { state.share.on = false; W.state.alert = null; W.render(); W.toast('Sharing stopped'); },
    'do-new-code': () => {
      const digit = () => '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[Math.floor(Math.random() * 32)];
      state.share.code = 'WISH-' + [0, 1, 2, 3].map(() => Array.from({ length: 5 }, digit).join('')).join('-');
      W.state.alert = null;
      W.render();
      W.toast('New code made. The old one no longer works');
    },
    'follow-sheet': () => openFollow(),
    'enter-code': (id) => openFollow({ replace: id }),
    'paste-code': () => {
      const field = document.querySelector('.sheet [name="code"]');
      if (!field) return;
      // Marcus's new code is a different one from Dana's.
      const code = state.lookup?.replace ? MARCUS_NEW_CODE : DANA.code;
      field.value = code;
      typed(code);
    },
    'scan-code': () => W.toast('Opens the camera, as under Settings > Sync'),
    unfollow: (id) => { W.closeLayers(); openAlert('unfollow', { id }); },
    'do-unfollow': (id) => {
      const index = state.friends.findIndex((f) => f.id === id);
      const [gone] = state.friends.splice(index, 1);
      W.closeLayers();
      if (top().name === 'friend' && top().id === id) W.state.stack.pop();
      W.render();
      W.toast(`${gone.name}’s wishlist removed`, 'Undo', () => { state.friends.splice(index, 0, gone); W.render(); });
    },
  };

  function submit(form) {
    if (form.dataset.form === 'share') return true;
    if (form.dataset.form === 'follow') { addFriend(); return true; }
    return false;
  }

  /** Keeps what is typed in the sheets, without redrawing them under the caret. */
  function listen() {
    document.addEventListener('input', (e) => {
      const el = e.target;
      if (!el.closest?.('.sheet')) return;
      if (el.name === 'code') typed(el.value);
      else if (el.name === 'name' && el.closest('[data-form="follow"]')) state.lookup.name = el.value;
      else if (el.name === 'name') state.share.name = el.value;
      else if (el.name === 'limits' || el.name === 'notes') state.share[el.name] = el.checked;
    });
  }

  /** Opens one screen straight away (?screen=), for the overview page and screenshots. */
  function scene(screen, { friendsHome }) {
    const S = W.state;
    const push = (name, id) => S.stack.push({ name, id });
    if (friendsHome && ['friends', 'swipe'].includes(screen)) state.view = 'friends';
    switch (screen) {
      case 'mine': state.view = 'mine'; break;
      case 'empty-friends': state.friends = []; state.view = 'friends'; break;
      case 'share': state.share.on = false; S.sheet = { name: 'share' }; break;
      case 'share-on': S.sheet = { name: 'share' }; break;
      case 'stop-share': S.sheet = { name: 'share' }; S.alert = { name: 'stopShare', over: 'share' }; break;
      case 'follow': openFollow(); break;
      case 'follow-found': openFollow({ text: DANA.code }); break;
      case 'follow-sync': openFollow({ text: 'K7Q2M-9XH4D-W3TRB-6PNVC-8Y1FG' }); break;
      case 'link': openFollow({ link: true, text: DANA.code }); break;
      // A list opened here has already been fetched, unless the screen is about fetching.
      case 'friend': Object.assign(friend('sam'), { updated: 'Just now', fetched: true }); push('friend', 'sam'); break;
      case 'updating': friend('sam').refreshing = true; push('friend', 'sam'); break;
      case 'priya': Object.assign(friend('priya'), { updated: 'Just now', fetched: true }); push('friend', 'priya'); break;
      case 'offline': Object.assign(friend('sam'), { offline: true, updated: '2 Nov' }); push('friend', 'sam'); break;
      case 'gone': push('friend', 'marcus'); break;
      case 'fwish': Object.assign(friend('sam'), { updated: 'Just now', fetched: true }); push('friend', 'sam'); push('fwish', 'sam~slow-harvest'); break;
      case 'friend-menu': S.menu = { id: 'friend:sam' }; state.view = 'friends'; break;
      case 'unfollow': state.view = 'friends'; S.alert = { name: 'unfollow', id: 'sam' }; break;
      default:
    }
  }

  /** Starts the mockup. An option says where its entry points sit. */
  function start(options) {
    const { friendsHome = false, actions = {}, ...config } = options;
    listen();
    W.start({
      ...config,
      screens: { friend: friendPage, fwish: fwishPage, scan: shop },
      sheets: { share: shareSheet, follow: followSheet },
      alerts: ALERTS,
      menu: friendMenu,
      colors: (t) => {
        const w = t.name === 'friend' ? friend(t.id)?.wishes[0] : t.name === 'fwish' ? split(t.id).w : null;
        return w ? [w.spine, w.pop] : null;
      },
      submit,
      actions: { ...ACTIONS, ...actions },
      start: (s, screen) => scene(screen, { friendsHome }),
    });
  }

  return { start, state, friend, J, avatar, stack, shareCard, friendsBody, mineBody, sortChips, friendsEmpty, ink };
})();
