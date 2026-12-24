// Oak Lodge Garden — BedDetail.jsx
// One bed: description, hand-drawn plant map, plant list, photo gallery.

const { useState: useState_BD, useMemo: useMemo_BD, useEffect: useEffect_BD } = React;

// Album choices survive a plant visit in this tab. The dated entries describe
// the update in which a photo was filed, not necessarily when it was taken.
const bedAlbumChoices = new Map();

const archiveNotes = {
  bed2: "Raspberry Profusion in its original Back Bed 2 pocket. The Abelia now occupies the blue stair pot and Echinacea Mooodz Glory has taken its border position.",
  bed4: "The bed before the June 2026 replanting, then known as Bed 3.",
  stone: "The Stone Bed before the rotten-crowned lavender was removed and the new alpine, succulent, grass and Hydrangea planting went in.",
  frontBed2: "Begonia Cocktail 'Gin' before it was removed and replaced by Polemonium 'Golden Feathers'.",
  littlepot2: "Little Pot 2 before its Pelargonium and Petunia were removed and the established Coreopsis moved into the pot.",
  wallpot2: "The blue pot's earlier Echinacea and Coreopsis plantings. Coreopsis moved into Little Pot 2 in August. Echinacea moved into Back Bed 2 in the November update, swapping directly with Raspberry Profusion.",
  frontBed3: "The wall bed before the fern was removed and the dogwood, Red Hot Poker and Leucothoe were planted.",
  frontBed4: "The corner bed before it was cleared and replanted with two climbing roses, followed by later changes to the planting.",
};

function bedAlbums(zoneKey) {
  const monthNumber = (key) => {
    const [month, year] = key.split("-");
    return Number(year) * 12 + window.OAK.MONTHS_SHORT.findIndex(name => name.toLowerCase() === month.slice(0, 3));
  };
  const albums = [];
  const archived = new Map();
  const byMonth = window.OAK.PHOTOS_BY_MONTH;
  for (const key of Object.keys(byMonth).sort((a, b) => monthNumber(b) - monthNumber(a))) {
    const entry = byMonth[key];
    if (entry[zoneKey]?.length) {
      albums.push({ key, label: entry.label, photos: entry[zoneKey] });
    }
    // Some later updates carry older archive photos forward. Show each once,
    // keeping the full caption and using a period specific to the change.
    const period = ({
      "bed4/june-2026": "Before the June 2026 replanting",
      "stone/jul-2026": "Before the late-July 2026 replant",
      "frontBed2/jul-2026": "Before the late-July 2026 change",
      "frontBed2/aug-2026": "Before the late-July 2026 change",
      "frontBed3/jul-2026": "Before the July 2026 update",
      "frontBed4/jul-2026": "Before the July replanting",
      "frontBed4/aug-2026": "Archived in August 2026",
      "frontBed5/aug-2026": "Archived in August 2026",
      "littlepot2/aug-2026": "Before the 2 August 2026 change",
      "wallpot2/aug-2026": "Before the August 2026 change",
      "littlepot1/sep-2026": "Before the September 2026 change",
      "wallpot1/sep-2026": "Before the September 2026 change",
      "bed2/nov-2026": "Before the swap reported in November 2026",
      "wallpot2/nov-2026": "Before the swap reported in November 2026",
    })[zoneKey + "/" + key] || `Archived in ${entry.label}`;
    for (const photo of entry[zoneKey + "Archive"] || []) {
      archived.set(photo.src, { ...photo, album: period });
    }
  }
  if (archived.size) albums.push({ key: "archive", label: "As it was", note: archiveNotes[zoneKey], photos: [...archived.values()] });
  return availableAlbums(albums);
}

function BedPhotos({ albums, selected, onSelect, onOpenLightbox }) {
  const archive = selected.key === "archive";
  const { label, photos } = selected;
  return (
    <section className="bed-photos" aria-labelledby="bed-photos">
      <h2 id="bed-photos" className="t-display" tabIndex="-1">Photographs</h2>
      {albums.length > 1 && (
        <div className="bed-months" role="group" aria-label="Photo albums, newest first">
          {albums.map(album => (
            <button key={album.key} aria-pressed={selected === album} onClick={() => onSelect(album.key)}>
              {album.label.replace(/ update$/, "")} <small>({album.photos.length})</small>
            </button>
          ))}
        </div>
      )}
      <h3 className="t-stamp" aria-live="polite" aria-atomic="true">
        {archive ? label : `Filed in ${label}`} · {photos.length} {photos.length === 1 ? "photograph" : "photographs"}
      </h3>
      {selected.note && <p>{selected.note}</p>}
      <div className="photo-scatter">
        {photos.map((ph) => (
          <figure key={ph.src} className={"polaroid" + (archive ? " polaroid--archive" : "")}>
            <span className="tape" aria-hidden="true" />
            <div className="frame">
              <PhotoOrFallback src={ph.src} caption={ph.caption}
                onClick={() => onOpenLightbox({ ...ph, gallery: photos, album: label })} />
            </div>
            <figcaption className="caption">
              {archive && <span className="t-mono">{ph.album}</span>}
              {ph.caption}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function BedDetail({ zoneKey, onBack, onOpenZone, onOpenPlant, onOpenLightbox }) {
  const Z = window.OAK.ZONES[zoneKey];
  const plants = Z.plantKey ? window.OAK.PLANTS[Z.plantKey] : [];
  const albums = useMemo_BD(() => bedAlbums(zoneKey), [zoneKey]);
  const latest = albums[0];
  const cover = latest?.photos[0];
  const photoCount = useMemo_BD(() => new Set(albums.flatMap(album => album.photos.map(ph => ph.src))).size, [albums]);
  const [albumKey, setAlbumKey] = useState_BD(() => bedAlbumChoices.get(zoneKey));
  const [enlarged, setEnlarged] = useState_BD(false);
  const map = window.OAK.BED_PLANT_MAPS[zoneKey] || [];
  const nestedZones = window.OAK.NESTED_ZONE_MAPS?.[zoneKey] || [];
  const irrigationMap = (window.OAK.IRRIGATION_MAPS || window.OAK.FRONT_IRRIGATION_MAPS)?.[zoneKey] || null;
  const hasIrrigationMap = !!irrigationMap;
  // Pots can be shown either as a normal child marker or as an irrigation-map
  // extra. Present both consistently in a named, clickable companion list.
  const linkedContainers = [...nestedZones, ...(irrigationMap?.extras || [])]
    .filter((marker) => marker.zoneKey)
    .filter((marker, index, markers) => markers.findIndex((candidate) => candidate.zoneKey === marker.zoneKey) === index);
  const hasMapContent = plants.length > 0 || map.length > 0 || linkedContainers.length > 0;
  const isBasketCollection = zoneKey === "baskets";
  const [hoverPlant, setHoverPlant] = useState_BD(null);
  const explicitMapNumbering = map.some((marker) => marker.mapNo !== undefined);

  // Where another canopy covers a pin centre, offer both choices without
  // moving either marker or manufacturing a more exact planting position.
  const overlaps = new Set();
  map.forEach((marker, index) => {
    if (marker.pending) return;
    for (const later of map.slice(index + 1)) {
      if (later.pending) continue;
      if (Math.hypot(marker.x - later.x, marker.y - later.y) < markerRadius(later, irrigationMap)) {
        overlaps.add(marker);
        overlaps.add(later);
      }
    }
  });

  const mapMarkersForPlant = (plant) => map.filter((marker) =>
    marker.plantId ? marker.plantId === plant.id : marker.name === plant.name
  );
  const orderedPlants = plants
    .map((plant, index) => {
      const markers = mapMarkersForPlant(plant);
      const numericMapNos = markers.map((marker) => marker.mapNo).filter((value) => typeof value === "number");
      return { plant, index, markers, firstMapNo: numericMapNos.length ? Math.min(...numericMapNos) : Number.POSITIVE_INFINITY };
    })
    .sort((a, b) => explicitMapNumbering ? (a.firstMapNo - b.firstMapNo || a.index - b.index) : a.index - b.index);
  const plantGroups = orderedPlants.reduce((groups, entry) => {
    const { plant } = entry;
    const label = plant.group || "";
    let group = groups.find((entry) => entry.label === label);
    if (!group) {
      group = { label, items: [] };
      groups.push(group);
    }
    group.items.push(entry);
    return groups;
  }, []);

  const pinlessBasket = isBasketCollection || zoneKey === "basket3";
  const selected = albums.find(album => album.key === albumKey) || latest;
  const unplaced = pinlessBasket ? 0 : orderedPlants.filter(({ markers }) => !markers.length).length;
  const jump = (id) => {
    const heading = document.getElementById(id);
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start" });
  };

  return (
    <div className="bed-detail fade-in">
      <div className="bed-back-row">
        <button className="inkbtn" onClick={onBack}>
          <span className="arr" aria-hidden="true">←</span>
          <span>back to the garden</span>
        </button>
        <span className="t-stamp">{zoneKey.startsWith("front") ? "Front" : "Back"} garden · b. h.</span>
      </div>

      <header className="bed-head">
        <div className="bed-head-text">
          <div className="t-stamp">{Z.badge}</div>
          <h1 className="t-display" id="bed-title" tabIndex="-1">{Z.title}</h1>
          <div className="bed-where t-hand">{Z.where} · {Z.dims}</div>
          <p className="bed-desc">{Z.desc}</p>
        </div>
        {latest && (
          <figure className="bed-cover polaroid">
            <span className="tape" aria-hidden="true" />
            <div className="frame">
              <PhotoOrFallback src={cover.src} caption={cover.caption}
                onClick={() => onOpenLightbox({ ...cover, gallery: latest.photos, album: latest.label })} />
            </div>
            <figcaption className="caption">{latest.label}</figcaption>
          </figure>
        )}
      </header>

      <div className="bed-jumps" role="group" aria-label="Jump to a section">
        {hasMapContent && <button onClick={() => jump("bed-map")}>Map</button>}
        {linkedContainers.length > 0 && (
          <button onClick={() => jump("bed-containers")}>
            {linkedContainers.length} {linkedContainers.length === 1 ? "container" : "containers"}
          </button>
        )}
        {plants.length > 0 && (
          <button onClick={() => jump("bed-plants")}>
            {plants.length} {plants.length === 1 ? "plant record" : "plant records"}
          </button>
        )}
        {latest && <button onClick={() => jump("bed-photos")}>{photoCount} {photoCount === 1 ? "photo" : "photos"}</button>}
      </div>

      {hasMapContent && <div className="bed-grid">
        <section className="bed-map-col" aria-labelledby="bed-map">
          <div className="bed-map-toolbar">
            <h2 id="bed-map" className="t-stamp" tabIndex="-1">
              {hasIrrigationMap ? "Plant & watering map" : pinlessBasket ? "Basket layout" : plants.length ? "Plant map" : "Area map"}
            </h2>
            <button className="bed-zoom t-mono" onClick={() => setEnlarged(!enlarged)} aria-controls="bed-map-scroll">
              {enlarged ? "− Fit map" : "+ Enlarge"}
            </button>
          </div>
          <div className="bed-map-frame">
            <div className="bed-map-scroll" id="bed-map-scroll" data-enlarged={enlarged} tabIndex={enlarged ? 0 : undefined}
              role="group" aria-label={enlarged ? "Enlarged map. Scroll to explore." : "Top-down map"}>
              <PlantMap
                map={map}
                zone={Z}
                hoverPlant={hoverPlant}
                setHoverPlant={setHoverPlant}
                onOpenZone={onOpenZone}
                onOpenPlant={onOpenPlant}
                nestedZones={nestedZones}
              />
            </div>
            {hasIrrigationMap && <IrrigationLegend />}
            {overlaps.size > 0 && (
              <div className="bed-overlap">
                <span className="t-stamp">Overlapping markers</span>
                {[...overlaps].map(marker => (
                  <button key={marker.mapNo ?? marker.name}
                    onFocus={() => setHoverPlant(marker.name)} onBlur={() => setHoverPlant(null)}
                    onMouseEnter={() => setHoverPlant(marker.name)} onMouseLeave={() => setHoverPlant(null)}
                    onClick={() => onOpenPlant({ zoneKey, plantId: marker.plantId, plantName: marker.name })}>
                    {marker.mapNo ?? plants.findIndex(p => p.name === marker.name) + 1} · {marker.name} →
                  </button>
                ))}
              </div>
            )}
            <p className="bed-map-hint t-hand">
              {hoverPlant || (pinlessBasket
                ? "Basket positions only. Choose a plant from the list."
                : enlarged ? "Scroll across the enlarged map to explore."
                : plants.length ? "Choose a marker or a plant in the list." : "Choose a container to see inside.")}
            </p>
          </div>
        </section>

        {(plants.length > 0 || linkedContainers.length > 0) && <div className="bed-plants-col">
          {linkedContainers.length > 0 && <div className="container-list-section">
            <h2 className="t-stamp" id="bed-containers" tabIndex="-1">
              Pots & containers · {linkedContainers.length}
            </h2>
            <ul className="container-list">
              {linkedContainers.map((container) => {
                const childZone = window.OAK.ZONES[container.zoneKey];
                return (
                  <li key={container.zoneKey}>
                    <button className="container-row" onClick={() => onOpenZone(container.zoneKey)}>
                      <span className="container-marker t-stamp">{container.marker}</span>
                      <span className="container-name-block">
                        <span className="t-display container-name">{container.name}</span>
                        <span className="t-mono container-meta">{childZone?.dims || "open container folio"}</span>
                      </span>
                      <span className="plant-arrow">→</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>}

          {plants.length > 0 && <>
          <h2 id="bed-plants" className="t-stamp" tabIndex="-1">
            {pinlessBasket
              ? isBasketCollection ? `2 baskets · ${plants.length} shared records` : `1 basket · ${plants.length} records`
              : explicitMapNumbering
              ? `${plants.length} plant records · ${map.length} mapped positions`
              : `Plants · ${plants.length} recorded`}
          </h2>
          {unplaced > 0 && (
            <p className="bed-unplaced">
              {unplaced} {unplaced === 1 ? "record has" : "records have"} a written position but no map marker.
            </p>
          )}
          <ul className="plant-list">
            {plantGroups.map((group) => (
              <React.Fragment key={group.label || "plants"}>
                {group.label && (
                  <li className="plant-group-label">
                    <span className="t-stamp">{group.label}</span>
                  </li>
                )}
                {group.items.map(({ plant: p, index: i, markers }) => {
                  const isHover = hoverPlant === p.name;
                  const mapLabels = markers.map((marker) => marker.mapNo).filter((value) => value !== undefined);
                  const formattedMapLabels = mapLabels.map((value) => typeof value === "number" ? String(value).padStart(2, "0") : String(value));
                  const plantNumberLabel = pinlessBasket
                    ? null
                    : explicitMapNumbering
                    ? (formattedMapLabels.length
                      ? (formattedMapLabels.every((value) => /^\d+$/.test(value)) ? `№ ${formattedMapLabels.join(" & ")}` : formattedMapLabels.join(" & "))
                      : "No map marker")
                    : `№ ${String(i + 1).padStart(2, "0")}`;
                  const latestPhoto = plantPortrait(p);
                  return (
                    <li key={p.id}>
                      <button
                        className={"plant-row" + (isHover ? " is-hover" : "")}
                        onMouseEnter={() => setHoverPlant(p.name)}
                        onMouseLeave={() => setHoverPlant(null)}
                        onFocus={() => setHoverPlant(p.name)}
                        onBlur={() => setHoverPlant(null)}
                        onClick={() => onOpenPlant({ zoneKey, plantId: p.id })}
                      >
                        {latestPhoto && (
                          <img className="bed-plant-photo" alt="" src={window.OAK.thumbnailFor(latestPhoto)}
                            loading="lazy" decoding="async"
                            onError={event => {
                              const img = event.currentTarget;
                              const full = window.OAK.displayFor(latestPhoto);
                              if (img.getAttribute("src") !== full) img.src = full;
                              else img.hidden = true;
                            }} />
                        )}
                        <span className="plant-name-block">
                          <span className="t-display plant-name">
                            {plantNumberLabel && <span className="plant-title-no">{plantNumberLabel} · </span>}{p.name}
                          </span>
                          <span className="t-latin">{p.latin}</span>
                          <span className="plant-pos">{p.position}</span>
                        </span>
                        <span className="plant-arrow" aria-hidden="true">→</span>
                      </button>
                    </li>
                  );
                })}
              </React.Fragment>
            ))}
          </ul>
          </>}
        </div>}
      </div>}

      {selected && <BedPhotos
        albums={albums}
        selected={selected}
        onSelect={key => { bedAlbumChoices.set(zoneKey, key); setAlbumKey(key); }}
        onOpenLightbox={onOpenLightbox}
      />}

      <footer className="bed-back-row">
        <button className="inkbtn" onClick={onBack}>
          <span className="arr" aria-hidden="true">←</span>
          <span>back to the garden</span>
        </button>
        <button className="inkbtn" onClick={() => jump("bed-title")}>back to top ↑</button>
      </footer>
    </div>
  );
}

function IrrigationLegend() {
  return (
    <div className="irrigation-key t-mono" aria-label="Watering map key">
      <span className="irrigation-key-item"><i className="irrigation-key-line irrigation-key-main" />13mm pipe</span>
      <span className="irrigation-key-item"><i className="irrigation-key-line irrigation-key-dropper" />D · dropper</span>
      <span className="irrigation-key-item"><i className="irrigation-key-line irrigation-key-sprinkler" />S · sprinkler</span>
      <span className="irrigation-key-item"><i className="irrigation-key-line irrigation-key-none" />no connection</span>
    </div>
  );
}

function irrigationLeadPath(pipe, marker, radius, sequence) {
  const edge = radius + 0.8;
  const bend = sequence % 2 === 0 ? 2.4 : -2.4;

  const fromRight = (startX) => {
    const endX = marker.x + edge;
    const span = startX - endX;
    return `M${startX} ${marker.y} C${startX - span * 0.34} ${marker.y + bend} ${endX + span * 0.34} ${marker.y + bend} ${endX} ${marker.y}`;
  };

  const fromTop = (startY) => {
    const endY = marker.y - edge;
    const span = endY - startY;
    return `M${marker.x} ${startY} C${marker.x + bend} ${startY + span * 0.34} ${marker.x + bend} ${endY - span * 0.34} ${marker.x} ${endY}`;
  };

  const fromBottom = (startY) => {
    const endY = marker.y + edge;
    const span = startY - endY;
    return `M${marker.x} ${startY} C${marker.x + bend} ${startY - span * 0.34} ${marker.x + bend} ${endY + span * 0.34} ${marker.x} ${endY}`;
  };

  if (pipe.side === "right") {
    return fromRight(pipe.coordinate);
  }

  if (pipe.side === "top") {
    return fromTop(pipe.coordinate);
  }

  if (pipe.side === "bottom") {
    return fromBottom(pipe.coordinate);
  }

  return marker.x >= 56 ? fromRight(pipe.rightCoordinate) : fromTop(pipe.topCoordinate);
}

// ── Plant map (hand-drawn canopy circles + optional irrigation) ──────
function markerRadius(marker, irrigation) {
  return Math.min(marker.r * (irrigation?.circleScale || 1), 22);
}

function PlantMap({ map, zone, hoverPlant, setHoverPlant, onOpenZone, onOpenPlant, nestedZones = [] }) {
  const W = 100;
  const irrigation = (window.OAK.IRRIGATION_MAPS || window.OAK.FRONT_IRRIGATION_MAPS || {})[zone.id] || null;
  const H = irrigation?.mapHeight || 100;
  const plantRecords = zone.plantKey ? (window.OAK.PLANTS[zone.plantKey] || []) : [];
  const plantNumbers = new Map(plantRecords.map((plant, index) => [plant.name, index + 1]));
  const sharedApplications = irrigation?.sharedApplications || [];
  const extraMarkers = [...(irrigation?.extras || []), ...nestedZones];
  const sharedMapNos = new Set(sharedApplications.flatMap((shared) => shared.mapNos || []));
  const radiusFor = marker => markerRadius(marker, irrigation);
  const applicationBadgeRadius = irrigation?.applicationBadgeRadius || 3.1;
  const applicationBadgeFontSize = irrigation?.applicationBadgeFontSize || 2.6;
  const applicationFor = (marker) => irrigation?.applicationsByMapNo?.[marker.mapNo] || irrigation?.applicationsById?.[marker.plantId] || irrigation?.applications?.[marker.name] || null;
  const applicationStroke = (application) => application === "dropper" ? "var(--irrigation-dropper)" : "var(--irrigation-sprinkler)";

  return (
    <svg viewBox={`-6 -6 ${W + 12} ${H + 12}`} style={{ width: "100%", aspectRatio: `${W + 12} / ${H + 12}`, display: "block" }}>
      <defs>
        <filter id="pm-rough">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="11" result="t" />
          <feDisplacementMap in="SourceGraphic" in2="t" scale="2.5" />
        </filter>
        <filter id="pm-rough-soft">
          <feTurbulence type="fractalNoise" baseFrequency="0.12" numOctaves="2" seed="2" />
          <feDisplacementMap in="SourceGraphic" in2="SourceGraphic" scale="1" />
        </filter>
        <mask id="pm-clear-canopies" maskUnits="userSpaceOnUse" x="-6" y="-6" width={W + 12} height={H + 12}>
          <rect x="-6" y="-6" width={W + 12} height={H + 12} fill="white" />
          {map.map((marker, index) => (
            <circle key={`mask-plant-${index}`} cx={marker.x} cy={marker.y} r={radiusFor(marker) + 0.8} fill="black" />
          ))}
          {extraMarkers.map((marker, index) => (
            <circle key={`mask-extra-${index}`} cx={marker.x} cy={marker.y} r={radiusFor(marker) + 0.8} fill="black" />
          ))}
        </mask>
      </defs>

      <g filter="url(#pm-rough)">
        {irrigation?.bedOutlinePath ? (
          <path d={irrigation.bedOutlinePath} fill="none" stroke="var(--ink)" strokeOpacity="0.45" strokeWidth="0.6" strokeDasharray="3 2" />
        ) : (
          <rect x="-2" y="-2" width={W + 4} height={H + 4} fill="none" stroke="var(--ink)" strokeOpacity="0.45" strokeWidth="0.6" strokeDasharray="3 2" />
        )}
      </g>

      <g style={{ pointerEvents: "none" }}>
        <text x={W / 2} y={-2} textAnchor="middle" fontFamily="var(--type)" fontSize="3.2" fill="var(--ink)" opacity="0.5">N ↑</text>
      </g>

      {irrigation?.pipe && (
        <g style={{ pointerEvents: "none" }}>
          <path
            d={irrigation.pipe.path}
            fill="none"
            stroke="var(--irrigation-main)"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#pm-rough-soft)"
          />
          <text
            x={irrigation.pipe.labelXY[0]}
            y={irrigation.pipe.labelXY[1]}
            textAnchor="middle"
            fontFamily="var(--type)"
            fontSize="3"
            fill="var(--irrigation-main)"
          >13mm</text>
          <g mask="url(#pm-clear-canopies)">
            {map.map((marker, index) => {
              const application = applicationFor(marker);
              if (!application || application === "none" || sharedMapNos.has(marker.mapNo)) return null;
              return (
                <path
                  key={`lead-${marker.mapNo ?? index}-${marker.name}`}
                  d={irrigation.leadPathsByMapNo?.[marker.mapNo] || irrigationLeadPath(irrigation.pipe, marker, radiusFor(marker), index)}
                  fill="none"
                  stroke={applicationStroke(application)}
                  strokeWidth="0.58"
                  strokeDasharray={application === "sprinkler" ? "1.6 1.15" : undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            })}
            {extraMarkers.map((marker, index) => marker.application && marker.application !== "none" ? (
              <path
                key={`extra-lead-${marker.name}`}
                d={irrigationLeadPath(irrigation.pipe, marker, radiusFor(marker), map.length + index)}
                fill="none"
                stroke={applicationStroke(marker.application)}
                strokeWidth="0.58"
                strokeDasharray={marker.application === "sprinkler" ? "1.6 1.15" : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
                />
            ) : null)}
            {sharedApplications.map((shared, index) => (
              <path
                key={`shared-lead-${shared.id || (shared.mapNos || []).join("-") || index}`}
                d={irrigationLeadPath(irrigation.pipe, shared, applicationBadgeRadius, map.length + extraMarkers.length + index)}
                fill="none"
                stroke={applicationStroke(shared.application)}
                strokeWidth="0.58"
                strokeDasharray={shared.application === "sprinkler" ? "1.6 1.15" : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </g>
        </g>
      )}

      {extraMarkers.map((marker) => {
        const radius = radiusFor(marker);
        const isLinkedZone = !!marker.zoneKey && !!onOpenZone;
        const openLinkedZone = () => {
          if (isLinkedZone) onOpenZone(marker.zoneKey);
        };
        return (
          <g
            key={`${marker.zoneKey || "extra"}-${marker.name}`}
            role={isLinkedZone ? "button" : undefined}
            tabIndex={isLinkedZone ? "0" : undefined}
            aria-label={isLinkedZone ? `Open ${marker.name}` : undefined}
            onClick={openLinkedZone}
            onKeyDown={(event) => {
              if (isLinkedZone && (event.key === "Enter" || event.key === " ")) {
                event.preventDefault();
                openLinkedZone();
              }
            }}
            style={{ pointerEvents: isLinkedZone ? "auto" : "none", cursor: isLinkedZone ? "pointer" : "default" }}
          >
            <title>{marker.name}</title>
            <g filter="url(#pm-rough)">
              <circle cx={marker.x} cy={marker.y} r={radius} fill={`oklch(0.68 0.12 ${marker.hue})`} fillOpacity="0.58" stroke="var(--ink)" strokeOpacity="0.5" strokeWidth="0.55" strokeDasharray="2 1.4" />
            </g>
            <text x={marker.x} y={marker.y + 1.1} textAnchor="middle" fontFamily="var(--type)" fontSize="3.1" fill="var(--ink)">{marker.marker}</text>
            {marker.application && marker.application !== "none" && (
              <>
                <circle cx={marker.x + radius * 0.68} cy={marker.y + radius * 0.68} r={applicationBadgeRadius} fill="var(--paper)" stroke={applicationStroke(marker.application)} strokeWidth="0.7" />
                <text x={marker.x + radius * 0.68} y={marker.y + radius * 0.68 + applicationBadgeFontSize * 0.4} textAnchor="middle" fontFamily="var(--type)" fontSize={applicationBadgeFontSize} fill="var(--ink)">{marker.application === "dropper" ? "D" : "S"}</text>
              </>
            )}
          </g>
        );
      })}

      {map.map((m, i) => {
        const radius = radiusFor(m);
        const application = applicationFor(m);
        const plantNumber = m.mapNo ?? plantNumbers.get(m.name) ?? i + 1;
        const usesSharedApplication = sharedMapNos.has(m.mapNo);
        const isPending = m.pending === true;
        const openPlant = () => {
          if (!isPending) onOpenPlant({ zoneKey: zone.id, plantId: m.plantId, plantName: m.name });
        };
        return (
          <g
            key={m.name + i}
            className={"plant-pin" + (isPending ? " is-pending" : "")}
            role={isPending ? undefined : "button"}
            tabIndex={isPending ? undefined : "0"}
            aria-label={isPending ? `${m.name}; not yet interactive` : `Open plant ${plantNumber}, ${m.name}`}
            onClick={openPlant}
            onKeyDown={(event) => {
              if (!isPending && (event.key === "Enter" || event.key === " ")) {
                event.preventDefault();
                openPlant();
              }
            }}
            onMouseEnter={() => setHoverPlant(m.name)}
            onMouseLeave={() => setHoverPlant(null)}
            onFocus={() => setHoverPlant(m.name)}
            onBlur={() => setHoverPlant(null)}
          >
            <circle
              className="plant-pin-glow"
              cx={m.x}
              cy={m.y}
              r={radius + 1.8}
              fill={`oklch(0.7 0.15 ${m.hue})`}
              fillOpacity="0.18"
            />
            <g filter="url(#pm-rough)">
              <circle
                cx={m.x}
                cy={m.y}
                r={radius}
                fill={`oklch(${m.lightness || 0.66} ${m.chroma || 0.12} ${m.hue})`}
                fillOpacity={isPending ? "0.18" : hoverPlant === m.name ? "0.88" : "0.72"}
                stroke="var(--ink)"
                strokeOpacity="0.5"
                strokeWidth="0.5"
                strokeDasharray={isPending ? "2 1.5" : undefined}
              />
              <circle
                cx={m.x - radius * 0.3}
                cy={m.y - radius * 0.3}
                r={radius * 0.45}
                fill={`oklch(0.78 0.08 ${m.hue})`}
                fillOpacity="0.52"
              />
            </g>
            {application && !usesSharedApplication && (
              <g style={{ pointerEvents: "none" }}>
                <circle
                  cx={m.x + radius * 0.68}
                  cy={m.y + radius * 0.68}
                  r={applicationBadgeRadius}
                  fill="var(--paper)"
                  stroke={application === "none" ? "var(--pencil)" : applicationStroke(application)}
                  strokeWidth="0.7"
                />
                <text
                  x={m.x + radius * 0.68}
                  y={m.y + radius * 0.68 + applicationBadgeFontSize * 0.4}
                  textAnchor="middle"
                  fontFamily="var(--type)"
                  fontSize={applicationBadgeFontSize}
                  fill="var(--ink)"
                >{application === "dropper" ? "D" : application === "sprinkler" ? "S" : "–"}</text>
              </g>
            )}
          </g>
        );
      })}

      {sharedApplications.map((shared, index) => (
        <g key={`shared-application-${shared.id || (shared.mapNos || []).join("-") || index}`} style={{ pointerEvents: "none" }}>
          <circle
            cx={shared.x}
            cy={shared.y}
            r={applicationBadgeRadius}
            fill="var(--paper)"
            stroke={applicationStroke(shared.application)}
            strokeWidth="0.7"
          />
          <text
            x={shared.x}
            y={shared.y + applicationBadgeFontSize * 0.4}
            textAnchor="middle"
            fontFamily="var(--type)"
            fontSize={applicationBadgeFontSize}
            fill="var(--ink)"
          >{shared.application === "dropper" ? "D" : "S"}</text>
          {shared.label !== "" && (
            <text x={shared.x} y={shared.labelPosition === "above" ? shared.y - applicationBadgeRadius - 1.3 : shared.y + applicationBadgeRadius + 2.2} textAnchor="middle" fontFamily="var(--type)" fontSize="2.2" fill="var(--pencil)">{shared.label || (shared.mapNos || []).join(" + ")}</text>
          )}
        </g>
      ))}
      {map.filter(marker => marker.name === hoverPlant).map(marker => (
        <g key={marker.mapNo ?? marker.name} pointerEvents="none" aria-hidden="true">
          <circle cx={marker.x} cy={marker.y} r={radiusFor(marker) + .7}
            fill="none" stroke="var(--paper)" strokeWidth="2" />
          <circle cx={marker.x} cy={marker.y} r={radiusFor(marker) + .7}
            fill="none" stroke="var(--ink)" strokeWidth=".8" />
        </g>
      ))}
      {/* Labels sit above the canopies. Only the printed numbers are offset
          when two centres coincide. The source geometry stays unchanged. */}
      {map.map((marker, index) => {
        const neighbour = map.findIndex(other => other !== marker && Math.hypot(marker.x - other.x, marker.y - other.y) < 3.5);
        const offset = neighbour < 0 ? 0 : (index < neighbour ? -2.6 : 2.6);
        const clickableLabel = offset !== 0 && !marker.pending;
        return (
          <text key={index} x={marker.x + offset} y={marker.y + 1.2}
            textAnchor="middle" fontFamily="var(--ui)" fontSize="3.4" fontWeight="600" fill="var(--ink)"
            stroke="var(--paper)" strokeWidth=".4" paintOrder="stroke" aria-hidden="true"
            style={{ pointerEvents: clickableLabel ? "all" : "none", cursor: "pointer" }}
            onMouseEnter={clickableLabel ? () => setHoverPlant(marker.name) : undefined}
            onMouseLeave={clickableLabel ? () => setHoverPlant(null) : undefined}
            onClick={clickableLabel ? () => onOpenPlant({ zoneKey: zone.id, plantId: marker.plantId, plantName: marker.name }) : undefined}>
            {marker.mapNo ?? plantNumbers.get(marker.name) ?? index + 1}
          </text>
        );
      })}
    </svg>
  );
}

// Shared by bed albums, filtered journal collages and plant profiles. A single
// photograph without a gallery remains valid. AccessibleModal owns Escape,
// focus trapping and restoring focus to the thumbnail.
function PhotoLightbox({ photo, onClose }) {
  const closeRef = React.useRef(null);
  const swipe = React.useRef(null);
  const start = photo.gallery?.findIndex(item => item.src === photo.src) ?? -1;
  const gallery = start < 0 ? [photo] : photo.gallery;
  const [index, setIndex] = useState_BD(Math.max(0, start));
  const current = gallery[index];
  const count = gallery.length;
  const move = (step) => setIndex(i => (i + step + count) % count);

  const handleKey = event => {
    if (count < 2 || event.altKey || event.ctrlKey || event.metaKey) return;
    switch (event.key) {
      case "ArrowLeft": move(-1); break;
      case "ArrowRight": move(1); break;
      case "Home": setIndex(0); break;
      case "End": setIndex(count - 1); break;
      default: return;
    }
    event.preventDefault();
  };
  const endSwipe = event => {
    const start = swipe.current;
    swipe.current = null;
    if (!start || count < 2 || event.touches.length) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    if (Math.abs(dx) > 44 && Math.abs(dx) > 1.5 * Math.abs(dy)) move(dx < 0 ? 1 : -1);
  };

  return (
    <AccessibleModal className="lightbox oak-lightbox" panelClassName="lightbox-panel" onClose={onClose}
      ariaLabel="Garden photographs" initialFocusRef={closeRef} backgroundId="app-content" zIndex={1000}>
      <div className="album-viewer" onKeyDown={handleKey}>
        <div className="album-tools">
          <span className="t-mono">{current.album || photo.album || "Oak Lodge"}</span>
          <button ref={closeRef} onClick={onClose} aria-label="Close photograph">Close ×</button>
        </div>
        <div className="album-image"
          onTouchStart={event => { swipe.current = event.touches.length === 1 ? event.touches[0] : null; }}
          onTouchCancel={() => { swipe.current = null; }}
          onTouchEnd={endSwipe}>
          <PhotoOrFallback key={current.src} src={current.src} caption={current.caption} interactive={false} />
        </div>
        <div className="album-navigation">
          {count > 1 && <button onClick={() => move(-1)} aria-label="Previous photograph">←</button>}
          <div className="album-caption" aria-live="polite" aria-atomic="true">
            {count > 1 && <span className="t-mono">{index + 1} of {count}</span>}
            <span className="t-hand">{current.caption}</span>
          </div>
          {count > 1 && <button onClick={() => move(1)} aria-label="Next photograph">→</button>}
        </div>
      </div>
    </AccessibleModal>
  );
}
window.PhotoLightbox = PhotoLightbox;

// ── Photo or fallback ─────────────────────────────────────────────────
function PhotoOrFallback({ src, caption, onClick, interactive = true }) {
  const [errored, setErrored] = useState_BD(false);
  const full = window.OAK.displayFor(src);
  const thumbnail = window.OAK.thumbnailFor(src);
  const displaySrc = interactive ? thumbnail : full;
  const fallback = interactive ? full : thumbnail;
  const [resolvedSrc, setResolvedSrc] = useState_BD(displaySrc);

  useEffect_BD(() => {
    setErrored(false);
    setResolvedSrc(displaySrc);
  }, [displaySrc]);

  const handleError = () => {
    if (resolvedSrc !== fallback) {
      setResolvedSrc(fallback);
    } else {
      setErrored(true);
    }
  };
  const content = errored || !src ? (
    <div className="imgfallback" style={{ width: "100%", height: "100%" }}>
      <span>Photo unavailable · {caption || "Oak Lodge"}</span>
    </div>
  ) : (
    <img
      src={resolvedSrc}
      alt={caption}
      loading={interactive ? "lazy" : "eager"}
      decoding="async"
      fetchPriority={interactive ? "auto" : "high"}
      onError={handleError}
    />
  );
  if (!interactive || errored || !src) return content;
  return (
    <button className="photo-open-btn" onClick={onClick} aria-label={`Enlarge ${caption || "photo"}`}>
      {content}
    </button>
  );
}

window.BedDetail = BedDetail;
window.PhotoOrFallback = PhotoOrFallback;
