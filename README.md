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

`app.js` holds the moving headline, the character's eyes, the four samples in "What I do", the skills you can throw, the restyle panel and the light and dark switch in the header. Everything works by keyboard, respects the reduced motion setting, and the page still reads without JavaScript. The site is light until a visitor chooses dark; their choice is remembered.

The four samples are different products: a lamp shop in 3D, a hall where you choose seats and pay, a Dubai sky app on two phones, and a neural network that reads a number you draw. They were made for this site, not for clients, and the text above them says they are samples. Nothing is really sold or booked.

The sky app works out the sun's height for Dubai on today's date. The network was trained on the MNIST digits by `src/digits.py`, which writes `vendor/digits.js`; it runs in the browser and sends nothing anywhere.

Two libraries, both MIT and both in `vendor/`, load only when needed: Matter.js for the skills, and Three.js for the lamp. The lamp's source is `src/lamp.js`; its first line says how to rebuild `vendor/lamp.js`.

## Skills

`skills` in `data/site.json` is the list I chose. The daily update adds others when a shown public project proves them, by its main language or its `package.json`, and saves them in `data/found.json`. Logos and brand colours are in `data/tech.json`, from Simple Icons (CC0); a skill that isn't in that file is never added by itself.

Every section fills one screen on a laptop. Client logos are in `img/logos/`. A tool's icon goes in `img/icons/` under its repository name (`.webp` or `.svg`). For a new tool without one, the daily update looks for an icon in its repository, and until it has one the site shows its first letter.

## Fonts

Kufam and Readex Pro, both under the SIL Open Font License (see `fonts/`).
