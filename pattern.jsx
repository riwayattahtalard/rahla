// Geometric Islamic pattern — 8-point star tile rendered as inline SVG.
// Used as a soft background wash on cards and headers.

function IslamicPattern({ color = '#C99A8F', opacity = 0.09, size = 64, style = {} }) {
  const id = React.useId();
  return (
    <svg
      width="100%" height="100%"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity, ...style }}
      aria-hidden="true"
    >
      <defs>
        <pattern id={`p-${id}`} x="0" y="0" width={size} height={size} patternUnits="userSpaceOnUse">
          {/* 8-point star */}
          <g fill="none" stroke={color} strokeWidth="1">
            <path d={`
              M ${size/2} 4
              L ${size*0.62} ${size*0.3}
              L ${size-4} ${size/2}
              L ${size*0.62} ${size*0.7}
              L ${size/2} ${size-4}
              L ${size*0.38} ${size*0.7}
              L 4 ${size/2}
              L ${size*0.38} ${size*0.3}
              Z
            `} />
            <path d={`
              M ${size*0.15} ${size*0.15}
              L ${size*0.85} ${size*0.15}
              L ${size*0.85} ${size*0.85}
              L ${size*0.15} ${size*0.85}
              Z
            `} transform={`rotate(45 ${size/2} ${size/2})`} />
            <circle cx={size/2} cy={size/2} r={size*0.18} />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#p-${id})`} />
    </svg>
  );
}

// Ornamental horizontal divider (small diamond between two lines)
function Ornament({ color = '#C99A8F', width = 120, style = {} }) {
  return (
    <svg width={width} height="10" viewBox={`0 0 ${width} 10`} style={{ display: 'block', ...style }}>
      <line x1="0" y1="5" x2={width/2 - 10} y2="5" stroke={color} strokeWidth="0.8" />
      <path d={`M ${width/2} 1 L ${width/2 + 5} 5 L ${width/2} 9 L ${width/2 - 5} 5 Z`} fill="none" stroke={color} strokeWidth="0.8" />
      <line x1={width/2 + 10} y1="5" x2={width} y2="5" stroke={color} strokeWidth="0.8" />
    </svg>
  );
}

// Bismillah ornament — stylized arch
function BismillahArch({ color = '#8A7068', width = 200 }) {
  return (
    <svg width={width} height="32" viewBox="0 0 200 32" style={{ display: 'block' }}>
      <path d="M 10 28 Q 10 4, 100 4 T 190 28" fill="none" stroke={color} strokeWidth="0.8" />
      <path d="M 20 28 Q 20 10, 100 10 T 180 28" fill="none" stroke={color} strokeWidth="0.6" opacity="0.6" />
      <circle cx="100" cy="7" r="2" fill={color} />
      <circle cx="40" cy="28" r="1.2" fill={color} />
      <circle cx="160" cy="28" r="1.2" fill={color} />
    </svg>
  );
}

Object.assign(window, { IslamicPattern, Ornament, BismillahArch });
