// Optional, dependency-free. Run from the repo root with node tests/garden-integrity.cjs.
// Only after a verified planting or survey change, regenerate the fixture with
// node tests/garden-integrity.cjs --snapshot > tests/garden-integrity.json
// and review the diff. Styling, navigation and care copy should not change it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const context = vm.createContext({ window: {} });
// Use the page's data order, including the final cultivar, move and retirement layers.
for (const [, file] of read('index.html').matchAll(/<script\b[^>]*\bsrc="((?:[\w-]+-)?data\.js|seasonal-guides\.js)(?:\?[^"]*)?"/g)) {
  vm.runInContext(read(file), context, { filename: file });
}
const {
  ZONES, PLANTS, PLANT_BY_ID, PLANT_ID_BY_ZONE_AND_NAME, BED_PLANT_MAPS,
  NESTED_ZONE_MAPS, IRRIGATION_MAPS, WATER_BANDS, WATER_BANDS_BY_ID
} = context.window.OAK;
const plain = value => JSON.parse(JSON.stringify(value));
const exported = JSON.parse(read('data/plants.json'));
assert.deepEqual(Object.keys(exported).sort(), Object.keys(PLANTS).sort(), 'Inventory groups differ from the JSON download');

const baseline = {};
const ids = new Set();
const groups = new Set();
const unpinned = [];
for (const [key, zone] of Object.entries(ZONES)) {
  const { id, dims, shape, marker, plantKey } = zone;
  assert.equal(key, id, 'Unstable zone key ' + key);
  const plants = plantKey ? PLANTS[plantKey] : [];
  const pins = BED_PLANT_MAPS[key] || [];
  const nested = NESTED_ZONE_MAPS[key] || [];
  const irrigation = IRRIGATION_MAPS[key];
  const height = irrigation?.mapHeight || 100;
  if (plantKey) {
    assert(!groups.has(plantKey), 'Multiple zones for ' + plantKey);
    groups.add(plantKey);
    assert(plants?.length, 'Empty inventory group ' + plantKey);
    assert.deepEqual(plain(plants), exported[plantKey], 'Stale JSON download for ' + plantKey);
  }
  if (zone.environment === 'indoor') {
    assert(marker && plants.length === 1, 'Indoor pot mismatch in ' + key);
  }
  for (const plant of plants) {
    assert(plant.id && !ids.has(plant.id), 'Duplicate or missing plant ID ' + plant.id);
    ids.add(plant.id);
    const record = PLANT_BY_ID[plant.id];
    assert(record?.plant === plant && record.zoneKey === key && record.plantKey === plantKey, 'Wrong plant location for ' + plant.id);
    assert.equal(PLANT_ID_BY_ZONE_AND_NAME[key]?.[plant.name], plant.id, 'Wrong name lookup for ' + plant.id);
    const band = WATER_BANDS_BY_ID[plant.id];
    assert([1, 2, 3, 4, 5].includes(band) && WATER_BANDS[plantKey]?.[plant.name] === band, 'Watering mismatch for ' + plant.id);
    // Indoor locations use floor markers. B1–B3 depict whole baskets.
    if (!marker && !pins.some(pin => pin.plantId === plant.id) && !(pins.length && pins.every(pin => pin.pending))) unpinned.push(plant.id);
  }
  const numbers = new Set();
  for (const pin of pins) {
    assert(pin.x >= 0 && pin.x <= 100 && pin.y >= 0 && pin.y <= height && pin.r > 0, 'Off-map pin in ' + key);
    const number = pin.mapNo ?? plants.findIndex(p => p.id === pin.plantId) + 1;
    assert(!numbers.has(String(number)), 'Repeated map label ' + key + ' ' + number);
    numbers.add(String(number));
    // One plant record can represent several positions, e.g. four Spiraeas.
    if (!pin.pending) {
      const record = PLANT_BY_ID[pin.plantId];
      assert(record?.zoneKey === key && record.plant.name === pin.name, 'Misplaced pin ' + key + ' ' + number);
    }
  }
  for (const child of [...nested, ...(irrigation?.extras || [])]) {
    if (child.zoneKey) assert(ZONES[child.zoneKey], 'Unknown container ' + child.zoneKey);
  }
  baseline[key] = {
    dims, shape, marker, plantKey,
    plants: plants.map(p => [p.id, p.name, p.latin, p.position]),
    pins: pins.map(p => [p.mapNo, p.plantId || p.name, p.x, p.y, p.r, p.positionNote]),
    containers: nested.map(p => [p.zoneKey, p.x, p.y, p.r]),
    irrigation: irrigation && {
      height, outline: irrigation.bedOutlinePath, pipe: irrigation.pipe?.path,
      leads: irrigation.leadPathsByMapNo,
      extras: irrigation.extras?.map(p => [p.zoneKey || p.marker, p.x, p.y, p.r]),
      shared: irrigation.sharedApplications?.map(p => [p.mapNos, p.x, p.y])
    }
  };
}
assert.equal(groups.size, Object.keys(PLANTS).length, 'Orphan inventory group');
assert.equal(ids.size, Object.keys(PLANT_BY_ID).length, 'Orphan ID in plant index');

// These survey outlines, walls and paths are literal SVG in the components.
// Compare coordinates separately from fonts, colours, labels and hit targets.
for (const [file, viewBox] of [
  ['GardenPlan.jsx', '0 0 820 620'], ['FrontGardenPlan.jsx', '0 0 1000 730'],
  ['HousePlan.jsx', '0 0 1300 620'], ['HousePlan.jsx', '0 0 480 260']
]) {
  const drawing = read(file).split('viewBox="' + viewBox + '"')[1]?.split('</svg>')[0];
  assert(drawing, file + ' is missing its original viewBox ' + viewBox);
  const geometry = new Set();
  for (const [, tag, attrs] of drawing.matchAll(/<(path|polygon|polyline|line|rect|DimH|DimV)\b([^>]*)>/g)) {
    const coords = Array.from(attrs.matchAll(/\b(d|points|x[12]?|y[12]?|width|height|label)=(?:"([^"]+)"|\{([\d.]+)\})/g),
      ([, attr, literal, number]) => attr + '=' + (literal ?? number).trim().replace(/\s+/g, ' '));
    if (coords.length) geometry.add(tag + ' ' + coords.sort().join(' '));
  }
  baseline[file + ' ' + viewBox] = { geometry: [...geometry] };
}

if (process.argv.includes('--snapshot')) {
  const lines = Object.entries(baseline).map(([key, value]) => {
    const rows = Object.entries(value).filter(([, v]) => v !== undefined).map(([field, v]) => {
      const data = Array.isArray(v) && v.length
        ? '[\n      ' + v.map(item => JSON.stringify(item)).join(',\n      ') + '\n    ]'
        : JSON.stringify(v);
      return '    "' + field + '": ' + data;
    });
    return '  "' + key + '": {\n' + rows.join(',\n') + '\n  }';
  });
  console.log('{\n' + lines.join(',\n') + '\n}');
} else {
  const expected = JSON.parse(read('tests/garden-integrity.json'));
  assert.deepEqual(Object.keys(baseline).sort(), Object.keys(expected).sort(), 'Zone or plan list changed');
  for (const [key, entry] of Object.entries(expected)) {
    if (entry.geometry) {
      for (const line of entry.geometry) assert(baseline[key].geometry.includes(line), key + ' changed ' + line);
    } else {
      assert.deepEqual(plain(baseline[key]), entry, 'Garden record changed in ' + key);
    }
  }
  console.log('Verified four plan viewBoxes, ' + Object.keys(ZONES).length + ' zones, ' +
    ids.size + ' plant records in ' + groups.size + ' groups and ' + Object.values(BED_PLANT_MAPS).flat().length + ' map pins.');
  if (unpinned.length) console.log('No individual pin recorded for ' + unpinned.join(', ') + '.');
}
