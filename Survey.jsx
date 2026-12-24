// Artwork and hit areas share the exact same surveyed shape. The hatch denotes
// planted ground, not the number or position of individual plants.
function SurveyHatch() {
  return <defs>
    <pattern id="foliage" patternUnits="userSpaceOnUse" width="54" height="46" patternTransform="rotate(-7)">
      <g stroke="var(--ink)" strokeOpacity=".32" strokeWidth=".75" fill="var(--green)" fillOpacity=".42">
        <path d="M17 26Q4 23 5 13Q16 14 17 26ZM17 23Q9 12 17 4Q23 14 17 23ZM19 25Q19 14 29 13Q27 23 19 25ZM15 27Q6 23 3 30Q9 36 15 27ZM20 27Q29 22 32 29Q25 34 20 27Z"/>
        <path d="M39 14q-9 0-9-9 8 0 9 9Zm1-1q0-10 10-10-2 10-10 10Zm-4 24q2-10 12-11-2 9-12 11Zm0 1q9-4 15 3-8 4-15-3Z"/>
        <path d="M12 40Q17 36 17 21M40 21l-1-9M31 45l9-12" fill="none"/>
      </g>
      <g fill="var(--paper)" fillOpacity=".65"><circle cx="4" cy="6" r="2.3"/><circle cx="4" cy="38" r="1.5"/><circle cx="33" cy="19" r="1.8"/><circle cx="50" cy="19" r="2.2"/><circle cx="24" cy="37" r="2.6"/></g>
    </pattern>
    <radialGradient id="wash" cx=".42" cy=".46" r=".65">
      <stop stopColor="var(--paper)" stopOpacity=".4"/><stop offset=".75" stopColor="var(--paper)" stopOpacity="0"/>
      <stop offset="1" stopColor="var(--ink)" stopOpacity=".12"/>
    </radialGradient>
  </defs>;
}
function SurveyZone({ id, hover, setHover, onOpenZone }) {
  const z = window.OAK.ZONES[id];
  const {kind, x, y, w, h, points, cx, cy, r} = z.shape;
  const shape = kind === "rect" ? <rect x={x} y={y} width={w} height={h} rx="3"/>
    : kind === "circle" ? <circle cx={cx} cy={cy} r={r}/> : <polygon points={points}/>;
  const selected = id === hover;
  const material = {steps:"hatch-paving", patio:"hatch-deck", lounge:"hatch-slab", stone:"hatch-gravel", frontStone:"hatch-slab", frontPots:"hatch-gravel"}[id];
  const interactive = id !== "frontHedge";
  const controls = interactive ? {
    role:"button", tabIndex:0, "aria-label":"Open " + z.title,
    onMouseEnter:() => setHover(id), onMouseLeave:() => setHover(null),
    onFocus:() => setHover(id), onBlur:() => setHover(null),
    onClick:() => onOpenZone(id),
    onKeyDown:e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpenZone(id); } }
  } : {};
  return <g className={"zone" + (selected ? " is-active" : "")} data-zone={id} {...controls}>
    <g filter="url(#rough)">
      {React.cloneElement(shape, {fill:z.color, fillOpacity:material ? .35 : .63})}
      {!z.isPot && React.cloneElement(shape, {fill:"url(#"+(material || "foliage")+")", fillOpacity:material ? .55 : .84})}
      {React.cloneElement(shape, {fill:"url(#wash)", stroke:"var(--ink)", strokeOpacity:.82, strokeWidth:1.25})}
    </g>
    {React.cloneElement(shape, {fill:selected ? "var(--paper)" : "transparent", fillOpacity:.34, stroke:selected ? "var(--stamp)" : "none", strokeWidth:3})}
  </g>;
}

function CompassRose({x,y}) {
  return <g transform={"translate("+x+" "+y+")"} stroke="var(--pencil)" strokeWidth="1" fill="none" aria-hidden="true">
    <circle r="22"/><circle r="18" strokeDasharray="1 4"/>
    <path d="M-28 0H28M0 27V-30M-15 15L15-15M-15-15L15 15"/>
    <path d="M0-30L6 0 0 23-6 0Z" fill="var(--paper)"/>
    <path d="M0-30V0H-6ZM0 23V0H6Z" fill="var(--green)"/>
    <text y="-36" fill="var(--ink)" stroke="none" textAnchor="middle" fontFamily="var(--display)" fontSize="14">N</text>
  </g>;
}

// Keep the reader's place on each measured drawing during a profile visit.
const surveyPositions = new Map();
function SurveyPage({ front = false, keys, hover, setHover, onOpenZone, children }) {
  const oak = window.OAK;
  const saved = surveyPositions.get(front);
  const [zoom, setZoom] = React.useState(saved?.zoom || 1);
  const [dimensions, setDimensions] = React.useState(!!saved?.dimensions);
  const pane = React.useRef(null);
  const nextCentre = React.useRef(null);
  React.useLayoutEffect(() => {
    const el = pane.current;
    if (saved) {
      const frame = requestAnimationFrame(() => el.scrollTo(saved.left, saved.top));
      return () => cancelAnimationFrame(frame);
    }
  }, []);
  React.useLayoutEffect(() => {
    const el = pane.current;
    let frame;
    if (nextCentre.current) {
      const { x, y } = nextCentre.current;
      frame = requestAnimationFrame(() => {
        el.scrollLeft = x * el.scrollWidth - el.clientWidth / 2;
        el.scrollTop = y * el.scrollHeight - el.clientHeight / 2;
      });
      nextCentre.current = null;
    }
    return () => {
      cancelAnimationFrame(frame);
      surveyPositions.set(front, {zoom, dimensions, left:el.scrollLeft, top:el.scrollTop});
    };
  }, [zoom, dimensions, front]);
  function scale(next) {
    if (zoom === next) return;
    const el = pane.current;
    nextCentre.current = {
      x:(el.scrollLeft + el.clientWidth / 2) / el.scrollWidth,
      y:(el.scrollTop + el.clientHeight / 2) / el.scrollHeight
    };
    setZoom(next);
  }
  return <div className="survey-page fade-in">
    <div className="survey-map">
      <div className="map-tools">
        <button className="measure-toggle" aria-pressed={dimensions} onClick={() => setDimensions(!dimensions)}>
          <OakIcon name="ruler"/> Measurements
        </button>
        <div className="zoom-buttons">
          <button aria-label="Zoom out" disabled={zoom === 1} onClick={() => scale(zoom-.5)}><OakIcon name="minus"/></button>
          <button aria-label="Fit whole plan" title="Fit whole plan" onClick={() => scale(1)}><span aria-live="polite">{Math.round(zoom * 100)}%</span></button>
          <button aria-label="Zoom in" disabled={zoom === 3} onClick={() => scale(zoom+.5)}><OakIcon name="plus"/></button>
        </div>
      </div>
      <div ref={pane} className={"survey-pane" + (dimensions ? " measuring" : "") + (zoom > 1 ? " enlarged" : "")}
        role="region" aria-label="Interactive plan" tabIndex={zoom > 1 ? 0 : -1}>
        <div style={{width:zoom * 100 + "%"}}>{children}</div>
      </div>
      <div className="map-foot">
        <span className="t-hand">{zoom > 1 ? "Scroll to explore the enlarged plan" : "Choose a place to see its plants and photos"}</span>
        <span className="t-stamp">{front ? "Front survey · July 2026" : "Measured plan · 15m house edge"}</span>
      </div>
    </div>
    <section className="area-index" aria-label="Places on this plan">
      <header><h2 className="t-display">Places</h2><span className="t-stamp">{dimensions ? "Dimensions" : "Records"}</span></header>
      <div className="area-rows">
        {keys.map(k => {
          const z = oak.ZONES[k];
          const nested = oak.NESTED_ZONE_MAPS[k] || [];
          const groups = new Set([k, ...nested.map(item => item.zoneKey).filter(Boolean)]);
          const count = [...groups].reduce((n,key) => n + (oak.PLANTS[oak.ZONES[key].plantKey]?.length || 0),0);
          const photo = bedAlbums(k)[0]?.photos[0];
          return <button key={k} data-area={k} className={"legend-item" + (hover === k ? " is-active" : "")}
            onClick={() => onOpenZone(k)} onMouseEnter={() => setHover(k)} onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(k)} onBlur={() => setHover(null)}>
            <span className="area-thumb"><NotebookThumb src={photo?.src}/></span>
            <span className="area-title">{z.title.replace("Front · ","")}
              {dimensions && <small>{z.dims}</small>}
            </span>
            {!dimensions && <span className="area-count">{count}<span className="sr-only"> records including any nested pots</span></span>}
            <OakIcon name="right" size={16}/>
          </button>;
        })}
      </div>
      <p className="t-mono">{front ? "Window positions are approximate." : "Counts include pots and baskets."}</p>
    </section>
  </div>;
}
