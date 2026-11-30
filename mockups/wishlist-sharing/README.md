# Wishlist sharing mockups

Three ways to share your wishlist and keep your friends' wishlists, drawn to Apple's iPhone guidelines and the app's Listening Room look. They sit beside the app and change nothing in it. The people and records are invented; nothing is saved or sent.

**Open `index.html` in a browser** to try them side by side, in light, dark or night, with larger text or on a small phone. Every phone works: tap, type a code, swipe a friend left, hold or right-click one, drag a sheet down. Or compare the screenshots: [the three options](screenshots/overview.png) ([light](screenshots/overview-light.png)), [sharing and adding](screenshots/sharing-and-adding.png), [reading and edge cases](screenshots/reading-and-edge-cases.png).

## The feature, the same in all three

| Moment | What happens |
|---|---|
| You share | **Share Wishlist** (a button on your list, or the card on the Friends side). Pick what friends see, then **Create Share Link**. You get a code, a QR code and a link, and the iPhone share sheet |
| A friend adds it | They paste the code or the whole link into **Add Friend's Wishlist**, scan the QR code, or open the link. They see a preview and give the list a name of their own before adding it |
| They look | Opening a friend's list fetches it again. The copy on the phone shows while the new one arrives; what was added since the last visit leads, under its own heading, marked **New** |
| They like a wish | A heart saves it to their own wishlist, as on a Discogs result. Filled means it is already there |
| You change your list | Friends see it the next time they open yours. Nothing is pushed to them |
| You stop | **Stop Sharing** deletes the shared copy and the code stops working. **Make a New Code** cuts off everyone who has the old one |

A friend's list is read-only: no **Bought**, no **Edit**, no swipe to remove. It never shows your collection.

## Where friends live

| | [A · Mine / Friends](a-switch.html) | [B · Friends along the top](b-strip.html) | [C · A Friends tab](c-tab.html) |
|---|---|---|---|
| Reached by | A **Mine / Friends** switch under the Wishlist title | A row of faces above your own list | A fifth tab, **Friends** |
| Share button | On Mine, beside **+**; and a card at the top of Friends | Beside **+** in the title | Beside **+** on the Wishlist tab; and a card at the top of Friends |
| Add a friend | **+** becomes **Add friend** on Friends | The dashed **Add friend** face | **+** on the Friends tab |
| Looks like | Grouped list, each friend with a stack of their covers | Round initials, like contacts | Same list as A, on its own screen |
| Strength | Everything about wishlists in one tab; the tab bar stays as it is; scales to many friends | A friend is one tap from your list; no new idea to learn | The clearest mental model; room for more later |
| Cost | Friends are one tap deeper than B; two controls stacked on Mine (switch and sort) | Pushes your list down by about 100px; faces are only initials; more than about eight friends scroll out of sight | Five tabs and Search share the width; a tab for something used now and then |

**Recommendation: A.** It keeps the tab bar as it is, and you will mostly be on your own list, which is one tap away. Friends only need to be near when you are buying a gift. B's row of faces could be added to A later as shortcuts. C is the right choice only if friends become a large part of the app.

## Decisions made, which you can overrule

- **Read-only, and separate from your sync code.** A sync code opens your whole collection for reading *and changing*. A wishlist code opens only a copy of your wishlist, for reading. The two look different on purpose: wishlist codes start with `WISH`, and pasting a sync code into the friend field says what it is instead of failing quietly (screen 7).
- **What friends see.** Always: cover, title, artist, year, pressing and priority. Your choice: **Price limits** (on by default, which helps when someone is buying a gift) and **Notes** (off by default, since notes such as "passed on a copy at $75" are often private). A friend who hides limits shows no prices, and the price sort goes away (screen 11).
- **You cannot see who has the code.** There are no accounts, so there is no list of followers. The share sheet says so, and offers **Make a New Code** to cut someone off.
- **Refresh on open, nothing in the background.** As you asked: a friend's list updates when you choose to open it. The friends list shows when each was last fetched, so a stale one is obvious. A **Refresh** button stands in for pull-down, which iPhone users expect and the mockup does not draw.
- **A friend who stops sharing leaves nothing behind.** Their list is taken off your phone, and the page offers **Enter a New Code** (they may have made one) or **Remove**. The alternative, keeping the last copy, would defeat Stop Sharing.
- **Link and code both work, but links open in Safari.** An installed Home Screen app keeps its own storage on iPhone, so a link tapped in Messages adds the friend to Safari, not the app. The add sheet says to copy the link and paste it into the app. This is why the code field takes a whole link as well as a code.
- **Opened from a link** shows the same sheet, already filled in, with **Not Now** and **Add**.

## How it would be built

This is a plan, not something tried. None of it is in the app yet.

- **Sharing cannot ride on the sync vault.** The Firestore rules let anyone with a sync code read and change everything in its vault. A shared wishlist needs its own place on the server, such as a `shares` collection, so the **database rules must be republished** in the Firebase console. The wishlist feature before this one needed no rule change; this one does.
- **Encrypted the same way.** The copy is sealed on your device with a key made from the share code (as `src/sync/crypto.ts` does for a vault), so the server holds nothing readable, and the code is the only way in.
- **The hard part: friends must read but not write.** With no accounts, the database cannot tell your device from a friend's. Read-only needs a second secret that only your devices hold, and rules that check for it. That has to be designed with care and tested against the rules, since a mistake would let any friend overwrite or delete your list.
- **Your devices publish changes.** While sharing is on, saving a wish on any of your devices updates the shared copy. For that the write secret has to be kept with your synced collection, which is a reason to store it there.
- **Needs sync to be set up.** Without Firebase settings there is nowhere to put a shared copy, so the share button and **Add friend** would say so, as syncing does today.
- **Friends' codes.** Stored on the device, or with your synced collection so that a second device has the same friends. Synced is friendlier and needs a new kind of item under the vault, which the rules also have to allow.
- **Matching** a friend's wish to yours (the filled heart) uses the same rules as the wishlist's "already on it" checks.

## Questions for you

1. **Which option?** A is recommended.
2. **Defaults for what friends see:** price limits on and notes off, as drawn?
3. **Should your friends follow you across devices** (stored with your synced collection), or stay on the phone where you added them?
4. **The shop idea (screen 14):** a barcode scan also says which friends want that record, from the last copy on the phone. Useful for gifts; drop it if it is too much.
5. **Pull-down to refresh:** add it when built?

## Checks

Run against these mockups in headless Chromium, not on a real iPhone.

| Check | Result |
|---|---|
| Behaviour | 61 scripted steps pass: share, change what friends see, new code, stop and create again; typing a code (half-typed, unknown, malformed, a sync code, one already added, a whole link); adding a friend; refresh on open with the **New** group, gone once seen; saving a friend's wish and removing it; Marcus's new code; swipe, hold menu, remove and **Undo**; the link sheet; all three options |
| Touch targets of 44 points | None under 44 × 44 on 232 screens (a switch counts by its row) |
| Nothing runs off the side | None, in light, dark and night, at default and large text (23px body), on 390 × 844 and 375 × 667 phones |
| Text contrast of 4.5 to 1 (3 to 1 for large text) | None below, on the same 232 screens. Counted only where the background is a flat colour: text on pictures and disabled buttons are skipped |
| The checks themselves | Tested by planting a 30px button, an element wider than the phone and faint text; all three were caught. The first version of the overflow check missed the wide element, and was fixed before the results above were taken |
| The earlier mockups | Unchanged. See "Files" |
| VoiceOver | **Not counted:** buttons have names, and sheets and alerts are marked as dialogs, but no screen reader has been tried |

## Limits of the mockups

- Invented people and records. Looking a code up, fetching a list and creating a share are short waits; nothing is stored or sent. Any well-formed code that no one has is found as Dana's list, except `WISH-00000-00000-00000-00000`, which is not found. **Paste** inserts Dana's code, or a new code for Marcus when replacing his.
- The QR code is real but leads nowhere: it holds a link with an invented code.
- Toasts stand in for the iPhone share sheet, the camera scanner, copying, renaming and Discogs. Pull-down refresh is not drawn.
- Not drawn: renaming a friend, the **Settings** screen's mention of sharing, friends' wishes in **Collection** search, a sideways layout, and importing a Discogs wantlist.
- Page colours are set per record rather than read from the picture. On a friend's page they come from that friend's first wish.

## Files

`shared/friends.js` holds the invented friends and the screens, sheets and behaviour all three share; `shared/friends.css` the new styles on top of `src/styles.css`; `shared/qr.js` the QR code, made with `uqr`, the library the app uses. Each option file supplies only its home screen. The phone frame, colours, sheets, alerts and gestures come from `../wishlist/shared`, and the fonts from `../landscape-slider/shared`, so keep the folders together.

`../wishlist/shared/ui.js` gained a few optional hooks (`screens`, `sheets`, `alerts`, `menu`, `colors`, `submit`, `tabFor`, `extraTabs`, and alerts drawn `over` a sheet). The earlier wishlist mockups do not use them: their 32 screenshots, in light and dark, render identically to before, apart from the **Mark as Bought** sheet, which fills in today's date.

Add `?screen=` to any option to open one screen: `mine`, `friends`, `empty-friends`, `share`, `share-on`, `stop-share`, `follow`, `follow-found`, `follow-sync`, `link`, `friend`, `updating`, `priya`, `offline`, `gone`, `fwish`, `scan`, `swipe`, `friend-menu` or `unfollow`. `?mode=light` or `night` sets the appearance, `?text=large` raises the text size, and `?still=1` removes movement and waiting.
