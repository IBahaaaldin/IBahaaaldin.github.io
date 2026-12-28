# Bahaa Mohammed: portfolio

The source of [ibahaaaldin.github.io](https://ibahaaaldin.github.io), in English and Arabic.

[![The share picture of the portfolio](img/share.png)](https://ibahaaaldin.github.io)

## Projects update themselves

Every day a GitHub Action looks at my public repositories, puts the most recently updated ones on the site and publishes it. A new repository appears once it has a description. Private repositories, forks and archived ones are never shown.

To change what shows, edit `"github"` in `data/site.json`: `hide` leaves repositories out, `text` sets a better name and description in both languages (about 50 characters, because phones show two lines), and `show` is how many to list.

## Changing anything else

1. Edit `data/site.json`. All the words are there, in both languages.
2. Run `node build.mjs`. It needs Node and nothing else.
3. Commit. Pushing to `main` publishes the site. GitHub may also run its older Jekyll build, which fails but doesn't affect the site. To stop it, open the repository's Settings, then Pages, and set Source to "GitHub Actions".

## Client projects and reviews

Each entry in `"projects"` gets a card on the home page and its own page in both languages. `image` is its main picture, `gallery` lists the smaller ones, and `pictures` describes them for people who can't see them. `video` is optional: a short silent loop in `img/` as MP4, which replaces the main picture on the project page, with its first frame as `<id>-poster.webp`.

The project pictures (`img/*-cover.webp` and the gallery) and the loops were made with image generators, and each page says so. They show what the project is about, never a made-up screen of it.

Add a review to `"quotes"` as `{"name", "role_en", "role_ar", "en", "ar"}`. It shows in the black band near the end of the home page, under `proof`. Only use words a client really wrote and agreed to share.

Images go in `img/` as WebP files, with one `share-<id>.jpg` (1200 by 630) for each project. The CV is `cv/Bahaa-Mohammed-CV.pdf`.

## The interactive parts

`app.js` holds the moving headline, the character's eyes, the four samples in "What I do", the skills you can throw, the restyle panel and the light and dark switch in the header. Everything works by keyboard, respects the reduced motion setting, and the page still reads without JavaScript. The site is light until a visitor chooses dark; their choice is remembered.

The four samples are different products: a lamp shop in 3D, a hall where you choose seats and pay, a food ordering app on three phones, and a neural network that names what you draw. They were made for this site, not for clients, and the text above them says they are samples. Nothing is really sold or booked.

The three phones share one state: choose a dish on the first, set it on the second, order it on the third. On a small screen one phone is in the middle and the others wait at its sides. The dish photos (`img/dish-*.webp`) were made with an image generator.

`src/doodles.py` trains the network on Google's [Quick, Draw!](https://github.com/googlecreativelab/quickdraw-dataset) drawings (CC BY 4.0) and writes `vendor/doodles.js`. It knows 44 things and a scribble, and got 87.4% of 22,500 drawings it had not seen right. It runs in the browser and sends nothing anywhere. The words it says are `doodle.things` in `data/site.json`, in the same order as `NAMES` in `src/doodles.py`.

Two libraries, both MIT and both in `vendor/`, load only when needed: Matter.js for the skills, and Three.js for the lamp. The lamp's source is `src/lamp.js`; its first line says how to rebuild `vendor/lamp.js`.

## Skills

`skills` in `data/site.json` is the list I chose. The daily update adds others when a shown public project proves them, by its main language or its `package.json`, and saves them in `data/found.json`. Logos and brand colours are in `data/tech.json`, from Simple Icons (CC0); a skill that isn't in that file is never added by itself.

Every section fills one screen on a laptop. Client logos are in `img/logos/`. A tool's icon goes in `img/icons/` under its repository name (`.webp` or `.svg`). For a new tool without one, the daily update looks for an icon in its repository, and until it has one the site shows its first letter.

## Fonts

Kufam and Readex Pro, both under the SIL Open Font License (see `fonts/`).

## License

The site's own code is under the MIT License. The folders `munch-my-photo/` and `apps/` are not: all rights reserved. See `LICENSE.txt`.
