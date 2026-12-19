// Turn any string into an avatar. The same input always gives the same
// picture, on any device, with nothing stored anywhere: the picture is a
// pure function of the text.
//
// text -> 32 bit hash -> seeded random numbers -> shapes and colours -> SVG string

// FNV-1a. Small, fast, and spreads similar inputs far apart: "sam" and "sam1"
// share no visible resemblance in the output. It is not cryptographic and
// does not need to be. Nothing here is a secret.
export function hash(text) {
  let h = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    h ^= byte;
    h = Math.imul(h, 0x01000193); // imul keeps the multiply in 32 bits
  }
  return h >>> 0;
}

// mulberry32: a seeded generator. Math.random cannot be seeded, so it could
// never draw the same avatar twice.
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Avatars usually stand for a person, so treat "Sam", " sam " and "SAM" as one.
export const normalise = (text) => String(text ?? '').trim().toLowerCase();

// A foreground and background that always go together: the same hue family,
// a pale background and a strong foreground. Fixing lightness and saturation
// and varying only hue means every avatar has similar contrast, and no seed
// can land on grey-on-grey or neon-on-neon.
export function palette(rand) {
  const hue = Math.floor(rand() * 360);
  const accent = (hue + 150 + Math.floor(rand() * 60)) % 360;
  return {
    background: `hsl(${hue} 55% 92%)`,
    foreground: `hsl(${hue} 58% 38%)`,
    accent: `hsl(${accent} 62% 46%)`,
  };
}

const SIZE = 100; // every style draws in a 100 x 100 box, scaled by the viewBox

// Style 1: a 5 x 5 grid mirrored left to right. Only the left three columns
// are decided at random. The right two copy them, and the symmetry is what
// makes random noise read as a deliberate figure.
export function gridCells(rand) {
  const cells = [];
  for (let y = 0; y < 5; y++) {
    const row = [rand() < 0.5, rand() < 0.5, rand() < 0.55];
    cells.push([row[0], row[1], row[2], row[1], row[0]]);
  }
  // A grid that came out empty or nearly full is not a recognisable shape.
  const filled = cells.flat().filter(Boolean).length;
  if (filled < 6) cells[2] = [true, true, true, true, true];
  if (filled > 21) cells[2] = [false, false, true, false, false];
  return cells;
}

function gridShapes(rand, colours) {
  const cells = gridCells(rand);
  const cell = 14;
  const offset = (SIZE - cell * 5) / 2;
  let path = '';
  cells.forEach((row, y) => row.forEach((on, x) => {
    if (on) path += `M${offset + x * cell} ${offset + y * cell}h${cell}v${cell}h-${cell}z`;
  }));
  return `<path d="${path}" fill="${colours.foreground}"/>`;
}

// Style 2: concentric rings, each a broken arc with its own start and length.
function ringShapes(rand, colours) {
  const parts = [`<circle cx="50" cy="50" r="${6 + Math.floor(rand() * 5)}" fill="${colours.accent}"/>`];
  for (let i = 0; i < 4; i++) {
    const radius = 16 + i * 8;
    const start = rand() * Math.PI * 2;
    const sweep = Math.PI * (0.5 + rand() * 1.2);
    const point = (angle) => `${(50 + radius * Math.cos(angle)).toFixed(2)} ${(50 + radius * Math.sin(angle)).toFixed(2)}`;
    const large = sweep > Math.PI ? 1 : 0;
    const colour = i % 2 ? colours.accent : colours.foreground;
    parts.push(`<path d="M${point(start)}A${radius} ${radius} 0 ${large} 1 ${point(start + sweep)}" fill="none" stroke="${colour}" stroke-width="5" stroke-linecap="round"/>`);
  }
  return parts.join('');
}

// Style 3: a simple face. Eye spacing, eye size, mouth curve and brow tilt
// all come from the seed.
function faceShapes(rand, colours) {
  const gap = 13 + rand() * 7;
  const eye = 3.5 + rand() * 3;
  const eyeY = 42 + rand() * 6;
  const curve = -8 + rand() * 22; // negative is a frown, positive a smile
  const width = 12 + rand() * 9;
  const tilt = -4 + rand() * 8;
  const n = (v) => v.toFixed(2);
  return [
    `<circle cx="50" cy="52" r="36" fill="${colours.foreground}"/>`,
    `<circle cx="${n(50 - gap)}" cy="${n(eyeY)}" r="${n(eye)}" fill="${colours.background}"/>`,
    `<circle cx="${n(50 + gap)}" cy="${n(eyeY)}" r="${n(eye)}" fill="${colours.background}"/>`,
    `<path d="M${n(50 - gap - 6)} ${n(eyeY - 11 + tilt)}L${n(50 - gap + 6)} ${n(eyeY - 11 - tilt)}M${n(50 + gap - 6)} ${n(eyeY - 11 - tilt)}L${n(50 + gap + 6)} ${n(eyeY - 11 + tilt)}" stroke="${colours.background}" stroke-width="2.5" stroke-linecap="round"/>`,
    `<path d="M${n(50 - width)} 66Q50 ${n(66 + curve)} ${n(50 + width)} 66" fill="none" stroke="${colours.accent}" stroke-width="4" stroke-linecap="round"/>`,
  ].join('');
}

export const STYLES = { grid: gridShapes, rings: ringShapes, face: faceShapes };

// Characters that would end an attribute or start a tag. The only user text
// placed in the SVG is the <title>, and it goes through this first.
const escapeXml = (text) => text.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));

export function avatar(text, { style = 'grid', size = 96, round = false } = {}) {
  const draw = STYLES[style];
  if (!draw) throw new Error(`unknown style: ${style}`);
  const name = normalise(text);

  // The style name is mixed into the seed, so one person's grid and rings
  // avatars do not share a colour scheme by accident of construction.
  const rand = random(hash(`${style}:${name}`));
  const colours = palette(rand);
  const radius = round ? 50 : 14;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${size}" height="${size}" role="img">` +
    `<title>Avatar for ${escapeXml(name || 'anonymous')}</title>` +
    `<clipPath id="c"><rect width="${SIZE}" height="${SIZE}" rx="${radius}"/></clipPath>` +
    `<g clip-path="url(#c)"><rect width="${SIZE}" height="${SIZE}" fill="${colours.background}"/>${draw(rand, colours)}</g></svg>`
  );
}
