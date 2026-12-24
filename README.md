# Oak Lodge Garden

A personal garden journal for Oak Lodge, Bromsgrove. The notebook holds 187 active plant records across 44 groups, with measured plans, dated photographs, care notes and a historical diary.

[Live garden](https://greggles14.github.io/oak-lodge-garden/) · [Illustrated December review](docs/audits/2026-12-24-notebook-review.html) · [Backlog](BACKLOG.md)

## Preview the site

Double-click `preview.command` on the Mac. Keep the Terminal window open while browsing [the local preview](http://127.0.0.1:8765/). Press Control-C in that window to stop it. The notebook needs a local web server for its JSX scripts.

To compare the two designs on this Mac, double-click `compare/Open comparison.command`. Use **A** for the original and **B** for the revised notebook. Both read the same inventory and clean display pictures. Choose **Side by side**, **Phone** or **Jump both to…** to explore matching pages. The comparison is kept outside Git and Pages.

Use **Plans** for the gardens and house, or press **/** to search the plant index by current name, earlier name, botanical name or place. A plant link uses the permanent ID so it can follow a move. Journal wording stays historical. The calendar and watering checkboxes save progress in this browser only.

There is no npm install or production build. React 18, ReactDOM, Babel and the fonts are pinned under `vendor/` with their licences. Weather comes from Open-Meteo when available.

## Preserve the plans and inventory

`data.js` owns the zone records, base inventory, photos and bed maps. The profile, cultivar and care files loaded in `index.html` complete the plant records. The plan components also contain measured SVG outlines. Keep the source coordinates, stable plant IDs and identity qualifications intact during design work.

After changing plant data, regenerate the full JSON and Excel downloads.

```bash
./generate-plant-exports.py
```

Run the relationship audit and the optional measurement comparison from the project root.

```bash
./audit-data.js "$PWD"
node tests/garden-integrity.cjs
```

The second command compares the assembled records and plan geometry with `tests/garden-integrity.json`. A genuine planting, identification or survey update may legitimately differ. After checking the source evidence, run `node tests/garden-integrity.cjs --snapshot > tests/garden-integrity.json` and inspect the diff before accepting the new baseline. The deployment script needs only the first audit.

## Photographs and history

Register photographs in `data.js`. Keep phone originals in a private archive. Supply clean WebPs for new public photographs. Update `journal-data.js` for real garden work, identification changes or new public photos. Keep uncertain dates at month precision.

```bash
python3 generate-thumbnails.py
```

This generates small WebPs under `images/thumbs/` and larger copies for existing JPEG references under `images/display/`. The full-screen viewer and thumbnail fallback use `photo-display.js`. It also lists five unusable black frames. Retain that list until the corresponding files can be recovered and checked.

The December privacy cleanup removed GPS-tagged camera files from both Git branches. Keep the previous history and originals private. Never merge from a pre-cleanup clone. The live notebook and both local comparison views use WebP display files.

The deployment script checks staged images and blocks camera formats or private metadata. Run `python3 check-photo-privacy.py --all` for the full Git index. This check covers normal deployment through `deploy.sh`. A direct push bypasses the script. The site still refers to Bromsgrove and uses area-level weather data.

## Browser checks and deployment

With the preview open and existing Playwright tooling available, the following checks are optional.

```bash
node tests/notebook.cjs
node tests/collections.cjs
node tests/seasonal-calendar.cjs
node tests/watering.cjs
```

They default to port 8765. Use `OAK_TEST_URL` for the notebook and collections checks, `CALENDAR_TEST_URL` for the calendar and `WATERING_TEST_URL` for watering. The tests can also use `PLAYWRIGHT_MODULE_PATH` and `PLAYWRIGHT_EXECUTABLE_PATH`.

Bump the local script and stylesheet versions in `index.html` when runtime files change. Deploy from the Mac using the usual command.

```bash
./deploy.sh "short description of the change"
```

The script audits the records, stages all changes, checks new assets and shows a summary before the journal checkpoint. Answer **yes** for real garden, plant identification or new public photo updates and **no** for technical changes. The script commits and pushes to GitHub Pages.
