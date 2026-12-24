// Oak Lodge Garden — WateringGuide.jsx
// A weather-aware daily round: where to look first, what can wait, and why.

const {
  useCallback: useCallback_WG,
  useEffect: useEffect_WG,
  useMemo: useMemo_WG,
  useState: useState_WG,
} = React;

const WG_WEATHER_CACHE_KEY = "oak-watering-weather-v2";
const WG_PROGRESS_KEY = "oak-watering-checks-v1";
const WG_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// Keep the route and open notes in place when the app swaps in a plant page.
let wgView = { area: "all", query: "", sort: "zone", direction: "asc" };
let wgProgressInMemory = null;
const wgOpenNotes = new Set();
function wgDisclosure(key) {
  return {
    open: wgOpenNotes.has(key),
    onToggle: (event) => {
      if (event.currentTarget.open) wgOpenNotes.add(key);
      else wgOpenNotes.delete(key);
    },
  };
}

function wgReadChecks(date) {
  if (wgProgressInMemory?.date === date) return { ...wgProgressInMemory, saved: false };
  try {
    const saved = JSON.parse(localStorage.getItem(WG_PROGRESS_KEY) || "null");
    const ids = saved?.date === date && Array.isArray(saved.ids) ? saved.ids : [];
    return { date, ids, saved: true };
  } catch {
    return { date, ids: [], saved: false };
  }
}
const WG_ROUTE_GROUPS = [
  { id: "back", eyebrow: "First round", title: "Back Garden", note: "Pots and baskets first, then the beds." },
  { id: "front", eyebrow: "Next stop", title: "Front Garden", note: "The front pot leads, followed by borders and trees." },
  { id: "house", eyebrow: "Under cover", title: "Houseplants", note: "Outdoor rain does not change indoor compost." },
];

function wgGetScheduleContext() {
  // A calendar day in Bromsgrove, even when the reader is away. UTC arithmetic
  // on this civil date keeps alternate Sundays stable across BST and New Year.
  const now = new Date();
  const timeZone = window.OAK.WATER_GUIDE_CONFIG.location.timezone;
  const date = now.toLocaleDateString("sv-SE", { timeZone });
  const day = new Date(date + "T00:00:00Z");
  const weeks = Math.floor((day - Date.UTC(2026, 0, 5)) / (7 * 86400000));
  return {
    date,
    todayIndex: (day.getUTCDay() + 6) % 7,
    fortnightOn: weeks % 2 === 0,
    dateLabel: now.toLocaleDateString("en-GB", { timeZone, weekday: "long", day: "numeric", month: "long" }),
  };
}

// The three pots inside Bed 5 share its map zone but have separate root balls.
// Use the current group, never the plant's ID (which can reflect an old home).
function wgPlacement(zoneKey, zone, plant) {
  const pot = zoneKey === "bed5" && /^(?:Bed 5 )?(big|medium|little) pot\b/i.exec(plant.group || "");
  const isPot = !!(pot || zone.isPot || zoneKey === "frontPots" || zoneKey === "frontStone");
  return {
    areaId: pot ? "bed5-" + pot[1].toLowerCase() + "-pot" : zoneKey,
    zoneTitle: pot ? zone.title + " · " + pot[1].toLowerCase() + " pot" : zone.title,
    isPot,
    contextLabel: zone.environment === "indoor" ? "houseplant" : isPot ? "container" : "bed",
  };
}

function wgRouteGroup(zoneKey, zone) {
  if (zone.environment === "indoor") return "house";
  if (zoneKey.indexOf("front") === 0) return "front";
  return "back";
}

function wgWeatherDescription(code) {
  if (code === 0) return "clear";
  if ([1, 2, 3].includes(code)) return "cloudy";
  if ([45, 48].includes(code)) return "foggy";
  if ([51, 53, 55, 56, 57].includes(code)) return "drizzly";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "rainy";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "snowy";
  if ([95, 96, 99].includes(code)) return "stormy";
  return "changeable";
}

function wgBuildWeatherUrl(config) {
  const params = new URLSearchParams({
    latitude: String(config.location.latitude),
    longitude: String(config.location.longitude),
    current: "temperature_2m,weather_code,wind_speed_10m",
    hourly: "temperature_2m,precipitation,precipitation_probability,wind_gusts_10m",
    past_hours: "48",
    forecast_hours: "25",
    timezone: config.location.timezone,
    timeformat: "unixtime",
  });
  return "https://api.open-meteo.com/v1/forecast?" + params.toString();
}

function wgSummariseWeather(payload) {
  const current = payload && payload.current;
  const hourly = payload && payload.hourly;
  const required = hourly && [
    hourly.time,
    hourly.temperature_2m,
    hourly.precipitation,
    hourly.precipitation_probability,
    hourly.wind_gusts_10m,
  ];
  if (!current || !required || required.some((values) => !Array.isArray(values))) {
    throw new Error("Weather response was incomplete");
  }

  const length = hourly.time.length;
  if (!length || required.some((values) => values.length !== length)) {
    throw new Error("Weather response had mismatched time series");
  }

  const nowSeconds = current.time;
  const age = Date.now() - nowSeconds * 1000;
  if (![nowSeconds, current.weather_code, current.temperature_2m].every(Number.isFinite)
      || age > 3600000 || age < -900000) {
    throw new Error("Invalid or out-of-date weather");
  }
  let recentRainMm = 0;
  let forecastRainMm = 0;
  let forecastRainProbability = 0;
  let maxTempC = current.temperature_2m;
  let maxGustKph = 0;
  let recentHours = 0;
  let forecastHours = 0;

  // Hourly rain is an accumulation. Count each completed interval once.
  hourly.time.forEach((timestamp, index) => {
    if (!Number.isFinite(timestamp) || (index && timestamp - hourly.time[index - 1] !== 3600)) {
      throw new Error("Invalid hourly times");
    }
    const hoursAhead = (timestamp - nowSeconds) / 3600;
    if (hoursAhead <= -48 || hoursAhead > 24) return;
    const rain = hourly.precipitation[index];
    if (!Number.isFinite(rain) || rain < 0) throw new Error("Missing rain data");
    if (hoursAhead <= 0) {
      recentHours++;
      recentRainMm += rain;
      return;
    }
    const probability = hourly.precipitation_probability[index];
    const temperature = hourly.temperature_2m[index];
    const gust = hourly.wind_gusts_10m[index];
    if (![probability, temperature, gust].every(Number.isFinite)
        || probability < 0 || probability > 100 || gust < 0) throw new Error("Incomplete forecast");
    forecastHours++;
    forecastRainMm += rain;
    forecastRainProbability = Math.max(forecastRainProbability, probability);
    maxTempC = Math.max(maxTempC, temperature);
    maxGustKph = Math.max(maxGustKph, gust);
  });

  if (recentHours !== 48 || forecastHours !== 24) throw new Error("Incomplete weather window");

  return {
    currentTempC: Number(current.temperature_2m),
    weatherCode: Number(current.weather_code),
    recentRainMm,
    forecastRainMm,
    forecastRainProbability,
    maxTempC,
    maxGustKph,
    observedAt: nowSeconds * 1000,
  };
}

function wgReadWeatherCache(config) {
  try {
    const cached = JSON.parse(sessionStorage.getItem(WG_WEATHER_CACHE_KEY) || "null");
    if (!cached || !cached.savedAt || !cached.data) return null;
    const age = Date.now() - cached.savedAt;
    const data = cached.data;
    if (!Number.isFinite(age) || age < 0 || age > config.weather.cacheMinutes * 60000
        || ![data.currentTempC, data.weatherCode, data.maxTempC, data.recentRainMm, data.forecastRainMm,
             data.forecastRainProbability, data.maxGustKph, data.observedAt].every(Number.isFinite)
        || Date.now() - data.observedAt > 3600000 || data.observedAt - Date.now() > 900000) return null;
    return cached.data;
  } catch {
    return null;
  }
}

function wgWriteWeatherCache(data) {
  try {
    sessionStorage.setItem(WG_WEATHER_CACHE_KEY, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Storage can be unavailable in private browsing; the guide still works.
  }
}

function wgRound(value, digits) {
  const power = Math.pow(10, digits || 0);
  return Math.round(value * power) / power;
}

function wgClassifyWeather(data, config) {
  if (!data) return { wet: false, hot: false, windy: false };
  return {
    wet: data.recentRainMm >= config.weather.recentRainMm,
    hot: data.maxTempC >= config.weather.heatC,
    windy: data.maxGustKph >= config.weather.gustKph,
  };
}

function wgApplyWeatherPriority({ normalDay, isIndoor, isPot }, conditions) {
  if (!isIndoor && !isPot && conditions.wet) {
    return { dueToday: false, condition: "recent-rain" };
  }
  if (!isIndoor && isPot && (conditions.hot || conditions.windy)) {
    return { dueToday: true, condition: "hot-windy" };
  }
  return { dueToday: normalDay, condition: "normal" };
}

function WateringGuide({ onOpenPlant }) {
  const ZONES = window.OAK.ZONES;
  const PLANT_BY_ID = window.OAK.PLANT_BY_ID || {};
  const WATER_BANDS_BY_ID = window.OAK.WATER_BANDS_BY_ID || {};
  const BAND_INFO = window.OAK.WATER_BAND_INFO || {};
  const POT_WATER_SIGNS = window.OAK.POT_WATER_SIGNS || {};
  const CONFIG = window.OAK.WATER_GUIDE_CONFIG;

  const [schedule, setSchedule] = useState_WG(wgGetScheduleContext);
  const [checks, setChecks] = useState_WG(() => wgReadChecks(schedule.date));
  const [weatherState, setWeatherState] = useState_WG(() => {
    const data = wgReadWeatherCache(CONFIG);
    return { status: data ? "success" : "loading", data };
  });
  const [weatherAttempt, setWeatherAttempt] = useState_WG(0);
  const [{ area, query: plantFilter, sort: sortKey, direction: sortDir }, setView] = useState_WG(wgView);
  const updateView = (changes) => {
    wgView = { ...wgView, ...changes };
    setView(wgView);
  };

  const toggleCheck = (areaId) => {
    const current = wgGetScheduleContext();
    if (current.date !== schedule.date) {
      setSchedule(current);
      setChecks(wgReadChecks(current.date));
      return;
    }
    const ids = checks.ids.includes(areaId) ? checks.ids.filter((id) => id !== areaId) : [...checks.ids, areaId];
    const progress = { date: schedule.date, ids };
    try {
      localStorage.setItem(WG_PROGRESS_KEY, JSON.stringify(progress));
      wgProgressInMemory = null;
      setChecks({ ...progress, saved: true });
    } catch {
      wgProgressInMemory = progress;
      setChecks({ ...progress, saved: false });
    }
  };

  useEffect_WG(() => {
    const refresh = () => {
      if (document.hidden) return;
      const current = wgGetScheduleContext();
      if (current.date !== schedule.date) {
        setSchedule(current);
        setChecks(wgReadChecks(current.date));
      } else if (weatherState.data && Date.now() - weatherState.data.observedAt > 3600000) {
        setWeatherAttempt((n) => n + 1);
      }
    };
    const syncChecks = (event) => {
      if (event.key === WG_PROGRESS_KEY || event.key === null) {
        wgProgressInMemory = null;
        setChecks(wgReadChecks(schedule.date));
      }
    };
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("storage", syncChecks);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("storage", syncChecks);
    };
  }, [schedule.date, weatherState]);

  useEffect_WG(() => {
    let active = true;
    const controller = new AbortController();
    const cached = weatherAttempt === 0 ? wgReadWeatherCache(CONFIG) : null;
    if (cached) {
      setWeatherState({ status: "success", data: cached, cached: true });
      return () => controller.abort();
    }

    setWeatherState({ status: "loading", data: null });
    const timeout = setTimeout(() => controller.abort(), 8000);
    fetch(wgBuildWeatherUrl(CONFIG), { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Weather service returned " + response.status);
        return response.json();
      })
      .then((payload) => {
        const data = wgSummariseWeather(payload);
        wgWriteWeatherCache(data);
        if (active) setWeatherState({ status: "success", data, cached: false });
      })
      .catch(() => {
        if (active) setWeatherState({ status: "error", data: null });
      })
      .finally(() => clearTimeout(timeout));

    return () => {
      clearTimeout(timeout);
      active = false;
      controller.abort();
    };
  }, [weatherAttempt, schedule.date]);

  const retryWeather = useCallback_WG(() => {
    try { sessionStorage.removeItem(WG_WEATHER_CACHE_KEY); } catch {}
    setWeatherAttempt((value) => value + 1);
  }, []);

  const weatherConditions = useMemo_WG(() => {
    return wgClassifyWeather(weatherState.status === "success" ? weatherState.data : null, CONFIG);
  }, [weatherState]);

  const allPlants = useMemo_WG(() => Object.values(PLANT_BY_ID).map(({ zoneKey, plant }) => {
    const zone = ZONES[zoneKey];
    return {
      zoneKey,
      ...wgPlacement(zoneKey, zone, plant),
      routeGroup: wgRouteGroup(zoneKey, zone),
      plantName: plant.name,
      plantId: plant.id,
      plant,
      band: WATER_BANDS_BY_ID[plant.id],
      isIndoor: zone.environment === "indoor",
    };
  }).filter((item) => BAND_INFO[item.band]).sort((a, b) =>
    a.zoneTitle.localeCompare(b.zoneTitle) || b.band - a.band || a.plantName.localeCompare(b.plantName)
  ), []);

  const zoneRows = useMemo_WG(() => {
    const areas = new Map();
    for (const item of allPlants) {
      if (!areas.has(item.areaId)) areas.set(item.areaId, []);
      areas.get(item.areaId).push(item);
    }
    const rows = [];
    for (const [areaId, plants] of areas) {
      const { zoneKey, zoneTitle, isIndoor, isPot } = plants[0];
      const zone = ZONES[zoneKey];
      const maxBand = Math.max(...plants.map((item) => item.band));
      const dueOn = (item, index) => (item.band !== 2 || schedule.fortnightOn) && BAND_INFO[item.band].days[index];
      const days = WG_DAYS.map((_, index) => plants.some((item) => dueOn(item, index)));
      const priority = wgApplyWeatherPriority(
        { normalDay: days[schedule.todayIndex], isIndoor, isPot },
        weatherConditions
      );
      const scheduled = plants.filter((item) => dueOn(item, schedule.todayIndex));
      const drierNeighbours = plants.filter((item) =>
        (isPot ? item.band <= 2 && maxBand >= 4 : item.band === 1 && maxBand >= 3)
      );
      rows.push({
        areaId, zoneKey, zone, plants, maxBand, days, scheduled, drierNeighbours, isIndoor, isPot,
        ...priority,
        routeGroup: wgRouteGroup(zoneKey, zone),
        isOutdoorPot: isPot && !isIndoor,
        displayTitle: zoneTitle,
      });
    }

    return rows.sort((a, b) =>
      Number(b.isOutdoorPot) - Number(a.isOutdoorPot)
      || b.maxBand - a.maxBand
      || a.displayTitle.localeCompare(b.displayTitle)
    );
  }, [allPlants, weatherConditions, schedule]);

  const inScope = (row) => area === "all" || row.routeGroup === area;
  const dueRows = zoneRows.filter((row) => row.dueToday && inScope(row));
  const waitingRows = zoneRows.filter((row) => !row.dueToday && inScope(row));
  const checkedCount = dueRows.filter((row) => checks.ids.includes(row.areaId)).length;
  const extraCount = waitingRows.filter((row) => checks.ids.includes(row.areaId)).length;
  const groups = WG_ROUTE_GROUPS.filter((group) => area === "all" || group.id === area);

  const referenceRows = useMemo_WG(() => {
    const q = plantFilter.trim().toLowerCase();
    const filtered = allPlants.filter((item) => inScope(item) && (!q
      || item.plantName.toLowerCase().includes(q)
      || (item.plant.latin || "").toLowerCase().includes(q)
      || item.zoneTitle.toLowerCase().includes(q)
      || item.contextLabel.includes(q)));
    return [...filtered].sort((a, b) => {
      let comparison;
      if (sortKey === "plant") comparison = a.plantName.localeCompare(b.plantName);
      else if (sortKey === "frequency") comparison = a.band - b.band || a.zoneTitle.localeCompare(b.zoneTitle);
      else comparison = a.zoneTitle.localeCompare(b.zoneTitle) || b.band - a.band || a.plantName.localeCompare(b.plantName);
      return sortDir === "asc" ? comparison : -comparison;
    });
  }, [allPlants, plantFilter, sortKey, sortDir, area]);

  const handleSort = (key) => {
    updateView({ sort: key, direction: sortKey === key && sortDir === "asc" ? "desc" : "asc" });
  };

  const handlePlantClick = (zoneKey, plantId, plantName) => {
    onOpenPlant({ zoneKey, plantId, plantName, fromWatering: true });
  };

  const priorityCopy = (row) => {
    if (row.condition === "recent-rain") {
      return {
        label: "Can wait after rain",
        action: "Recent rain has lowered this bed’s priority. Only inspect it if a plant looks stressed or the root zone stayed sheltered.",
      };
    }
    if (row.condition === "hot-windy") {
      return {
        label: "Check first",
        action: "Heat or wind can dry this container quickly. Lift it or test below the surface before deciding whether to water.",
      };
    }
    if (row.isIndoor) {
      return {
        label: row.dueToday ? "Check today" : BAND_INFO[row.maxBand].label,
        action: "Feel into the compost before watering, then empty the cachepot so the roots are not left standing in water.",
      };
    }
    if (row.isPot) {
      return {
        label: row.dueToday ? "Check today" : BAND_INFO[row.maxBand].label,
        action: "Lift the container or test the compost below the surface. Water only when it feels light or dry at root level.",
      };
    }
    return {
      label: row.dueToday ? "Check today" : BAND_INFO[row.maxBand].label,
      action: "Test near the roots, usually 5–15cm down. Follow individual plant notes where they differ. Soak only dry roots.",
    };
  };

  const renderPlantDetail = (item, scheduled) => {
    const waterSigns = item.plant.profile && item.plant.profile.waterSigns;
    return (
      <li key={item.plantId} className="wg-card-plant">
        <div className="wg-card-plant-head">
          <button
            type="button"
            className="wg-plant-link"
            onClick={() => handlePlantClick(item.zoneKey, item.plantId, item.plantName)}
          >
            {item.plantName}
          </button>
          <span className={"wg-band-chip wg-band-" + item.band}>{scheduled ? "Today · " : ""}{BAND_INFO[item.band].chip}</span>
        </div>
        {waterSigns && (
          <div className="wg-plant-signs">
            <p><strong>When dry</strong> · {waterSigns.under}</p>
            <p><strong>When too wet</strong> · {waterSigns.over}</p>
          </div>
        )}
      </li>
    );
  };

  const renderZoneCard = (row, waiting) => {
    const copy = priorityCopy(row);
    const checked = checks.ids.includes(row.areaId);
    const potSigns = row.isPot ? POT_WATER_SIGNS[row.zone.plantKey] : null;
    const exceptionSubject = row.drierNeighbours.length > 3
      ? `${row.drierNeighbours.length} drought-tolerant plants`
      : row.drierNeighbours.map((item) => item.plantName).join(", ");
    const exceptionVerb = row.drierNeighbours.length === 1 ? "prefers" : "prefer";
    return (
      <article
        key={row.areaId}
        id={"wg-area-" + row.areaId}
        tabIndex={-1}
        className={"wg-route-card" + (waiting ? " is-waiting" : "") + (checked ? " is-checked" : "")}
        data-zone-key={row.zoneKey}
        data-route-group={row.routeGroup}
        data-is-pot={row.isOutdoorPot ? "true" : "false"}
      >
        <div className="wg-card-main">
          <div className="wg-card-heading">
            <div>
              <div className="t-mono wg-card-place">{row.zone.where}</div>
              <h3 className="t-hand wg-card-title">{row.displayTitle}</h3>
            </div>
            <label className="wg-check">
              <input type="checkbox" checked={checked} onChange={() => toggleCheck(row.areaId)}
                aria-label={"Moisture checked · " + row.displayTitle} />
              {checked ? "Checked" : "Mark checked"}
            </label>
          </div>
          <p className="wg-card-action">
            {(waiting || row.condition === "hot-windy") && <strong>{copy.label}. </strong>}
            {copy.action}
          </p>
          {!waiting && row.scheduled.length > 0 && row.scheduled.length < row.plants.length && (
            <p className="wg-scheduled">
              <strong>On the list today</strong> · {row.scheduled.length < 4
                ? row.scheduled.map((item) => item.plantName).join(", ")
                : row.scheduled.length + " records marked below"}
            </p>
          )}
          {!waiting && row.scheduled.some((item) => item.band === 2) && (
            <p className="wg-scheduled">Dry-spell reminders apply only if conditions have stayed dry.</p>
          )}

          {row.drierNeighbours.length > 0 && (
            <aside className="wg-exception-note">
              <span className="t-stamp">Treat separately</span>
              <p>
                {exceptionSubject}
                {row.isPot
                  ? ` ${exceptionVerb} drier compost than the thirstier planting. Judge the whole pot carefully.`
                  : " can stay wet while the surrounding bed dries. Check these roots individually."}
              </p>
            </aside>
          )}
        </div>

        <details className="wg-card-details" {...wgDisclosure(row.areaId)}>
          <summary>
            <span>Moisture signs &amp; plant notes</span>
            <span className="t-mono">{row.plants.length} {row.plants.length === 1 ? "record" : "records"}</span>
          </summary>
          <div className="wg-card-detail-body">
            {potSigns && (
              <div className="wg-container-signs">
                <div>
                  <div className="t-stamp">When the container is dry</div>
                  <p>{potSigns.under}</p>
                </div>
                <div>
                  <div className="t-stamp">When it is too wet</div>
                  <p>{potSigns.over}</p>
                </div>
              </div>
            )}
            <ul className="wg-card-plant-list">
              {row.plants.map((item) => renderPlantDetail(item, !waiting && row.scheduled.includes(item)))}
            </ul>
          </div>
        </details>
      </article>
    );
  };

  const renderWeather = () => {
    if (weatherState.status === "loading") {
      return (
        <div className="wg-weather-copy">
          <div className="t-stamp">Bromsgrove weather</div>
          <strong>Checking recent rain, heat and wind…</strong>
          <span>The normal watering schedule is ready while this loads.</span>
        </div>
      );
    }
    if (weatherState.status === "error") {
      return (
        <div className="wg-weather-copy is-offline">
          <strong>Weather unavailable. Usual checks shown.</strong>
          <button type="button" className="wg-retry" aria-label="Try weather again" onClick={retryWeather}>Retry</button>
        </div>
      );
    }

    const data = weatherState.data;
    let headline = "Follow the usual checks today";
    if (weatherConditions.wet && (weatherConditions.hot || weatherConditions.windy)) {
      headline = "Rain nearby, with drying conditions for pots";
    } else if (weatherConditions.wet) {
      headline = "Recent rain nearby lowers the priority of beds";
    } else if (weatherConditions.hot || weatherConditions.windy) {
      headline = "Start with pots and baskets today";
    }
    return (
      <>
        <div className="wg-weather-copy">
          <div className="t-stamp">Bromsgrove · {wgWeatherDescription(data.weatherCode)}</div>
          <strong>{headline}</strong>
          <span>Local estimate at {new Date(data.observedAt).toLocaleTimeString("en-GB", {
            hour: "2-digit", minute: "2-digit", timeZone: CONFIG.location.timezone,
          })}. Check sheltered spots separately.</span>
        </div>
        <div className="wg-weather-facts" aria-label="Local weather summary">
          <span><b>{Math.round(data.currentTempC)}°</b> now</span>
          <span><b>{wgRound(data.recentRainMm, 1)}mm</b> rain · 48h</span>
          <span><b>{Math.round(data.forecastRainProbability)}%</b> peak rain chance · 24h</span>
          <span><b>{Math.round(data.maxGustKph)}</b> km/h gusts · 24h</span>
        </div>
        <a className="wg-weather-credit" href="https://open-meteo.com/" target="_blank" rel="noreferrer">
          Weather by Open-Meteo
        </a>
      </>
    );
  };

  return (
    <div className="wg-root page-turn">
      <header className="wg-header">
        <div>
          <div className="t-stamp">Daily care · Bromsgrove</div>
          <h1 className="t-display">Watering round</h1>
          <p className="t-hand">Check moisture first. Water only where needed.</p>
        </div>
        <div className="wg-date-stamp">
          <div className="stamp">{schedule.dateLabel}</div>
          <button type="button" className="wg-lookup" onClick={() => {
            const reference = document.querySelector(".wg-reference-details");
            reference.open = true;
            document.getElementById("plant-list-filter").focus();
          }}>Look up a plant ↓</button>
        </div>
      </header>

      <article className="wg-sheet">
        <span className="tape" style={{ top: -10, left: "8%", transform: "rotate(-3deg)" }} />
        <span className="tape" style={{ top: -10, right: "12%", transform: "rotate(2.4deg)" }} />

        <section className="wg-weather-strip" role="status" aria-live="polite" aria-atomic="true">
          {renderWeather()}
        </section>

        <div className="wg-filter-bar" role="group" aria-label="Watering area">
          {[{ id: "all", title: "All areas" }, ...WG_ROUTE_GROUPS].map((group) =>
            <button key={group.id} type="button" aria-pressed={area === group.id}
              onClick={() => updateView({ area: group.id })}>
              {group.title}
            </button>
          )}
        </div>
        <div className="wg-progress" role="status">
          <div>
            <strong className="t-hand">
              {dueRows.length ? checkedCount + " of " + dueRows.length + " priority checks" : "No priority checks"}
              {extraCount > 0 && " · " + extraCount + " extra"}
            </strong>
            <span className="t-mono">{checks.saved ? "On this device · clears daily" : "Storage unavailable · this tab only"}</span>
          </div>
          {dueRows.length > 0 && <progress value={checkedCount} max={dueRows.length} aria-label="Today's moisture checks" />}
        </div>

        <div className="wg-round-tools">
          <details className="wg-help-details" {...wgDisclosure("help")}>
            <summary>How to check moisture</summary>
            <ul>
              <li>A tick means you checked the area, including any shared pots. It leaves the public journal unchanged.</li>
              <li>Use a finger or trowel near the roots. Check the plant notes for depth and moisture signs.</li>
              <li>Lift pots where practical. Give dry roots a thorough soak and let them drain.</li>
              <li>Take a closer look at newly planted or moved plants and sheltered spots, even after rain.</li>
              <li>For houseplants, test the compost and empty the cachepot after watering.</li>
            </ul>
          </details>
          <details className="wg-help-details" {...wgDisclosure("week")}>
            <summary>Week at a glance</summary>
            <p>Dots mark usual checks for at least one plant in the area. Dry-spell checks appear on alternate Sundays.
              Stress-only plants have no fixed day. Select an area to see the plant notes.</p>
            <p>About {CONFIG.weather.recentRainMm}mm of rain over two days lowers the priority of outdoor beds.
              Forecast highs of {CONFIG.weather.heatC}°C or gusts of {CONFIG.weather.gustKph} km/h bring pots forward.
              These estimates cover Bromsgrove. Check the soil at Oak Lodge before watering.</p>
            <table className="wg-week">
              <caption className="sr-only">Usual checks this week before weather changes</caption>
              <thead><tr><th scope="col">Area</th>{WG_DAYS.map((day, index) =>
                <th key={day} scope="col" aria-label={day} aria-current={index === schedule.todayIndex ? "date" : undefined}>{day.slice(0, 2)}</th>
              )}</tr></thead>
              <tbody>{groups.map((group) => <React.Fragment key={group.id}>
                <tr><th colSpan="8" className="t-stamp">{group.title}</th></tr>
                {zoneRows.filter((row) => row.routeGroup === group.id).map((row) => (
                  <tr key={row.areaId}>
                    <th scope="row"><button type="button" onClick={() => {
                      if (!row.dueToday) document.querySelector(".wg-waiting-details").open = true;
                      const target = document.getElementById("wg-area-" + row.areaId);
                      target.focus({ preventScroll: true });
                      target.scrollIntoView({ block: "start" });
                    }}>{row.displayTitle}</button></th>
                    {row.days.map((due, index) => <td key={index} aria-label={due ? "Check" : "No prompt"}>{due ? "●" : "·"}</td>)}
                  </tr>
                ))}
              </React.Fragment>)}</tbody>
            </table>
          </details>
        </div>

        <div className="wg-route">
          {groups.map((group, index) => {
            const groupRows = dueRows.filter((row) => row.routeGroup === group.id);
            return (
              <section key={group.id} className="wg-route-section" aria-labelledby={"wg-route-" + group.id}>
                <header className="wg-route-head">
                  <span className="wg-route-number t-display" aria-hidden="true">{index + 1}</span>
                  <div>
                    <div className="t-stamp">{group.eyebrow}</div>
                    <h2 id={"wg-route-" + group.id} className="t-display">{group.title}</h2>
                    <p className="t-hand">{group.note}</p>
                  </div>
                  <span className="t-mono wg-route-count">{groupRows.filter((row) => !checks.ids.includes(row.areaId)).length} left</span>
                </header>
                {groupRows.length > 0 ? (
                  <div className="wg-route-cards">{groupRows.map((row) => renderZoneCard(row, false))}</div>
                ) : (
                  <p className="wg-nothing-due t-hand">No scheduled checks here today.</p>
                )}
              </section>
            );
          })}
        </div>

        <details className="wg-waiting-details" {...wgDisclosure("waiting")}>
          <summary>
            <span>
              <span className="t-stamp">Lower priority</span>
              <strong className="t-hand">Can wait today</strong>
            </span>
            <span className="t-mono">{waitingRows.length} {waitingRows.length === 1 ? "area" : "areas"}</span>
          </summary>
          <div className="wg-waiting-body">
            {groups.map((group) => {
              const groupRows = waitingRows.filter((row) => row.routeGroup === group.id);
              if (!groupRows.length) return null;
              return (
                <section key={group.id} className="wg-waiting-group">
                  <h3 className="t-display">{group.title}</h3>
                  <div className="wg-route-cards">{groupRows.map((row) => renderZoneCard(row, true))}</div>
                </section>
              );
            })}
            {waitingRows.length === 0 && <p className="t-hand">Every area has earned a check today.</p>}
          </div>
        </details>

        <details className="wg-reference-details" {...wgDisclosure("reference")}>
          <summary>
            <span>
              <span className="t-stamp">Reference</span>
              <strong className="t-hand">Plant watering notes</strong>
            </span>
            <span className="t-mono">{allPlants.filter(inScope).length} records</span>
          </summary>
          <div className="wg-reference-body">
            <p className="wg-reference-intro">Usual moisture checks · {area === "all" ? "all areas" : groups[0].title}{" "}
              {area !== "all" && <button type="button" className="wg-lookup" onClick={() => updateView({ area: "all" })}>Show all areas</button>}
            </p>

            <details className="wg-help-details" {...wgDisclosure("bands")}>
              <summary>What the check priorities mean</summary>
              <div className="wg-legend">
                {[5, 4, 3, 2, 1].map((band) => (
                  <div key={band} className="wg-legend-item">
                    <span className={"wg-band-chip wg-band-" + band}>{BAND_INFO[band].label}</span>
                    <span>{BAND_INFO[band].freq}</span>
                  </div>
                ))}
              </div>
            </details>

            <label className="t-stamp wg-filter-label" htmlFor="plant-list-filter">Find a plant or area</label>
            <input
              id="plant-list-filter"
              type="search"
              className="wg-filter"
              placeholder="Plant or area…"
              value={plantFilter}
              onChange={(event) => updateView({ query: event.target.value })}
            />

            <span className="t-mono wg-result-count" role="status">{referenceRows.length} {referenceRows.length === 1 ? "match" : "matches"}</span>
            <div className="wg-table-wrap">
              <table className="wg-table">
                <caption className="sr-only">Plants and their moisture-check priorities by location</caption>
                <thead>
                  <tr>
                    {[
                      ["plant", "Plant"],
                      ["zone", "Area"],
                      ["frequency", "Check priority"],
                    ].map(([key, label]) => (
                      <th key={key} scope="col" aria-sort={sortKey === key ? (sortDir === "asc" ? "ascending" : "descending") : "none"}>
                        <button type="button" className="wg-th-sort" onClick={() => handleSort(key)}>
                          {label}{sortKey === key ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {referenceRows.map((item) => (
                    <tr key={item.zoneKey + "-" + item.plantId}>
                      <td>
                        <button
                          type="button"
                          className="wg-plant-link"
                          onClick={() => handlePlantClick(item.zoneKey, item.plantId, item.plantName)}
                        >
                          {item.plantName}
                        </button>
                      </td>
                      <td className="t-mono wg-table-zone">{item.zoneTitle} · {item.contextLabel}</td>
                      <td><span className={"wg-freq-text wg-freq-" + item.band}>{BAND_INFO[item.band].everyDays}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {referenceRows.length === 0 && <p className="t-hand wg-empty">No plants match “{plantFilter}”.</p>}
            </div>
          </div>
        </details>
      </article>
    </div>
  );
}

window.WateringGuide = WateringGuide;
