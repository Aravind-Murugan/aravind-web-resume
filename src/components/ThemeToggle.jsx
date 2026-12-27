import useTheme from '../hooks/useTheme.js';

// A four-pointed sparkle centred on 0,0 (about 6 units across).
const SPARKLE = 'M0 -3C.4 -1 1 -.4 3 0C1 .4 .4 1 0 3C-.4 1 -1 .4 -3 0C-1 -.4 -.4 -1 0 -3Z';

// Stars that appear in dark mode: x, y and size in the 77 x 29 scene, and whether the star twinkles.
const SPARKLES = [
  { x: 9, y: 8.5, size: 0.55, twinkle: true },
  { x: 21, y: 6.2, size: 1, twinkle: false },
  { x: 30, y: 12.4, size: 0.45, twinkle: true },
  { x: 13, y: 21, size: 0.6, twinkle: false },
  { x: 26, y: 22.4, size: 0.35, twinkle: true },
  { x: 39, y: 8.5, size: 0.8, twinkle: false },
  { x: 43.5, y: 20, size: 0.45, twinkle: true },
  { x: 4.5, y: 14.5, size: 0.35, twinkle: false },
];
const DOTS = [
  { x: 17, y: 13.5 },
  { x: 34, y: 4.8 },
  { x: 35.5, y: 24 },
  { x: 47.5, y: 13 },
];

// Moon craters: position and size as a percentage of the moon.
const CRATERS = [
  { left: 16, top: 34, size: 28 },
  { left: 56, top: 17, size: 17 },
  { left: 45, top: 56, size: 23 },
];

/**
 * Light / dark switch. The animation is all CSS (src/assets/css/theme-toggle.css) and is driven
 * by aria-checked, so the look and the accessible state can never disagree: the sun slides across
 * and turns into the moon while the clouds drop away and the stars come out.
 */
export default function ThemeToggle({ className = '' }) {
  const [theme, setTheme] = useTheme();
  const dark = theme === 'dark';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={`theme-toggle${className ? ` ${className}` : ''}`}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      <span className="tt-track" aria-hidden="true">
        {/* Concentric glow that travels with the sun / moon; it sits behind the clouds and stars. */}
        <span className="tt-halo" />
        <svg className="tt-scene" viewBox="0 0 77 29" preserveAspectRatio="xMidYMid slice" focusable="false">
          {/* Stars, shown in dark mode */}
          <path className="tt-lines" d="M9 8.8 21 6.2 30 12.4" />
          {SPARKLES.map((s, i) => (
            <g key={`s${i}`} transform={`translate(${s.x} ${s.y}) scale(${s.size})`}>
              <g className="tt-pop" style={{ '--i': i }}>
                <path className={s.twinkle ? 'tt-twinkle' : undefined} style={{ '--t': i }} d={SPARKLE} />
              </g>
            </g>
          ))}
          {DOTS.map((d, i) => (
            <g key={`d${i}`} className="tt-pop" style={{ '--i': i + SPARKLES.length }}>
              <circle cx={d.x} cy={d.y} r="0.55" />
            </g>
          ))}

          {/* Clouds, shown in light mode */}
          <g className="tt-clouds">
            <g className="tt-cloud-shadow">
              <circle cx="53" cy="21" r="7.5" />
              <circle cx="62.5" cy="14.5" r="9.5" />
              <circle cx="72" cy="18.5" r="8" />
            </g>
            <g className="tt-cloud">
              <circle cx="48" cy="25.5" r="5.5" />
              <circle cx="56.5" cy="21.5" r="8" />
              <circle cx="66.5" cy="17.5" r="10" />
              <circle cx="75" cy="23" r="7.5" />
              <rect x="48" y="24" width="32" height="8" />
            </g>
          </g>
        </svg>

        <span className="tt-knob">
          <span className="tt-face">
            {CRATERS.map((c, i) => (
              <i
                key={i}
                className="tt-crater"
                style={{ left: `${c.left}%`, top: `${c.top}%`, width: `${c.size}%`, height: `${c.size}%` }}
              />
            ))}
          </span>
        </span>
      </span>
    </button>
  );
}
