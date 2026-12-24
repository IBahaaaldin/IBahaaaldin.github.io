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

`app.js` holds the moving headline, the character's eyes, the four tabs in "What I do", the skills you can throw and the restyle panel. Its only library is Matter.js (`vendor/`, MIT), which loads when the skills come into view. The four tabs show real work: two versions of a real page, a film, app screens from `img/app-*.webp`, and the headline in `data/languages.json`. Everything works by keyboard, respects the reduced motion setting, and the page still reads without JavaScript.

Every section fills one screen on a laptop. Client logos are in `img/logos/`. A tool's icon goes in `img/icons/` under its repository name (`.webp` or `.svg`). A new tool without one gets its first letter.

## Fonts

Kufam and Readex Pro, both under the SIL Open Font License (see `fonts/`).
