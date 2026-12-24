# Bahaa Mohammed: portfolio

The source of [ibahaaaldin.github.io](https://ibahaaaldin.github.io), in English and Arabic.

## Projects update themselves

Every day a GitHub Action looks at my public repositories, puts the most recently updated ones on the site and publishes it. A new repository appears once it has a description. Private repositories, forks and archived ones are never shown.

To change what shows, edit `"github"` in `data/site.json`: `hide` leaves repositories out, `text` sets a better name and description in both languages, and `show` is how many to list.

## Changing anything else

1. Edit `data/site.json`. All the words are there, in both languages.
2. Run `node build.mjs`. It needs Node and nothing else.
3. Commit. Pushing to `main` publishes the site.

## Client projects and reviews

Each entry in `"projects"` gets a card on the home page and its own page in both languages. `gallery` lists its pictures, and `video` is optional.

Add a review to `"quotes"` as `{"name", "role_en", "role_ar", "en", "ar"}`. It shows in the black band near the end of the home page, under `proof`. Only use words a client really wrote and agreed to share.

Images go in `img/` as WebP files, with one `share-<id>.jpg` (1200 by 630) for each project. The CV is `cv/Bahaa-Mohammed-CV.pdf`.

## The interactive parts

`app.js` holds the moving headline, the character's eyes, the four tabs in "What I do", the skills you can throw and the restyle panel. Everything works by keyboard, respects the reduced motion setting, and the page still reads without JavaScript.

The tabs are samples made for this site, not client work, and each one says so: a lamp shop with a lamp in 3D, a padel club's booking system, and that club's phone app, which shares its bookings with the system. The fourth shows the real Hashtags Studio headline from `data/languages.json`.

Two libraries, both MIT and both in `vendor/`, load only when needed: Matter.js for the skills, and Three.js for the lamp. The lamp's source is `src/lamp.js`; its first line says how to rebuild `vendor/lamp.js`. Skill logos are in `data/skill-icons.json`, from Simple Icons (CC0).

Every section fills one screen on a laptop. Client logos are in `img/logos/`. A tool's icon goes in `img/icons/` under its repository name (`.webp` or `.svg`). A new tool without one gets its first letter.

## Fonts

Kufam and Readex Pro, both under the SIL Open Font License (see `fonts/`).
