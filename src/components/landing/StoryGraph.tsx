'use client';
/** The L1 → L2 → L3 story, drawn as one graph that grows as the reader scrolls (stage 0..3, fractional). */
const BUREAU = { PGRC: '#3B4BC8', RB: '#C2621A', RO: '#2F7D4F' } as const;

export function StoryGraph({ stage }: { stage: number }) {
  const on = (s: number) => Math.min(1, Math.max(0, stage - s + 1)); // 0..1 fade-in for stage s
  const l1 = on(1), l2 = on(2), l3 = on(3);
  return (
    <svg viewBox="0 0 560 460" className="h-full w-full" role="img" aria-label="Graph: one college with cases in three bureaus, the same issue raised twice, then sister colleges of the same trust">
      {/* L3: trust and sister colleges */}
      <g style={{ opacity: l3, transition: 'opacity .4s' }}>
        <circle cx="280" cy="64" r="34" fill="#8a6a2f" />
        <text x="280" y="68" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">TRUST</text>
        {[[110, 150], [450, 150]].map(([x, y], i) => (
          <g key={i}>
            <line x1="280" y1="64" x2={x} y2={y} stroke="#8a6a2f" strokeWidth="2" strokeDasharray="5 5" />
            <rect x={x - 62} y={y - 20} width="124" height="40" rx="12" fill="#fffdf8" stroke="#e7e1d2" />
            <text x={x} y={y + 4} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#1b1f3b">Sister college {i + 1}</text>
            <circle cx={x + (i ? -40 : 40)} cy={y + 52} r="12" fill={i ? BUREAU.RB : BUREAU.RO} />
            <line x1={x} y1={y + 20} x2={x + (i ? -40 : 40)} y2={y + 40} stroke="#d9d0bc" />
          </g>
        ))}
        <line x1="280" y1="64" x2="280" y2="200" stroke="#8a6a2f" strokeWidth="2" strokeDasharray="5 5" />
      </g>
      {/* the college */}
      <rect x="196" y="200" width="168" height="48" rx="14" fill="#1b1f3b" />
      <text x="280" y="229" textAnchor="middle" fontSize="13" fontWeight="600" fill="#fff">One college, 3 spellings</text>
      {/* L1: cases from three bureaus */}
      {([['PGRC', 130, 340], ['RB', 280, 380], ['RO', 430, 340]] as const).map(([b, x, y], i) => (
        <g key={b} style={{ opacity: 0.25 + 0.75 * l1, transition: 'opacity .4s' }}>
          <line x1="280" y1="248" x2={x} y2={y - 22} stroke={BUREAU[b]} strokeWidth="2.5" strokeDasharray="200" strokeDashoffset={200 - 200 * l1} />
          <circle cx={x} cy={y} r="22" fill={BUREAU[b]} />
          <text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">{b}</text>
          <text x={x} y={y + 40} textAnchor="middle" fontSize="11" fill="#6b6878">{['“SVET Chennai”', '“Sri Venkatesa Engg”', '“S.V. Inst. of Tech”'][i]}</text>
        </g>
      ))}
      {/* L2: same issue, different words */}
      <g style={{ opacity: l2, transition: 'opacity .4s' }}>
        <path d="M152 340 Q 280 300 408 340" stroke="#b45309" strokeWidth="3" fill="none" />
        <rect x="214" y="296" width="132" height="24" rx="12" fill="#fdf1e2" stroke="#e7c9a3" />
        <text x="280" y="312" textAnchor="middle" fontSize="11" fontWeight="700" fill="#b45309">same issue · 0.9</text>
      </g>
    </svg>
  );
}
