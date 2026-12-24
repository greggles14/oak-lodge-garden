// Oak Lodge Garden — GardenPlan.jsx
// The hero view: a hand-drawn top-down map of the whole garden.
// Wires every zone shape through an SVG roughen filter for ink-on-paper feel.



function GardenPlan({ onOpenZone, dark }) {
  const Z = window.OAK.ZONES;
  const [hover, setHover] = React.useState(null);
  // The main plan stays architectural. Pots are nested inside their parent
  // folios and remain clickable there.
  const order = [
    "patio", "lounge", "steps",
    "stone", "bed1", "bed2", "bed3", "bed4", "bed5", "pear",
  ];

  const RoughDefs = (
    <defs>
      {/* Roughen filter — wobble strokes & fills */}
      <filter id="rough" x="-2%" y="-2%" width="104%" height="104%">
        <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="2" seed="3" result="t" />
        <feDisplacementMap in="SourceGraphic" in2="t" scale="3.2" />
      </filter>
      <filter id="rough-soft" x="-2%" y="-2%" width="104%" height="104%">
        <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="7" result="t" />
        <feDisplacementMap in="SourceGraphic" in2="t" scale="1.8" />
      </filter>
      {/* Hatch patterns by zone type */}
      <pattern id="hatch-slab" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
        <rect width="6" height="6" fill="var(--paper)" />
        <line x1="0" y1="3" x2="6" y2="3" stroke="var(--ink)" strokeOpacity="0.25" strokeWidth="0.6" />
      </pattern>
      <pattern id="hatch-paving" width="14" height="14" patternUnits="userSpaceOnUse">
        <rect width="14" height="14" fill="var(--paper)" />
        <path d="M 0 7 L 14 7 M 7 0 L 7 14" stroke="var(--ink)" strokeOpacity="0.18" strokeWidth="0.6" />
      </pattern>
      <pattern id="hatch-deck" width="24" height="12" patternUnits="userSpaceOnUse">
        <rect width="24" height="12" fill="var(--paper)" />
        <path d="M 0 0 L 24 0 M 0 12 L 24 12 M 12 0 L 12 12" stroke="var(--ink)" strokeOpacity="0.15" strokeWidth="0.55" />
      </pattern>
      <pattern id="hatch-gravel" width="5" height="5" patternUnits="userSpaceOnUse">
        <rect width="5" height="5" fill="var(--paper)" />
        <circle cx="1" cy="1" r="0.5" fill="var(--ink)" fillOpacity="0.25" />
        <circle cx="3" cy="3.5" r="0.5" fill="var(--ink)" fillOpacity="0.25" />
      </pattern>
    </defs>
  );

  const DimH = ({ x1, x2, y, label, above = true }) => (
    <g filter="url(#rough-soft)" style={{ pointerEvents: "none" }}>
      <line x1={x1} y1={y} x2={x2} y2={y} stroke="var(--ink)" strokeOpacity="0.48" strokeWidth="0.8" />
      <line x1={x1} y1={y - 4} x2={x1} y2={y + 4} stroke="var(--ink)" strokeOpacity="0.48" strokeWidth="0.8" />
      <line x1={x2} y1={y - 4} x2={x2} y2={y + 4} stroke="var(--ink)" strokeOpacity="0.48" strokeWidth="0.8" />
      <rect x={(x1 + x2) / 2 - 18} y={y + (above ? -11 : 2)} width="36" height="10" fill="var(--paper)" fillOpacity="0.9" />
      <text x={(x1 + x2) / 2} y={y + (above ? -3 : 10)} textAnchor="middle" fontFamily="var(--type)" fontSize="9" fill="var(--ink)" opacity="0.72">{label}</text>
    </g>
  );

  const DimV = ({ x, y1, y2, label, left = false }) => (
    <g filter="url(#rough-soft)" style={{ pointerEvents: "none" }}>
      <line x1={x} y1={y1} x2={x} y2={y2} stroke="var(--ink)" strokeOpacity="0.48" strokeWidth="0.8" />
      <line x1={x - 4} y1={y1} x2={x + 4} y2={y1} stroke="var(--ink)" strokeOpacity="0.48" strokeWidth="0.8" />
      <line x1={x - 4} y1={y2} x2={x + 4} y2={y2} stroke="var(--ink)" strokeOpacity="0.48" strokeWidth="0.8" />
      <text x={x + (left ? -7 : 7)} y={(y1 + y2) / 2} textAnchor={left ? "end" : "start"} dominantBaseline="middle" fontFamily="var(--type)" fontSize="9" fill="var(--ink)" opacity="0.72">{label}</text>
    </g>
  );

  return (
    <SurveyPage keys={["bed1","bed2","bed3","bed4","bed5","stone","pear","steps","patio","lounge","bed23wallpot"]}
      hover={hover} setHover={setHover} onOpenZone={onOpenZone}>
      <svg
        viewBox="0 0 820 620"
        preserveAspectRatio="xMidYMid meet"
        role="group" aria-label="Back garden survey"
      >
        <SurveyHatch/>
        <CompassRose x={46} y={75}/>
        {RoughDefs}

        {/* House wash and measured back wall — the 15m survey baseline. */}
        <g filter="url(#rough-soft)" style={{ pointerEvents: "none" }}>
          <rect x="25" y="478" width="750" height="96" fill="var(--ink)" fillOpacity={dark ? 0.3 : 0.16} />
          <text x="62" y="548" fontFamily="var(--type)" fontSize="11" fill="var(--ink)" opacity="0.58" letterSpacing="7">
            T H E &nbsp; H O U S E
          </text>
        </g>
        <g filter="url(#rough)">
          <line x1="25" y1="478" x2="775" y2="478" stroke="var(--ink)" strokeOpacity="0.82" strokeWidth="2.2" />
          <line x1="226" y1="478" x2="266" y2="478" stroke="var(--accent)" strokeWidth="6" strokeOpacity="0.9" />
          <line x1="381" y1="478" x2="451" y2="478" stroke="var(--accent)" strokeWidth="6" strokeOpacity="0.9" />
        </g>
        <g style={{ pointerEvents: "none" }}>
          <text x="246" y="497" textAnchor="middle" fontFamily="var(--type)" fontSize="8" fill="var(--ink)" opacity="0.72">kitchen door</text>
          <text x="416" y="497" textAnchor="middle" fontFamily="var(--type)" fontSize="8" fill="var(--ink)" opacity="0.72">patio doors</text>
        </g>

        {/* Survey boundary. The gate is on the west fence, as measured in the source drawing. */}
        <g filter="url(#rough-soft)" style={{ pointerEvents: "none" }}>
          <path d="M 94 98 L 164 58 L 464 58 L 464 43 L 514 43 L 514 93 L 714 93 L 714 55 L 765 55 L 765 478"
            fill="none" stroke="var(--ink)" strokeOpacity="0.52" strokeWidth="1.6" strokeDasharray="7 4" />
          <path d="M 94 98 L 94 202 M 94 245 L 94 478"
            fill="none" stroke="var(--ink)" strokeOpacity="0.52" strokeWidth="1.6" strokeDasharray="7 4" />
          <text x="367" y="48" textAnchor="middle" fontFamily="var(--type)" fontSize="8.5" fill="var(--ink)" opacity="0.55" letterSpacing="3">
            B O U N D A R Y &nbsp; W A L L
          </text>
          <text x="78" y="156" textAnchor="middle" fontFamily="var(--hand)" fontSize="16" fill="var(--ink)" opacity="0.7" transform="rotate(-90,78,156)">west fence</text>
        </g>
        <g filter="url(#rough)" style={{ pointerEvents: "none" }}>
          <line x1="94" y1="245" x2="114" y2="212" stroke="var(--ink)" strokeOpacity="0.8" strokeWidth="1.4" />
          <text x="80" y="226" textAnchor="end" fontFamily="var(--hand)" fontSize="17" fill="var(--ink)" opacity="0.82">gate</text>
        </g>

        {/* Fixed walls from the measured survey, drawn beneath the clickable beds. */}
        <g filter="url(#rough-soft)" style={{ pointerEvents: "none" }}>
          <path d="M 94 313 L 194 313 L 194 333 L 334 333" fill="none" stroke="var(--ink)" strokeOpacity="0.5" strokeWidth="2" />
          <path d="M 194 373 L 334 373 L 334 393" fill="none" stroke="var(--ink)" strokeOpacity="0.5" strokeWidth="2" />
          <path d="M 334 243 L 334 393 M 474 243 L 474 478" fill="none" stroke="var(--ink)" strokeOpacity="0.52" strokeWidth="2" />
          <text x="255" y="328" textAnchor="middle" fontFamily="var(--type)" fontSize="9" fill="var(--pencil)">upper brick wall</text>
          <text x="255" y="388" textAnchor="middle" fontFamily="var(--type)" fontSize="9" fill="var(--pencil)">lower brick wall</text>
        </g>

        {/* Zones */}
        {order.map(key => <SurveyZone key={key} id={key} hover={hover} setHover={setHover} onOpenZone={onOpenZone}/>)}

        {/* Step courses and decking joints add the same architectural fidelity as the front plan. */}
        <g filter="url(#rough-soft)" style={{ pointerEvents: "none" }}>
          {[273, 303, 333, 363].map((y) => (
            <line key={`step-${y}`} x1="348" y1={y} x2="460" y2={y} stroke="var(--ink)" strokeOpacity="0.18" strokeWidth="1" />
          ))}
          <line x1="474" y1="333" x2="774" y2="333" stroke="var(--ink)" strokeOpacity="0.35" strokeWidth="1" />
        </g>

        {/* Retained survey measurements; 50 SVG units represent one metre. */}
        <g className="survey-dimensions" aria-hidden="true">
          <DimH x1={214} x2={464} y={58} label="5m" above={false} />
          <DimV x={222} y1={58} y2={188} label="2.6m" />
          <DimH x1={104} x2={214} y={194} label="2.6m" above={false} />
          <DimH x1={464} x2={514} y={100} label="1m" above={false} />
          <DimV x={520} y1={43} y2={93} label="1m" />

          <DimV x={88} y1={323} y2={478} label="3.1m" left />

          <DimH x1={334} x2={474} y={237} label="≈3m" />
          <DimV x={328} y1={243} y2={393} label="3m" left />

          <DimH x1={474} x2={774} y={278} label="6m" />
          <DimV x={780} y1={283} y2={333} label="1m" />
          <DimH x1={474} x2={774} y={484} label="6m" above={false} />
          <DimV x={468} y1={333} y2={478} label="≈3m" left />

          <DimH x1={25} x2={775} y={591} label="15m house edge" />
        </g>


        <g className="map-labels">
          {order.map(key => {
            const z = Z[key];
            const [x,y] = {bed4:[504,264],bed5:[740,164],pear:[489,69]}[key] || z.labelXY;
            const label = key === "pear" ? "Pear" : z.title.replace("Flower ","");
            return <text key={key} x={x} y={y} transform={key === "bed5" ? "rotate(-90 740 164)" : undefined}
              className={key === "bed4" || key === "pear" ? "small-label" : ""}>{label}</text>;
          })}
        </g>
        <g className="map-margins" pointerEvents="none">
          <text x="586" y="78" fontFamily="var(--hand)" fontSize="17" fill="var(--pencil)">wisteria over the wall ↘</text>
        </g>
      </svg>
    </SurveyPage>
  );
}
window.GardenPlan = GardenPlan;
