import type { CtosScreenView } from "@smartcampus/faculty-local";

/**
 * The wordmark of ctOS, drawn here so it needs no file. Its letters are cut out of the block, so the colour is the one of
 * the surrounding text (`currentColor`) and the small diamond is the accent.
 */
function CtosMark() {
  return (
    <svg className="ctos-mark" viewBox="0 0 204 52" role="img" aria-label="ctOS">
      <mask id="ctos-cut">
        <path d="M10 0H120V52H0V10Z" fill="#fff" />
        <g transform="translate(65 6)" fill="none" stroke="#000" strokeWidth="8">
          <path d="M22 14H10a6 6 0 0 0-6 6v10a6 6 0 0 0 6 6h12" />
          <path d="M34 2v28a6 6 0 0 0 6 6h8M27 14h20" />
        </g>
        <path d="M22 26h32" stroke="#000" strokeWidth="3" />
        <path d="M17 19l7 7-7 7-7-7z" fill="#000" />
      </mask>
      <path d="M10 0H120V52H0V10Z" fill="currentColor" mask="url(#ctos-cut)" />
      <path d="M17 22.5l3.5 3.5-3.5 3.5-3.5-3.5z" fill="currentColor" />
      <g transform="translate(130 6)" fill="none" stroke="currentColor" strokeWidth="8">
        <rect x="4" y="4" width="24" height="32" rx="7" />
        <path d="M68 4H49a6 6 0 0 0-6 6v4a6 6 0 0 0 6 6h12a6 6 0 0 1 6 6v4a6 6 0 0 1-6 6H41" />
      </g>
    </svg>
  );
}

/**
 * A screen of ctOS over the board. The board stays visible around it: the box has a margin of about a fifth of the screen on
 * every side, and the logo of ctOS with the name of the tab sits outside it at the top right, where the margin leaves room.
 * What an AI drew is shown as lines on a page whose points are shares of its width and height.
 */
export function CtosScreen({ screen }: { screen: CtosScreenView }) {
  return (
    <div className={`ctos-overlay ctos-${screen.kind}`} role="dialog" aria-label={screen.tab}>
      <div className="ctos-frame">
        <div className="ctos-tab">
          <span className="ctos-tab-name">{screen.tab}</span>
          <CtosMark />
        </div>
        <div className="ctos-panel">
          <svg className="ctos-canvas" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden>
            {screen.strokes.map((stroke, index) => (
              <polyline
                key={index}
                points={stroke.points.map(([x, y]) => `${(x * 1000).toFixed(1)},${(y * 1000).toFixed(1)}`).join(" ")}
                fill="none"
                stroke={stroke.color}
                strokeWidth={stroke.width}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {(screen.title || screen.lines.length > 0) && (
            <div className="ctos-text">
              {screen.title && <h2>{screen.title}</h2>}
              {screen.lines.map((line, index) => (
                <p key={index}>{line}</p>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
