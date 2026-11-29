# Wishlist mockups

Three ways to add a wishlist, drawn to Apple's iPhone guidelines and the app's Listening Room look. They sit beside the app and change nothing in it. The records are invented; nothing is saved or sent.

**A was chosen and has since been built.** The app's README describes how it behaves; the notes below are as they stood when the choice was made.

**Open `index.html` in a browser** to try them side by side, in light, dark or night, with larger text or on a small phone. Or compare the screenshots: [dark](screenshots/overview.png), [light](screenshots/overview-light.png), [shared screens](screenshots/shared-screens.png).

## The feature, the same in all three

A **wish** is a record you are looking for. It keeps the release (artist, title, pressing, cover, tracklist) and four things of its own: **priority**, **max price**, **this pressing or any**, and a **note**.

| Moment | What happens |
|---|---|
| You come across it | A heart sits under **Add** in Discogs results. One tap saves it; **Set Price** is offered straight after |
| You are in a shop | A barcode scan says **On your wishlist**, with your limit, pressing and note |
| You are unsure | The wish page has track previews and **Find copies on Discogs** |
| You buy it | **Mark as Bought** asks price, date, store and condition, then moves it to the shelf. **Undo** is offered |
| You lose interest | **Remove from Wishlist**, with an alert first, as for deleting a record |

Hold a record (or right-click) for its menu, and drag a sheet down to close it. Every gesture also has a button.

## Where it lives

| | [A · Wishlist tab](a-tab.html) | [B · Beside the shelf](b-shelf.html) | [C · Up Next](c-up-next.html) |
|---|---|---|---|
| Reached by | A fourth tab | **Collection / Wishlist** switch on the shelf | A heart button in the shelf's header |
| Looks like | Grouped list | Covers with price tags, half-height sheet | The next buy large, the rest numbered |
| Priority | Grail, Wanted, Maybe | Grail, Wanted, Maybe | Your own order, by dragging |
| Sorting | Priority, price, date added | Priority, price, date added | Order only |
| Only here | Swipe a row left for **Edit** or **Remove** | Add tile at the end of the grid | **Edit** mode to reorder or remove |
| Strength | One tap from anywhere; price and pressing readable at a glance | No new tab; feels like browsing a shop | Answers "what do I buy next?" |
| Cost | The tab bar grows to five buttons | Easy to miss; two switches stacked above the covers | The order needs upkeep; a third button in the shelf header |

**Recommendation: A.** The wishlist is most useful in a shop, where it should be one tap away, and a place of its own is what iPhone tab bars are for. Its price and pressing show without opening anything. B's cover grid could be added to it later as a second view.

## How it was planned

- **Data:** an optional `wish` on `VinylRecord`: `{ priority, maxPrice, anyPressing, note, addedAt }`, with the price in the record's currency. `normalizeRecord` has to keep it.
- **Keeping it apart:** `AppContext` hands out owned records and wishes as two lists, so the shelf, search, stats, CSV export, "already owned" checks and Send to Discogs see owned records only.
- **Mark as Bought:** one save that removes `wish` and fills in the purchase. Cover, tracklist and notes come along.
- **Sync and backup:** wishes travel as records, so the Firestore rules stay as they are.
- **The catch:** a device still running the old version would show wishes on its shelf, and editing one there would drop the wish. The other way, a separate `wishlist` collection, avoids this but needs the rules republished in the Firebase console, plus its own cover and backup handling.
- **Styles:** the rules in `shared/wishlist.css`, apart from the mock phone frame, move into `src/styles.css`. The sheet's top should follow `env(safe-area-inset-top)` in place of the fixed 58px.
- **Two existing fixes to carry over:** at the largest text sizes the app's Search header runs off the side (473px on a 390px screen), and the buttons of an alert do not wrap. Both are fixed in the mockup stylesheet.

## iPhone guidelines score: 6 out of 10

| Check | Result |
|---|---|
| Safe areas | Pass, with a simulated status bar and home bar |
| Touch targets of 44px | Pass, measured |
| Light, dark and night | Pass; text contrast measured at 4.5 to 1 or better at the default and large sizes |
| Larger text | Pass in the browser, up to a 53px body size |
| VoiceOver | **Not counted:** every button has a name, but no screen reader has been tried |
| iPhone navigation | Pass: tab bar, push, sheets, alerts, hold menu |
| Colours and text sizes by role | 1 of 1: theme colours and relative sizes (tab labels are fixed, as on iPhone) |
| System controls | 0: date, picker and switch are the phone's own; sheets, menus and swipe rows are drawn |
| Gestures and haptics | 0: standard gestures, but no haptics |
| SF Symbols and app icon | 0: icons are drawn to match |

A VoiceOver pass on an iPhone would make it 7. The last three are out of reach, or nearly so, for a web app.

## Limits of the mockups

- Checked in Chromium, not on a real iPhone. Larger text was tried by raising the root font size.
- Discogs results, the barcode scan and track previews are stand-ins. Toasts stand in for other tabs, Discogs links and the share sheet.
- Not drawn: wishes in **Collection** search, adding one by hand or from a cover photo, a sideways layout, wishlist figures in Stats, and importing your Discogs wantlist.
- Page colours are set per record rather than read from the picture.

## Files

`shared/ui.js` holds the screens and gestures all three share, `shared/wishlist.css` the new styles on top of `src/styles.css`, `shared/theme.js` the colour rules copied from `src/theme`, and `shared/data.js` the records. Fonts are borrowed from `../landscape-slider/shared/fonts`. Add `?screen=detail`, `search`, `scan`, `bought`, `edit` or `empty` to `a-tab.html` to open one screen, and `?mode=light` or `night` for the appearance.
