# LED background presets (D1052)

3 Dec 2026. The user asked: "can i have the feature to quickly change the background image from a list of preset images upload".

## What it does

- **Admin → Games → "LED backgrounds" card.** The organiser uploads up to 24 pictures for the event, once. The card can add several at a time, reorder them with ← and →, and remove them with ×. Every change saves straight away.
  - Uploads use the signed-URL path (`createMediaUpload`, kind `game-background`).
  - Removing a picture takes it off the list but leaves the file in storage.
- **Host console → "LED background".** This panel shows only while a game is on stage. It has a "Game's own" tile and then one thumbnail per preset. One tap puts that picture behind the game on stage, and the LED follows on its next poll (about 3 s in testing).
- **The choice is saved on the game** as `config.led_background`, which holds a URL or null. It stays on that game until the host taps "Game's own".
  - "Game's own" brings back whatever admin set for the game: Theme, image, video or green screen.
  - The idle screen never changes.

## Rules

- **Additive only.**
  - `events.led_backgrounds text[] not null default '{}'` (migration 0146, applied 3 Dec).
  - `led_background` is a new optional config key on every game kind.
  - Stored configs without the key parse to null, which means the game's own background. The uobih2 Grand Lucky Draw has no key and is unchanged.
- **The host can only pick from the event's list.** `setLedBackgroundAction` refuses any URL not in `events.led_backgrounds`.
  - Admin saves check every URL against this event's `game-background` media (`isEventMediaFor`).
  - The reader accepts only https URLs of 2000 characters or fewer.
- **Admin saves leave the preset alone.** Saving a game's settings in admin keeps whatever `led_background` the host last picked. `setGameLedBackground` writes only that one key.

## Fix found while testing

- **The problem:** the LED canvas draws only on demand. When the Theme scene unmounted, nothing asked for a new frame, so the last Theme frame stayed on screen over the picture.
- **When it happened:** whenever the screen went from Theme to a picture without a reload. That covered a live preset switch, and also opening an image-backed game right after a Theme one.
- **The fix:** `useAnimating` now paints one more frame when its loop stops or its scene unmounts.
