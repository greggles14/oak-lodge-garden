# Oak Lodge Garden — Codex Context File

Read this before doing anything. It contains everything needed to work on this project without rebuilding context from scratch.

---

## What this is

A personal interactive garden journal for Oak Lodge, Bromsgrove. Built and maintained by Brad (b.h.). Documents the garden layout, plant inventory, monthly photos, and care information. Not commercial — a personal project.

**Live site:** https://greggles14.github.io/oak-lodge-garden/
**GitHub repo:** https://github.com/greggles14/oak-lodge-garden
**Hosting:** GitHub Pages (static, no server-side anything)

---

## Deployment

Deploying = pushing to `main`. GitHub Pages rebuilds automatically (~1 min). There is no CI/build step.

**One command, run in Terminal from the repo root:**

```bash
./deploy.sh "short description of the change"
```

`deploy.sh` stages all changes, commits, and pushes to `origin main`. It also clears any stale git lock and keeps commits authored as the personal identity (`Bradley Gregg <bradg4@hotmail.com>`, repo-local config only — does not touch global git). Run with no message to get a timestamped default.

Every deployment now includes a garden-journal checkpoint. Answer **yes** for real-world planting, moving, removal, gardening work, plant-identification or new plant/garden photo updates; those deployments must also change `journal-data.js` or deployment stops before committing. Answer **no** only for bug fixes, styling, data plumbing or site administration with no public garden-history change.

Brad authorises Codex to run routine Oak Lodge deployments directly from this Mac without asking again. Use the repository deployment script, inspect the staged changes, answer the journal checkpoint according to the work, and verify GitHub Pages. For the one-off December privacy cleanup Brad separately authorised rewriting both public branches. Never push a pre-cleanup clone or backup into the cleaned repository.

Keep camera originals outside the project in a private archive. Only bring clean public derivatives into the repository. The deployment script runs `check-photo-privacy.py` on staged files and blocks raw images and identifying metadata. Run `python3 check-photo-privacy.py --all` for the full tracked tree. Keep the comparison local unless Brad asks to publish it.

---

## File structure

```
oak-lodge-garden/
  index.html          # Entry point. Loads React + Babel + all components
  paper.css           # Paper/ink base, local font declarations, 5 seasonal palettes
  notebook.css        # Navigation, plans, index, profiles and journal
  bed-detail.css      # Bed maps, monthly galleries and viewer
  care-views.css      # Seasonal and watering views
  vendor/             # Local React 18, ReactDOM, Babel, fonts and licences
  Notebook.jsx        # Shared navigation, palette controls and helpers
  Survey.jsx          # Plan zoom, measurement visibility, place list and zone targets
  PlantIndex.jsx      # All-plant search, filters and inventory downloads
  photo-display.js    # Viewer paths and unavailable frames
  _config.yml         # Pages exclusions, including camera originals
  tests/garden-integrity.cjs # Optional comparison with the preserved survey and inventory
  data.js             # SINGLE SOURCE OF TRUTH. All zones, plants, photos, bed maps
  palette.js          # Seasonal palette switcher (Spring/Summer/Autumn/Winter/Night)
  app.jsx             # Main shell. Handles routing between plan/bed/plant views
  GardenPlan.jsx      # Top-down SVG garden map with clickable zones
  BedDetail.jsx       # Bed view: plant map + plant list + photo gallery
  PlantCard.jsx       # Herbarium-style plant care card (slides up as overlay)
  PlantProfile.jsx    # Full-page researched plant profile for authored v2 records
  plant-profile-data.js # Authored, source-backed v2 profiles for Beds 1–2
  back-garden-profile-data.js # Authored v2 profiles for every remaining back-garden zone
  front-garden-profile-data.js # Authored v2 profiles for every front-garden zone
  profile-quality-data.js # Site-wide reviewed source, warning and seasonal-copy overrides
  cultivar-resolution-data.js # Label confirmations and visibly qualified best-fit cultivar assumptions
  plant-care-data.js   # September care/fact corrections, applied after cultivar resolution
  SeasonalCalendar.jsx  # Monthly care calendar — click a month to see all tasks
  seasonal-data.js    # Authored monthly jobs, plant notes and linked sources (January–December)
  seasonal-guides.js  # Category definitions, shared how-to techniques and diagram captions
  SeasonalDiagram.jsx # Original accessible pruning and mulching SVG schematics
  WateringGuide.jsx   # Weekly watering view — frequency grid + overwatering watch
  watering-data.js    # Water frequency band (1–5) per plant, keyed like PLANTS
  GardenJournal.jsx   # Visual newest-first diary of planting, moves, removals and photos
  journal-data.js     # Explicit May 2026 onward journal history and selected collage photos
  generate-thumbnails.py  # Builds fast display copies; originals remain for lightboxes
  generate-plant-exports.py # Regenerates JSON and XLSX from the website's ordered data layers
  BACKLOG.md          # Prioritised improvements list
  AGENTS.md           # This file
  README.md           # Basic repo info
  data/
    plants.json       # Plant data as standalone JSON (mirrors data.js PLANTS)
  images/
    thumbs/           # Generated 360×540 max WebP display derivatives
    display/          # Metadata-free JPEG enlargements as WebP, 1920 px max
    may-2026/         # 21 photos, all WebP, max 1200px
      bed1.jpg, bed1-close1.jpg, bed1-close2.jpg
      bed2-1.jpg, bed2-2.jpg, bed2-kitchen.jpg, bed2-steps.jpg,
      bed2-south1.jpg, bed2-south2.jpg
      bed3.jpg, bed3-detail.jpg
      bed4.jpg, bed4-wide.jpg
      stone-bed.jpg, stone-bed-wide.jpg, stone-bed-detail1.jpg, stone-bed-detail2.jpg
      steps.jpg
      patio.jpg, patio-door.jpg, patio-clematis.jpg
```

---

## Tech stack

- **React 18** (production UMD build, no npm, no build step)
- **Babel standalone** (compiles JSX in the browser — fine for static hosting)
- **Pure CSS** (paper.css, no framework)
- **No backend** — everything is static files on GitHub Pages
- **Fonts:** Caveat (handwritten), Cormorant Garamond (serif), Special Elite (typewriter), Gloock (display) — local copies under `vendor/`

### Why no build step?
Deliberate choice. Brad is not an engineer. The repo needs to be updatable by dropping files in and running git push. No npm install, no build commands, no CI pipeline.

---

## Data architecture

Everything lives in `data.js` as `window.OAK`. Four objects:

### ZONES
One entry per clickable area on the back-garden plan. Keys include `bed1`–`bed5`, `stone`, `steps`, `patio`, `kitchen`, `lounge`, `pear`, `bigpot1`, `bigpot2`, `lobeliapot`, `littlepot1`, `littlepot2`, `frontpot`, the wall pots and baskets. Front-garden zones use the `front…` prefix.

```javascript
bed1: {
  id: "bed1",
  title: "Flower Bed 1",
  badge: "Raised timber bed",
  dims: "2.6m × 2.6m",
  where: "Corner by the gate, upper level",
  desc: "...",
  shape: { kind: "rect", x: 75, y: 38, w: 130, h: 130 },  // SVG viewBox 820x620
  color: "#8b5e3c",
  labelXY: [140, 105],
  plantKey: "Bed 1",  // Links to PLANTS object. null for hardscape zones.
}
```

### PLANTS
Keyed by zone label (matches `plantKey` in ZONES). Each plant has:
```javascript
{
  name, latin, position, light, water, care, seasonal,
  description,
  characteristics: { sunlight, hardiness, flowering, water, habit, size, foliage, wildlife }
}
```

Profile fields are enriched centrally in `data.js` after the authored plant records are assembled. This guarantees every record has a description and the same eight at-a-glance characteristics, while named cultivars can override inferred values in `PROFILE_OVERRIDES`.

Rich v2 profiles are authored separately in `plant-profile-data.js` (Beds 1–2), `back-garden-profile-data.js` (all other back-garden zones) and `front-garden-profile-data.js` (all front-garden zones), keyed by stable plant ID. `profile-quality-data.js` is loaded after those files and holds explicit, reviewed corrections where the original records reused boilerplate or lacked an authoritative external source. A plant with a `profile` object opens in the full-page `PlantProfile.jsx`; plants not yet researched continue to use the legacy `PlantCard.jsx`. Never manufacture v2 prose from the old inferred fields: uncertain species or cultivar identities must be labelled explicitly, and researched facts must include linked source entries. `audit-data.js` rejects profiles without an external link and rejects verbatim duplicate warning or seasonal text across plant IDs. Every active back- and front-garden plant is fully migrated (July 2026).

`cultivar-resolution-data.js` is a separate, reversible identity layer loaded after the profiles, seasonal calendar and watering data. Photo-label discoveries use the visible suffix `— label confirmed`; best-fit guesses use `— assumed`. Never remove the assumed qualification without a retained label or stronger diagnostic evidence. The file updates display names, profile identity rows, bed-map labels, seasonal links and watering keys together while preserving stable plant IDs and the original names as lookup aliases.

`plant-care-data.js` loads immediately after cultivar resolution. It contains explicit botanical care, individual specimen priorities, reviewed fact/description corrections and supporting sources. It detaches old shared profile arrays before editing and synchronises reviewed profile content out to legacy summary fields. Edit the relevant stable-ID entry here when correcting this content; an earlier-layer edit may otherwise be overridden. Related specimens may share correct botanical advice, but broad shrub/perennial care templates must not replace it. The audit checks complete care/fact duplication, known placeholders, flowering data and inventory/index consistency. Both downloadable inventories now use the fully assembled data, including profiles and identity qualifications. See `docs/audits/2026-09-18-plant-data-audit.md` for scope, remaining identity questions and validation.

Back-garden zone labels include `"Bed 1"`–`"Bed 5"`, `"Stone Bed"`, `"Patio"`, `"Tree"`, `"Big Pot 1"`, `"Big Pot 2"`, `"Cercis Pot"`, `"Skimmia Pot"`, `"Viburnum Pot"`, `"Bed 2/3 Wall Pot"`, `"Little Pot 1"`, `"Little Pot 2"` and `"Front Pot"`.

### PHOTOS_BY_MONTH
```javascript
{
  "may-2026": {
    label: "May 2026",
    bed1: [ { src: "images/may-2026/bed1.jpg", caption: "Overview from paving" }, ... ],
    bed2: [...],
    // keys match ZONES keys
  }
}
```
**Adding a new month:** add a new top-level key (e.g. `"jul-2026"`) with the same structure. BedDetail.jsx exposes all available months in the bed gallery. Use the same month key and label conventions as the surrounding records.

**Archive photos:** If a bed is replanted, add a `{zoneKey}Archive` sub-key in the same month entry (e.g. `bed3Archive`). BedDetail.jsx renders these in a separate "As it was" section with a sepia-toned polaroid style. The June replant was then known as Bed 3 and is now filed under Bed 4.

### BED_PLANT_MAPS
Clickable plant positions on the bed detail map. Each entry:
```javascript
{ name, x, y, r, hue }
// x/y in 0-100 viewBox, r = radius, hue = oklch hue for the circle colour
// name must exactly match the plant name in PLANTS
```

### Seasonal calendar

The calendar shows category jobs followed by a bed-by-bed round, both derived from `SEASONAL` in `seasonal-data.js`. Jobs use stable plant IDs, with current names and locations resolved from `PLANT_BY_ID`. Every shared job must have a `plantNotes` entry for each affected plant. Surface work can use `zoneNotes`. `guide`, `sources` and optional `diagram` reference the explicit technique/source registries; never infer pruning instructions from plant names.

Keep an existing job ID only when its action is unchanged: checks are saved by year and job ID in `oak-seasonal-completed-v1`. New or materially changed work needs a new ID. A check completes the whole shared job in both views and counts once. `calendarMonth` lives in `app.jsx` so full-page plant visits preserve the chosen month.

Guidance assumes outdoor shelter only and keeping healthy plants where practical. No calendar action records real work in the journal. See `docs/audits/2026-09-21-seasonal-calendar-audit.md` for the content review and browser checks. The optional `tests/seasonal-calendar.cjs` suite uses existing Playwright tooling; it adds no production build dependency.

### WATER_BANDS (watering-data.js)
Lives in its own file, same pattern as `SEASONAL` in `seasonal-data.js` — keeps `data.js` from having to be touched for this feature. Registered as `window.OAK.WATER_BANDS` and `window.OAK.WATER_BAND_INFO`.

```javascript
WATER_BANDS = {
  "Bed 1": { "Japanese Maple 'Bloodgood'": 3, "Angel Wings": 1, ... },  // keyed exactly like PLANTS
  ...
}
```

Band is an integer 1–5 (1 = rarely/drought-tolerant, 5 = daily). `WATER_BAND_INFO[band]` gives the label, chip text, one-line care note, and a 7-slot `days` array (Mon→Sun) used to plot the weekly grid. **Adding a new plant:** add it to `PLANTS` in `data.js` as normal, then add a matching entry to `WATER_BANDS` in `watering-data.js` — if you skip the second step the plant is silently left out of the watering guide (no error).

### JOURNAL (journal-data.js)
The visual garden journal is an explicit historical record; never generate it at runtime from current profile prose. `window.OAK.JOURNAL.entries` is newest-first and each month contains a title, Brad's short diary note, 2–4 selected photographs and structured events.

Allowed event types are `baseline`, `planted`, `moved`, `removed`, `work` and `photographed`. Store the historical title, note, date label and location wording directly on the event so later plant renames or removals do not rewrite the past. Dates use `datePrecision: "day"` only where the exact day is supported; otherwise use `"month"`. Current plants and zones may add `plantId` / `zoneKey`; removed plants intentionally remain readable without a live plant record.

---

## Garden layout

Scale: ~50px = 1m, SVG viewBox 820×620. Two levels connected by steps.

**Upper level (north, gate end)**
- Flower Bed 1 (2.6m × 2.6m) — Japanese Maple dominant, raised timber bed, Dahlia (dark-leaved) in centre
- Pear Tree — mature fruit tree, upper terrace
- Big Pot 2 — large blue glazed pot on upper paving, nested inside the Flower Bed 1 folio
- Flower Bed 5 — narrow Wisteria boundary bed on the right wall
- Little Pot 2 — square blue pot on the upper stair wall; established Coreopsis moved into it in August 2026

**Transition**
- Steps (~3m × 3m) — block paving, several levels
- Flower Bed 4 (≈1.8m × 0.8m) — Apple tree with bird feeders; occupies the first third above the Stone Bed

**Lower level (south, house end)**
- Big Pot 1 — large blue glazed pot tucked into the decking corner at the foot of the steps, nested inside the Decking folio
- Flower Bed 2 — vertical west-boundary section of the former sideways T; Peony, Weigela, Silverbush, Hydrangea, Euonymus, inherited Rose, Butterfly Bush and smaller perennials
- Flower Bed 3 — horizontal wall-gap arm split from Bed 2 in July 2026; Sedum 'Rose Carpet', four Double Play Big Bang Spiraea plus relocated Magic Carpet, assumed Evergreen Candytuft, Centaurea, inherited Rose, assumed Variegated Lesser Periwinkle, Weeping Cherry and assumed yellow Corydalis
- Stone Bed (~6m × 1m) — Gravel bed with 22 mapped plants: dark Phormium, oakleaf Hydrangea, purple fountain grass, Agapanthus, hardy houseleeks and stonecrops, two Ajugas, small alpines and two tender Echeverias; the Cabbage Tree is correctly recorded in Bed 5
- Patio (~6m × 3m) — Composite decking, Clematis montana on left house wall
- Skimmia Pot — former Nemesia/Lobelia pot south of the Cercis; Skimmia 'Cleopatra', Skimmia 'Antarctica' and three grouped Viola 'Rocky Purple Picotee'
- Viburnum Pot — new pot in the Lobelia's former Bed 4-side position; Viburnum tinus Spirit
- Bed 2/3 Wall Pot — pot on the shared brick wall; Viburnum 'Lisarose' and an additional Vinca minor 'Illumination'
- Cercis Pot — terracotta specimen pot in the former stair-corner location; Cercis canadensis 'Carolina Sweetheart'
- Little Pot 1 — small blue pot shifted south below the current Abelia pot in August 2026
- Abelia Pot — the former Coreopsis and Echinacea pot, at Little Pot 1's previous position; Raspberry Profusion swapped here from Back Bed 2 in the November 2026 update
- The Cercis, Viburnum, Skimmia, Abelia, Little Pots 1 and 2, Phormium wall pot, September white-and-blue pot group and new three-can cluster are nested inside the Steps folio. The older boundary-wall Front Pots remain a separate front-garden folio.
- Patio Kitchen & Lounge — one merged hardscape section; the Hanging Baskets are nested inside its folio
- Front Pot — glazed pot on the front-garden gravel immediately south of Front Bed 2; Gazania, Calibrachoa, Bacopa White

---

## Selected inventory groups (November 2026 planting, checked December 2026)

| Zone | Count | Key plants |
|------|-------|-----------|
| Bed 1 | 17 | Japanese Maple 'Bloodgood' (best fit), Fatsia japonica, Rhododendron, two Double Dreamy Dahlias (best fits), Abelia 'Kaleidoscope', Pieris 'Forest Flame', the September-moved Skimmia 'Double Diamond', Pernettya Pink (cultivar unresolved) and Solanum Jupiter (name supplied), replacing the discarded September Fuchsia and fern; Wisley Vanilla Nemesia and assumed Gaillardia ‘Arizona Sun’ moved here from Back Bed 4 in October |
| Bed 2 | 9 | Peony, Weigela, Silverbush, Hydrangea petiolaris, Euonymus, Geum, inherited Rose, Butterfly Bush and Echinacea Mooodz Glory, directly swapped with Raspberry Profusion in the November 2026 update |
| Bed 3 | 9 | Sedum 'Rose Carpet', four grouped Double Play Big Bang Spiraea plus relocated Magic Carpet, assumed Evergreen Candytuft, Centaurea, inherited Rose, assumed Variegated Lesser Periwinkle, Weeping Cherry and assumed yellow Corydalis |
| Bed 4 | 7 | Apple Tree, Callistemon 'Inferno', Abelias 'Kaleidoscope' and 'Radiance', relocated Lobelia 'Starship Scarlet Bronze Leaf', October-moved Pieris 'Polar Passion' in Gaillardia’s former position and new Viola 'Pineapple Crush' |
| Bed 5 | 12 | Wisteria, Rose, assumed Yucca and Cabbage Tree; big-pot Alstroemeria, Petunia, original Vinca, relocated 'Aroma Heart of Gold', September-moved Gaultheria and mixed Violas/Pansies; two smaller planted pots |
| Stone Bed | 22 | Alpine and succulent planting: five houseleek records, seven stonecrops, two Ajugas, Hydrangea ‘Snowflake’, Achillea ‘King Alfred’, Armeria ‘Armada White’, Agapanthus, purple fountain grass, two tender Echeverias and dark Phormium |
| Patio | 2 | Clematis montana and Honeysuckle; rotten-crowned Lavender removed July 2026 and retained in the Stone Bed photo archive |
| Tree | 1 | Pear Tree (Pyrus) |
| Big Pot 1 | 6 | Fuchsia, Verbena, Calibrachoa, Nepeta, Lobelia, Petunia |
| Big Pot 2 | 5 | Lobelia, Verbena, Petunia, Nepeta, Fuchsia |
| Little Pot 1 | 1 | Helleborus Ice N' Roses Bennotta |
| Little Pot 2 | 1 | Coreopsis Gold moved from its former pot |
| Skimmia Pot | 3 | Skimmia 'Cleopatra', Skimmia 'Antarctica' and three grouped Viola 'Rocky Purple Picotee' |
| Viburnum Pot | 1 | Viburnum tinus Spirit — added August 2026 |
| Bed 2/3 Wall Pot | 2 | Viburnum 'Lisarose' and an additional Vinca minor 'Illumination' — added August 2026 |
| Cercis Pot | 1 | Cercis canadensis 'Carolina Sweetheart' — added August 2026 |
| Abelia Pot | 1 | Abelia 'Raspberry Profusion', directly swapped from Back Bed 2 in the November 2026 update; zone `wallpot2` / `Wall Pot 2` retained |
| Stairs Pots | 1 | One grouped entry covering the refreshed white pot, blue pot and one can, all containing mixed Violas and Pansies |
| Stairs Cans | 1 | One grouped entry covering a cluster of three repurposed cans containing mixed Violas and Pansies |
| Hanging Basket 3 | 4 | Lysimachia, Chrysanthemum, Cyclamen and two grouped unidentified Hedera; Fuchsia and fern moved to Bed 1 in September 2026 |
| Front Pot | 4 | Gazania 'Sunny Side Up', Gazania 'Orange Flame', Calibrachoa, Bacopa White — new June 2026 |
| Front Bed 2 | 5 | Three Coprosmas including new ‘City Knights’, Hebe ‘Kiwi’ and Polemonium ‘Golden Feathers’; Begonia Cocktail ‘Gin’ removed and archived July 2026 |
| Front Bed 3 | 6 | Cercis 'Eternal Flame', Climbing Rose 'Super Fairy', assumed 'Compassion', relocated Variegated Dogwood and assumed Red Hot Poker 'Royal Standard', Leucothoe 'Little Flames' |
| Front Bed 4 | 16 | Two climbing roses; two mixed Physocarpus clusters containing three Little Devils and three Lady in Reds; Purple Gem, Rhododendron 'Libretto', Azaleas 'Silvester' and 'Lotte', relocated Nemesia 'Lady Penelope', Hydrangea 'Petite Star' (October addition in Polar Passion’s former position), Festuca, Photinia, Achillea, Dahlia 'Tampico', Verbena 'Margaret's Memory' and Calluna Trio Mix |
| Front Bed 5 | 24 | Choisya, shrub rose, bay, Skimmia, hardy Fuchsia, Clematis, Viola 'Rocky Purple Picotee', five heathers, Ceratostigma, Hypericum, Sollya, Hebe, Salvia, moved Astrantia and Flaming Silver, Hydrangea 'Bloody Marie', Euphorbia 'Ascot Petite' and Jurassic Gold fern; Honeysuckle and a failed Little Devil removed August 2026 |

The assembled `window.OAK.PLANTS` and `data/plants.json` include all 44 groups. The table is a partial reference.

---

## Design system

The aesthetic is a hand-drawn garden notebook. Paper textures, slightly rough SVG edges (feTurbulence filter), handwritten fonts, polaroid photos with tape, herbarium-style plant cards.

**Never break:**
- The paper texture feel — no flat coloured backgrounds, no card shadows that look like a web app
- The seasonal palettes — always test changes in all 5 palettes (Spring, Summer, Autumn, Winter, Night)
- The no-build-step constraint — no imports that require npm, no ES modules that break in the browser

**CSS variables (set by palette):**
```css
--paper, --paper-deep, --ink, --pencil, --stamp, --green, --accent, --tape
--ink-soft, --ink-faint, --hairline  /* derived via color-mix */
```

**Font classes:**
- `.t-display` — Gloock, headings
- `.t-hand` — Caveat, handwritten labels
- `.t-latin` — Cormorant Garamond italic, Latin plant names
- `.t-stamp` — Special Elite uppercase, section labels
- `.t-mono` — Special Elite smaller, metadata

---

## Navigation / routing

No router library. State in `app.jsx` is reflected in hash URLs and browser history. Plant URLs use the stable ID. Examples of view state include
```javascript
view = { name: "plan" }
         | { name: "plants" }
         | { name: "calendar", month: 2 }
         | { name: "watering" }
         | { name: "journal" }
         | { name: "bed", zoneKey: "bed1" }
         | { name: "plant", zoneKey: "bed1", plantId: "bed1-japanese-maple" }
```

`navigate()` adds a history entry. `refine()` updates filters or the month in place. Back restores the previous view and scroll position.

**Plant-card return path:** opening a plant card from somewhere other than its bed needs to know where "back" goes. This is tracked with a dedicated boolean per source — `calendarPlantReturn`, `wateringPlantReturn`, `housePlantReturn`, `journalPlantReturn` and `indexPlantReturn` — set in `openPlant()` by the matching source flag and checked in `closePlant()` to route back to the right view. Any new entry point must follow the same explicit pattern (there is no generic "return to" field — this is deliberate small duplication rather than a premature abstraction).

---

## Monthly photo workflow

1. Brad takes photos (iPhone, HEIC format)
2. Drops into `iCloud Drive > Documents > Personal > OperationDodford > Garden > Incoming Photos`
3. CoWork automation (`garden-photo-sync.sh`) picks them up, converts to WebP, files to `images/[mon]-[year]/`, commits and pushes
4. **Manual step still needed:** update `PHOTOS_BY_MONTH` in `data.js` with the new month's paths
5. If the photographs record new garden activity or add a public photo update, add or update that month in `journal-data.js` and select 2–4 representative collage photographs.
6. Run `python3 generate-thumbnails.py` in the repo after adding photo paths. This produces thumbnails and metadata-free display copies for JPEGs. Use clean WebPs for new public images.

**Script location:** `~/oak-lodge-garden/garden-photo-sync.sh`
**Naming convention:** `images/jun-2026/bed1.webp`, `images/jun-2026/patio.webp`, etc.
**Display thumbnails:** generated under `images/thumbs/` at a maximum of 360×540px. JPEG enlargements use WebPs under `images/display/`. Pages exclusions cannot remove camera originals from Git or its history.

---

## Gotchas and decisions

- **`tweaks-panel.jsx` is gone.** It was a Codex Design prototyping harness. It has been replaced with `palette.js`. Do not re-introduce it. **Design keeps putting it back in index.html — always check index.html after any Design delivery and replace `tweaks-panel.jsx` with `palette.js` before pushing.**
- **No `npm install`.** The React UMD builds are loaded from the local `vendor/` folder. This is intentional. Don't add a package.json or build step.
- **Babel compiles JSX in the browser.** This means `<script type="text/babel">`. Don't change these to `type="module"` — it breaks.
- **Photos are JPG not WebP** in the current `may-2026` folder (converted from HEIC via pillow-heif). Future months will be WebP via CoWork.
- **`stone` not `stoneBed`** — the zone key in `data.js` is `stone`, not `stoneBed` as it was in the earlier prototype. Don't confuse them.
- **July 2026 back-plan correction:** old Bed 2 was split into Bed 2 + Bed 3; the apple-tree bed became Bed 4; the Wisteria bed became Bed 5. Above the full-width Stone Bed, Bed 4 uses the first third, the middle third is open, and Bed 5's mirrored-L arm uses the final third. The steps retain their original rectangular footprint.
- **`plantKey` is null** for `steps`, `kitchen`, `lounge` — no plants there, don't add a plant list to those views.
- **Clematis is in Patio zone**, not Stone Bed. It was moved. Left side of the house wall.
- **`frontpot` must be in FrontGardenPlan.jsx `order` array** — the zone render order is hardcoded. Any new zone must be added there explicitly (and to the `SurveyPage` place list).
- **Archive photo system** — `{zoneKey}Archive` sub-keys in `PHOTOS_BY_MONTH` hold historical photos for replanted beds. BedDetail.jsx renders them as an “As it was” album with period-specific captions and removes duplicate filenames within that archive.
- **`june-2026-updates/` folder** — WebP conversions of the June 2026 update photos (replant, new dahlia, front pot etc). Distinct from `june-2026/` which holds the full-bed photos taken earlier that month.
- **Cache-busting query strings** — every local script/stylesheet tag in `index.html` has a `?v=YYYYMMDD` suffix (e.g. `watering-data.js?v=20260704`). Without this, browsers (and GitHub Pages' CDN) can keep serving a stale cached copy of `data.js`/`watering-data.js`/the `.jsx` files after a deploy, so an update looks like it silently didn't take effect. **Bump the date in every `?v=` suffix in `index.html` whenever you edit any of those files** — a shared date is fine, it doesn't need to be per-file.

---

## Current known gaps (photos)

As of June 2026, all beds and new zones have photos. June update photos (Bed 3 replant, new Dahlia, Avens in Bed 1, Front Pot) are in `images/june-2026-updates/`. Older June photos (pre-update) are in `images/june-2026/`.

---

## Backlog

See `BACKLOG.md` and `docs/audits/2026-12-24-notebook-review.html` for priorities. Runtime dependencies, browser history, monthly galleries and swipe controls are now implemented. The optional browser checks are documented in `README.md`. Photo registration is still manual. Backup and stale branch decisions are outstanding.

The original drawings and the written measurements differ in places, especially Back Bed 4 (the earlier notes above say 1.8 m, the site says 1.2 m). The December redesign retained the original site dimensions. `node tests/garden-integrity.cjs` compares the plan geometry and plant inventory against a saved baseline. Front Bed 5 has written positions for the shrub rose and Viola 'Rocky Purple Picotee' but no individual pins for them.

**Done and off the list:**
- Watering guide (`WateringGuide.jsx` + `watering-data.js`) — weekly frequency grid by zone, plus an "overwatering watch" section flagging drought-tolerant plants sharing a bed/pot with thirstier neighbours (July 2026)
- Seasonal care calendar (`SeasonalCalendar.jsx` + `seasonal-data.js`) — live
- CoWork skill installed and active (`garden-monthly-photos.skill`)
- Photo gaps filled (May + June 2026)
- Bed 3 replanted June 2026 — new plants, archive photos system added
- Front Pot zone added (`frontpot`) — Gazania, Calibrachoa, Bacopa White
- Avens moved Bed 3 → Bed 1; Dahlia 'Double Dreamy Gold' (best-fit identification) added to Bed 1

---

## How to start a new conversation

Paste this at the start:

```
I'm working on my Oak Lodge garden journal.
Repo: https://github.com/greggles14/oak-lodge-garden
Live site: https://greggles14.github.io/oak-lodge-garden/
Context file: read AGENTS.md in the repo root before anything else.

Today I want to: [DESCRIBE THE FEATURE OR FIX]
```

That's enough. No further explanation needed.

## Imported Claude Cowork project instructions

## October 2026 birthday update

Five houseplants were added using the supplied ground-floor stars: Rhipsalis (purple, hanging beside the sitting-room stairs), Dracaena Bicolour Touffe (green, at the stair opening), Crassula Hottentot (orange, landing shelf), Philodendron (red, kitchen window) and Zamioculcas (blue, landing by Bedroom 3). Species/cultivar relationships remain visibly qualified where labels are missing.

Petite Star Hydrangea replaced Polar Passion in Front Bed 4. Polar Passion moved to Gaillardia’s former Back Bed 4 position; Wisley Vanilla Nemesia and Gaillardia moved into Back Bed 1. New Pineapple Crush Viola is in **Back Bed 4**, confirmed by Brad after correcting the initial front-bed wording. Bed 1 map pockets for the two moves are approximate. Public October photos are metadata-free WebP copies under `images/oct-2026/`; originals are retained in Brad’s private local archive. October journal dates retain month precision.

Nicola’s sitting-room gift planter is now one mixed-pot record containing the assumed Spider Plant ‘Vittatum’, Parlour Palm and Arrowhead Vine. The original lead plant ID `house-sitting-mixed-spider-plant` and zone `houseSittingMixedSpider` are retained for September journal links. One map marker, watering entry and six-photo collection cover the shared pot; component botanical identities and the vine’s safety warning remain in the full profile. The assembled inventory has 186 records across 43 groups.


## October 2026 Bed 1 berry planting

Brad discarded both September Hanging Basket 3 rescues (Fuchsia and unidentified fern) and planted Pernettya Pink and Solanum Jupiter in their freed Back Bed 1 pocket. Stable IDs: `bed1-pernettya-pink`, `bed1-solanum-jupiter`. Names are supplied, without retained labels; Pink is not assumed to mean Pink Pearl. Jupiter needs frost-free conditions for winter retention. October journal events use month precision. Metadata-free public photos are in `images/oct-2026/`; originals are retained in Brad’s private local archive. Retirement at the end of `plant-care-data.js` excludes the old rescues from active registries while preserving historical authored layers and September journal wording.

## November 2026 update

Abelia 'Raspberry Profusion' and Echinacea Mooodz Glory swapped directly. Abelia now occupies the blue stair pot, displayed as **Abelia Pot** while retaining zone `wallpot2` and plantKey `Wall Pot 2`. Echinacea now occupies Back Bed 2 map position 7. Both retain their original stable IDs and earlier photo histories. Current profiles, maps, watering guidance, seasonal tasks and downloadable inventories follow these locations.

One hanging houseplant was added at the supplied star beside the sitting-room stairs: `house-sitting-scindapsus`, zone `houseSittingScindapsus`. Scindapsus is Brad's supplied name. Glossy yellow-streaked leaves support **Epipremnum aureum (assumed)**, historically Scindapsus aureus; no label confirms the species or a named cultivar. The profile includes the relevant pet and handling caution.

Five metadata-free public photographs are under `images/nov-2026/`. The original November intake, including its annotated floor plan, is kept in the private local archive. Outdoor photographs predate the November upload; journal wording explicitly records the November update without inventing a day for the swap. The assembled inventory now has 187 records across 44 groups.
