// Optional, against a local preview. Uses the same existing Playwright as the care tests.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const assert = require("node:assert/strict");
const url = process.env.OAK_TEST_URL || "http://127.0.0.1:8765/";

(async () => {
  const browser = await chromium.launch({headless:true, executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH});
  try {
    const page = await browser.newPage({reducedMotion:"reduce",viewport:{width:390,height:844}});
    page.setDefaultTimeout(8000);
    const errors = [];
    const origin = new URL(url).origin;
    page.on("pageerror", error => errors.push(error.message));
    page.on("response", response => {
      if (response.status() >= 400) errors.push(response.url());
    });
    await page.route("**/*", route => {
      const link = new URL(route.request().url());
      if (link.origin === origin && !/\.jpe?g$/i.test(link.pathname)) return route.continue();
      if (link.hostname !== "api.open-meteo.com") errors.push(link.pathname);
      return route.abort();
    });
    const button = name => page.getByRole("button", {name,exact:true});
    const check = async () => {
      const report = await page.evaluate(() => ({
        headings:document.querySelectorAll("h1").length,
        horizontal:document.documentElement.scrollWidth - innerWidth,
        ids:[...document.querySelectorAll("[id]")].map(el => el.id),
        route:location.hash
      }));
      assert.equal(report.headings,1, report.route);
      assert(report.horizontal <= 1, report.route+" overflow "+report.horizontal);
      assert.equal(report.ids.length,new Set(report.ids).size,"duplicate IDs "+report.route);
    };
    await page.goto(url);
    await page.locator(".survey-pane").waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator(".legend-item").count(),11);
    await button("Measurements").click();
    await button("Zoom in").click();
    await page.waitForFunction(() => {
      const el = document.querySelector(".survey-pane");
      return el.scrollWidth > el.clientWidth;
    });
    await page.locator(".survey-pane.enlarged").evaluate(pane => {pane.scrollLeft = 24; pane.scrollTop = 0;});
    await page.locator('.zone[data-zone="bed1"]').focus();
    await page.keyboard.press("Enter");
    await page.waitForURL("**/#/bed/bed1");
    await page.locator(".photo-scatter button").first().click();
    await button("Next photograph").click();
    await page.keyboard.press("ArrowRight");
    assert.match(await page.locator(".album-caption").innerText(), /3 of/);
    await page.goBack();
    await page.getByRole("dialog").waitFor({state:"hidden"});
    await page.goForward();
    await page.getByRole("dialog").waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({state:"hidden"});
    await page.locator(".bed-months button").filter({hasText:"May 2026"}).click();
    await page.locator(".plant-row").last().click();
    await page.locator(".pp-back").click();
    await page.locator("#bed-title").waitFor();
    assert.match(await page.locator(".bed-months [aria-pressed=true]").innerText(), /May/);
    assert(await page.evaluate(() => window.scrollY > 200));
    await page.locator(".bed-back-row button").first().click();
    await page.locator(".survey-pane.measuring.enlarged").waitFor();
    await page.waitForFunction(() => document.querySelector(".survey-pane").scrollLeft === 24);

    await page.keyboard.press("/");
    const search = page.locator("#plant-search");
    await search.waitFor();
    assert(await search.evaluate(el => el === document.activeElement));
    assert.equal(await page.locator(".index-record").count(),187);
    await search.fill("Avens");
    assert.equal(await page.locator('[data-plant="bed2-avens"]').count(),1);
    await search.fill("Acer palmatum");
    await page.locator('[data-plant="bed1-japanese-maple"]').click();
    await page.waitForURL("**/#/plant/bed1-japanese-maple");
    await page.reload();
    await page.locator("#profile-title").waitFor();
    assert.match(await page.locator("#profile-title").textContent(),/assumed/);
    await button("Care").click();
    assert(await page.locator("#care-heading").evaluate(el => el === document.activeElement));
    await page.locator(".pp-back").click();
    await search.waitFor();
    assert.equal(await search.inputValue(),"Acer palmatum");
    await search.fill("parlour palm");
    assert.equal(await page.locator('[data-plant="house-sitting-mixed-spider-plant"]').count(),1);
    await search.fill("nothing-matches-this");
    assert.equal(await page.locator(".index-record").count(),0);
    await button("Clear filters").click();
    const filters = page.locator(".index-filters select");
    await filters.nth(0).selectOption("frontplan");
    assert.equal(await page.locator(".index-record").count(),65);
    await filters.nth(1).selectOption("frontBed5");
    assert.equal(await page.locator(".index-record").count(),24);
    await button("Clear filters").click();
    await filters.nth(3).selectOption("confirmed");
    assert.equal(await page.locator(".index-record").count(),36);
    await button("Clear filters").click();
    await filters.nth(2).selectOption("Dec");
    assert.equal(await page.locator(".index-record").count(),11);

    await button("Garden journal").click();
    await page.getByLabel("Journal area").selectOption("house");
    assert.equal(await page.locator(".journal-month-tab").filter({hasText:"May 2026"}).count(),0);
    await button("November 2026").click();
    await page.locator(".journal-plant-link").first().click();
    await page.locator(".pp-back").click();
    await page.locator(".journal-event").first().waitFor();
    assert.equal(await page.locator(".journal-event").count(),1);
    assert.equal(await page.getByLabel("Journal area").inputValue(),"house");
    await button("Clear filters").click();
    assert.equal(await page.locator(".journal-event").count(),129);

    for (const [route, selector] of [
      ["back",".survey-pane"], ["front",'[data-area="frontBed5"]'], ["house",".house-plan"],
      ["plants",".plant-results"], ["bed/frontBed5","#bed-title"],
      ["plant/house-sitting-mixed-spider-plant","#profile-title"],
      ["journal",".journal-entry"], ["calendar/2",".cal-sheet-head"], ["watering",".wg-root"]
    ]) {
      await page.evaluate(route => {location.hash = "/" + route;},route);
      await page.locator(selector).first().waitFor();
      for (const width of [320,390,768,1440]) {
        await page.setViewportSize({width,height:900});
        for (const palette of ["spring","summer","autumn","winter","night"]) {
          await page.locator('[data-season="'+palette+'"]').click();
          assert.equal(await page.locator("html").getAttribute("data-palette"),palette);
          await check();
        }
      }
    }
    await page.evaluate(() => { location.hash = "/plant/definitely-missing"; });
    await page.locator(".survey-pane").waitFor();
    assert.deepEqual(errors,[]);
    console.log("PASS: local startup, map zoom and keyboard, albums, browser history, profile returns, index, journal, 9 views × 4 widths × 5 palettes.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
