// Oak Lodge Garden — visual month-by-month change journal.

const JOURNAL_AREAS = [
  { id: "all", label: "All" },
  { id: "back", label: "Back Garden" },
  { id: "front", label: "Front Garden" },
  { id: "house", label: "House Plants" },
];

const JOURNAL_ACTIONS = {
  baseline: { label: "first recorded", mark: "01" },
  planted: { label: "went in", mark: "+" },
  moved: { label: "moved", mark: "→" },
  removed: { label: "went out", mark: "−" },
  work: { label: "garden work", mark: "✓" },
  photographed: { label: "photographed", mark: "◎" },
};

function GardenJournal({ view, onChange, onOpenPlant, onOpenZone, onOpenLightbox }) {
  const entries = window.OAK.JOURNAL.entries;
  const { area = "", kind = "", q = "", entry: month = "" } = view;
  const visibleEntries = entries.map(entry => ({
    ...entry,
    events:entry.events.filter(event => (!area || area === event.area)
      && (!kind || kind === event.type)
      && notebookMatch([event.title,event.note,event.from,event.to,event.location,event.dateLabel].join(" "), q))
  })).filter(entry => entry.events.length);
  const shown = visibleEntries.filter(entry => !month || month === entry.id);
  const eventCount = shown.reduce((total,entry) => total + entry.events.length, 0);
  const clear = () => onChange({area:"",kind:"",q:"",entry:""});
  return (
    <div className="journal-root page-turn">
      <header className="index-heading">
        <div>
          <div className="t-stamp">Oak Lodge · since May 2026</div>
          <h1 className="t-display">Garden journal</h1>
        </div>
        <div className="t-hand journal-signature">{entries.length} monthly entries · b. h.</div>
      </header>
      <section className="ledger-search" aria-label="Journal controls">
        <label className="notebook-search">
          <OakIcon name="search"/>
          <input type="search" aria-label="Search journal events" value={q} placeholder="Search events and locations"
            onChange={e => onChange({q:e.target.value,entry:""})}/>
        </label>
        <select aria-label="Journal area" value={area} onChange={e => onChange({area:e.target.value,entry:""})}>
          <option value="">Everywhere</option>
          {JOURNAL_AREAS.slice(1).map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
        </select>
        <select aria-label="Event type" value={kind} onChange={e => onChange({kind:e.target.value,entry:""})}>
          <option value="">All events</option>
          {Object.entries(JOURNAL_ACTIONS).map(([key,action]) => <option key={key} value={key}>{action.label}</option>)}
        </select>
        <div className="journal-month-list" role="group" aria-label="Months with matching events">
          <button className="journal-month-tab" aria-pressed={!month} onClick={() => onChange({entry:""})}>All months</button>
          {visibleEntries.map(entry => (
            <button key={entry.id} className="journal-month-tab" aria-pressed={month === entry.id}
              onClick={() => onChange({entry:entry.id})}>{entry.label}</button>
          ))}
        </div>
      </section>
      <div className="index-feedback">
        <span role="status">{eventCount} {eventCount === 1 ? "event" : "events"} across {shown.length} {shown.length === 1 ? "month" : "months"}</span>
        {(area || q || kind || month) && <button className="inkbtn" onClick={clear}>Clear filters</button>}
      </div>
      {!shown.length && <p className="empty-results">No events match this search. Try a shorter phrase or clear the filters.</p>}

      <div className="journal-timeline">
        {shown.map((entry) => {
          const events = entry.events;
          const photos = entry.photos.filter((photo) => !area || photo.area === area);
          return (
            <article
              className="journal-entry"
              id={`journal-${entry.id}`}
              key={entry.id}
              tabIndex="-1"
              aria-labelledby={`journal-title-${entry.id}`}
            >
              <div className="journal-timeline-date" aria-hidden="true">
                <span>{String(entry.month).padStart(2, "0")}</span>
                <small>{entry.year}</small>
              </div>

              <div className="journal-spread">
                <span className="tape journal-tape journal-tape-left" />
                <span className="tape journal-tape journal-tape-right" />
                <div className="journal-fold" aria-hidden="true" />

                <div className="journal-page journal-page-photos">
                  <div className="journal-date-line">
                    <span className="t-stamp">Entry {String(entries.length - entries.findIndex(item => item.id === entry.id)).padStart(2, "0")}</span>
                    <time className="t-hand" dateTime={`${entry.year}-${String(entry.month).padStart(2, "0")}`}>
                      {entry.label}
                    </time>
                  </div>
                  <h2 className="t-display" id={`journal-title-${entry.id}`}>{entry.title}</h2>
                  <p className="t-hand journal-note">{entry.note}</p>

                  {photos.length > 0 ? (
                    <div className={`journal-collage journal-collage-${Math.min(photos.length, 4)}`}>
                      {photos.map((photo, photoIndex) => (
                        <JournalPhoto
                          key={photo.id}
                          photo={photo}
                          index={photoIndex}
                          onOpen={() => onOpenLightbox({ ...photo, gallery:photos, album:entry.label })}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="journal-no-photos t-hand">
                      No photographs selected for this part of the garden this month.
                    </div>
                  )}
                </div>

                <div className="journal-page journal-page-ledger">
                  <div className="journal-ledger-head">
                    <div>
                      <div className="t-stamp">The change ledger</div>
                      <h3 className="t-display">{q || kind || area ? "Matching events" : "What happened"}</h3>
                    </div>
                    <span className="journal-entry-count t-mono">{events.length} {events.length === 1 ? "entry" : "entries"}</span>
                  </div>
                  <ol className="journal-events">
                    {events.map((event) => (
                      <JournalEvent
                        key={event.id}
                        event={event}
                        onOpenPlant={onOpenPlant}
                        onOpenZone={onOpenZone}
                      />
                    ))}
                  </ol>
                  <div className="journal-page-number t-mono">Oak Lodge · {entry.label.toLowerCase()}</div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function JournalPhoto({ photo, index, onOpen }) {
  return (
    <figure
      className={`journal-photo journal-photo-${index + 1}${photo.pair ? " is-paired" : ""}`}
      data-pair={photo.pair || undefined}
    >
      <span className="tape" />
      {photo.badge && <span className="journal-photo-badge t-stamp">{photo.badge}</span>}
      <div className="journal-photo-frame">
        <PhotoOrFallback src={photo.src} caption={photo.caption} onClick={onOpen} />
      </div>
      <figcaption className="t-hand">{photo.caption}</figcaption>
    </figure>
  );
}

function JournalEvent({ event, onOpenPlant, onOpenZone }) {
  const action = JOURNAL_ACTIONS[event.type] || JOURNAL_ACTIONS.work;
  const plantRecord = event.plantId && (window.OAK.PLANT_BY_ID || {})[event.plantId];
  const zone = event.zoneKey && (window.OAK.ZONES || {})[event.zoneKey];
  const currentZoneKey = plantRecord ? plantRecord.zoneKey : event.zoneKey;

  return (
    <li className={`journal-event journal-event-${event.type}`}>
      <div className="journal-action-mark" aria-hidden="true">{action.mark}</div>
      <div className="journal-event-body">
        <div className="journal-event-meta">
          <span className="journal-action-label t-stamp">{action.label}</span>
          <time className="t-mono" dateTime={event.date}>{event.dateLabel}</time>
        </div>

        {plantRecord ? (
          <button
            className="journal-event-title journal-plant-link t-display"
            onClick={() => onOpenPlant({ zoneKey: currentZoneKey, plantId: event.plantId })}
            title={`Open ${plantRecord.plant.name}`}
          >
            {event.title}
          </button>
        ) : (
          <h4 className="journal-event-title t-display">{event.title}</h4>
        )}

        {event.from && event.to && (
          <div className="journal-move t-hand" aria-label={`Moved from ${event.from} to ${event.to}`}>
            <span>{event.from}</span>
            <span className="journal-move-arrow" aria-hidden="true">↝</span>
            <span>{event.to}</span>
          </div>
        )}

        <p>{event.note}</p>

        {(zone || event.location) && (
          <div className="journal-location-row">
            <span className="journal-location-pin" aria-hidden="true">·</span>
            {zone ? (
              <button className="journal-zone-link t-mono" onClick={() => onOpenZone(event.zoneKey)}>
                {event.location || (zone.environment === "indoor" ? `${zone.floor} · ${zone.room}` : zone.title)}
              </button>
            ) : (
              <span className="t-mono">{event.location}</span>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

window.GardenJournal = GardenJournal;
