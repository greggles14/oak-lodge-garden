// Optional full collection sweep. Useful after changing the layout or adding plants.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const assert = require("node:assert/strict");
const url = process.env.OAK_TEST_URL || "http://127.0.0.1:8765/";

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH });
  try {
    const issues = [];
    for (const width of [320, 768, 1440]) {
      const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width, height: 840 } });
      page.on("pageerror", error => issues.push(error.message));
      page.on("response", response => {
        if (response.status() >= 400 || /\.jpe?g($|\?)/i.test(response.url())) issues.push(response.url());
      });
      await page.goto(url);
      await page.locator(".survey-pane").waitFor();
      await page.evaluate(() => document.fonts.ready);
      const { ids, beds } = await page.evaluate(() => ({
        ids: Object.keys(window.OAK.PLANT_BY_ID),
        beds: Object.keys(window.OAK.ZONES).filter(key =>
          key !== "frontHedge" && window.OAK.ZONES[key].environment !== "indoor")
      }));
      const visit = async (route, target, name) => {
        await page.evaluate(path => { location.hash = "/" + path; }, route);
        await page.waitForFunction(({ target, name }) => document.getElementById(target)?.textContent === name,
          { target, name }, { timeout: 8000 });
      };
      const inspect = async key => {
        const errors = await page.evaluate(() => {
          const errors = [];
          if (document.body.scrollWidth > innerWidth + 1) errors.push("horizontal overflow");
          if (document.querySelectorAll("h1").length !== 1) errors.push("heading count");
          for (const img of document.querySelectorAll("main img")) {
            if (img.complete && !img.naturalWidth) errors.push("broken image " + img.getAttribute("src"));
          }
          return errors;
        });
        for (const error of errors) issues.push([width, key, error]);
      };
      let albumCount = 0;
      for (const key of beds) {
        const { title, count } = await page.evaluate(key => {
          const zone = window.OAK.ZONES[key];
          return { title: zone.title, count: window.OAK.PLANTS[zone.plantKey]?.length || 0 };
        }, key);
        await visit("bed/" + key, "bed-title", title);
        assert.equal(await page.locator(".plant-row").count(), count, key + " inventory");
        await inspect(key);
        const albums = page.locator(".bed-months button");
        const total = await albums.count();
        if (!total && await page.locator(".bed-photos").count()) albumCount++;
        for (let i = 0; i < total; i++) {
          const choice = albums.nth(i);
          await choice.click();
          assert.equal(await choice.getAttribute("aria-pressed"), "true");
          const size = Number((await choice.locator("small").innerText()).match(/\d+/)[0]);
          assert.equal(await page.locator(".photo-scatter button").count(), size, key + " photos");
          await inspect(key + " album " + i);
          albumCount++;
        }
      }
      for (const id of ids) {
        const name = await page.evaluate(id => window.OAK.PLANT_BY_ID[id].plant.name, id);
        await visit("plant/" + id, "profile-title", name);
        await inspect(id);
        const profileOK = await page.evaluate(() =>
          document.querySelectorAll(".profile-nav button").length === 7 && !!document.querySelector(".pp-sources a"));
        if (!profileOK) issues.push([width, id, "profile navigation or sources"]);
      }
      console.log(width, "px:", beds.length, "places,", albumCount, "albums,", ids.length, "profiles");
      await page.close();
    }
    assert.deepEqual(issues, []);
    console.log("PASS: every outdoor place, album and plant profile.");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
