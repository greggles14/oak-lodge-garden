// Oak Lodge Garden — SeasonalCalendar.jsx
// A maintenance-first monthly job sheet for a new gardener.

const { useState: useState_SC, useEffect: useEffect_SC, useRef: useRef_SC } = React;

const SC_STORAGE_KEY = "oak-seasonal-completed-v1";
const SC_CATEGORY_LABELS = Object.fromEntries(window.OAK.SEASONAL_CATEGORIES.map((group) => [group.id, group.title]));
const SC_PRIORITY_LABELS = { first: "Time-sensitive", month: "This month", ongoing: "Repeat as needed" };

let scUnsaved = null;
let scFilter = { month: null, mode: "all" };
const scOpenNotes = new Set();
function scDisclosure(key) {
  return {
    open: scOpenNotes.has(key),
    onToggle: (event) => {
      if (event.currentTarget.open) scOpenNotes.add(key);
      else scOpenNotes.delete(key);
    },
  };
}

function scReadCompletion() {
  if (scUnsaved) return { value: scUnsaved, saved: false };
  try {
    const parsed = JSON.parse(localStorage.getItem(SC_STORAGE_KEY) || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return { value: parsed, saved: true };
  } catch {
    // Keep checks usable in memory when storage is restricted.
  }
  return { value: {}, saved: false };
}

function scWriteCompletion(value) {
  try {
    localStorage.setItem(SC_STORAGE_KEY, JSON.stringify(value));
    scUnsaved = null;
    return { value, saved: true };
  } catch {
    scUnsaved = value;
    return { value, saved: false };
  }
}

function SeasonalCalendar({ onOpenPlant, activeIndex, onMonthChange }) {
  const SEASONAL = window.OAK.SEASONAL;
  const MONTHS = window.OAK.MONTHS;
  const MONTHS_SHORT = window.OAK.MONTHS_SHORT;
  const ZONES = window.OAK.ZONES;
  const PLANT_BY_ID = window.OAK.PLANT_BY_ID || {};

  const now = new Date();
  const realMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const yearKey = String(currentYear);
  const setActiveIndex = onMonthChange;
  const [{ value: completionByYear, saved }, setCompletion] = useState_SC(scReadCompletion);
  const [resetState, setResetState] = useState_SC(null);
  const [filter, setFilter] = useState_SC(() => scFilter.month === activeIndex ? scFilter.mode : "all");
  const chooseFilter = (mode) => {
    scFilter = { month: activeIndex, mode };
    setFilter(mode);
  };

  useEffect_SC(() => {
    const sync = (event) => {
      if (event.key !== null && event.key !== SC_STORAGE_KEY) return;
      if (!scUnsaved) setCompletion(scReadCompletion());
      setResetState(null);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const tabsRef = useRef_SC(null);
  const activeTabRef = useRef_SC(null);

  useEffect_SC(() => {
    setResetState(null);
    if (scFilter.month !== activeIndex) chooseFilter("all");
    if (!activeTabRef.current || !tabsRef.current) return;
    const tab = activeTabRef.current;
    const container = tabsRef.current;
    const tabRect = tab.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    if (tabRect.left < containerRect.left || tabRect.right > containerRect.right) {
      container.scrollTo({
        left: tab.offsetLeft - container.clientWidth / 2 + tab.clientWidth / 2,
        behavior: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
    }
  }, [activeIndex]);

  const monthName = MONTHS[activeIndex];
  const monthData = SEASONAL[monthName] || { theme: "", jobs: [], highlights: [], indoorJobs: [] };
  const completed = completionByYear[yearKey] || {};
  const allMonthJobs = [...monthData.jobs, ...monthData.indoorJobs];
  const completedCount = allMonthJobs.filter((item) => completed[item.id]).length;

  const categories = window.OAK.SEASONAL_CATEGORIES;
  const timeSensitive = allMonthJobs.filter((item) => item.priority === "first").length;
  const matches = (item) => filter === "all" || (filter === "todo" ? !completed[item.id] : item.priority === "first");
  const gardenJobs = monthData.jobs.filter(matches);
  const indoorJobs = monthData.indoorJobs.filter(matches);
  const jobsByCategory = Object.fromEntries(categories.map((group) => [
    group.id, gardenJobs.filter((item) => item.category === group.id)
      .sort((a, b) => ["first", "month", "ongoing"].indexOf(a.priority) - ["first", "month", "ongoing"].indexOf(b.priority)),
  ]));
  const locationJobs = Object.keys(ZONES)
    .filter((key) => ZONES[key].environment !== "indoor")
    .map((zoneKey) => ({ zoneKey, jobs: gardenJobs.filter((job) => job.zoneKeys.includes(zoneKey)) }))
    .filter((entry) => entry.jobs.length);
  const jumpTo = (id) => {
    const target = document.getElementById(id);
    if (target) { target.scrollIntoView({ block: "start", behavior: "auto" }); target.focus({ preventScroll: true }); }
  };

  const locationLabel = (entry, compact) => {
    if (entry.potKey === "bed5-medium-pot") return "Flower Bed 5 · medium pot";
    if (entry.potKey === "bed5-little-pot") return "Flower Bed 5 · little pot";
    if (entry.scope === "bed5-big-pot") return "Flower Bed 5 · big pot";
    const labels = (entry.zoneKeys || [])
      .map((zoneKey) => ZONES[zoneKey] && ZONES[zoneKey].title)
      .filter(Boolean);
    if (labels.length === 0) return "Whole garden";
    if (!compact || labels.length <= 2) return labels.join(" · ");
    return labels[0] + " +" + (labels.length - 1) + " areas";
  };

  const updateChecks = (year) => {
    setCompletion(scWriteCompletion({ ...completionByYear, [yearKey]: year }));
  };

  const toggleJob = (jobId) => {
    // In the outstanding list a completed row disappears, including its checkbox.
    // Leave keyboard users at the next visible check in this section.
    if (filter === "todo") {
      const active = document.activeElement;
      const region = active?.closest(".cal-work, .cal-round, .cal-indoor");
      if (region) {
        const index = Array.from(region.querySelectorAll("input")).indexOf(active);
        window.requestAnimationFrame(() => {
          const remaining = region.querySelectorAll("input");
          const target = remaining[Math.min(index, remaining.length - 1)]
            || document.querySelector(".cal-root .wg-filter-bar button[aria-pressed=true]");
          target?.focus();
        });
      }
    }
    const next = { ...completed };
    if (next[jobId]) delete next[jobId];
    else next[jobId] = true;
    setResetState(null);
    updateChecks(next);
  };

  const resetMonth = () => {
    const next = { ...completed };
    const restore = {};
    allMonthJobs.forEach(({ id }) => {
      if (next[id]) restore[id] = true;
      delete next[id];
    });
    setResetState(restore);
    updateChecks(next);
  };

  const openPlant = (plantId) => {
    const record = PLANT_BY_ID[plantId];
    if (record && onOpenPlant) onOpenPlant({ zoneKey: record.zoneKey, plantId, plantName: record.plant.name });
  };

  const selectTab = (index) => {
    const nextIndex = (index + MONTHS.length) % MONTHS.length;
    setActiveIndex(nextIndex);
    window.requestAnimationFrame(() => {
      const nextTab = tabsRef.current && tabsRef.current.querySelector(`[data-tab-index="${nextIndex}"]`);
      if (nextTab) nextTab.focus();
    });
  };

  const handleTabKeyDown = (event, index) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      selectTab(index + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      selectTab(index - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectTab(0);
    } else if (event.key === "End") {
      event.preventDefault();
      selectTab(MONTHS.length - 1);
    }
  };

  const renderPlants = (item, zoneKey) => {
    const ids = item.plantIds.filter((id) => PLANT_BY_ID[id] && (!zoneKey || PLANT_BY_ID[id].zoneKey === zoneKey));
    if (!ids.length) return null;
    const notes = <ul className="cal-plants">{ids.map((id) => {
      const record = PLANT_BY_ID[id];
      const note = (item.plantNotes || {})[id] || (zoneKey && item.plantIds.length === 1 ? item.summary : "");
      return <li key={id}>
        <button data-plant-id={id} className="cal-plant-link" onClick={() => openPlant(id)}>{record.plant.name}<span aria-hidden="true"> ↗</span></button>
        <span className="cal-plant-location">{ZONES[record.zoneKey].title}{record.plant.group ? " · " + record.plant.group : ""}</span>
        {note && <p>{note}</p>}
      </li>;
    })}</ul>;
    if (zoneKey || ids.length <= 2) return notes;
    return <details className="cal-shared-notes" {...scDisclosure("plants-" + item.id)}>
      <summary>Plant notes · {ids.length} records</summary>
      {notes}
    </details>;
  };

  const renderJob = (item, indoor) => {
    const isDone = !!completed[item.id];
    const guide = window.OAK.SEASONAL_GUIDES[item.guide];
    return (
      <li id={`cal-job-${item.id}`} tabIndex={-1} className={"cal-job" + (isDone ? " is-done" : "") + (indoor ? " is-indoor" : "")} key={item.id}>
        <label className="cal-job-check">
          <input type="checkbox" checked={isDone} onChange={() => toggleJob(item.id)}
            aria-label={`Mark “${item.title}” ${isDone ? "not complete" : "complete"}`} />
          <span aria-hidden="true" />
        </label>
        <div className="cal-job-main">
          <div className="cal-job-meta">
            <span className={"cal-urgency is-" + item.priority}>{SC_PRIORITY_LABELS[item.priority]}</span>
            <span className="t-mono cal-location">{locationLabel(item, false)}</span>
          </div>
          <h4 className="t-hand cal-job-title">{item.title}</h4>
          <p className="cal-job-timing"><span className="t-stamp">When</span>{item.timing}</p>
          <p className="cal-job-summary">{item.summary}</p>
          {renderPlants(item)}
          {item.leaveAlone && <p className="cal-leave-alone"><strong>Leave for now</strong> · {item.leaveAlone}</p>}
          <details className="cal-job-details" {...scDisclosure(item.id)}>
            <summary><span>How to do it{item.diagram ? " · illustrated" : ""}</span></summary>
            <div className="cal-job-details-body">
              <p><span className="t-stamp">Take with you</span>{item.tools || guide.tools}</p>
              <p className="cal-job-why"><span className="t-stamp">Why it matters</span>{item.why}</p>
              <ol>{item.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
              {item.diagram && <SeasonalDiagram kind={item.diagram} />}
              <div className="cal-keep-remove">
                <p><span className="t-stamp">Keep</span>{item.keep || guide.keep}</p>
                <p><span className="t-stamp">Remove / change</span>{item.remove || guide.remove}</p>
              </div>
              <p><span className="t-stamp">Avoid this mistake</span>{item.mistake || guide.mistake}</p>
              <p className="cal-done-when"><span className="t-stamp">Done when</span>{item.doneWhen}</p>
              {item.caution && <p className="cal-job-caution"><span className="t-stamp">Take care</span>{item.caution}</p>}
              <p className="cal-sources"><span className="t-stamp">Read more</span>{item.sources.map((key, index) => {
                const source = window.OAK.SEASONAL_SOURCES[key];
                return <React.Fragment key={key}>{index > 0 && " · "}<a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></React.Fragment>;
              })}</p>
            </div>
          </details>
        </div>
      </li>
    );
  };

  return (
    <div className="cal-root page-turn">
      <header className="cal-header">
        <div>
          <div className="t-stamp">Monthly care · {currentYear}</div>
          <h1 className="t-display">Seasonal calendar</h1>
        </div>
        <button type="button" className="cal-today" onClick={() => selectTab(realMonth)}>This month · {MONTHS[realMonth]}</button>
      </header>

      <div className="cal-tabs-wrap">
        <div className="cal-tabs" ref={tabsRef} role="tablist" aria-label="Seasonal maintenance month">
          {MONTHS.map((month, index) => {
            const active = index === activeIndex;
            const isToday = index === realMonth;
            return (
              <button
                key={month}
                ref={active ? activeTabRef : null}
                role="tab"
                id={`calendar-month-tab-${index}`}
                aria-controls="calendar-month-panel"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                data-tab-index={index}
                className={"cal-tab" + (active ? " is-active" : "")}
                onClick={() => setActiveIndex(index)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                aria-label={month}
                aria-current={isToday ? "date" : undefined}
                title={month}
              >
                <span className="cal-tab-label">{MONTHS_SHORT[index]}</span>
                {active && (
                  <svg className="cal-tab-ring" viewBox="0 0 80 36" aria-hidden="true">
                    <ellipse cx="40" cy="18" rx="34" ry="14" fill="none" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round" transform="rotate(-2 40 18)" opacity="0.9" />
                    <ellipse cx="40" cy="18" rx="32" ry="13" fill="none" stroke="var(--accent)" strokeWidth="1.2" strokeLinecap="round" transform="rotate(-4 40 18)" opacity="0.55" />
                  </svg>
                )}
                {isToday && !active && <span className="cal-tab-today" title="this month">·</span>}
              </button>
            );
          })}
        </div>
      </div>

      <article
        className="cal-sheet"
        key={monthName}
        id="calendar-month-panel"
        role="tabpanel"
        aria-labelledby={`calendar-month-tab-${activeIndex}`}
        tabIndex="0"
      >
        <span className="tape" style={{ top: -10, left: "8%", transform: "rotate(-3deg)" }} />
        <span className="tape" style={{ top: -10, right: "12%", transform: "rotate(2.4deg)" }} />

        <div className="cal-sheet-head">
          <div>
            <div className="t-stamp" style={{ color: "var(--pencil)" }}>
              Month {String(activeIndex + 1).padStart(2, "0")} of 12
              {activeIndex === realMonth ? " · this month" : ""}
            </div>
            <h2 className="t-display cal-month-name">{monthName}</h2>
            <p className="t-latin cal-theme">{monthData.theme}</p>
          </div>
          <MonthDoodle index={activeIndex} />
        </div>

        <div className="cal-progress">
          <div>
            <strong className="t-hand" role="status">{completedCount} of {allMonthJobs.length} jobs ticked off</strong>
            <progress value={completedCount} max={allMonthJobs.length} aria-label={monthName + " jobs completed"} />
          </div>
          <div className="cal-progress-actions">
            <span className="t-mono" role="status">{saved ? "On this device · " + currentYear : "Storage unavailable · this tab only"}</span>
            {resetState && <button className="cal-reset" onClick={() => {
              updateChecks({ ...completed, ...resetState });
              setResetState(null);
            }}>Undo reset</button>}
            {completedCount > 0 && (
              <button className="cal-reset" onClick={resetMonth}>Reset {monthName}</button>
            )}
          </div>
        </div>

        <div className="wg-filter-bar" role="group" aria-label="Show jobs">
          <button type="button" aria-pressed={filter === "all"} onClick={() => chooseFilter("all")}>All jobs · {allMonthJobs.length}</button>
          <button type="button" aria-pressed={filter === "todo"} onClick={() => chooseFilter("todo")}>Still to do · {allMonthJobs.length - completedCount}</button>
          <button type="button" aria-pressed={filter === "first"} onClick={() => chooseFilter("first")}>Time-sensitive · {timeSensitive}</button>
        </div>
        <nav className="cal-jumps" aria-label="This month's jobs">
          {gardenJobs.length > 0 && <select aria-label="Jump to category or area" value=""
            onChange={(event) => jumpTo(event.target.value)}>
            <option value="" disabled>Jump to category or area…</option>
            <optgroup label="Categories">
              {categories.filter((group) => jobsByCategory[group.id].length).map((group) =>
                <option key={group.id} value={"cal-category-" + group.id}>{group.title}</option>)}
            </optgroup>
            <optgroup label="Garden areas">
              {locationJobs.map(({ zoneKey }) => <option key={zoneKey} value={"cal-round-" + zoneKey}>{ZONES[zoneKey].title}</option>)}
            </optgroup>
          </select>}
          <button onClick={() => jumpTo("cal-round-heading")}>Bed-by-bed garden round ↓</button>
          {indoorJobs.length > 0 && <button onClick={() => jumpTo("cal-indoor-heading")}>Indoor jobs ↓</button>}
          <button onClick={() => jumpTo("cal-highlights-heading")}>Highlights ↓</button>
        </nav>
        <p className="cal-section-intro">Use growth and the forecast to choose the day. The plans assume outdoor shelter only. Tick shared jobs once you’ve finished every location.</p>
        <section className="cal-work" aria-labelledby="cal-work-heading">
          <header className="cal-section-heading"><div className="cal-section-num t-display">i.</div><div>
            <div className="t-stamp">Outdoor work</div><h3 id="cal-work-heading" className="t-display">Jobs by category</h3>
          </div></header>
          <div className="cal-priority-groups">
            {categories.map((group) => {
              const items = jobsByCategory[group.id];
              if (!items.length) return null;
              return <section className="cal-priority" key={group.id}>
                <header><div><h4 id={`cal-category-${group.id}`} tabIndex={-1} className="t-display">{group.title}</h4><p>{group.note}</p></div>
                  <span className="t-mono">{items.length} {items.length === 1 ? "job" : "jobs"}</span></header>
                <ul className="cal-job-list">{items.map((item) => renderJob(item, false))}</ul>
              </section>;
            })}
            {!gardenJobs.length && <p role="status">{filter === "todo" ? "All outdoor jobs are ticked off." : "No outdoor jobs in this selection."}</p>}
          </div>
        </section>
        <div className="rule cal-major-rule" />
        <section className="cal-round" aria-labelledby="cal-round-heading">
          <header className="cal-section-heading"><div className="cal-section-num t-display">ii.</div><div>
            <div className="t-stamp">Take a walk around</div><h3 id="cal-round-heading" tabIndex={-1} className="t-display">Bed-by-bed garden round</h3>
          </div></header>
          <p className="cal-section-intro">A tick completes the whole job in every view. Finish all locations first for shared jobs.</p>
          {locationJobs.map(({ zoneKey, jobs }) => <section className="cal-bed-round" data-zone-key={zoneKey} key={zoneKey}>
            <h4 className="t-display" id={"cal-round-" + zoneKey} tabIndex={-1}>{ZONES[zoneKey].title}</h4>
            {jobs.map((item) => <div data-job-id={item.id} className={"cal-round-job" + (completed[item.id] ? " is-done" : "")} key={item.id}>
              <label className="cal-round-check"><input type="checkbox" checked={!!completed[item.id]} onChange={() => toggleJob(item.id)} aria-label={`Complete whole job: ${item.title}`} />
                <strong>{item.title}</strong></label>
              <p className="cal-job-timing">{item.timing}</p>
              {renderPlants(item, zoneKey) || (!item.zoneNotes?.[zoneKey] && <p>{item.summary}</p>)}
              {item.zoneNotes?.[zoneKey] && <p>{item.zoneNotes[zoneKey]}</p>}
              <button className="cal-profile-link" onClick={() => {
                const id = "cal-job-" + item.id;
                document.getElementById(id).querySelector(".cal-job-details").open = true;
                jumpTo(id);
              }}>Full instructions{item.zoneKeys.length > 1 ? " · shared job" : ""} ↑</button>
            </div>)}
          </section>)}
          {!gardenJobs.length && <p>No garden rounds in this selection.</p>}
          {gardenJobs.some((job) => !job.zoneKeys.length) && <section className="cal-bed-round"><h4 className="t-display">Whole garden / tools</h4>
            {gardenJobs.filter((job) => !job.zoneKeys.length).map((job) => <p key={job.id}><button className="cal-profile-link" onClick={() => jumpTo(`cal-job-${job.id}`)}>{job.title} ↑</button> — {job.summary}</p>)}
          </section>}
        </section>
        <div className="rule cal-major-rule" />

        <section className="cal-highlights" aria-labelledby="cal-highlights-heading">
          <header className="cal-section-heading">
            <div className="cal-section-num t-display">iii.</div>
            <div>
              <div className="t-stamp" style={{ color: "var(--accent)" }}>A quick look around</div>
              <h3 id="cal-highlights-heading" tabIndex={-1} className="t-display">What you’ll notice</h3>
            </div>
          </header>
          <p className="cal-section-intro">A few seasonal moments to look out for around Oak Lodge.</p>
          <div className="cal-highlight-grid">
            {monthData.highlights.map((item, index) => (
              <article className="cal-highlight-card" key={item.id} style={{ transform: `rotate(${((index % 3) - 1) * 0.35}deg)` }}>
                <span className="t-mono">{locationLabel(item, true)}</span>
                <h4 className="t-hand">{item.title}</h4>
                <p>{item.note}</p>
              </article>
            ))}
          </div>
        </section>

        <div className="rule cal-major-rule" />

        <section className="cal-indoor" aria-labelledby="cal-indoor-heading">
          <header className="cal-section-heading">
            <div className="cal-section-num t-display">iv.</div>
            <div>
              <div className="t-stamp" style={{ color: "var(--green)" }}>Kept separate</div>
              <h3 id="cal-indoor-heading" tabIndex={-1} className="t-display">Indoors this month</h3>
            </div>
          </header>
          {indoorJobs.length > 0 ? (
            <ul className="cal-job-list cal-indoor-list">
              {indoorJobs.map((item) => renderJob(item, true))}
            </ul>
          ) : (
            <p className="t-hand cal-empty">{filter === "todo" ? "All indoor jobs are ticked off." : "No indoor jobs in this selection."}</p>
          )}
        </section>

        <div className="rule cal-major-rule" />
        <footer className="cal-sheet-foot">
          <button className="inkbtn" onClick={() => selectTab(activeIndex - 1)} title={MONTHS[(activeIndex + 11) % 12]}>
            <span className="arr">←</span><span>{MONTHS[(activeIndex + 11) % 12]}</span>
          </button>
          <button type="button" className="cal-today" onClick={() => jumpTo("calendar-month-tab-" + activeIndex)}>Month index ↑</button>
          <button className="inkbtn" onClick={() => selectTab(activeIndex + 1)} title={MONTHS[(activeIndex + 1) % 12]}>
            <span>{MONTHS[(activeIndex + 1) % 12]}</span><span className="arr">→</span>
          </button>
        </footer>
      </article>
    </div>
  );
}

function MonthDoodle({ index }) {
  const doodles = [
    <g key="jan" stroke="var(--pencil)" fill="none" strokeWidth="1.1" strokeLinecap="round">
      <path d="M 30 100 C 30 70 40 50 50 30" />
      <path d="M 50 30 C 55 26 62 24 70 24" />
      <path d="M 50 30 L 42 18" />
      <path d="M 38 60 L 28 50" />
      <path d="M 35 80 L 22 76" />
    </g>,
    <g key="feb" stroke="var(--pencil)" fill="none" strokeWidth="1.1" strokeLinecap="round">
      <path d="M 50 100 L 50 50" />
      <path d="M 50 50 C 46 46 40 50 40 56 C 40 60 44 62 50 62 C 56 62 60 60 60 56 C 60 50 54 46 50 50" />
      <path d="M 38 90 L 50 88" />
    </g>,
    <g key="mar" stroke="var(--pencil)" fill="none" strokeWidth="1.1" strokeLinecap="round">
      <path d="M 50 100 L 50 60" />
      <path d="M 50 60 C 44 56 42 50 44 44 C 48 50 50 56 50 60" />
      <path d="M 50 60 C 56 56 58 50 56 44 C 52 50 50 56 50 60" />
      <path d="M 50 60 C 50 50 50 44 52 38" />
      <path d="M 42 95 L 52 92" />
    </g>,
    <g key="apr" stroke="var(--pencil)" fill="none" strokeWidth="1.1" strokeLinecap="round">
      <path d="M 22 96 C 36 80 50 60 70 36" />
      <circle cx="38" cy="74" r="4" />
      <circle cx="48" cy="62" r="4" />
      <circle cx="58" cy="50" r="4" />
      <circle cx="44" cy="80" r="3" />
      <circle cx="62" cy="42" r="3" />
    </g>,
    <g key="may" stroke="var(--pencil)" fill="none" strokeWidth="1.1" strokeLinecap="round">
      <path d="M 50 100 L 50 64" />
      <circle cx="50" cy="46" r="14" />
      <path d="M 50 32 C 56 38 56 50 50 56" />
      <path d="M 50 32 C 44 38 44 50 50 56" />
      <path d="M 36 46 C 42 42 50 42 56 46" />
      <path d="M 64 46 C 58 42 50 42 44 46" />
      <path d="M 38 78 L 30 70" />
    </g>,
    <g key="jun" stroke="var(--pencil)" fill="none" strokeWidth="1.1" strokeLinecap="round">
      <path d="M 50 100 L 50 56" />
      <path d="M 50 56 C 42 56 36 48 38 38 C 44 36 50 40 50 48" />
      <path d="M 50 56 C 58 56 64 48 62 38 C 56 36 50 40 50 48" />
      <path d="M 50 48 L 50 40" />
      <path d="M 40 78 L 30 76" />
      <path d="M 60 84 L 70 82" />
    </g>,
    <g key="jul" stroke="var(--pencil)" fill="none" strokeWidth="1.1" strokeLinecap="round">
      <path d="M 50 100 L 50 28" />
      {[28, 36, 44, 52, 60].map((y, i) => (
        <ellipse key={i} cx="50" cy={y} rx="3.4" ry="2.4" />
      ))}
      <path d="M 38 88 L 30 86" />
      <path d="M 62 92 L 70 90" />
    </g>,
    <g key="aug" stroke="var(--pencil)" fill="none" strokeWidth="1.1" strokeLinecap="round">
      <path d="M 50 28 L 50 38" />
      <path d="M 50 28 C 56 24 64 26 64 30" />
      <path d="M 38 60 C 32 50 36 40 46 40 C 50 40 50 44 50 44 C 50 44 50 40 54 40 C 64 40 68 50 62 60 C 60 70 54 78 50 78 C 46 78 40 70 38 60 Z" />
    </g>,
    <g key="sep" stroke="var(--pencil)" fill="none" strokeWidth="1.1" strokeLinecap="round">
      <path d="M 50 22 L 50 32" />
      <path d="M 50 22 C 54 18 60 20 60 22" />
      <path d="M 42 80 C 36 70 40 56 50 50 C 60 56 64 70 58 80 C 56 86 52 88 50 88 C 48 88 44 86 42 80 Z" />
    </g>,
    <g key="oct" stroke="var(--pencil)" fill="none" strokeWidth="1.1" strokeLinecap="round">
      <path d="M 50 96 L 50 60" />
      <path d="M 50 60 L 32 46 L 38 50 L 22 38 L 36 42 L 28 28 L 40 36 L 44 22 L 50 36 L 56 22 L 60 36 L 72 28 L 64 42 L 78 38 L 62 50 L 68 46 L 50 60 Z" />
    </g>,
    <g key="nov" stroke="var(--pencil)" fill="none" strokeWidth="1.1" strokeLinecap="round">
      <path d="M 22 100 C 30 80 40 56 60 32" />
      <path d="M 60 32 L 70 24" />
      <path d="M 40 68 L 32 60" />
      <path d="M 50 50 L 56 42" />
      <path d="M 46 58 C 40 56 36 60 38 66 C 42 66 46 64 46 58 Z" />
    </g>,
    <g key="dec" stroke="var(--pencil)" fill="none" strokeWidth="1.1" strokeLinecap="round">
      <path d="M 50 100 L 50 30" />
      <path d="M 50 60 C 38 60 30 54 30 46 C 38 48 44 52 50 50" />
      <path d="M 50 60 C 62 60 70 54 70 46 C 62 48 56 52 50 50" />
      <path d="M 50 44 C 40 44 32 38 32 30 C 40 32 46 36 50 34" />
      <path d="M 50 44 C 60 44 68 38 68 30 C 60 32 54 36 50 34" />
    </g>,
  ];

  return (
    <svg viewBox="0 0 100 110"
      style={{ width: 90, height: 100, display: "block", opacity: 0.75 }}
      aria-hidden="true">
      <defs>
        <filter id={`md-rough-${index}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed={index + 3} />
          <feDisplacementMap in="SourceGraphic" scale="1.4" />
        </filter>
      </defs>
      <g filter={`url(#md-rough-${index})`}>{doodles[index]}</g>
    </svg>
  );
}

window.SeasonalCalendar = SeasonalCalendar;
