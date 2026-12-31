/* Decorative SVG graphics for S.P.S — all drawn in code, no external images. */

export function PaddyStalk(props: {
  x: number;
  y: number;
  h?: number;
  flip?: boolean;
  tone?: string;
  delay?: number;
}) {
  const h = props.h ?? 34;
  const tone = props.tone ?? '#d9a441';
  const grains = [0, 1, 2, 3, 4];
  return (
    <g
      className="paddy-stalk"
      style={{ animationDelay: `${props.delay ?? 0}s` }}
      transform={`translate(${props.x} ${props.y}) scale(${props.flip ? -1 : 1} 1)`}
    >
      <path
        d={`M0 0 C 1 ${-h * 0.45}, 3 ${-h * 0.75}, 7 ${-h}`}
        stroke="#8a9a3b"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d={`M0 0 C -6 ${-h * 0.3}, -11 ${-h * 0.42}, -16 ${-h * 0.4}`}
        stroke="#6f9a44"
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
      {grains.map((i) => {
        const gy = -h + i * (h * 0.16);
        const gx = 7 - i * 1.1;
        return (
          <g key={i}>
            <ellipse
              cx={gx - 5}
              cy={gy + 3}
              rx="6.5"
              ry="3"
              fill={i % 2 ? tone : '#f2cd72'}
              transform={`rotate(42 ${gx - 5} ${gy + 3})`}
            />
            <ellipse
              cx={gx + 5}
              cy={gy + 3}
              rx="6.5"
              ry="3"
              fill={i % 2 ? '#f2cd72' : tone}
              transform={`rotate(-42 ${gx + 5} ${gy + 3})`}
            />
          </g>
        );
      })}
    </g>
  );
}

export function PaddyFieldStrip() {
  const stalks = [18, 58, 102, 150, 205, 262, 322, 382, 438, 492, 536];
  return (
    <svg
      className="field-strip"
      viewBox="0 0 560 66"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fieldSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff6d8" />
          <stop offset="100%" stopColor="#f7ecc2" />
        </linearGradient>
        <linearGradient id="fieldHill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9cbf6a" />
          <stop offset="100%" stopColor="#5d8f3e" />
        </linearGradient>
        <radialGradient id="fieldSun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffe9a3" />
          <stop offset="70%" stopColor="#f5c04e" />
          <stop offset="100%" stopColor="#f5c04e" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="560" height="66" fill="url(#fieldSky)" />
      <circle cx="492" cy="20" r="30" fill="url(#fieldSun)" className="field-sun" />
      <circle cx="492" cy="20" r="13" fill="#f8c95c" />
      <path
        d="M0 42 C 90 26, 170 34, 270 40 C 380 47, 470 34, 560 42 L560 66 L0 66 Z"
        fill="#b9d18a"
        opacity="0.75"
      />
      <path
        d="M0 52 C 110 40, 230 48, 340 52 C 440 55, 510 48, 560 52 L560 66 L0 66 Z"
        fill="url(#fieldHill)"
      />
      {[-160, -80, 0, 80, 160, 240].map((off) => (
        <path
          key={off}
          d={`M${280 + off * 0.25} 50 L${280 + off} 66`}
          stroke="#e9dc9e"
          strokeWidth="1.6"
          opacity="0.55"
        />
      ))}
      <path
        d="M0 58 C 140 52, 420 52, 560 58"
        stroke="#e9dc9e"
        strokeWidth="1.6"
        fill="none"
        opacity="0.5"
      />
      {stalks.map((x, i) => (
        <PaddyStalk
          key={x}
          x={x}
          y={66}
          h={30 + (i % 3) * 6}
          flip={i % 2 === 1}
          delay={i * 0.18}
        />
      ))}
    </svg>
  );
}

export function QaIcon(props: { kind: 'in' | 'out' | 'daily' | 'voice' }) {
  const common = {
    viewBox: '0 0 48 48',
    className: 'qa-svg',
    'aria-hidden': true,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 3,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  if (props.kind === 'voice') {
    return (
      <svg {...common}>
        <rect x="19" y="6" width="10" height="22" rx="5" fill="currentColor" stroke="none" />
        <path d="M13 22 a11 11 0 0 0 22 0" />
        <path d="M24 33 v7 M17 42 h14" />
        <path d="M8 18 q-2 6 0 12 M40 18 q2 6 0 12" opacity="0.55" />
      </svg>
    );
  }
  if (props.kind === 'daily') {
    return (
      <svg {...common}>
        <path
          d="M14 5 h20 v38 l-3.3-2.6 L27.4 43 l-3.4-2.6 L20.6 43 l-3.3-2.6 L14 43 Z"
          fill="#fff"
        />
        <path d="M19 15 h10 M19 22 h10 M19 29 h6" />
        <circle cx="31" cy="33" r="7" fill="currentColor" stroke="none" />
        <text
          x="31"
          y="37.5"
          textAnchor="middle"
          fontSize="10"
          fontWeight="800"
          fill="#fff"
          stroke="none"
        >
          ₹
        </text>
      </svg>
    );
  }
  const down = props.kind === 'in';
  return (
    <svg {...common}>
      <circle cx="20" cy="27" r="14" fill="#fff" />
      <circle cx="20" cy="27" r="10.5" opacity="0.45" strokeDasharray="3 4" />
      <text
        x="20"
        y="33"
        textAnchor="middle"
        fontSize="16"
        fontWeight="800"
        fill="currentColor"
        stroke="none"
      >
        ₹
      </text>
      {down ? <path d="M38 6 v16 M31 15 l7 8 7-8" /> : <path d="M38 24 V8 M31 15 l7-8 7 8" />}
    </svg>
  );
}

export function PaddyBagIcon() {
  return (
    <svg className="stock-bag-art" viewBox="0 0 96 80" aria-hidden="true">
      <defs>
        <linearGradient id="bagGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e8c877" />
          <stop offset="100%" stopColor="#c99327" />
        </linearGradient>
      </defs>
      <ellipse cx="48" cy="74" rx="34" ry="5" fill="#8a6d1d" opacity="0.18" />
      <path
        d="M34 22 C26 34 22 48 24 62 C25 70 34 74 48 74 C62 74 71 70 72 62 C74 48 70 34 62 22 Z"
        fill="url(#bagGold)"
      />
      <path d="M34 22 C40 28 56 28 62 22 L58 14 C52 18 44 18 38 14 Z" fill="#a87a1c" />
      <path
        d="M30 40 C40 45 56 45 66 40 M29 54 C40 59 56 59 67 54"
        stroke="#fff3cf"
        strokeWidth="2.4"
        fill="none"
        opacity="0.75"
        strokeLinecap="round"
      />
      <g transform="translate(48 50) scale(0.72)">
        <PaddyStalk x={0} y={14} h={30} />
      </g>
    </svg>
  );
}

export function LorryIcon() {
  return (
    <svg className="lorry-art" viewBox="0 0 96 56" aria-hidden="true">
      <defs>
        <linearGradient id="lorryBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2e8a4a" />
          <stop offset="100%" stopColor="#14532a" />
        </linearGradient>
      </defs>
      <path
        d="M4 48 H92"
        stroke="#d8cfae"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="8 7"
      />
      <g className="lorry-bob">
        <rect x="6" y="10" width="48" height="28" rx="4" fill="url(#lorryBody)" />
        <path
          d="M12 18 h36 M12 26 h36"
          stroke="#f2cd72"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.85"
        />
        <g transform="translate(30 34) scale(0.55)">
          <PaddyStalk x={0} y={0} h={26} />
        </g>
        <path d="M54 20 h13 l11 10 v8 H54 Z" fill="#e8b84b" />
        <path d="M58 23 h8 l7 7 H58 Z" fill="#dff0f5" />
        <rect x="54" y="34" width="24" height="4" fill="#b8860b" />
        <circle cx="20" cy="42" r="7" fill="#2b2b2b" />
        <circle cx="20" cy="42" r="3" fill="#e8dfc4" />
        <circle cx="66" cy="42" r="7" fill="#2b2b2b" />
        <circle cx="66" cy="42" r="3" fill="#e8dfc4" />
      </g>
    </svg>
  );
}

export function PeopleIcon() {
  return (
    <svg className="people-art" viewBox="0 0 96 64" aria-hidden="true">
      <circle cx="34" cy="20" r="11" fill="#e8b84b" />
      <path d="M14 56 C16 42 24 36 34 36 C44 36 52 42 54 56 Z" fill="#176335" />
      <circle cx="64" cy="22" r="9.5" fill="#f2cd72" />
      <path d="M48 56 C50 44 56 38 64 38 C73 38 80 44 82 56 Z" fill="#c99327" />
      <g transform="translate(48 58) scale(0.6)">
        <PaddyStalk x={0} y={0} h={30} />
      </g>
    </svg>
  );
}

export function EmptyArt() {
  return (
    <svg className="empty-art" viewBox="0 0 160 96" aria-hidden="true">
      <circle cx="126" cy="24" r="15" fill="#f8c95c" />
      <circle cx="126" cy="24" r="23" fill="#f8c95c" opacity="0.22" className="field-sun" />
      <path d="M0 72 C 40 58, 90 62, 160 70 L160 96 L0 96 Z" fill="#cfe0a8" />
      <path d="M0 82 C 50 72, 110 74, 160 82 L160 96 L0 96 Z" fill="#8fb45e" />
      <PaddyStalk x={34} y={94} h={48} delay={0} />
      <PaddyStalk x={62} y={95} h={58} flip delay={0.3} />
      <PaddyStalk x={92} y={94} h={44} delay={0.6} />
      <PaddyStalk x={118} y={95} h={52} flip delay={0.15} />
    </svg>
  );
}

export function SuccessCheck() {
  return (
    <svg className="success-check" viewBox="0 0 52 52" aria-hidden="true">
      <circle className="success-ring" cx="26" cy="26" r="23" />
      <path className="success-tick" d="M15 27 l8 8 L38 18" />
      <circle className="success-dot" cx="8" cy="10" r="2.6" />
      <circle className="success-dot d2" cx="46" cy="12" r="2.2" />
      <circle className="success-dot d3" cx="44" cy="42" r="2.6" />
    </svg>
  );
}

/* PA bot emblem — a gold paddy (nel) stalk in a deep-green circle. */
export function PaPaddyEmblem() {
  return (
    <svg className="pa-emblem" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#14532a" />
      <circle cx="32" cy="32" r="30" fill="none" stroke="#e8b84b" strokeWidth="3" />
      <circle
        cx="32"
        cy="32"
        r="25.5"
        fill="none"
        stroke="#f2cd72"
        strokeWidth="1.4"
        strokeDasharray="3 4"
        opacity="0.8"
      />
      <circle cx="46" cy="16" r="4.5" fill="#f8c95c" opacity="0.95" />
      <g transform="translate(25.5 53) scale(1.08)">
        <PaddyStalk x={0} y={0} h={37} />
      </g>
      <path
        d="M18 52 C 24 47, 40 47, 46 52"
        stroke="#f2cd72"
        strokeWidth="2.6"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BotWelcomeArt() {
  return (
    <div className="bot-welcome-art" aria-hidden="true">
      <svg viewBox="0 0 220 92">
        <circle cx="184" cy="24" r="17" fill="#f8c95c" opacity="0.9" />
        <path d="M0 74 C 55 60, 140 62, 220 72 L220 92 L0 92 Z" fill="#cfe0a8" />
        <path d="M0 84 C 70 74, 150 76, 220 84 L220 92 L0 92 Z" fill="#8fb45e" />
        <PaddyStalk x={26} y={90} h={44} />
        <PaddyStalk x={52} y={91} h={54} flip delay={0.3} />
        <PaddyStalk x={170} y={91} h={50} delay={0.5} />
        <PaddyStalk x={196} y={90} h={40} flip delay={0.2} />
        <g className="bot-bubble">
          <rect x="82" y="14" width="58" height="38" rx="15" fill="#14532a" />
          <path d="M98 50 l-4 13 17-11 Z" fill="#14532a" />
          <circle cx="98" cy="33" r="4.5" fill="#f2cd72" />
          <circle cx="111" cy="33" r="4.5" fill="#fff8dd" />
          <circle cx="124" cy="33" r="4.5" fill="#f2cd72" />
        </g>
      </svg>
    </div>
  );
}
