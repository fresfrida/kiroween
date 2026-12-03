/**
 * Storybook-frame contrast check. Recomputes WCAG 2.x contrast of the chapter
 * ink on the aged paper at every soak level, and reports the curdled gilt frame
 * colour per level so we can confirm (a) the chapter ink stays >= 4.5:1 with the
 * ornate frame in place, and (b) the gilt is decoration only (it never carries
 * readable text). The frame is inset in the page margin and is `pointer-events:
 * none`, so it does NOT sit under the chapter text; this script documents the
 * numbers that back that claim. Run: node scripts/contrast-storybook.mjs
 */

const hex = (h) => {
  const s = h.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
};
const srgbToLin = (c) => {
  const x = c / 255;
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
};
const lum = (rgb) => {
  const [r, g, b] = rgb.map(srgbToLin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const la = lum(hex(a)), lb = lum(hex(b));
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
};
// Mix two hex colours by weight w (0..1 of `a` into `b`), sRGB — mirrors
// color-mix(in srgb, a (w%), b) closely enough for a reporting check.
const mix = (a, b, w) => {
  const ca = hex(a), cb = hex(b);
  const out = ca.map((v, i) => Math.round(v * w + cb[i] * (1 - w)));
  return '#' + out.map((v) => v.toString(16).padStart(2, '0')).join('');
};

// Tokens (src/styles/tokens.css)
const DIARY_INK = '#2a2015';
const DIARY_PAPER = '#e9dec4';
const DIARY_PAPER_EDGE = '#d8c79e';
const BLOOD = '#8a0f12';
const BLOOD_BRIGHT = '#c01417';
const GILT = '#c9a24a';

// Shared diary soak ladder (src/shared/diarySoak.ts): floor 1, base 0.12, linear to 1.0 at 5.
const soak = (lvl) => {
  const base = 0.12, floor = 1, span = 5 - floor;
  const t = (lvl - floor) / span;
  return Math.round((base + (1 - base) * t) * 100) / 100;
};
const soakColor = (lvl) => (lvl >= 4 ? BLOOD_BRIGHT : BLOOD);
// --gilt-live = color-mix(in srgb, soakColor (soak*62%), gilt)
const giltLive = (lvl) => mix(soakColor(lvl), GILT, soak(lvl) * 0.62);

console.log('# Storybook ornate-frame contrast — chapter ink + curdled gilt, per soak level\n');
console.log('Chapter ink on paper (the real reading condition; frame is in the margin, not under text):');
console.log(`  --diary-ink ${DIARY_INK} on --diary-paper ${DIARY_PAPER}: ${ratio(DIARY_INK, DIARY_PAPER).toFixed(2)}:1  (AA 4.5, AAA 7.0)`);
console.log(`  --diary-ink on page-edge/vignette ${DIARY_PAPER_EDGE}: ${ratio(DIARY_INK, DIARY_PAPER_EDGE).toFixed(2)}:1`);
console.log('');
console.log('| Lvl | --soak | soak colour | --gilt-live (frame) | ink-on-paper | gilt-on-paper* |');
console.log('|----:|-------:|-------------|---------------------|-------------:|---------------:|');
for (const lvl of [1, 2, 3, 4, 5]) {
  const gl = giltLive(lvl);
  const inkC = ratio(DIARY_INK, DIARY_PAPER).toFixed(2);
  const giltC = ratio(gl, DIARY_PAPER).toFixed(2);
  console.log(`| ${lvl} | ${soak(lvl).toFixed(2)} | ${soakColor(lvl)} | ${gl} | ${inkC}:1 | ${giltC}:1 |`);
}
console.log('\n* gilt-on-paper is reported only to show the frame is NOT a legible text pair');
console.log('  (it is decoration, pointer-events:none, inset in the margin). Chapter ink keeps');
console.log('  its own AA-checked pair; the gilt never renders readable body text.');
