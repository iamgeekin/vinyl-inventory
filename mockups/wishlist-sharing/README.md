# Wishlist sharing mockups

Three ways to share your wishlist and keep your friends' wishlists, drawn to Apple's iPhone guidelines and the app's Listening Room look. They sit beside the app and change nothing in it. The people and records are invented; nothing is saved or sent.

**A was chosen and has since been built**, with price limits and notes shared to start with, and a friend's code following you across your devices. The shop idea (a barcode scan that also finds what friends want) was dropped. The app's README describes how it behaves; the notes below are as they stood when the choice was made.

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
- **What friends see.** Always: cover, title, artist, year, pressing and priority. Your choice: **Price limits** and **Notes**, both on to start with. A friend who hides limits shows no prices, and the price sort goes away (screen 11).
- **You cannot see who has the code.** There are no accounts, so there is no list of followers. The share sheet says so, and offers **Make a New Code** to cut someone off.
- **Refresh on open, nothing in the background.** As you asked: a friend's list updates when you choose to open it. The friends list shows when each was last fetched, so a stale one is obvious. A **Refresh** button stands in for pull-down, which iPhone users expect and the mockup does not draw.
- **A friend who stops sharing leaves nothing behind.** Their list is taken off your phone, and the page offers **Enter a New Code** (they may have made one) or **Remove**. The alternative, keeping the last copy, would defeat Stop Sharing.
- **Link and code both work, but links open in Safari.** An installed Home Screen app keeps its own storage on iPhone, so a link tapped in Messages adds the friend to Safari, not the app. The add sheet says to copy the link and paste it into the app. This is why the code field takes a whole link as well as a code.
- **Opened from a link** shows the same sheet, already filled in, with **Not Now** and **Add**.

## How it was planned, and what changed in the building

- **Sharing cannot ride on the sync vault.** A sync code lets anyone read and change everything in its vault. A shared wishlist has its own place on the server, `shares/{id}`, so the **database rules had to be republished**, which the wishlist feature before this one did not need.
- **Encrypted the same way,** with a key made from the share code, as `src/sync/crypto.ts` does for a vault. The server holds a fingerprint of the code and scrambled bytes.
- **Friends read but cannot write, with no accounts.** Planned as "a second secret that only your devices hold, and rules that check for it". Built as a chain of one-time keys: the shared copy holds the SHA-256 of the key for its next change, a change has to present that key and name the hash of the one after it, and a key appears in the stored copy only once it has been used. The rules were tested against Firestore's emulator (`scripts/check-rules.mjs`). The mockup's "stopping deletes the copy" became a change that replaces the copy with a note, since the rules allow nothing to be deleted.
- **Your devices publish.** The key secret is kept with your synced collection, so any device of yours can update the shared copy, and one that gets in second looks again before it writes. Sharing therefore needs sync, and says so: the card on **Friends** reads "Needs your collection to be synced first".
- **Friends' codes** are kept with the collection when it is synced, so every device has the same ones, and on the device when not. They move in and out as syncing starts and stops.
- **"New" is by wish, not by date.** The mockup compared dates; the app remembers which wishes you saw, because a wish published hours after it was added, such as one made offline, would otherwise look old and be missed.
- **Pull-down refresh** was not built; **Refresh** stands in.

## Checks

Run against these mockups in headless Chromium, not on a real iPhone.

| Check | Result |
|---|---|
| Behaviour | 61 scripted steps pass: share, change what friends see, new code, stop and create again; typing a code (half-typed, unknown, malformed, a sync code, one already added, a whole link); adding a friend; refresh on open with the **New** group, gone once seen; saving a friend's wish and removing it; Marcus's new code; swipe, hold menu, remove and **Undo**; the link sheet; all three options |
| Touch targets of 44 points | None under 44 × 44 on 224 screens (a switch counts by its row) |
| Nothing runs off the side | None, in light, dark and night, at default and large text (23px body), on 390 × 844 and 375 × 667 phones |
| Text contrast of 4.5 to 1 (3 to 1 for large text) | None below, on the same 224 screens. Counted only where the background is a flat colour: text on pictures and disabled buttons are skipped |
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

Add `?screen=` to any option to open one screen: `mine`, `friends`, `empty-friends`, `share`, `share-on`, `stop-share`, `follow`, `follow-found`, `follow-sync`, `link`, `friend`, `updating`, `priya`, `offline`, `gone`, `fwish`, `swipe`, `friend-menu` or `unfollow`. `?mode=light` or `night` sets the appearance, `?text=large` raises the text size, and `?still=1` removes movement and waiting.
