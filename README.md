# Van Speed Limit Check

A free checker that works out a vehicle's legal type for UK speed limits, then shows its limits on all four kinds of road. When the type can't be settled, it says so and shows the lower limits: **[vanspeedlimitcheck.github.io](https://vanspeedlimitcheck.github.io/)**

It is an independent guide. It is not run or approved by the government or the police, and it is not legal advice. Signs on the road always come first.

## What is in here

- Four pages in plain HTML, CSS and JavaScript. No framework, cookies or tracking, and the answers never leave the visitor's device.
- `js/rules.js` holds every limit with its start date, every weight, the main sources and the last-checked date.
- `js/decide.js` decides the type and its limits, for the tool and for the checks. `js/questions.js` holds the questions and their order, and `js/answers.js` the facts and wording behind each answer. `js/tool.js` runs the whole checker in one place on the home page. `js/film.js` plays the film, `js/share.js` sends the page's address to someone, and `js/arrive.js` is only movement.
- 160 checks in `data/test-cases.json`: 60 from government rules, 4 from police answers and 96 of our own. The example vehicles are ours.
- `video/` holds a film of 1 min 27 s, its English captions and two sizes of its poster. The page plays `guide.mp4`, and changes to `guide-1080.mp4` in full screen. Nothing of the film loads before someone presses play, apart from the poster.

## Tools

These need Node.js and nothing else.

| Command | What it does |
|---|---|
| `node tools/serve.js` | Shows the site at http://localhost:4177/ |
| `node tools/run-checks.js` | Runs the 160 checks |
| `node tools/second-opinion.js` | Compares the site with a second, separate calculation, then answers its questions as the owners of 80,000 invented vehicles. No limit shown may be too high unless the answer says what it assumed |
| `node tools/update-pages.js` | Copies the figures and the checks into the pages. Add `--check` to compare without changing anything |

## When a rule changes

1. Change `js/rules.js`, including the last-checked date.
2. Change any examples in `data/test-cases.json` that the new rule affects, and the figures typed in `tools/second-opinion.js`.
3. Run `node tools/update-pages.js`. It stops, and says why, if a check fails or a current figure was typed by hand.
4. Run `node tools/second-opinion.js`, then reread the pages. The film in `video/`, its captions and the pictures for shared links, `img/share-*.jpg`, show limits as well. If one of those changes, or the number of checks does, they have to be made again.

**Scotland's lorry limits** change on 1 April 2027. The tool switches by itself, using the date in the UK. Check the rules again that day, and every three months.

## Credits

- Made by [MSKWEB](https://mskweb.org), with help from Claude, an AI assistant by Anthropic.
- The film, its music and its sounds were made with our own code. Its voice comes from Kokoro, under the Apache License 2.0.
- Typeface: Instrument Sans, under the SIL Open Font License. The licence is in `font/`.
- Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
