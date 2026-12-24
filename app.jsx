// Static hash routes keep copied links inside the GitHub Pages project.
// A plant URL needs only its permanent ID, even if a specimen moves.
const OAK_ROUTES = { plan:"back", frontplan:"front", houseplan:"house", plants:"plants", calendar:"calendar", watering:"watering", journal:"journal", bed:"bed", plant:"plant" };
const OAK_FILTERS = { plants:["q","area","zone","identity","bloom"], journal:["area","kind","q","entry"] };
function readRoute() {
  const [path, query] = location.hash.slice(1).replace(/^\//, "").split("?");
  const [slug, id] = path.split("/");
  const name = Object.keys(OAK_ROUTES).find(key => OAK_ROUTES[key] === slug);
  const home = { name:"plan" };
  const oak = window.OAK;
  if (!name) return home;
  if (name === "plant") {
    const record = Object.hasOwn(oak.PLANT_BY_ID, id) && oak.PLANT_BY_ID[id];
    return record ? {name, plantId:id, zoneKey:record.zoneKey} : home;
  }
  if (name === "bed") {
    if (!Object.hasOwn(oak.ZONES, id) || id === "frontHedge") return home;
    return oak.ZONES[id].environment === "indoor" ? {name:"houseplan"} : {name, zoneKey:id};
  }
  if (name === "calendar") return {name, month:/^([1-9]|1[0-2])$/.test(id) ? Number(id)-1 : new Date().getMonth()};
  const params = new URLSearchParams(query);
  const route = { name };
  for (const key of OAK_FILTERS[name] || []) if (params.get(key)) route[key] = params.get(key);
  return route;
}
function routeHash(route) {
  let hash = "#/" + OAK_ROUTES[route.name];
  if (route.name === "plant") return hash + "/" + route.plantId;
  if (route.name === "bed") return hash + "/" + route.zoneKey;
  if (route.name === "calendar") return hash + "/" + (route.month + 1);
  const params = new URLSearchParams();
  for (const key of OAK_FILTERS[route.name] || []) if (route[key]) params.set(key, route[key]);
  return params.size ? hash + "?" + params : hash;
}

function App() {
  const [palette, setPalette] = React.useState(window.loadPalette);
  const [view, setView] = React.useState(readRoute);
  const [calendarMonth, setCalendarMonth] = React.useState(view.month ?? new Date().getMonth());
  const [lightbox, setLightbox] = React.useState(null);
  const [origin, setOrigin] = React.useState(() => history.state?.oakOrigin || {});
  const main = React.useRef(null);
  const restore = React.useRef(null);
  const pendingSearch = React.useRef(false);
  const photos = React.useRef(new Map());
  const zones = window.OAK.ZONES;
  const dark = palette === "night";
  const currentPlant = window.OAK.PLANT_BY_ID[view.plantId]?.plant;
  const inPlant = view.name === "plant";
  const plan = Object.hasOwn(notebookAreas, view.name);
  const { calendarPlantReturn, wateringPlantReturn, journalPlantReturn, housePlantReturn, indexPlantReturn } = origin;
  const plantSource = calendarPlantReturn ? "calendar" : wateringPlantReturn ? "watering"
    : journalPlantReturn ? "journal" : indexPlantReturn ? "plants"
    : housePlantReturn || zones[view.zoneKey]?.environment === "indoor" ? "houseplan" : "bed";
  const section = inPlant ? plantSource : view.name;
  const activeTab = section === "bed" || Object.hasOwn(notebookAreas, section) ? "plan" : section;
  const focusable = "button, a[href], input, select, [role=button], [role=tab], summary";

  // Save coordinates and the focused control on the page being left.
  function remember() {
    const controls = Array.from(main.current.querySelectorAll(focusable));
    const focus = controls.indexOf(document.activeElement);
    history.replaceState({ ...history.state, top:window.scrollY, focus }, "");
  }
  function navigate(next, from = {}) {
    if (next.name === "calendar") next = {month:calendarMonth, ...next};
    if (next.name === "plant") next = {...next, zoneKey:window.OAK.PLANT_BY_ID[next.plantId].zoneKey};
    const hash = routeHash(next);
    if (hash !== routeHash(view)) {
      remember();
      history.pushState({oakOrigin:from}, "", hash);
      setOrigin(from);
    }
    if (next.name === "calendar") setCalendarMonth(next.month);
    restore.current = { top:0 };
    setView({...next});
  }
  // Filtering and month changes edit this page, without a Back stop per keystroke.
  function refine(fields) {
    const next = {...view, ...fields};
    history.replaceState(history.state, "", routeHash(next));
    if (next.name === "calendar") setCalendarMonth(next.month);
    setView(next);
  }
  function openPhoto(photo) {
    const key = String(Date.now());
    photos.current.set(key, photo);
    if (photos.current.size > 20) photos.current.delete(photos.current.keys().next().value);
    remember();
    history.pushState({...history.state, oakPhoto:key}, "");
    setLightbox(photo);
  }
  React.useEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    if (history.state?.oakPhoto) history.replaceState({...history.state, oakPhoto:null}, "");
    const onPop = event => {
      const state = event.state || {};
      const next = readRoute();
      setLightbox(photos.current.get(state.oakPhoto) || null);
      setOrigin(state.oakOrigin || {});
      if (next.name === "calendar") setCalendarMonth(next.month);
      setView(current => {
        if (routeHash(current) === routeHash(next)) return current;
        restore.current = state;
        return next;
      });
    };
    window.addEventListener("popstate", onPop);
    return () => { window.removeEventListener("popstate", onPop); history.scrollRestoration = previous; };
  }, []);
  React.useLayoutEffect(() => {
    const heading = main.current.querySelector("h1");
    document.title = (heading?.textContent || zones[view.zoneKey]?.title || "Garden notebook") + " · Oak Lodge";
    if (!restore.current) return;
    const { top, focus } = restore.current;
    restore.current = null;
    const target = pendingSearch.current ? document.getElementById("plant-search")
      : main.current.querySelectorAll(focusable)[focus];
    pendingSearch.current = false;
    (target || main.current).focus({preventScroll:true});
    window.scrollTo({top:top || 0, behavior:"instant"});
  }, [view]);

  React.useEffect(() => {
    function shortcut(event) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || lightbox ||
          event.target.matches("input,textarea,select,[contenteditable]")) return;
      event.preventDefault();
      if (view.name === "plants") {
        document.getElementById("plant-search").focus();
      } else {
        pendingSearch.current = true;
        navigate({name:"plants"});
      }
    }
    document.addEventListener("keydown",shortcut);
    return () => document.removeEventListener("keydown",shortcut);
  });

  const openZone = zoneKey => {
    if (zones[zoneKey]?.environment === "indoor") navigate({name:"houseplan"});
    else navigate({ name:"bed", zoneKey }, { fromBed:view.name === "bed", fromPlan:plan });
  };
  function openPlant({ zoneKey = view.zoneKey, plantIndex, plantId, plantName, fromHousePlan }) {
    const group = window.OAK.PLANTS[zones[zoneKey]?.plantKey] || [];
    const id = plantId || group[plantIndex]?.id || group.find(p => p.name === plantName)?.id;
    if (!window.OAK.PLANT_BY_ID[id]) return;
    navigate({name:"plant", plantId:id}, {
      fromBed:view.name === "bed", calendarPlantReturn:view.name === "calendar",
      wateringPlantReturn:view.name === "watering", journalPlantReturn:view.name === "journal",
      housePlantReturn:!!fromHousePlan, indexPlantReturn:view.name === "plants"
    });
  }
  function closePlant() {
    if (origin.fromBed || calendarPlantReturn || wateringPlantReturn || journalPlantReturn || housePlantReturn || indexPlantReturn) {
      history.back();
    } else if (plantSource === "houseplan") navigate({name:"houseplan"});
    else openZone(view.zoneKey);
  }
  const sourceLabel = {calendar:"seasonal calendar", watering:"watering guide", houseplan:"house plants", journal:"garden journal", plants:"plant index", bed:zones[view.zoneKey]?.title};
  const group = window.OAK.PLANTS[zones[view.zoneKey]?.plantKey] || [];
  const offset = group.indexOf(currentPlant);
  return (
    <div className="app-root" data-palette={palette}>
      <div id="app-content">
        <button className="skip-main" onClick={() => main.current.focus()}>Skip to content</button>
        <NotebookHeader planName={plan ? view.name : view.zoneKey ? areaForZone(view.zoneKey) : "plan"} section={activeTab} palette={palette} setPalette={setPalette} navigate={navigate}/>
        <main ref={main} tabIndex={-1} className={"paper-main" + (plan ? " plan-main" : "")}>
          <div className="sheet sheet-page">
            {plan && <PlanHeader active={view.name} navigate={navigate}/>}
            {view.name === "plan" && <GardenPlan onOpenZone={openZone} dark={dark}/>}
            {view.name === "frontplan" && <FrontGardenPlan onOpenZone={openZone} dark={dark}/>}
            {view.name === "houseplan" && <HousePlan onOpenPlant={openPlant} dark={dark}/>}
            {plan && <NotebookLinks navigate={navigate}/>}
            {view.name === "plants" && <PlantIndex view={view} onChange={refine} onOpenPlant={openPlant} onOpenZone={openZone}/>}
            {view.name === "journal" && <GardenJournal view={view} onChange={refine} onOpenPlant={openPlant} onOpenZone={openZone} onOpenLightbox={openPhoto}/>}
            {view.name === "calendar" && <SeasonalCalendar activeIndex={calendarMonth} onMonthChange={month => refine({month})} onOpenPlant={openPlant}/>}
            {view.name === "watering" && <WateringGuide onOpenPlant={openPlant}/>}
            {view.name === "bed" && <BedDetail key={view.zoneKey} zoneKey={view.zoneKey} dark={dark}
              onBack={() => origin.fromPlan ? history.back() : navigate({name:areaForZone(view.zoneKey)})}
              onOpenZone={openZone} onOpenPlant={openPlant} onOpenLightbox={openPhoto}/>}
            {currentPlant?.profile && <PlantProfile key={currentPlant.id} plant={currentPlant}
              zoneTitle={zones[view.zoneKey].title} plantKey={zones[view.zoneKey].plantKey}
              backLabel={sourceLabel[plantSource]} onBack={closePlant} onOpenLightbox={openPhoto}
              onLocation={plantSource === "bed" || plantSource === "houseplan" ? null : () => openZone(view.zoneKey)}/>}
          </div>
        </main>
      </div>
      {currentPlant && !currentPlant.profile && <PlantCard plant={currentPlant} zoneTitle={zones[view.zoneKey].title}
        plantKey={zones[view.zoneKey].plantKey} onClose={closePlant}
        onPrev={offset > 0 ? () => navigate({name:"plant",plantId:group[offset-1].id}, origin) : null}
        onNext={offset < group.length-1 ? () => navigate({name:"plant",plantId:group[offset+1].id}, origin) : null}/>}
      {lightbox && <PhotoLightbox photo={lightbox} onClose={() => history.back()}/>}
    </div>
  );
}
ReactDOM.createRoot(document.getElementById("root")).render(<App/>);
