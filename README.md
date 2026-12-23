# Vinyl Inventory

A phone-friendly web app for tracking a vinyl record collection: cover art, price, purchase date, edition and tracklist, with barcode scanning, cover-photo recognition, a record shelf to browse, search across artists, albums and songs, and a wishlist of records you are looking for, which you can share with friends.

It installs to the home screen and keeps working offline. It is published with GitHub Pages and syncs through Firebase.

## Run it on your computer

```powershell
npm install
```

```powershell
npm run dev
```

Without Firebase settings, records are saved only in that browser and syncing is not offered. Open the shelf and choose "Try it with sample records" to look around.

| Command | What it does |
|---|---|
| `npm test` | Run the tests |
| `npm run build` | Type-check and build the site into `dist/` |
| `npm run preview` | Serve the built site at `/vinyl-inventory/` |

## Set up sync with Firebase

There are no accounts or logins. The free Spark plan is enough. You only need the database; leave Authentication and Storage switched off.

1. In the [Firebase console](https://console.firebase.google.com/), create a project. Google Analytics is not needed.
2. **Firestore Database > Create database:** keep the default database, start in **production mode**, and pick the region nearest you. The region cannot be changed later.
3. **Firestore Database > Rules:** replace everything with the contents of [`firestore.rules`](firestore.rules) and **Publish**. Do this again whenever the file changes: sharing a wishlist (below) needs the newer rules, and without them it fails with a permission error.
4. **Firestore Database > Data > Start collection:** collection ID `config`, document ID `access`, one field named `invite` of type **string**. Its value is your **invite phrase**: make up a long one (at least 8 characters, several words is better).
5. **Project settings > General > Your apps:** add a **Web app** (no Firebase Hosting). From the config it shows, you need `apiKey`, `projectId` and `appId`.
6. For the published site, in the GitHub repository open **Settings > Secrets and variables > Actions > Variables** and add `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_APP_ID`. For local testing, copy `.env.example` to `.env.local` and fill them in.
7. Publish again: push to `main`, or open **Actions > Deploy to GitHub Pages > Run workflow**.

Optional: in the [Google Cloud console](https://console.cloud.google.com/apis/credentials), restrict the API key to the website `https://iamgeekin.github.io/*`.

Never put the invite phrase in this repository.

## Using sync

| To do this | In the app, open Settings |
|---|---|
| Start a collection | **New collection**, enter the invite phrase, **Create sync code** |
| Link another device | On the first device **Show sync code**; on the second **I have a code**, then scan or paste it |
| Share a collection with a friend | Give them your code. They can see, change and delete everything in it |
| Give a friend their own collection | Give them the invite phrase, not your code |
| Unlink a device | **Stop syncing on this device**. It keeps a copy |

- **Save your sync code**, for example in a password manager. If you lose it and every linked device, nobody can recover the collection.
- **Privacy:** records and covers are encrypted on the device with a key made from the code. You cannot read friends' collections in the Firebase console; you can only see how many items they hold.
- **Who can create collections:** only people with the invite phrase. Changing the phrase in `config/access` does not affect existing collections.
- **Removing a collection from the server:** delete its document under `vaults`, including its subcollections, in the console.
- **Settings stay on each device**, including the Discogs token and appearance.
- **Clearing a browser's data** unlinks that device. Link it again with the code.

## Testing the database rules

`npm test` does not need Firebase. The database rules are tested separately, against Google's Firestore emulator, which needs Java:

```powershell
npm install --no-save --legacy-peer-deps firebase-tools @firebase/rules-unit-testing
npx firebase emulators:exec --only firestore --project demo-vinyl "node scripts/check-rules.mjs"
```

Run it again whenever `firestore.rules` changes. To try the whole app against the emulator instead of your real project, start it with `npx firebase emulators:start --only firestore --project demo-vinyl`, add a document `config/access` with a field `invite` of at least 8 characters, and run `npm run dev` with `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID` (`demo-vinyl`), `VITE_FIREBASE_APP_ID` and `VITE_FIRESTORE_EMULATOR=127.0.0.1:8080` set.

## Publish with GitHub Pages

1. A free GitHub account can publish Pages only from a public repository.
2. In the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Push to `main`. The workflow tests, builds and publishes to `https://iamgeekin.github.io/vinyl-inventory/`.

If the repository has a different name, change `PAGES_BASE` in `vite.config.ts`.

## On your phone

- **iPhone:** open the address in Safari, tap Share, then **Add to Home Screen**.
- **Android:** open it in Chrome, open the menu, then **Install app**.
- On iPhone the home screen app keeps its own storage, so enter the sync code inside the installed app.

## Discogs token

Create a personal access token at [discogs.com/settings/developers](https://www.discogs.com/settings/developers) and paste it into the app under **Settings**. It adds cover pictures to search results, raises the request limit and is needed for prices and to import your collection or send records to it. Do not put it in this repository.

## Import your collection from Discogs

With a token saved, open **Settings > Import from Discogs** and choose **Read my Discogs collection**. The app reads every folder, lists the records it does not have yet, and copies the ones you leave ticked into this app. To try it first, choose **Select none** and tick one record.

- **Nothing on Discogs changes.** Deleting a record in the app leaves it on Discogs, and the other way round.
- **What comes across:** artist, title, year, label, catalogue number, format and edition (colour, limited, and so on), genres, styles, the cover picture, your rating, and the media and sleeve condition and notes you entered on Discogs. The record keeps its link to its Discogs release.
- **Folders:** a record in a folder of your own gets that folder's name as a tag. Records in **All** or **Uncategorized** get none.
- **What does not:** tracklists, countries and barcodes are not in the list Discogs gives for a collection, so they start empty: add them afterwards with **Fill in details from Discogs**, below. Discogs keeps no purchase price or date, so those stay empty. The cover is linked to rather than saved, as for other Discogs pictures (see **How adding a record works**).
- **Vinyl only:** CDs, cassettes and other formats are left out, and the screen says how many. Shellac and acetate discs are kept.
- **Safe to repeat:** records are matched by Discogs release and number of copies. Records already in the app are never offered again or changed, and a second copy is imported only if Discogs holds more copies than the app.
- **Possible duplicates:** a record you typed in without a Discogs link, whose artist and album look the same, is shown with a note and starts unticked. Tick it to import anyway.
- **Wishlist:** records on your wishlist are left as they are, even if you have now imported them.
- **Synced collections:** the records go to everyone who shares the code.
- **Speed:** about a second per 100 records read, and the records are then saved straight away. Keep the screen open until it finishes. **Stop** ends it after the record being saved, and the records already saved stay.

## Fill in details from Discogs

Records imported from a Discogs collection have no tracklist, because the list Discogs gives for a collection leaves it out. Open **Settings > Fill in details from Discogs** to add it to all of them at once. The same works for any record that is linked to a Discogs release, however it was added.

The app reads each record's full release from Discogs, and adds what the record is missing: the tracklist, and a missing country, barcode, label, catalogue number, year, genre or cover picture.

- **Nothing is replaced.** A tracklist, country or note you entered stays as it is, and so do your ratings, conditions, prices, tags and edition details. A record is read again just before it is saved, so a change you or another device make while it runs is kept.
- **Nothing on Discogs changes.**
- **Which records:** those linked to a Discogs release with no tracklist. Tick **Also check records that already have a tracklist** to fill in a missing country, barcode or cover on all of them.
- **Unlinked records:** a record typed in without a Discogs link has no release to read. Link it under **Send to Discogs > Not linked to Discogs**, then run this again.
- **Speed:** one release a second, to stay within the Discogs request limit, so 300 albums take about 6 minutes. Two copies of one release are read once. Keep the screen open until it finishes.
- **Stop and carry on:** **Stop** ends it after the record being saved. Run it again to carry on: records already filled in are not read again. The same happens if Discogs refuses a request or the connection drops, and the screen says why.
- **Releases Discogs no longer has** are listed with a link and skipped. A release with no tracklist on Discogs stays without one and is offered again next time.

## Send your collection to Discogs

With a token saved, open **Settings > Send to Discogs** and choose **Check my collection**. The app reads your Discogs collection, lists the records Discogs does not have, and adds the ones you leave ticked to the **Uncategorized** folder. To try it first, choose **Select none** and tick one record.

- **Adds only:** nothing on Discogs is changed or removed. Deleting a record in the app leaves it on Discogs. To bring records the other way, see **Import your collection from Discogs**.
- **Only the release is sent:** condition, price, purchase details, notes and cover photos stay in the app.
- **Linked records:** a record added from a Discogs result already knows its release. For others, choose **Find** under **Not linked to Discogs** and pick the pressing you own. The choice is saved with the record.
- **Copies:** if the app holds two records of one release and Discogs has one, one more is added.
- **Speed:** about one release a second, to stay within the Discogs request limit. Keep the screen open until it finishes.
- **Interrupted:** if a request fails and may have got through, sending stops. Check the collection again before sending more.

## How adding a record works

| Method | Sources, in order | Limits |
|---|---|---|
| Barcode | Discogs, MusicBrainz, iTunes | Older records often have no barcode |
| Cover photo | Text read on the phone, then iTunes and Discogs, ranked by likeness to your photo | Needs readable text on the cover; the first use downloads a few MB |
| Typed search | Discogs, then iTunes | |
| Manual | You | |

Each result also has a heart, which saves it to the [wishlist](#wishlist) instead.

Always check the chosen pressing: edition and colour are guessed from the Discogs description. iTunes results describe the digital release, so their tracklist may differ from your record.

Saved cover thumbnails come from Cover Art Archive, iTunes or your own photo. Discogs pictures can only be linked to, so they may not show offline.

## Add from the search page

The switch beside the **Search** title chooses between **Collection** and **Discogs**.

- **Discogs search:** vinyl releases by artist, album, catalogue number or barcode. It starts when you press Search or Return, or switch over with something already typed, not on every keystroke.
- **Add:** saves that release to your collection at once, with its tracklist, pressing details and artwork where one can be saved. Price, date, store and condition are left empty; add them later with **Edit**.
- **Review first:** tap the result itself to open the filled-in form before saving.
- **Already owned:** results are marked, and adding one again asks first.
- Only this app's collection changes. To copy records to your Discogs account, see **Send your collection to Discogs**.

## Price check

- **Where:** a barcode scan checks the price at once. **Check price** is also on Discogs search results, each pressing of a scan that found several, and a record's or wish's page.
- **Discogs:** the lowest asking price of that release, before shipping, and how many are for sale. It needs a [Discogs token](#discogs-token). It is what a seller asks, not what the record is worth. It is asked for in US dollars and converted to your currency (or the wish's) with the rate from [Frankfurter](https://frankfurter.dev); if no rate can be had, US dollars are shown.
- **Singapore shops:** prices in SGD from Swee Lee, The Panic Room and Tiger Vault, asked through each shop's Shopify storefront search, with no key. Only listings on vinyl that name both the artist and the album are shown, in stock first, then cheapest. A listing may be another pressing, so read its name. Delivery is not included.
- **Elsewhere:** buttons open a web search, Carousell, Shopee and Retrophonic for the album. The app does not read prices from those.
- **What is sent:** the artist and album name, to each of the three shops.
- **Already owned:** a scan says **In your collection**, or **You have this album** for another pressing, and results under **Add** are marked the same way.

## Wishlist

A wish is a record you are looking for. It sits on its own **Wishlist** tab, apart from the shelf.

| To do this | In the app |
|---|---|
| Save a record | Tap the heart on a Discogs result in **Search**, or on a result under **Add**. **Set Price** is offered straight after |
| Say what you want | Open the wish and tap **Edit**: priority (**Grail**, **Wanted** or **Maybe**), max price, whether any pressing will do, and a note |
| Check in a shop | Scan the barcode under **Add**. A wish it matches is shown above the results, with your limit and note |
| Listen first, or find a copy | The wish's page has track previews and **Find copies on Discogs** |
| Buy it | **Bought** asks the price, date, store and condition, and moves it to the shelf. **Undo** is offered |
| Drop it | **Remove from Wishlist** asks first |

- **Sorting:** by priority, price limit (lowest first) or date added. The line above the list totals your limits, each currency apart.
- **Adding it another way:** adding the saved release, or any pressing of an album wanted in any pressing, takes it off the wishlist and keeps its note with the record. The add form lets you keep it instead.
- **Kept apart:** the shelf, **Collection** search, stats, the spreadsheet export and **Send to Discogs** count only records you own. **Export backup** includes wishes.
- **Sharing:** the share button on a wish's page, or **Share** in its press-and-hold menu. See [Share a record](#share-a-record).
- **Older copies of the app:** wishes sync as records, so the database rules need no change. A device that has not updated yet shows them on its shelf, and editing one there makes it an owned record.

## Share your wishlist with friends

Give a friend a code or a link and they can see your whole wishlist, and keep it on their phone: it updates whenever they open it. Under **Wishlist**, the **Mine / Friends** switch chooses between your own list and the lists you follow.

| To do this | In the app |
|---|---|
| Share your wishlist | **Friends > Share Wishlist**, or the share button beside **+** on **Mine**. Enter the name friends will see, choose what they see, then **Create Share Link** |
| Hand it over | **Share Link…** opens the phone's share sheet. **Copy Code** and **Copy Link** copy them, and a friend can scan the QR code |
| Change what friends see | **Manage** on the card at the top of **Friends**. **Price limits** and **Notes** are on to start with; the artist, title, pressing and priority are always shared |
| Cut someone off | **Make a New Code…**. The old code stops working, and friends who had it are told. Send the new one to the friends you still want |
| Stop | **Stop Sharing…** deletes the shared copy. Your wishlist stays on your device |
| Follow a friend's list | **Friends > +**, then paste their code or link, or scan their QR code. Or open the link they sent. Their name is yours to change: swipe the friend left for **Rename** |
| Look at it | Tap the friend. The list is fetched again each time it opens, with **Refresh** to ask once more. What arrived since your last look leads, marked **New** |
| Keep a wish | The heart on a friend's wish saves it to your own wishlist, where you set your own priority and limit. A filled heart means it is already there |
| See who wants a record | Under a record in **Search** (your collection and Discogs) a line says "Marcus and Dana want this", or "wants another pressing" for a friend after a different one. A record's or wish's page lists them under **Wanted by**, with their priority; tap a name to open their wish |

- **Friends can look but never change anything,** and never see your collection, what you paid, or your notes if you keep them private. You cannot see who has your code, so to cut someone off make a new one.
- **A wishlist code starts with WISH.** A sync code never does, so the two cannot be mixed up: pasting a sync code where a wishlist code goes is refused, and says why.
- **Needs a database.** Following a friend needs the app to be built with Firebase settings. Sharing your own wishlist also needs your collection to be synced, because the keys that stop anyone else changing your shared list are kept with it. That also lets any of your devices keep the shared list up to date.
- **Friends' codes follow you across devices** when your collection is synced. Without sync they stay on that device, and move into the collection if you start syncing.
- **Wanted by uses what is already on the device:** the last copy of each friend's list. It fetches nothing, so it works offline and is as new as the last time you opened that list. A friend who has stopped sharing is never named.
- **Offline:** the last copy of each friend's list is kept on the device and shown with the date, and a note says it could not be updated. A friend who has stopped sharing leaves nothing of their list behind.
- **On iPhone,** a link tapped in Messages opens in Safari, not the app on your Home Screen, which has its own storage. Copy the link and paste it under **Friends > +** in the app instead.
- **How it is kept private:** your shared list is encrypted on your device with a key made from its code, so the database holds only scrambled bytes. To let friends read but not write, with no accounts, a change has to present a one-time key that only your devices can make; see `firestore.rules`.
- **Limits:** about 300 wishes. A cover that is only on your device, such as your own photo of a sleeve, goes along as a small picture; covers linked from Discogs and the like are linked to.
- **Stopping syncing on one device does not stop your sharing:** your other devices keep the shared list up to date. End it from **Manage**.
- **"Friends are not available yet"** on the Friends side means the database rules have not been published since sharing was added. Publish `firestore.rules` again (see **Set up sync with Firebase**), then choose **Try Again**. Nothing is shown about friends at launch.
- **Pull down to refresh** is not built. Use **Refresh**.

## Share a record

The share button beside **Edit**, on a record's page or a wish's page, opens the phone's own share sheet with a Discogs link, to send through Messages, Mail or another app, or to copy.

- **Linked records**, added from a Discogs result or matched under **Send to Discogs**, share the page of that release.
- **Other records** share a Discogs search for the artist and album.
- **Only the link and the album's name** are passed on, never your price, purchase details or notes.
- **No share sheet:** a browser without one copies the link instead. The sheet needs the published `https` site, or `localhost`.

## Original release year

A record's page shows when the album first came out, which for a reissue differs from the year of your pressing.

- **Sources:** Discogs, using the linked release, then MusicBrainz. Opening a record sends the release ID, or its artist and title, to them.
- **Kept on the device:** a year that was found is remembered there, so the record itself is not changed.
- **Unsure:** nothing is shown if no match is found, or if albums of the same name came out in different years.
- **Correct it:** type **Original year** on the record's edit form. It is saved with the record and replaces the one found online.

## Track previews

On a record's page, each track has a play button for a 30-second clip. The turntable plays the same clips (see **Turntable**). Clips come from Apple's public search service: no account, key or subscription is needed, and nothing is saved.

- Opening a record sends its artist and title to Apple to find the clips.
- Tracks are matched by name. Live, remix and demo versions are only matched when your tracklist names them that way.
- A magnifier button searches for a track that was not on the matched album. On iPhone it may take a second tap to start.
- Previews need a connection, and some releases are not listed.
- Spotify is offered as a search link only, because its service does not give previews to new apps without a server.
- Apple allows previews for promoting its store, which is why a link to Apple Music sits beside them. Check Apple's current terms before using this in anything beyond a personal app.

## Turntable

On a record's page, **Put it on the turntable** opens a turntable for that one record.

1. **Place it.** Drag the disc out of its sleeve onto the platter. It grows as it nears, and a dashed ring shows where to drop it. A tap on the disc, or **Place on turntable**, carries it over for you. Let go short of the platter and the disc returns to its sleeve.
2. **Drop the needle.** Pick up the arm and swing it out over the record. The platter spins up as the arm moves in, and a line under the title says where the needle would start. Let go over the grooves to play from there; the arm then travels inwards as the side plays.
3. **Stop.** Drag the arm off the record, or let the side end: the arm lifts, swings home and the platter slows to a stop. **Put back in sleeve**, or a tap on the record while the arm is at rest, takes it off.

The side that plays comes from the record's tracklist, which groups tracks into sides by the letter that starts their position (A1, A2, B1…). Its length is the sum of the track times, the rings on the disc are where each track begins, and the line under the title names the track under the needle. A track with no time counts as four minutes, and a record with no tracklist has one side of a steady 17 to 23 minutes, shown as approximate.

**Flip.** When the record on the platter has more than one side, **Flip to Side B** turns it over: the needle lifts and the sound stops, the disc tips up on its edge, changes sides while it is edge-on, and tips back down, with the new side's letter on its label, its own length, rings and tracks. A record with more sides, such as a double album, steps through them in order (A, B, C, D) and then comes round to the first. At the end of a side the flip button becomes the main button. The side that is up stays up if you put the record back in its sleeve. A record with one side, or no tracklist, has nothing to flip to.

**Sound.** The needle plays the 30-second preview of the track it comes down on, on either side, found the same way as the previews on the record's page (see **Track previews**), and the page credits iTunes while one plays. A preview is only a clip: when it ends the record goes on turning in silence until the needle reaches the next track, whose preview then starts by itself. A track with no preview stays quiet, and a note under the progress bar says why. Lifting the needle, moving it, or leaving the page stops the sound. The speaker button at the top turns sound off and on; if the phone refuses to start a clip, it starts it.

**Speed 1× / 30×** plays the side thirty times faster, so that you can watch the arm travel and see the side end. Sound is off at 30×, because a clip cannot keep up, and comes back at 1×. Both ways of holding the phone work. The arm can also be used from the keyboard: Tab to it, then Enter drops or lifts the needle, and the left and right arrows move along the side. With reduced motion turned on in the phone's settings, the platter stays still.

## Surprise me

When you cannot decide what to play, **Surprise me** at the start of the shelf's chip row chooses for you. It is a slot machine with three reels, and each reel shows one third of a cover, side by side.

1. **Pull the lever.** Press **Pull the lever**, or tap the knob beside the reels, which swings down. The reels start turning, each showing a blur of sleeves.
2. **Wait for the stops.** The reels stop one after another, left to right, and a lamp lights above each one as it does. When the last stops, the three thirds sit together as one whole cover, which takes on the colours of the record, and the page says **Tonight's record**.
3. **Play it, or pull again.** **Play it** opens that record's turntable (see **Turntable**). **Pull again** spins once more.

The record is chosen before the reels move, with every record in the pool equally likely. The reels are then dealt a short loop of sleeves from the pool, ending on it, so the picture is a show for the choice and does not decide it. The record chosen last time is left out of the next pull, so that **Pull again** always gives something new, unless the pool holds only one record.

The picker at the top right narrows the pool to one genre, with the number of records in each. Only records you own are in it; the wishlist is not. With no records, the page points to **Add a record**.

With reduced motion turned on in the phone's settings, the reels do not turn: the answer simply appears. The knob is only for fingers, so **Pull the lever** is the control to use with a keyboard or a screen reader, which is told which record came up. Held sideways, the reels sit on the left and the record's details on the right. The shelf's chip row is not shown sideways, but the page at `#/surprise` works there.

The choosing and the reels' motion are in `src/randomizer`, with tests in `tests/randomizer.test.ts`.

## Where data lives

```
config/access                      your invite phrase (you create this; apps cannot read it)
vaults/{vault}                     one per synced collection; {vault} is a fingerprint of its code
vaults/{vault}/records/{record}    record details, wishes included, encrypted
vaults/{vault}/covers/{record}     JPEG thumbnail, under 100 KB before encryption
vaults/{vault}/friends/{friend}    a wishlist you follow: its code and your name for it, encrypted
vaults/{vault}/share/mine          your own sharing: its code, key secret and settings, encrypted
shares/{share}                     proves its maker held a sync code; cannot be read or listed
shares/{share}/list/current        the shared copy that friends read, encrypted, changed only with a one-time key
```

Without syncing, records, covers and the friends you follow are in the browser's own storage. Settings, and the last copy of each friend's list, are always there.

**Settings > Export backup** saves everything to a JSON file that can be imported again. There is also a CSV export for spreadsheets.

## Design

The "Listening Room" direction: a quiet interface where the cover art provides the colour. Fraunces is used for screen, album and song titles; Figtree for everything else, including prices and track times. Both fonts ship with the app.

### Colour from the cover

The page takes two colours from the cover of the record in focus: the one pulled out on the shelf, in focus on the sideways shelf, or open on its own page. Other screens keep the last one.

- **Primary:** the colour covering most of the cover fills the page. A colour wins over black, white or grey when they cover about as much.
- **Secondary:** the most prominent clearly different colour marks buttons, the selected tab, the shelf ledge, the disc label and the glow behind the artwork.

| Appearance | What it does |
|---|---|
| Match my phone (default) | Light or dark, following the phone |
| Light | The primary colour, lightened only if it is too dark for a light page |
| Dark | The primary colour, darkened only if it is too light for a dark page |
| Night | The deepest shade, with a dimmed secondary colour and artwork, and warm text |

Change it with the sun or moon button on the shelf, or under **Settings**. A change of lightness keeps the hue. Filled shapes show the secondary colour as it is (dimmed at night). Where it is used for text and outlines, it is lightened or darkened until it passes a contrast of at least 4.5 to 1, as all text is. A black, white or grey cover gives a black, white or grey page, with its second colour as the highlight.

Colours are read from the picture each time, so records saved by an earlier version follow these rules without being changed. A record's spine keeps its saved colour until you edit and save the record. A cover that is only linked from Discogs cannot be analysed, so the page uses the record's saved colours, or stays neutral until you save artwork or a photo.

Colours are read by `src/theme/extract.ts`; the page rules are in `src/theme/palette.ts`.

### On iPhone

The app follows iPhone conventions without changing the look above:

- A floating tab bar holds Shelf, Wishlist, Add and Stats, with Search as its own button. Each tab returns to what it was showing, and tapping the current tab scrolls to the top.
- Large titles shrink into a bar as you scroll. Settings and record pages have a round back button, and the add and edit form has **Cancel** and **Save** at the top.
- Lists and forms are grouped rows, with switches for on and off settings and centred alerts before anything is deleted. Short forms, such as **Mark as Bought**, come up as sheets.
- Text follows the iPhone text size setting. Add the app to the Home Screen to run it without Safari's bars.

| Gesture | Where | What it does |
|---|---|---|
| Swipe sideways | The large cover on the spine shelf | Next or previous record |
| Slide a finger along | A row of spines | Pulls out each record it passes |
| Press and hold | A spine, cover or search result | Menu to open, edit or delete |
| Press and hold | A wish | Menu to mark as bought, edit, share or remove |
| Press and hold | A friend | Menu to open, rename or remove |
| Swipe left | An album in search results | Shows **Edit** and **Delete** |
| Swipe left | A wish | Shows **Edit** and **Remove** |
| Swipe left | A friend | Shows **Rename** and **Remove** |
| Pull down from the top | The add or edit form, or a sheet | Closes it, asking first if you changed anything |

Everything a gesture does can also be done with buttons. Going back is the phone's own swipe from the screen edge. With a mouse, a right click opens the press-and-hold menu.

### Sideways view

Turn a phone to landscape on the shelf to get the sideways view. The phone's rotation lock must be off. It appears when the screen is landscape and no more than 540 px tall. Pick its layout under **Settings > Landscape layout**; the choice stays on that device.

| Layout | What you see | Moving through | Jumping |
|---|---|---|---|
| **Pull-out shelf** (default) | A shelf of spines, with the record in focus swung out as its cover and disc | Swipe sideways | Drag along the strip of spine colours underneath |
| **Crate dig** | Sleeves in a crate, the front one with its disc slid out and its details beside it | Swipe down for the next, up to go back | Drag the index down the right edge |

In both, tap another record to bring it into focus, tap the cover or **Open** to open it, press and hold for the menu, and use the arrow buttons or arrow keys to step. Sort by artist, title, year, purchase date or price; the record in focus stays in focus. Divider cards on the shelf, and tabs and the index in the crate, mark each letter, year, quarter or price band.

A record's page has a sideways layout too, under the same condition. The back button, **Edit**, the cover with its disc slid out, and the title and edition stay on the left, so the record you opened is always in view. The purchase tiles, tracklist, notes and details scroll on the right.

## Project layout

| Folder | Contents |
|---|---|
| `src/data` | Record types, browser storage, settings, sorting, totals, wishlist rules, backup |
| `src/sync` | Sync codes, encryption and Firestore |
| `src/lookup` | Discogs, MusicBrainz and iTunes |
| `src/discogs` | Reading a Discogs collection, importing it, filling in details and sending records to it |
| `src/friends` | Sharing your wishlist and following friends': codes, encryption, the shared copy, storage and its screens' state |
| `src/preview` | Matching and playing track previews |
| `src/turntable` | The turntable's geometry, the side it plays and what it says about the sound, and the dragging and spinning |
| `src/randomizer` | Surprise me: picking a record fairly, dealing the three reels, and how they turn and stop |
| `src/scan` | Barcode camera, text reading, artwork and thumbnails |
| `src/search` | Collection search |
| `src/share` | Discogs links and the share sheet |
| `src/theme` | Colours from covers, light, dark and night |
| `src/pages`, `src/components` | Screens and shelves |
