/**
 * One small picture per service, each with a "before" and an "after".
 * The article around it carries `data-on`; CSS does the rest (see "service art" in globals.css).
 */
const art = [
  // a switch that wakes up
  <g key="frontend" className="art-switch">
    <rect className="track" x="8" y="32" width="104" height="56" rx="28" />
    <g className="knob">
      <circle cx="36" cy="60" r="21" />
      <ellipse className="eye" cx="30" cy="57" rx="2.8" ry="4" />
      <ellipse className="eye" cx="42" cy="57" rx="2.8" ry="4" />
    </g>
  </g>,
  // data travels up from the database and lights the screen
  <g key="fullstack" className="art-stack">
    <rect className="screen" x="22" y="8" width="76" height="50" rx="8" />
    <path className="wire" d="M60 58V82" />
    <path className="base" d="M30 88v18c0 5 13 9 30 9s30-4 30-9V88" />
    <ellipse className="base" cx="60" cy="88" rx="30" ry="9" />
    <circle className="packet" cx="60" cy="88" r="7" />
  </g>,
  // the custom plugin clicks into place
  <g key="wordpress" className="art-plugin">
    <rect x="10" y="10" width="46" height="46" rx="9" />
    <rect x="10" y="64" width="46" height="46" rx="9" />
    <rect x="64" y="64" width="46" height="46" rx="9" />
    <rect className="slot" x="65" y="11" width="44" height="44" rx="8" />
    <rect className="plugin" x="64" y="10" width="46" height="46" rx="9" />
  </g>,
  // a wireframe becomes a finished card
  <g key="uiux" className="art-wire">
    <rect className="card" x="12" y="8" width="96" height="104" rx="10" />
    <rect className="image" x="22" y="18" width="76" height="46" rx="5" />
    <path className="cross" d="M22 18 98 64M98 18 22 64" />
    <circle className="sunrise" cx="60" cy="64" r="16" />
    <rect className="line" x="22" y="74" width="54" height="8" rx="4" />
    <rect className="button" x="22" y="90" width="34" height="13" rx="6.5" />
  </g>,
];

/** Finds the picture by the service's title, so the order in Strapi doesn't matter. */
function pick(title: string, index: number) {
  if (/wordpress/i.test(title)) return 2;
  if (/\b(ui|ux)\b/i.test(title)) return 3;
  if (/full.?stack/i.test(title)) return 1;
  if (/front.?end/i.test(title)) return 0;
  return index % art.length;
}

export default function ServiceArt({ title, index }: { title: string; index: number }) {
  return (
    <svg className="art" viewBox="0 0 120 120" aria-hidden="true">
      {art[pick(title, index)]}
    </svg>
  );
}
