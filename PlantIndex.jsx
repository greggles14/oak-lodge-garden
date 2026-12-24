// Search the final assembled records, including retained names and mixed pots.
function notebookText(text) {
  return String(text || "").normalize("NFD").toLowerCase().replace(/[\u0300-\u036f'’‘®™]/g,"")
    .replace(/[^a-z0-9]+/g," ").trim();
}
function notebookMatch(text, query) {
  const haystack = notebookText(text);
  return notebookText(query).split(" ").every(term => haystack.includes(term));
}
function indexLocation(zoneKey) {
  const zone = window.OAK.ZONES[zoneKey];
  if (zone.environment === "indoor") return zone.floor + " · " + zone.room;
  return zoneKey.startsWith("front") ? zone.title : "Back · " + zone.title;
}
function plantRegister() {
  const oak = window.OAK;
  const aliases = new Map();
  for (const lookup of Object.values(oak.PLANT_ID_BY_ZONE_AND_NAME)) {
    for (const [alias,id] of Object.entries(lookup)) {
      if (!aliases.has(id)) aliases.set(id, []);
      aliases.get(id).push(alias);
    }
  }
  return Object.values(oak.PLANT_BY_ID).map(({plant, zoneKey, plantKey}) => {
    const area = areaForZone(zoneKey);
    const zone = oak.ZONES[zoneKey];
    const photo = plantPortrait(plant);
    const names = plant.name + " " + plant.latin;
    // Only expose qualifications already present in the authored records.
    const identity = plant.identityResolution?.status === "confirmed" ? "confirmed"
      : plant.identityResolution?.status === "assumed" || /assumed/i.test(names) ? "assumed"
      : /to confirm|name supplied|unidentified/i.test(names) ? "pending" : "";
    const searchable = [names, ...(aliases.get(plant.id) || []), zone.title, zone.room, plantKey,
      notebookAreas[area], plant.profile?.type, ...(plant.profile?.botanical || []).map(row => row.label + " " + row.value)].join(" ");
    return {plant, area, zoneKey, identity, searchable, photo};
  }).sort((a,b) => a.plant.name.localeCompare(b.plant.name,"en-GB"));
}

function PlantIndex({view, onChange, onOpenPlant, onOpenZone}) {
  const plants = React.useMemo(plantRegister, []);
  const { MONTHS, MONTHS_SHORT, ZONES } = window.OAK;
  const { q = "", area = "", zone = "", identity = "", bloom = "" } = view;
  const places = Object.keys(ZONES).filter(key => ZONES[key].plantKey && (!area || areaForZone(key) === area))
    .sort((a,b) => ZONES[a].title.localeCompare(ZONES[b].title,"en-GB",{numeric:true}));
  const filtered = plants.filter(item =>
    (!area || item.area === area) && (!zone || item.zoneKey === zone) &&
    (!identity || identity === item.identity) &&
    (!bloom || item.plant.profile?.floweringMonths.includes(bloom)) &&
    notebookMatch(item.searchable,q));
  const clear = () => onChange({q:"",area:"",zone:"",identity:"",bloom:""});
  const selected = Object.hasOwn(ZONES, zone) && ZONES[zone];
  const reset = <button className="inkbtn" onClick={clear}>Clear filters</button>;
  return <section className="plant-index fade-in">
    <header className="index-heading">
      <div>
        <div className="t-stamp">{plants.length} records · {Object.keys(window.OAK.PLANTS).length} groups</div>
        <h1 className="t-display">Plant index</h1>
      </div>
      <div className="download-links">
        <span className="t-stamp">Full inventory</span>
        <a href="Oak_Lodge_Garden_Plant_Guide.xlsx?v=20261224" download>Excel ↓</a>
        <a href="data/plants.json?v=20261224" download>JSON ↓</a>
      </div>
    </header>
    <div className="index-filters">
      <label className="notebook-search">
        <OakIcon name="search" size={24}/>
        <input id="plant-search" type="search" autoComplete="off" aria-label="Search plant names, botanical names or places"
          placeholder="Plant, Latin name or place" value={q} onChange={e => onChange({q:e.target.value})}/>
        {!q && <kbd title="Press / anywhere in the notebook to search">/</kbd>}
      </label>
      <label><span className="t-stamp">Area</span>
        <select value={area} onChange={e => onChange({area:e.target.value,zone:""})}>
          <option value="">Everywhere</option>
          {Object.entries(notebookAreas).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label><span className="t-stamp">Place</span>
        <select value={zone} onChange={e => onChange({zone:e.target.value})}>
          <option value="">All places</option>
          {places.map(k => <option key={k} value={k}>{ZONES[k].title}</option>)}
        </select>
      </label>
      <label><span className="t-stamp">Typical flowering</span>
        <select value={bloom} onChange={e => onChange({bloom:e.target.value})}>
          <option value="">Any month</option>
          {MONTHS.map((m,i) => <option key={m} value={MONTHS_SHORT[i]}>{m}</option>)}
        </select>
      </label>
      <label><span className="t-stamp">Identity</span>
        <select value={identity} onChange={e => onChange({identity:e.target.value})}>
          <option value="">All records</option>
          <option value="assumed">Assumed</option>
          <option value="pending">To verify or supplied</option>
          <option value="confirmed">Label confirmed</option>
        </select>
      </label>
    </div>
    <div className="index-feedback">
      <span role="status">{filtered.length} {filtered.length === 1 ? "record" : "records"}{bloom && " · expected flowering, not an observation"}</span>
      {selected && <button className="inkbtn" onClick={() => onOpenZone(zone)}>Open {selected.environment === "indoor" ? "house plan" : selected.title} →</button>}
      {(area || zone || identity || bloom || q) && reset}
    </div>
    {!filtered.length && <p className="empty-results">No matching plants. Try a shorter name or clear the filters.</p>}
    <div className="plant-results">
      {filtered.map(({plant, zoneKey, photo}) =>
        <button key={plant.id} className="index-record" data-plant={plant.id} onClick={() => onOpenPlant({plantId:plant.id,zoneKey})}>
          <span className="index-photo"><NotebookThumb src={photo}/></span>
          <span>
            <small>{indexLocation(zoneKey)}</small>
            <strong>{plant.name}</strong>
            <em>{plant.latin}</em>
          </span>
          <OakIcon name="right" size={17}/>
        </button>
      )}
    </div>
    {!!filtered.length && <button className="inkbtn return-search" onClick={() => document.getElementById("plant-search").focus()}>↑ Back to search</button>}
  </section>;
}
