# Bahaa Mohammed: portfolio

The source of [ibahaaaldin.github.io](https://ibahaaaldin.github.io), in English and Arabic.

## Projects update themselves

Every day a GitHub Action looks at my public repositories, puts the most recently updated ones on the site and publishes it. A new repository appears once it has a description. Private repositories, forks and archived ones are never shown.

To change what shows, edit `"github"` in `data/site.json`: `hide` leaves repositories out, `text` sets a better name and description in both languages, and `show` is how many to list.

## Changing anything else

1. Edit `data/site.json`. All the words are there, in both languages.
2. Run `node build.mjs`. It needs Node and nothing else.
3. Commit. Pushing to `main` publishes the site.

Images go in `img/` as WebP files. The CV is `cv/Bahaa-Mohammed-CV.pdf`.

## Fonts

Kufam and Readex Pro, both under the SIL Open Font License (see `fonts/`).
