# Find my lost audio twin

Spotify Wrapped 2026 tells you that you have an audio twin, but not who they are. This site lets you put up a billboard in their city and see whether they're looking for you too.

**Live:** https://find-my-lost-audio-twin.vercel.app

| Upload your card | Check the details | Design it | Find your match |
| --- | --- | --- | --- |
| ![Start screen with an example billboard and an upload button](docs/start.png) | ![The details read from a card, with a button to confirm them](docs/check.png) | ![A lilac billboard with colour and message choices](docs/design.png) | ![A match on the board with a Connect button](docs/match.png) |

The people in these screenshots are made up.

## How it works

1. Upload your twin card. It's read on your device and never uploaded.
2. Check the details and pick a colour and message.
3. Post the billboard to the board, or just save or share the image.
4. If someone's card fits you and yours fits them, you both see the match.
5. Spotify links are shown only once you both say yes. An optional song check helps you tell whether it's really them.

## How it's built

- **Site** (`site/`): plain HTML, CSS and JavaScript with no build step. The billboard is drawn on a canvas, and Tesseract.js reads the card.
- **Board** (`supabase/`): one Supabase Edge Function and five tables. Browsers can't reach the tables directly.
- **Matching** (`supabase/functions/api/board.mjs`): city and star sign must match, and age can be one year out.
- **Privacy:** your own details are never shown. Only a hash of each billboard's private key is stored. Billboards come off the board after 60 days.

## Run it

```bash
python3 -m http.server 4173 --directory site
```

Then open http://localhost:4173. **This uses the live board**, so anything you post is public. To use your own, create a Supabase project, apply `supabase/migrations`, add at least 20 songs to the `decoys` table (the wrong answers for the song check, kept out of this repo on purpose), deploy the `api` function with JWT checks off (it checks the publishable key itself), then change the address and key at the top of `site/api.mjs`. That key is meant to be public. If you host your own copy, also change the site address in `site/index.html` and the contact email in `site/privacy.html`.

## Test it

```bash
npm install
npx playwright install chromium webkit
npm test
```

The browser tests cover iPhone, Android and desktop sizes. They use a fake board, so they never touch the real one.

## Licence

MIT. An independent fan project, not affiliated with or endorsed by Spotify.
