# Turntable mockup

A way to play a record from the collection: choose a record, put its disc on a turntable, then drag the needle onto it. It sits beside the app and changes nothing in it. The records are invented (the app's eight samples and 52 more); nothing is saved or sent, and there is no sound.

**This was the first sketch.** The app now has a turntable of its own, opened from a record's page, for one record at a time (see **Turntable** in the main README). It drops the crate of sleeves and the sort buttons, plays the record's real sides, with a flip between them, and plays the 30-second preview of the track under the needle.

**Open `index.html` in a browser.** It is made for a phone held sideways: narrow the window to about 844 × 390, or use the browser's phone view. It reuses the shelf mockups' files in `../landscape-slider/shared`, so keep the two folders together.

| Choose | Carry | Swing the needle | Playing |
|---|---|---|---|
| ![](screenshots/1-choose.png) | ![](screenshots/2-carry.png) | ![](screenshots/4-needle.png) | ![](screenshots/5-playing.png) |

More: [over the platter](screenshots/3-over-platter.png) · [light](screenshots/6-playing-light.png) · [narrow phone, night](screenshots/7-narrow-night.png)

## How it plays

1. **Choose.** Swipe the sleeves sideways, or use the arrows and the sort buttons. The disc slides out of the sleeve in front. The page takes its colours from that cover, as the app does.
2. **Place.** Drag the disc towards the turntable. It grows as it nears, and the platter shows where to drop it. Let go with your finger over the record and it settles on the spindle. A tap on the disc, or **Place on turntable**, carries it over for you. Let go short of the platter and the disc returns to its sleeve.
3. **Play.** Drag the needle (the arm lifts as you pick it up) out over the record. The platter spins up as the arm swings in, and the hint under the title says where the needle would start. Let go over the grooves to drop it. The arm then creeps inwards as the side plays, with a time and a progress bar.
4. **Stop.** Drag the needle off the record, or let the side end: the arm lifts, swings home and the platter coasts to a stop. Dropping it somewhere else on the record skips to that spot.
5. **Take off.** Tap the record on the platter, or **Put back in sleeve**. With a record already on, **Swap onto turntable** sends it back and puts the new one on.

**Speed 1× / 30×** (top right) plays the side thirty times faster, so that you can watch the arm travel and see the end of the side without waiting twenty minutes. Each record's side A lasts 17 to 23 minutes, made up from its id.

Keyboard: Tab to the tonearm and press Enter to drop the needle at the start, or to lift it; the left and right arrows then move along the side. Space places the record in front.

## Limits of the mockup

- No sound, and no tracklist: the app's records have none to show here. The faint rings on the disc are only decoration.
- Only side A. There is no flip, and the record page, hold menu and **Open** are toasts, as in the shelf mockups.
- The platter turns at 33⅓ a minute with a short spin-up and a longer coast. With reduced motion turned on in the system settings, it stays still and only the arm and the text show what is playing.
- A swipe that starts on the disc and moves anywhere but towards the turntable swipes the sleeves; only a drag towards the turntable lifts the disc.
- Vinyl colour comes from each record's colour name, as in the shelf mockups (`Blue translucent`, `Orange`, `Purple marble`...); records without one are black.
- Checked in headless Chrome, not on a real iPhone: mouse and touch drags by script at 844 × 390 and 667 × 375, and layouts at 932 × 430. Safari's own edge swipe for going back may compete with dragging near the screen's edges.

## Files

`index.html` holds everything for this page. The sorting, the colour rules (copied from `src/theme`), the fonts and the records come from `../landscape-slider/shared`. The eight sample covers are read from `public/samples`.
