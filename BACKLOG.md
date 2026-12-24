# Oak Lodge Garden — prioritised backlog

Updated 24 December 2026 · [Illustrated review](docs/audits/2026-12-24-notebook-review.html) · [Earlier audit](AUDIT.md)

The December changes have been checked locally. Live Pages delivery and testing on a physical iPhone remain open.

## Priorities after the notebook review

- [x] Checksum private photo backups and remove GPS-tagged originals from both public branch histories. Add staged photo checks to deployment.
- [ ] Confirm completion of the host’s cache cleanup after the privacy release.
- [ ] Verify Pages output after release, including local runtime files, direct profile links and enlarged photos. Check that known camera originals are excluded from the site.
- [ ] Try touch navigation, Safari Back, text enlargement and VoiceOver on a phone outdoors.
- [ ] Compare the original measurements for Back Beds 1 and 4, Steps and Patio Kitchen & Lounge with the differences in the illustrated review. Keep all geometry as recorded until evidence resolves them.
- [ ] Locate the Front Bed 5 shrub rose and Viola 'Rocky Purple Picotee' on an annotated plan before adding individual pins.
- [ ] Recover the five solid-black July frames listed in `photo-display.js` from the original archive if possible.

## Garden follow-up reminders

- [ ] Photograph Flower Bed 3 positions 6 and 9 in flower to confirm or refute the provisional Evergreen Candytuft and Variegated Lesser Periwinkle identifications.

## Batch 1 — data and deployment foundations

- [x] **M-03 — Store the final Bed 2 and Bed 3 plant lists directly in `data.js`.** The former runtime split has been removed.
- [x] **M-04 — Make `data.js` the documented source of truth.** `data/plants.json` and `Oak_Lodge_Garden_Plant_Guide.xlsx` are generated from it by `generate-plant-exports.py`.
- [x] **M-10 — Make deployment safer without losing the one-command workflow.** Deployment audits before staging, never deletes prototype files automatically, rejects unexpected raw/oversized additions and prints the staged summary.

Acceptance checks:

- The site still resolves 187 plant records, all watering entries, seasonal links, plant-map pins and image references.
- No Bed 2/3 migration or post-load mutation remains.
- Generated JSON and spreadsheet records match `data.js` for count, zone and plant name.
- `./deploy.sh "message"` remains the only deployment command.
- The deployment guard fails before commit when data or suspicious assets are invalid.

## Batch 2 — resilient loading, URLs and browser checks

- [x] **M-05 — Remove the external-script blank-page risk.** Store pinned React, ReactDOM and Babel runtime files with the site while preserving the no-install, no-build workflow.
- [x] **M-08 — Add URL and browser history state.** Use GitHub-Pages-safe hash routes for front/back plans, beds, calendar, watering and plant cards so refresh, Back and Forward behave as expected.
- [x] Added optional browser checks for the main routes, palettes, plant profiles, photo viewer, calendar and watering. See the [README](README.md).
- [ ] **L-09 — Consider running the smoke check from deployment when a browser runner is available.** Preserve the existing one-command workflow and mandatory data audit.

Acceptance checks:

- The journal starts without reaching a third-party CDN.
- A copied bed or plant URL opens the same view after refresh.
- Browser Back closes overlays and returns through views before leaving the journal.
- Smoke checks cover 390 px, 768 px and 1440 px widths in all five palettes.
- Brad still does not need npm, a build command or a development server to update the journal.

## Batch 3 — repository and image cleanup

The December privacy release preserved a private Mac backup and the local migration commit. Further pruning of hand-offs or branches is a separate decision.

- [x] **M-06 — Remove the 18 unused raw HEICs.** The history cleanup covered all 87 historical HEIC objects.
- [ ] **M-12 — Reduce the remaining repository asset footprint.** The live cards and galleries already use the 7.3 MiB thumbnail set; remove unused originals and hand-off copies without reducing the quality of full-screen photos.
- [ ] **L-04 — Archive or remove `front-garden-handoff/` and `front-garden-handoff-v2/`.**
- [ ] **L-05 — Consolidate the six exact duplicate image pairs.** Redirect references to one canonical file, delete the duplicate and regenerate the affected thumbnails.
- [ ] **L-06 — Resolve the stale migration branch and prune Git garbage.** Confirm whether its final commit is needed before deleting anything, then run repository maintenance.

Brad confirmation checklist:

- [ ] The original iPhone/HEIC photographs exist in iCloud or another backup.
- [ ] The two front-garden hand-off folders are no longer needed in GitHub.
- [ ] The `front-garden-v2-migration` branch contains nothing that must be retained.
- [ ] It is acceptable for the public repository to retain the location detail currently documented in the journal.

Acceptance checks:

- Every runtime image and thumbnail reference passes the data audit.
- Full-screen photos remain sharp; gallery and card thumbnails remain fast.
- No raw HEIC or superseded hand-off asset remains in the public tree.
- Before/after working-tree, image and Git object sizes are recorded in the deployment note.

## Batch 4 — plant identity and safety

This needs Brad to compare the garden plants with labels, receipts or fresh close-up photographs. Engineering can prepare the checklist and UI, but uncertain identities must not be guessed.

- [ ] **M-13 — Resolve generic or unidentified plant records.** Prioritise active plants using the Plant index identity filter. The old Candy House and rescue fern entries are historical. The Front Bed 5 record with an old climber ID is now a shrub rose with cultivar to confirm.
- [ ] **L-07 — Add toxicity and handling cautions** to the plant schema and care cards where relevant to people or pets.

Acceptance checks:

- Confirmed botanical names and cultivars are supported by a label, receipt or diagnostic photographs.
- Unconfirmed records are clearly labelled as uncertain and avoid cultivar-specific advice.
- Relevant sap, skin, ingestion and pet cautions are visible but do not overwhelm routine care.
- Plant, seasonal and watering references still pass the data audit.

## Product enhancements

- [x] **Visual garden change journal.** Newest-first monthly diary spreads record planting, moves, removals, garden work and photographs from May 2026 onward, with a mandatory garden-content deployment checkpoint.
- [x] **Monthly timeline view.** Bed galleries expose earlier months and archive groups.
- [x] **Mobile swipe for photo galleries.** The viewer supports swiping and keyboard navigation.
- [ ] **Automatic monthly photo registration.** Extend the CoWork photo workflow so a new month is added to `PHOTOS_BY_MONTH` without the current manual edit.

## Definition of done for every release

- [ ] Run `./audit-data.js "$PWD"` successfully. Check the preserved dimensions and plant records with `node tests/garden-integrity.cjs` when Node is available.
- [ ] Test affected views at phone and desktop widths and in all five seasonal palettes.
- [ ] Bump every local `?v=` cache suffix in `index.html` when a runtime file changes.
- [ ] For real-world garden, identification or photo changes, update `journal-data.js`; otherwise explicitly mark the deploy as technical/admin-only at the checkpoint.
- [ ] Deploy with `./deploy.sh "short description"`.
- [ ] Verify the new commit and key behaviour on GitHub Pages after the rebuild.

## Completed audit work

- [x] H-01–H-07 — care safety, broken seasonal links, plant corrections, journal keys and keyboard/dialog accessibility.
- [x] M-01, M-02, M-07 and M-09 — contrast, palette control, live metadata and page semantics.
- [x] M-11 — formerly unreachable hardscape photographs.
- [x] L-01–L-03 — reduced motion, touch target and page metadata improvements.
- [x] Image-performance release — responsive thumbnail derivatives for plant cards and galleries; 7.3 MiB versus 60.4 MiB of referenced originals.
- [x] L-08 — this prioritised backlog now replaces the missing document reference.
