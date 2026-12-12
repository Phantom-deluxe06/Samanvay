'use client';
/** Generated stand-in for the aerial campus video: a slow-panning drawn campus with case chips moving between bureaus. */
export function HeroArt() {
  return (
    <svg viewBox="0 0 640 520" className="h-full w-full" role="img" aria-label="Drawn campus seen from above, with complaint cases from three bureaus moving towards one college">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e9e4f7" /><stop offset="1" stopColor="#f7ecd9" /></linearGradient>
        <pattern id="grass" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#c9d5b4" /></pattern>
        <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#1b1f3b" floodOpacity=".18" /></filter>
      </defs>
      <rect width="640" height="520" fill="url(#sky)" />
      <g className="hero-pan">
        <rect x="-40" y="-40" width="720" height="600" fill="url(#grass)" opacity=".7" />
        <path d="M-40 300 C 120 260, 220 360, 360 320 S 600 240, 700 280" stroke="#efe6d2" strokeWidth="34" fill="none" />
        <path d="M300 -40 C 320 120, 260 220, 300 340 S 360 520, 340 600" stroke="#efe6d2" strokeWidth="26" fill="none" />
        {[[70, 70, 150, 90], [420, 60, 160, 110], [80, 380, 130, 90], [430, 360, 150, 100], [250, 140, 120, 70]].map(([x, y, w, h], i) => (
          <g key={i} filter="url(#soft)">
            <rect x={x} y={y} width={w} height={h} rx="10" fill={i === 4 ? '#26307a' : '#fffdf8'} />
            <rect x={x + 10} y={y + 10} width={w - 20} height={h - 20} rx="6" fill="none" stroke={i === 4 ? '#3e4aa3' : '#e7e1d2'} />
          </g>
        ))}
        {[[40, 230], [210, 60], [600, 210], [380, 470], [190, 470], [560, 30], [20, 500]].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r={16 + (i % 3) * 5} fill="#a9c08a" opacity=".85" />
        ))}
      </g>
      {/* complaint chips travelling to the highlighted college */}
      {[
        { label: 'PGRC', color: '#3B4BC8', path: 'M40 120 Q 160 140 300 175' },
        { label: 'RB', color: '#C2621A', path: 'M600 120 Q 470 170 330 178' },
        { label: 'RO', color: '#2F7D4F', path: 'M320 500 Q 330 330 312 210' },
      ].map((c, i) => (
        <g key={c.label}>
          <path d={c.path} stroke={c.color} strokeWidth="2" strokeDasharray="4 6" fill="none" opacity=".55" />
          <g className="chip-move" style={{ offsetPath: `path('${c.path}')`, animationDelay: `${i * 1.3}s` }}>
            <rect x="-24" y="-12" width="48" height="24" rx="12" fill={c.color} />
            <text x="0" y="4" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff" fontFamily="var(--font-inter)">{c.label}</text>
          </g>
        </g>
      ))}
      <g transform="translate(310 175)">
        <circle r="26" fill="#b45309" opacity=".18" className="ping" />
        <circle r="7" fill="#b45309" />
      </g>
    </svg>
  );
}
