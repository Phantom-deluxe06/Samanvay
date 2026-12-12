// Draws the landing page background pictures as SVG and renders them to
// public/media with sharp. Everything here is generated, so there are no
// outside image rights to worry about. Run: node scripts/make-backgrounds.mjs
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const OUT = new URL('../public/media/', import.meta.url);
mkdirSync(OUT, { recursive: true });

// small seeded random so the pictures come out the same every run
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

// ---------- building blocks ----------

/** A college block: plinth, windows in a grid, optional arcade, optional dome or clock tower. */
function block(x, base, w, h, o) {
  const { fill, line, win, r, dome = false, tower = false, arches = false } = o;
  const p = [];
  p.push(`<rect x="${x}" y="${base - h}" width="${w}" height="${h}" fill="${fill}"/>`);
  p.push(`<rect x="${x - 6}" y="${base - h - 8}" width="${w + 12}" height="10" fill="${line}"/>`); // cornice
  p.push(`<rect x="${x - 4}" y="${base - 10}" width="${w + 8}" height="10" fill="${line}"/>`); // plinth
  const cols = Math.max(2, Math.floor(w / 34));
  const rows = Math.max(1, Math.floor((h - 50) / 46));
  const gw = w / cols;
  for (let rI = 0; rI < rows; rI++) {
    for (let c = 0; c < cols; c++) {
      const wx = x + c * gw + gw * 0.3;
      const wy = base - h + 24 + rI * 46;
      if (arches && rI === rows - 1) {
        const aw = gw * 0.62, ah = 34;
        const ax = x + c * gw + gw * 0.19;
        p.push(`<path d="M${ax} ${base - 12} v${-ah + aw / 2} a${aw / 2} ${aw / 2} 0 0 1 ${aw} 0 v${ah - aw / 2} z" fill="${win}"/>`);
      } else {
        const lit = r() < 0.18 ? o.lit ?? win : win;
        p.push(`<rect x="${wx}" y="${wy}" width="${gw * 0.4}" height="24" rx="2" fill="${lit}"/>`);
      }
    }
  }
  if (dome) {
    const cx = x + w / 2, dw = Math.min(w * 0.42, 140);
    p.push(`<rect x="${cx - dw / 2}" y="${base - h - 46}" width="${dw}" height="40" fill="${fill}"/>`);
    p.push(`<path d="M${cx - dw / 2 - 4} ${base - h - 46} a${dw / 2 + 4} ${dw / 2 + 4} 0 0 1 ${dw + 8} 0 z" fill="${line}"/>`);
    p.push(`<rect x="${cx - 2}" y="${base - h - 46 - dw / 2 - 30}" width="4" height="30" fill="${line}"/>`);
  }
  if (tower) {
    const tw = 54, tx = x + w / 2 - tw / 2, th = 120;
    p.push(`<rect x="${tx}" y="${base - h - th}" width="${tw}" height="${th}" fill="${fill}"/>`);
    p.push(`<path d="M${tx - 6} ${base - h - th} L${tx + tw / 2} ${base - h - th - 46} L${tx + tw + 6} ${base - h - th} z" fill="${line}"/>`);
    p.push(`<circle cx="${tx + tw / 2}" cy="${base - h - th + 34}" r="15" fill="${o.clock ?? win}" stroke="${line}" stroke-width="3"/>`);
  }
  return p.join('');
}

function tree(x, base, s, fill) {
  return `<rect x="${x - 2 * s}" y="${base - 26 * s}" width="${4 * s}" height="${26 * s}" fill="${fill}"/>` +
    `<ellipse cx="${x}" cy="${base - 40 * s}" rx="${22 * s}" ry="${26 * s}" fill="${fill}"/>` +
    `<ellipse cx="${x - 14 * s}" cy="${base - 30 * s}" rx="${14 * s}" ry="${16 * s}" fill="${fill}"/>` +
    `<ellipse cx="${x + 15 * s}" cy="${base - 31 * s}" rx="${15 * s}" ry="${16 * s}" fill="${fill}"/>`;
}

function palm(x, base, s, fill) {
  let p = `<path d="M${x} ${base} q${6 * s} ${-50 * s} ${2 * s} ${-96 * s}" stroke="${fill}" stroke-width="${4 * s}" fill="none"/>`;
  const tx = x + 2 * s, ty = base - 96 * s;
  for (const [dx, dy] of [[-38, 10], [-30, -14], [0, -26], [30, -14], [38, 10], [-18, 22], [18, 22]]) {
    p += `<path d="M${tx} ${ty} q${dx * s * 0.5} ${(dy - 14) * s} ${dx * s} ${dy * s}" stroke="${fill}" stroke-width="${3 * s}" fill="none" stroke-linecap="round"/>`;
  }
  return p;
}

function grain(id, opacity) {
  return `<filter id="${id}"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0.1  0 0 0 0 0.1  0 0 0 0 0.2  0 0 0 ${opacity} 0"/></filter>`;
}

// ---------- 1. hero background: campus at sunrise, soft and warm ----------
function hero() {
  const W = 2400, H = 1400, r = rng(7);
  const base = 1180;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4efe4"/><stop offset=".55" stop-color="#f6e3c6"/><stop offset="1" stop-color="#f1cfa1"/></linearGradient>
    <radialGradient id="sun" cx=".72" cy=".62" r=".35"><stop offset="0" stop-color="#ffd59a" stop-opacity=".95"/><stop offset=".5" stop-color="#f7c486" stop-opacity=".35"/><stop offset="1" stop-color="#f7c486" stop-opacity="0"/></radialGradient>
    <linearGradient id="lawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9c08f"/><stop offset="1" stop-color="#a9a06e"/></linearGradient>
    ${grain('g1', 0.07)}
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  <rect width="${W}" height="${H}" fill="url(#sun)"/>
  <circle cx="${W * 0.72}" cy="${base - 330}" r="90" fill="#ffe2b5" opacity=".9"/>`;
  // faint birds
  for (let i = 0; i < 9; i++) {
    const bx = 1200 + r() * 900, by = 180 + r() * 300, bs = 10 + r() * 10;
    s += `<path d="M${bx} ${by} q${bs / 2} ${-bs / 2} ${bs} 0 q${bs / 2} ${-bs / 2} ${bs} 0" stroke="#9b8d78" stroke-width="2.4" fill="none" opacity=".55"/>`;
  }
  // far layer: hazy skyline
  const far = { fill: '#e6cfae', line: '#dcc19c', win: '#efdcc0', r };
  for (let x = -40; x < W; x += 140 + r() * 120) {
    const w = 120 + r() * 160, h = 140 + r() * 160;
    s += block(x, base - 60, w, h, { ...far, dome: r() < 0.15 });
  }
  // mid layer: the main college with a dome, flanked by wings and a clock tower block
  const mid = { fill: '#d9b98f', line: '#c49f74', win: '#b88f62', lit: '#ffe6b8', clock: '#f7ead2', r };
  s += block(560, base - 20, 360, 240, { ...mid, arches: true });
  s += block(920, base - 20, 560, 320, { ...mid, dome: true, arches: true });
  s += block(1480, base - 20, 360, 240, { ...mid, arches: true });
  s += block(1960, base - 20, 300, 260, { ...mid, tower: true });
  s += block(140, base - 20, 300, 200, { ...mid });
  // steps in front of the main hall
  for (let i = 0; i < 4; i++) s += `<rect x="${1060 - i * 14}" y="${base - 20 + i * 8}" width="${280 + i * 28}" height="8" fill="#c9a77c"/>`;
  // lawn and path
  s += `<path d="M0 ${base - 20} H${W} V${H} H0 z" fill="url(#lawn)"/>`;
  s += `<path d="M1150 ${base} C 1120 ${base + 80}, 980 ${base + 150}, 760 ${H} L1640 ${H} C 1420 ${base + 150}, 1280 ${base + 80}, 1250 ${base} z" fill="#e8d6b5" opacity=".9"/>`;
  // trees and palms
  const tf = '#8f8a5c';
  for (const [x, sc] of [[80, 2.2], [470, 1.6], [520, 1.2], [1890, 1.7], [2300, 2.4], [2200, 1.3]]) s += tree(x, base - 10, sc, tf);
  for (const [x, sc] of [[700, 1.9], [1700, 2.0], [2050, 1.5], [330, 1.6]]) s += palm(x, base - 12, sc, '#7f7a4f');
  s += `<rect width="${W}" height="${H}" filter="url(#g1)"/></svg>`;
  return { svg: s, W, H };
}

// ---------- 2. trust band: night campus with a glowing network ----------
function band() {
  const W = 2400, H = 1200, r = rng(21);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>
    <linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#121531"/><stop offset=".7" stop-color="#1e2350"/><stop offset="1" stop-color="#2a2f63"/></linearGradient>
    <radialGradient id="glow" cx=".72" cy=".38" r=".4"><stop offset="0" stop-color="#3b4bc8" stop-opacity=".55"/><stop offset="1" stop-color="#3b4bc8" stop-opacity="0"/></radialGradient>
    <radialGradient id="gold" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd08a"/><stop offset=".35" stop-color="#f2b46b" stop-opacity=".7"/><stop offset="1" stop-color="#f2b46b" stop-opacity="0"/></radialGradient>
    ${grain('g2', 0.09)}
  </defs>
  <rect width="${W}" height="${H}" fill="url(#n)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>`;
  for (let i = 0; i < 220; i++) s += `<circle cx="${r() * W}" cy="${r() * H * 0.6}" r="${r() * 1.8 + 0.4}" fill="#e9e6ff" opacity="${0.2 + r() * 0.6}"/>`;
  // contour lines, like a survey map
  for (let i = 0; i < 16; i++) {
    const y = 120 + i * 48;
    s += `<path d="M-50 ${y} C 500 ${y - 60 + r() * 40}, 1200 ${y + 70 - r() * 40}, ${W + 50} ${y - 20}" stroke="#3a3f75" stroke-width="1.2" fill="none" opacity=".55"/>`;
  }
  // the network: one trust node linking to colleges scattered across regions
  const trust = [W * 0.72, H * 0.36];
  const colleges = [[1240, 300], [1480, 620], [1880, 760], [2160, 520], [2010, 200], [1620, 140], [1340, 820], [2280, 860]];
  for (const [cx, cy] of colleges) {
    s += `<path d="M${trust[0]} ${trust[1]} Q ${(trust[0] + cx) / 2 + (r() - 0.5) * 200} ${(trust[1] + cy) / 2 - 80} ${cx} ${cy}" stroke="#f2b46b" stroke-width="2.2" fill="none" opacity=".75" stroke-dasharray="2 9" stroke-linecap="round"/>`;
  }
  for (const [cx, cy] of colleges) {
    s += `<circle cx="${cx}" cy="${cy}" r="34" fill="#c7cdf5" opacity=".08"/>`;
    s += `<g transform="translate(${cx - 16} ${cy - 14})"><rect width="32" height="22" y="6" fill="#c7cdf5"/><path d="M-3 7 L16 -4 L35 7z" fill="#c7cdf5"/><rect x="5" y="12" width="5" height="8" fill="#1e2350"/><rect x="13.5" y="12" width="5" height="8" fill="#1e2350"/><rect x="22" y="12" width="5" height="8" fill="#1e2350"/></g>`;
  }
  s += `<circle cx="${trust[0]}" cy="${trust[1]}" r="120" fill="url(#gold)"/><circle cx="${trust[0]}" cy="${trust[1]}" r="22" fill="#ffd08a"/><circle cx="${trust[0]}" cy="${trust[1]}" r="38" fill="none" stroke="#ffd08a" stroke-width="2" opacity=".6"/>`;
  // dark campus silhouette along the bottom
  const sil = { fill: '#0f1230', line: '#0c0f28', win: '#0f1230', lit: '#f2b46b', r };
  const base = H;
  for (let x = -30; x < W; x += 180 + r() * 140) {
    const w = 160 + r() * 200, h = 90 + r() * 120;
    s += block(x, base, w, h, { ...sil, win: '#1a1e45', dome: r() < 0.2, tower: r() < 0.12 });
  }
  for (const x of [300, 820, 1420, 2100]) s += palm(x, base - 4, 1.6, '#0c0f28');
  s += `<rect width="${W}" height="${H}" filter="url(#g2)"/></svg>`;
  return { svg: s, W, H };
}

// ---------- 3. closing: dusk sky over the campus, light at the top for text ----------
function closing() {
  const W = 2400, H = 1000, r = rng(42);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>
    <linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f1e6"/><stop offset=".45" stop-color="#f3dcc0"/><stop offset=".8" stop-color="#e6b88e"/><stop offset="1" stop-color="#c98f6a"/></linearGradient>
    <radialGradient id="h1" cx=".15" cy=".1" r=".6"><stop offset="0" stop-color="#d8dcfa" stop-opacity=".9"/><stop offset="1" stop-color="#d8dcfa" stop-opacity="0"/></radialGradient>
    <radialGradient id="h2" cx=".9" cy=".95" r=".55"><stop offset="0" stop-color="#ffcf98" stop-opacity=".9"/><stop offset="1" stop-color="#ffcf98" stop-opacity="0"/></radialGradient>
    ${grain('g3', 0.06)}
  </defs>
  <rect width="${W}" height="${H}" fill="url(#d)"/><rect width="${W}" height="${H}" fill="url(#h1)"/><rect width="${W}" height="${H}" fill="url(#h2)"/>`;
  const base = H;
  const back = { fill: '#d9a985', line: '#cf9b77', win: '#e5bd9c', r };
  for (let x = -40; x < W; x += 150 + r() * 120) s += block(x, base - 70, 130 + r() * 150, 90 + r() * 110, { ...back });
  const front = { fill: '#3a3462', line: '#2f2a55', win: '#4a4377', lit: '#f6c27f', clock: '#f3dcc0', r };
  s += block(160, base, 420, 170, { ...front, arches: true });
  s += block(900, base, 600, 210, { ...front, dome: true, arches: true });
  s += block(1800, base, 380, 180, { ...front, tower: true });
  for (const [x, sc] of [[650, 1.4], [760, 1.0], [1620, 1.5], [2290, 1.7], [90, 1.2]]) s += tree(x, base, sc, '#2f2a55');
  for (const x of [1560, 2240]) s += palm(x, base, 1.5, '#2f2a55');
  s += `<rect width="${W}" height="${H}" filter="url(#g3)"/></svg>`;
  return { svg: s, W, H };
}

for (const [name, make, q] of [['hero-bg', hero, 82], ['band', band, 84], ['closing', closing, 82]]) {
  const { svg } = make();
  await sharp(Buffer.from(svg)).jpeg({ quality: q, mozjpeg: true }).toFile(new URL(`${name}.jpg`, OUT).pathname);
  console.log('wrote', name);
}
