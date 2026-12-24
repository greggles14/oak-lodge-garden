// Optional browser checks. Run against a local preview using existing Playwright tooling.
// No requests to Open-Meteo. Simulate the full requested 48 past + 25 forecast hours.
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const url = process.env.WATERING_TEST_URL || "http://127.0.0.1:8765";
const sunday = new Date("2026-07-12T12:00:00Z");

function weather(now, mode) {
  const time = Math.floor(now.getTime() / 1000) - (mode === "stale" ? 7200 : 0);
  const hourly = {
    time: Array.from({ length: 73 }, (_, i) => time + (i - 48) * 3600),
    temperature_2m: Array(73).fill(15),
    precipitation: Array(73).fill(0),
    precipitation_probability: Array(73).fill(30),
    wind_gusts_10m: Array(73).fill(5),
  };
  hourly.precipitation[0] = 20; // outside the 48 complete hours
  if (mode === "wet") {
    hourly.precipitation[1] = 12;
    hourly.wind_gusts_10m[72] = 45;
  }
  if (mode === "missing") hourly.precipitation[4] = null;
  return { current: { time, temperature_2m: 14, weather_code: 3 }, hourly };
}

(async () => {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : {}),
  });
  try {
    const errors = [];
    async function setup(mode, blockStorage = false) {
      const page = await browser.newPage({ reducedMotion: "reduce", timezoneId: "America/Los_Angeles" });
      page.setDefaultTimeout(8000);
      page.on("pageerror", (error) => errors.push(error.message));
      await page.clock.setFixedTime(sunday);
      if (blockStorage) await page.addInitScript(() => {
        Storage.prototype.setItem = Storage.prototype.getItem = () => { throw new Error("blocked"); };
      });
      await page.route("https://api.open-meteo.com/**", async (route) => {
        const now = new Date(await page.evaluate(() => Date.now()));
        if (mode === "offline") return route.abort();
        return route.fulfill({ json: weather(now, mode) });
      });
      await page.goto(url);
      await page.getByRole("button", { name: "Watering guide", exact: true }).click();
      await page.locator(".wg-route").waitFor();
      return page;
    }

    const p = await setup("normal");
    await p.locator(".wg-weather-facts").waitFor();
    assert.match(await p.locator(".wg-weather-facts").innerText(), /0mm/);
    assert.equal(await p.locator(".wg-route #wg-area-bed1").count(), 1, "Sunday checks in a mixed bed must surface");
    assert.equal(await p.locator(".wg-route #wg-area-bed5-big-pot").count(), 1);
    assert.equal(await p.locator(".wg-route #wg-area-bed5-medium-pot").count(), 0);
    const ids = await p.locator(".wg-route-card").evaluateAll((rows) => rows.map((row) => row.id));
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(await p.locator(".wg-card-plant").count(), await p.evaluate(() => Object.keys(OAK.PLANT_BY_ID).length));
    await p.getByRole("button", { name: "Front Garden", exact: true }).click();
    assert.equal(await p.locator(".wg-route-card:not([data-route-group='front'])").count(), 0);
    const check = p.locator("#wg-area-frontBed2 input");
    await check.check();
    assert.match(await p.locator(".wg-progress").innerText(), /1 of/);
    await p.getByRole("button", { name: /Look up a plant/ }).click();
    const search = p.locator("#plant-list-filter");
    await search.fill("Polemonium");
    await p.locator(".wg-table .wg-plant-link").first().click();
    await p.locator(".pp-back").click();
    await search.waitFor();
    assert.equal(await search.inputValue(), "Polemonium");
    assert.equal(await p.locator(".wg-filter-bar [aria-pressed=true]").innerText(), "Front Garden");
    assert(await check.isChecked());
    await p.reload();
    await p.getByRole("button", { name: "Watering guide", exact: true }).click();
    assert(await check.isChecked());
    await p.locator(".wg-root details").evaluateAll((items) => items.forEach((item) => { item.open = true; }));
    for (const width of [320, 390, 768, 1365]) {
      await p.setViewportSize({ width, height: 880 });
      for (const palette of ["Spring", "Summer", "Autumn", "Winter", "Night"]) {
        await p.getByRole("button", { name: palette + " palette", exact: true }).click();
        assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Overflow at " + width + " in " + palette);
      }
    }
    await p.locator(".wg-week button").filter({ hasText: "Pear Tree" }).click();
    assert.equal(await p.evaluate(() => document.activeElement.id), "wg-area-pear");

    // Just after midnight in Bromsgrove, still Sunday in the browser's timezone.
    await p.clock.setFixedTime(new Date("2026-07-12T23:01:00Z"));
    await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await p.getByText(/Monday,? 13 July/).waitFor();
    assert.equal(await check.isChecked(), false);
    await p.close();

    const wet = await setup("wet");
    await wet.locator(".wg-weather-facts").waitFor();
    for (const key of ["frontPots", "frontStone", "bed5-big-pot", "bed5-medium-pot", "bed5-little-pot"]) {
      assert.equal(await wet.locator(".wg-route #wg-area-" + key + "[data-is-pot=true]").count(), 1, key);
    }
    assert.equal(await wet.locator(".wg-route #wg-area-bed5").count(), 0);
    assert.equal(await wet.locator(".wg-route #wg-area-houseHallKentia").count(), 1);
    await wet.close();

    for (const mode of ["missing", "stale", "offline"]) {
      const blocked = await setup(mode, true);
      await blocked.locator(".wg-retry").waitFor();
      await blocked.locator(".wg-route input").first().check();
      assert.match(await blocked.locator(".wg-progress").innerText(), /this tab only/);
      await blocked.close();
    }
    assert.deepEqual(errors, []);
    console.log("PASS: area and day checks, weekly grid, filters, profile return, daily reset, indoor separation, weather fallback, storage, four widths and five palettes.");
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
