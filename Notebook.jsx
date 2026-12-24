// Shared notebook controls. The plans keep their own surveyed SVG coordinates.
function OakIcon({ name, size = 21 }) {
  const strokes = {
    plan: "M2 5l6-2 8 3 6-2v15l-6 2-8-3-6 2Z M8 3v15 M16 6v15",
    plants: "M11 17C6 17 2 14 2 7c6 0 10 3 10 9v6 M12 14C10 6 15 2 22 2c0 8-3 12-10 12Zm0 0 6-8m-6 12-6-7",
    journal: "M2 4q5-2 10 1 5-3 10-1v16q-5-2-10 1-5-3-10-1Z M12 5v16 M5 8l4 .5M5 12l4 .5M15 8.5l4-.5M15 12.5l4-.5",
    calendar: "M3 5h18v16H3Z M7 2v6m10-6v6M3 10h18M7 14h1m4 0h1m4 0h.2M7 17h1m4 0h1",
    watering: "M12 2C10 6 4.5 11 4.5 15a7.5 7.5 0 0 0 15 0C19.5 11 14 6 12 2ZM8 15a4 4 0 0 0 3 4",
    search: "M16.8 16.8 22 22 M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
    right: "M5 12h15m-6-6 6 6-6 6",
    plus: "M4 12h16M12 4v16", minus: "M4 12h16",
    home: "M2 11 12 2l10 9M5 9v12h14V9m-9 12v-8h4v8",
    fit: "M3 9V3h6M15 3h6v6M3 15v6h6m6 0h6v-6",
    ruler: "M2 8h20v9H2ZM6 8v5m4-5v3m4-3v5m4-5v3"
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" strokeLinecap="round"><path d={strokes[name]} /></svg>;
}

// Ink and wash oak sprig, used also as the placeholder for a missing photograph.
function OakSprig() {
  return <svg className="oak-sprig" viewBox="0 0 78 80" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path fill="currentColor" fillOpacity=".14" d="M33 54C21 55 18 45 23 44C6 41 16 34 12 31C-1 19 11 18 9 14C5 2 19 5 20 14C26 6 29 15 28 24C39 18 37 29 34 35C43 32 43 43 33 54Z"/>
    <path fill="currentColor" fillOpacity=".3" d="M37 52C32 43 42 35 42 32C40 20 45 17 49 22C47 6 57 16 59 11C66 1 74 12 67 20C77 22 69 30 61 32C71 37 65 43 53 42C60 50 43 53 37 52Z"/>
    <path d="M30 76Q34 49 63 17M34 57Q29 37 15 14M24 30l-9-5M29 40l2-12M54 28l-1-8M46 39l15-4M32 65q8-13 22-10"/>
    <path fill="var(--paper)" d="M48 62q3-14 15-7 6 4 6 16-15 3-21-9Z"/>
    <path fill="var(--accent)" fillOpacity=".55" d="M46 63c-5-6 6-16 14-11l4 3q-9-2-15 11Z"/>
    <path d="M54 60q5-3 10 6M25 49l-5-4M44 47l9-2M36 70l5-5" strokeWidth="1"/>
  </svg>;
}

const notebookSections = [
  ["plan", "Garden plans", "Plans"], ["plants", "Plant index", "Plants"],
  ["journal", "Garden journal", "Journal"], ["calendar", "Seasonal calendar", "Calendar"],
  ["watering", "Watering guide", "Watering"]
];
const notebookAreas = {plan:"Back garden", frontplan:"Front garden", houseplan:"House plants"};
function areaForZone(key) {
  if (window.OAK.ZONES[key]?.environment === "indoor") return "houseplan";
  return key.startsWith("front") ? "frontplan" : "plan";
}
function NotebookHeader({ planName, section, navigate, palette, setPalette }) {
  return <header className="chrome">
    <div className="chrome-inner">
      <button className="wordmark" onClick={() => navigate({ name: "plan" })} aria-label="Oak Lodge home">
        <OakSprig/><span>Oak Lodge<small>Garden notebook</small></span>
      </button>
      <nav aria-label="Notebook">
        {notebookSections.map(([key, label, short]) =>
          <button key={key} aria-label={label} aria-current={section === key ? "page" : undefined}
            onClick={() => navigate({ name: key === "plan" ? planName : key })}>
            <OakIcon name={key}/>
            {key === "plants" ? <><span className="index-nav-label">Plant index</span><span className="index-nav-short">Plants</span></> : <span>{short}</span>}
          </button>)}
      </nav>
      <PaletteSwitcher active={palette} onChange={setPalette}/>
    </div>
  </header>;
}

function PlanHeader({ active, navigate }) {
  const count = Object.values(window.OAK.PLANT_BY_ID).filter(record => areaForZone(record.zoneKey) === active).length;
  return <header className="survey-head">
    <div>
      <div className="t-stamp">Bromsgrove · {count} plant records</div>
      <h1 className="t-display">{notebookAreas[active]}</h1>
    </div>
    <nav aria-label="Choose a plan">
      {Object.entries(notebookAreas).map(([name, label]) =>
        <button key={name} aria-pressed={name === active} onClick={() => navigate({ name })}>{label}</button>
      )}
    </nav>
  </header>;
}

function NotebookThumb({ src }) {
  const [failed, setFailed] = React.useState(false);
  const display = window.OAK.displayFor(src);
  return src && !failed ? <img src={window.OAK.thumbnailFor(src)} alt="" loading="lazy" decoding="async"
    onError={e => { if (e.currentTarget.getAttribute("src") === display) setFailed(true); else e.currentTarget.src = display; }}/>
    : <OakSprig/>;
}

function NotebookLinks({ navigate }) {
  const { MONTHS, SEASONAL, JOURNAL, PLANT_BY_ID } = window.OAK;
  const month = new Date().getMonth();
  const calendar = SEASONAL[MONTHS[month]];
  const blooms = Object.values(PLANT_BY_ID).filter(({ plant }) => plant.profile?.floweringMonths?.includes(MONTHS[month].slice(0,3)));
  const latest = JOURNAL.entries[0];
  return <aside className="notebook-links" aria-label="More from the notebook">
    <button onClick={() => navigate({ name: "calendar", month })}>
      <span className="t-stamp">{MONTHS[month]} · Seasonal care</span>
      <span>{calendar.jobs.length + calendar.indoorJobs.length} jobs to review <OakIcon name="right"/></span>
    </button>
    <button onClick={() => navigate({ name: "plants", bloom: MONTHS[month].slice(0,3) })}>
      <span className="t-stamp">Flowering guide</span>
      <span>{blooms.length} may flower in {MONTHS[month]} <OakIcon name="right"/></span>
    </button>
    {latest && <button onClick={() => navigate({name:"journal"})}>
      <span className="t-stamp">Latest entry · {latest.label}</span>
      <span>{latest.title} <OakIcon name="right"/></span>
    </button>}
  </aside>;
}
