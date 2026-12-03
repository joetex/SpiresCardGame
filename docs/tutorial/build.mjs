// Generates the HyperFrames composition for the Spires (v12) tutorial.
// Run: node build.mjs   -> writes index.html and compositions/*.html
// Rules source: README.md, "How to play Spires (v12)" (teaching-order version).
// Order follows the README: idea -> values -> building -> attacking -> setup -> turn -> waves -> winning.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const COMP = path.join(DIR, 'compositions');
fs.rmSync(COMP, { recursive: true, force: true });
fs.mkdirSync(COMP, { recursive: true });

// ---------- palette ----------
const C = {
  ground: '#F3EEE4',
  ink: '#1E2430',
  soft: '#5A5E67',
  red: '#C62F3A',
  black: '#1B1F2A',
  A: '#2C6E9B', // Player A (always left, blue)
  B: '#B3561A', // Player B (always right, orange)
  ok: '#2F8A4E',
  bad: '#C62F3A',
  hl: '#F2B705', // highlight ring on the acting card
};

// ---------- suit glyphs (drawn, not font glyphs) ----------
const SUIT_SHAPES = {
  H: '<path d="M50 90 C20 66 5 49 5 31 C5 15 17 6 30 6 C40 6 47 12 50 20 C53 12 60 6 70 6 C83 6 95 15 95 31 C95 49 80 66 50 90Z"/>',
  D: '<path d="M50 3 L87 50 L50 97 L13 50Z"/>',
  S: '<path d="M50 4 C36 24 8 40 8 60 C8 74 19 82 30 82 C38 82 44 78 47 73 C46 83 42 90 34 96 L66 96 C58 90 54 83 53 73 C56 78 62 82 70 82 C81 82 92 74 92 60 C92 40 64 24 50 4Z"/>',
  C: '<circle cx="50" cy="27" r="19"/><circle cx="27" cy="58" r="19"/><circle cx="73" cy="58" r="19"/><path d="M45 50 L55 50 C55 76 60 88 67 96 L33 96 C40 88 45 76 45 50Z"/>',
};
const isRed = (s) => s === 'H' || s === 'D';
const suitSvg = (s) => `<svg viewBox="0 0 100 100" fill="currentColor">${SUIT_SHAPES[s]}</svg>`;
// inline suit icon for text: {S} {H} {D} {C}
const ico = (s) => `<span class="ico ${isRed(s) ? 'red' : 'black'}">${suitSvg(s)}</span>`;
const fmt = (t) => t.replace(/\{([SHDC])\}/g, (_, s) => ico(s));

// ---------- card geometry (em-based; font-size sets scale) ----------
const FS = 24; // default card font-size -> 149 x 209
const cw = (fs = FS) => 6.2 * fs;
const ch = (fs = FS) => 8.7 * fs;
const DYF = 2.8; // tower story offset in em
const BASE = 860; // tower base line (bottom of foundation card)
const TX = { A: 600, B: 1320 }; // tower centre x, same in every scene
function storyPos(tx, i, base = BASE, fs = FS) {
  return { x: Math.round(tx - cw(fs) / 2), y: Math.round(base - ch(fs) - i * DYF * fs) };
}
const sp = (p, i) => storyPos(TX[p], i);

// ---------- scene builder ----------
class Scene {
  constructor(id, dur) {
    this.id = id;
    this.dur = dur;
    this.html = [];
    this.js = [];
    this.pos = {};
    this.n = 0;
  }
  uid(k) {
    return `${this.id}-${k}`;
  }
  add(h) {
    this.html.push(h);
  }
  tw(code) {
    this.js.push(code);
  }
  card(k, rank, s, x, y, { fs = FS, z = 10, op = 0 } = {}) {
    const id = this.uid(k);
    const face = ['J', 'Q', 'K'].includes(rank) ? ' face' : '';
    this.pos[id] = { x, y, fs };
    this.add(
      `<div id="${id}" class="card ${isRed(s) ? 'red' : 'black'}${face}" data-layout-allow-overlap data-layout-allow-occlusion style="left:${x}px;top:${y}px;font-size:${fs}px;z-index:${z};opacity:${op}">` +
        `<div class="hl"></div>` +
        `<div class="ix ix-t"><b>${rank}</b>${suitSvg(s)}</div>` +
        `<div class="pip">${suitSvg(s)}</div>` +
        `<div class="ix ix-b"><b>${rank}</b>${suitSvg(s)}</div></div>`,
    );
    return id;
  }
  back(k, x, y, { fs = FS, z = 10, op = 0 } = {}) {
    const id = this.uid(k);
    this.pos[id] = { x, y, fs };
    this.add(
      `<div id="${id}" class="card back" data-layout-allow-overlap data-layout-allow-occlusion style="left:${x}px;top:${y}px;font-size:${fs}px;z-index:${z};opacity:${op}"><div class="bk"></div></div>`,
    );
    return id;
  }
  text(k, html, style, cls = 'txt', op = 0, attrs = '') {
    const id = this.uid(k);
    const ign = cls === 'pile' ? ' data-layout-ignore' : '';
    this.add(`<div id="${id}" class="${cls}"${ign}${attrs} data-layout-allow-overlap style="${style};opacity:${op}">${fmt(html)}</div>`);
    return id;
  }
  // caption line at the top of the frame
  cap(html, t0, t1, cls = 'cap') {
    const id = this.text('cap' + this.n++, html, '', cls);
    this.show(id, t0, { blur: true });
    if (t1 != null && t1 < this.dur) this.hide(id, t1 - 0.22);
    return id;
  }
  show(id, t, { dy = 24, dur = 0.5, ease = 'expo.out', blur = false } = {}) {
    if (blur)
      this.tw(`tl.fromTo('#${id}',{opacity:0,filter:'blur(8px)'},{opacity:1,filter:'blur(0px)',duration:0.25,ease:'power2.out'},${t.toFixed(3)});`);
    else this.tw(`tl.fromTo('#${id}',{opacity:0,y:${dy}},{opacity:1,y:0,duration:${dur},ease:'${ease}'},${t.toFixed(3)});`);
  }
  pop(id, t) {
    this.tw(`tl.fromTo('#${id}',{opacity:0,scale:0.6},{opacity:1,scale:1,duration:0.4,ease:'back.out(2)'},${t.toFixed(3)});`);
  }
  hide(id, t, dur = 0.2) {
    this.tw(`tl.to('#${id}',{opacity:0,duration:${dur},ease:'power2.in'},${t.toFixed(3)});`);
  }
  ring(id, t0, t1) {
    this.tw(`tl.fromTo('#${id} > .hl',{opacity:0},{opacity:1,duration:0.2},${t0.toFixed(3)});`);
    if (t1 != null) this.tw(`tl.to('#${id} > .hl',{opacity:0,duration:0.2},${t1.toFixed(3)});`);
  }
  // element sits at its final CSS position; it flies in from absolute (fx, fy)
  flyIn(id, t, fx, fy, { dur = 0.6, rot = 0 } = {}) {
    const p = this.pos[id];
    this.tw(
      `tl.fromTo('#${id}',{opacity:0,x:${fx - p.x},y:${fy - p.y},rotation:${rot}},{opacity:1,x:0,y:0,rotation:0,duration:${dur},ease:'power3.out',immediateRender:false},${t.toFixed(3)});`,
    );
  }
  moveTo(id, t, x, y, { dur = 0.5, ease = 'power3.inOut', extra = '' } = {}) {
    const p = this.pos[id];
    this.tw(`tl.to('#${id}',{x:${x - p.x},y:${y - p.y},duration:${dur},ease:'${ease}'${extra}},${t.toFixed(3)});`);
  }
  shake(id, t) {
    this.tw(
      `tl.to('#${id}',{keyframes:[{x:-9,duration:0.05},{x:9,duration:0.07},{x:-6,duration:0.06},{x:0,duration:0.05}]},${t.toFixed(3)});`,
    );
  }
  emit() {
    return `<template>
  <style>
    #root { position: absolute; inset: 0; background: ${C.ground}; overflow: hidden; font-family: 'Inter', sans-serif; color: ${C.ink}; }
${SHARED_CSS}
  </style>
  <div id="root" data-composition-id="${this.id}" data-width="1920" data-height="1080">
${this.html.map((h) => '    ' + h).join('\n')}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
${this.js.map((l) => '    ' + l).join('\n')}
    tl.set({}, {}, ${this.dur - 0.05});
    window.__timelines["${this.id}"] = tl;
  </script>
</template>
`;
  }
}

const SHARED_CSS = `
    .card { position: absolute; width: 6.2em; height: 8.7em; border-radius: 0.6em; background: #fff; border: 1px solid #d6d0c4; box-shadow: 0 0.12em 0.45em rgba(30,36,48,0.22); }
    .card.red { color: ${C.red}; }
    .card.black { color: ${C.black}; }
    .card .hl { position: absolute; left: -0.45em; top: -0.45em; right: -0.45em; bottom: -0.45em; border: 0.25em solid ${C.hl}; border-radius: 0.9em; opacity: 0; box-shadow: 0 0 0.8em rgba(242,183,5,0.7); }
    .card .ix { position: absolute; left: 0.4em; display: flex; align-items: center; gap: 0.12em; font: 700 2em/1 'Outfit', sans-serif; }
    .card .ix b { font-weight: 700; letter-spacing: -0.04em; }
    .card .ix svg { width: 0.72em; height: 0.72em; }
    .card .ix-t { top: 0.3em; }
    .card .ix-b { bottom: 0.32em; }
    .card .pip { position: absolute; left: 1.7em; top: 2.75em; width: 2.8em; height: 2.8em; }
    .card .pip svg { width: 100%; height: 100%; }
    .card.face .pip { left: 1.45em; top: 2.5em; width: 3.3em; height: 3.3em; border: 0.12em solid currentColor; border-radius: 0.4em; padding: 0.55em; opacity: 0.9; }
    .card.back { background: #fff; padding: 0.35em; }
    .card.back .bk { width: 100%; height: 100%; border-radius: 0.35em; background: repeating-linear-gradient(45deg, #3b4a6b 0 0.35em, #50628a 0.35em 0.7em); }
    .ico { display: inline-block; width: 0.8em; height: 0.8em; vertical-align: -0.06em; }
    .ico svg { width: 100%; height: 100%; display: block; }
    .ico.red { color: ${C.red}; } .ico.black { color: ${C.black}; }
    .cap { position: absolute; left: 160px; right: 160px; top: 64px; text-align: center; font: 700 58px/1.15 'Outfit', sans-serif; color: ${C.ink}; }
    .sub { position: absolute; left: 160px; right: 160px; top: 146px; text-align: center; font: 400 34px/1.3 'Inter', sans-serif; color: ${C.soft}; }
    .sub b { color: ${C.ink}; }
    .txt { position: absolute; }
    .lbl { position: absolute; padding: 10px 20px; border-radius: 14px; background: ${C.ink}; color: #fff; font: 700 34px/1.1 'Outfit', sans-serif; white-space: nowrap; z-index: 80; box-shadow: 0 6px 18px rgba(0,0,0,0.18); }
    .lbl.ok { background: ${C.ok}; } .lbl.bad { background: ${C.bad}; } .lbl.A { background: ${C.A}; } .lbl.B { background: ${C.B}; }
    .lbl .ico.red, .lbl .ico.black { color: #fff; }
    .mline { position: absolute; left: 520px; width: 880px; text-align: center; z-index: 80; }
    .mline span { display: inline-block; padding: 10px 22px; border-radius: 14px; color: #fff; font: 700 36px/1.1 'Outfit', sans-serif; white-space: nowrap; box-shadow: 0 6px 18px rgba(0,0,0,0.18); background: ${C.ink}; }
    .mline span.ok { background: ${C.ok}; } .mline span.bad { background: ${C.bad}; } .mline span.A { background: ${C.A}; } .mline span.B { background: ${C.B}; }
    .mline .ico.red, .mline .ico.black { color: #fff; }
    .pname { position: absolute; width: 360px; text-align: center; font: 800 30px/1 'Outfit', sans-serif; letter-spacing: 0.12em; }
    .pname.A { color: ${C.A}; } .pname.B { color: ${C.B}; }
    .hcount { position: absolute; width: 240px; text-align: center; font: 800 32px/1 'Outfit', sans-serif; }
    .hcount.A { color: ${C.A}; } .hcount.B { color: ${C.B}; }
    .pile { position: absolute; width: 124px; text-align: center; font: 600 20px/1 'Inter', sans-serif; letter-spacing: 0.14em; color: ${C.soft}; }
    .slot { position: absolute; border-radius: 12px; border: 3px dashed #c9c2b4; }
    .turn { position: absolute; padding: 8px 18px; border-radius: 30px; font: 700 30px/1 'Outfit', sans-serif; color: #fff; z-index: 70; }
    .turn.A { background: ${C.A}; } .turn.B { background: ${C.B}; }
    .xmark { position: absolute; font: 900 130px/1 'Outfit', sans-serif; color: ${C.bad}; z-index: 90; }
`;

// ---------- board: towers, hands, piles (same positions in every scene) ----------
const HAND_FS = 14;
const HAND_CX = { A: 290, B: 1630 };
const HAND_Y = 680;
const HAND_MAX = 8;
const DRAW = { x: Math.round(960 - cw() - 12), y: Math.round(BASE - ch()) };
const DISC = { x: 972, y: Math.round(BASE - ch()) };
function handSlot(p, i) {
  const w = cw(HAND_FS);
  const step = 34;
  const total = w + (HAND_MAX - 1) * step;
  return { x: Math.round(HAND_CX[p] - total / 2 + i * step), y: HAND_Y };
}
const countText = (n) => (n === 0 ? 'no cards' : `${n} card${n === 1 ? '' : 's'}`);

// A hand: face-down fan with a live card count above it.
function makeHand(S, p, n) {
  const backs = [];
  for (let i = 0; i < HAND_MAX; i++) {
    const s = handSlot(p, i);
    backs.push(S.back(`h${p}${i}`, s.x, s.y, { fs: HAND_FS, z: 5 + i, op: i < n ? 1 : 0 }));
  }
  const style = `left:${HAND_CX[p] - 120}px;top:${HAND_Y - 50}px`;
  const H = { p, n, backs, k: 0 };
  H.cnt = S.text(`hc${p}0`, countText(n), style, `hcount ${p}`, 1);
  S.text(`hl${p}`, 'HAND', `left:${HAND_CX[p] - 62}px;top:${HAND_Y + ch(HAND_FS) + 14}px`, 'pile', 1);
  H.setCount = (m, t) => {
    S.tw(`tl.set('#${H.cnt}',{opacity:0},${t.toFixed(3)});`);
    H.k++;
    H.cnt = S.text(`hc${p}${H.k}`, countText(m), style, `hcount ${p}`);
    S.tw(`tl.fromTo('#${H.cnt}',{opacity:0,scale:0.8},{opacity:1,scale:1,duration:0.15,ease:'power2.out'},${t.toFixed(3)});`);
  };
  H.set = (m, t) => {
    for (let i = m; i < H.n; i++) S.hide(backs[i], t, 0.15);
    for (let i = H.n; i < m; i++)
      S.tw(`tl.fromTo('#${backs[i]}',{opacity:0,y:-20},{opacity:1,y:0,duration:0.3,ease:'expo.out',immediateRender:false},${(t + i * 0.06).toFixed(3)});`);
    H.setCount(m, t);
    H.n = m;
  };
  H.draw = (t) => {
    const i = H.n;
    S.flyIn(backs[i], t, DRAW.x, DRAW.y, { dur: 0.6 });
    H.setCount(i + 1, t + 0.5);
    H.n = i + 1;
  };
  return H;
}
// play a card out of a hand: one back disappears, the face card flies from there to (x, y)
function play(S, H, k, rank, suit, x, y, t, z = 60) {
  const from = handSlot(H.p, Math.max(0, H.n - 1));
  H.set(H.n - 1, t);
  const id = S.card(k, rank, suit, x, y, { z });
  S.flyIn(id, t, from.x, from.y, { dur: 0.6, rot: H.p === 'A' ? -12 : 12 });
  return id;
}
// state: { A: [[rank,suit]...], B: [...], hand: {A, B}, disc: [rank,suit]|null }
function board(S, st, { players = ['A', 'B'], hands = true } = {}) {
  const ids = { A: [], B: [] };
  const H = {};
  for (const p of players) {
    (st[p] || []).forEach((c, i) => {
      const { x, y } = sp(p, i);
      ids[p].push(S.card(`${p}${i}`, c[0], c[1], x, y, { z: 10 + i, op: 1 }));
    });
    S.text(`name${p}`, `PLAYER ${p}`, `left:${TX[p] - 180}px;top:${BASE + 22}px`, `pname ${p}`, 1);
    if (hands) H[p] = makeHand(S, p, st.hand[p]);
  }
  S.add(`<div class="slot" style="left:${DISC.x}px;top:${DISC.y}px;width:${cw()}px;height:${ch()}px"></div>`);
  S.back('draw1', DRAW.x + 4, DRAW.y + 4, { z: 2, op: 1 });
  S.back('draw2', DRAW.x, DRAW.y, { z: 3, op: 1 });
  S.text('pl1', 'DRAW', `left:${DRAW.x + (cw() - 124) / 2}px;top:${DRAW.y + ch() + 12}px`, 'pile', 1);
  S.text('pl2', 'DISCARD', `left:${DISC.x + (cw() - 124) / 2}px;top:${DISC.y + ch() + 12}px`, 'pile', 1);
  if (st.disc) S.card('disc0', st.disc[0], st.disc[1], DISC.x, DISC.y, { z: 4, op: 1 });
  return { ids, H };
}
let discZ = 20;
function toDiscard(S, id, t, rot = 0) {
  const p = S.pos[id];
  const sc = p.fs !== FS ? `,scale:${FS / p.fs},transformOrigin:'0 0'` : '';
  S.tw(`tl.set('#${id}',{zIndex:${discZ++}},${(t + 0.35).toFixed(3)});`);
  S.tw(`tl.to('#${id}',{x:${DISC.x - p.x},y:${DISC.y - p.y},rotation:${rot}${sc},duration:0.6,ease:'power3.inOut'},${t.toFixed(3)});`);
}
// a centred maths line above the piles (line 0, 1, 2)
function mline(S, html, cls, line, t0, t1) {
  const id = S.text('m' + S.n++, `<span class="${cls}">${html}</span>`, `top:${280 + line * 72}px`, 'mline');
  S.pop(id, t0);
  if (t1 != null && t1 < S.dur) S.hide(id, t1);
  return id;
}
// a label beside a card
function tag(S, html, cls, x, y, t0, t1) {
  const id = S.text('t' + S.n++, html, `left:${x}px;top:${y}px`, `lbl ${cls}`);
  S.pop(id, t0);
  if (t1 != null && t1 < S.dur) S.hide(id, t1);
  return id;
}
function turnPill(S, p, t0, t1) {
  const id = S.text(`turn${S.n++}`, `${p}'s turn`, `left:${TX[p] - 70}px;top:${BASE + 62}px`, `turn ${p}`);
  S.pop(id, t0);
  if (t1 != null && t1 < S.dur) S.hide(id, t1 - 0.2);
  return id;
}
// landing spot for an attack card next to the top story of a tower
function landOn(target, idx, dx = 0) {
  const s = sp(target, idx);
  const off = (target === 'A' ? 1 : -1) * Math.round(0.56 * cw());
  return { x: s.x + off + dx, y: s.y - Math.round(0.34 * ch()) };
}
function xMark(S, x, y, t0, t1) {
  const id = S.text('x' + S.n++, '✕', `left:${x}px;top:${y}px`, 'xmark');
  S.pop(id, t0);
  if (t1 != null) S.hide(id, t1);
  return id;
}

const scenes = [];

// =====================================================================
// 1. HOOK
{
  const S = new Scene('hook', 9);
  const title = S.text('title', 'SPIRES', `left:0;right:0;top:330px;text-align:center;font:900 220px/1 Outfit,sans-serif;letter-spacing:0.05em;color:${C.ink}`, 'txt', 1);
  const sub = S.text('stl', 'Build High, Knock Them Down', `left:0;right:0;top:575px;text-align:center;font:700 54px/1 Outfit,sans-serif;color:${C.ink}`, 'txt', 1);
  const sub2 = S.text('stl2', 'How to play &middot; rules v12', `left:0;right:0;top:660px;text-align:center;font:600 36px/1 Inter,sans-serif;color:${C.soft}`, 'txt', 1);
  S.hide(sub2, 1.4, 0.3);
  S.hide(title, 1.4, 0.3);
  S.hide(sub, 1.4, 0.3);
  const A = [['K', 'S'], ['9', 'D'], ['7', 'C']];
  const B = [['Q', 'C'], ['8', 'H'], ['5', 'S']];
  const ids = { A: [], B: [] };
  for (const [p, arr] of [['A', A], ['B', B]]) {
    arr.forEach((c, i) => {
      const s = sp(p, i);
      const id = S.card(`${p}${i}`, c[0], c[1], s.x, s.y, { z: 10 + i });
      S.flyIn(id, 1.7 + i * 0.25 + (p === 'B' ? 0.12 : 0), s.x, s.y - 220, { dur: 0.5 });
      ids[p].push(id);
    });
    const nm = S.text(`name${p}`, `PLAYER ${p}`, `left:${TX[p] - 180}px;top:${BASE + 22}px`, `pname ${p}`);
    S.show(nm, 1.8, { dy: 0 });
  }
  S.cap('Build your tower. Knock down theirs.', 2.6, 6.0);
  // A builds a story
  const s3 = sp('A', 3);
  const b = S.card('b', '6', 'C', s3.x, s3.y, { z: 13 });
  S.flyIn(b, 3.0, 100, 700, { dur: 0.6, rot: -12 });
  // A throws a card at B's top story
  const L = landOn('B', 2);
  const a = S.card('a', '9', 'C', L.x, L.y, { z: 40 });
  S.flyIn(a, 4.0, 100, 700, { dur: 0.6, rot: -12 });
  S.shake(ids.B[2], 4.6);
  S.tw(`tl.to('#${ids.B[2]}',{x:240,y:420,rotation:40,opacity:0,duration:0.8,ease:'power2.in'},5.0);`);
  S.tw(`tl.to('#${a}',{x:300,y:460,rotation:30,opacity:0,duration:0.8,ease:'power2.in'},5.05);`);
  S.cap('First to <b>10 stories</b> wins.', 6.0);
  scenes.push(S);
}

// =====================================================================
// 2. CARD VALUES
{
  const S = new Scene('values', 6.5);
  S.cap('Each card is worth its number', 0.2);
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const suits = ['S', 'H', 'C', 'D'];
  const fs = 18;
  const step = cw(fs) + 14;
  const x0 = Math.round(960 - (13 * cw(fs) + 12 * 14) / 2);
  ranks.forEach((r, i) => {
    const x = Math.round(x0 + i * step);
    const id = S.card('v' + i, r, suits[i % 4], x, 380, { fs, z: 10 + i });
    S.flyIn(id, 0.6 + i * 0.1, x, 320, { dur: 0.45 });
    const n = S.text('n' + i, String(i + 1), `left:${x}px;top:${380 + ch(fs) + 24}px;width:${cw(fs)}px;text-align:center;font:800 56px/1 Outfit,sans-serif;color:${C.ink}`);
    S.show(n, 1.8 + i * 0.1, { dy: 14 });
  });
  for (const i of [0, 10, 11, 12]) S.ring(S.uid('v' + i), 3.4, 5.6);
  scenes.push(S);
}

// =====================================================================
// 3. BUILDING (Player A only)
{
  const S = new Scene('build', 23);
  const H = board(S, { A: [], hand: { A: 7 }, disc: null }, { players: ['A'] }).H.A;
  const lx = (i) => sp('A', i).x + cw() + 30;
  const ly = (i) => sp('A', i).y + 6;
  // Foundation
  S.cap('Your tower starts with a <b>Foundation</b>', 0.2, 3.6);
  const f0 = play(S, H, 'f0', '10', 'C', sp('A', 0).x, sp('A', 0).y, 0.8, 10);
  tag(S, 'Foundation · story 1', 'A', lx(0), ly(0) + 40, 1.5, 3.4);
  // 8 on 10
  S.cap('Each new story: <b>equal or lower</b>', 3.6, 7.0);
  const f1 = play(S, H, 'f1', '8', 'S', sp('A', 1).x, sp('A', 1).y, 4.0, 11);
  S.ring(f1, 4.6, 6.8);
  tag(S, '8 ≤ 10 ✓', 'ok', lx(1), ly(1), 4.7, 6.8);
  // 9 on 8 rejected
  S.cap('Stories must go <b>down</b>', 7.0, 10.6);
  const p2 = sp('A', 2);
  const try9 = play(S, H, 'try9', '9', 'C', p2.x, p2.y - 30, 7.4, 30);
  S.ring(try9, 8.0, 9.9);
  xMark(S, p2.x + 30, p2.y + 20, 8.0, 9.9);
  tag(S, '9 > 8 ✗', 'bad', lx(2), ly(2) - 30, 8.0, 9.9);
  {
    const back = handSlot('A', H.n);
    S.tw(`tl.to('#${try9}',{x:${back.x - p2.x},y:${back.y - (p2.y - 30)},opacity:0,duration:0.45,ease:'power3.in'},10.0);`);
    H.set(H.n + 1, 10.3);
  }
  // Hearts
  S.cap('{H} <b>Hearts</b> ignore this rule', 10.6, 15.0);
  const kh = play(S, H, 'kh', 'K', 'H', p2.x, p2.y, 11.2, 12);
  S.ring(kh, 11.8, 14.6);
  tag(S, 'K on 8 — Heart ✓', 'ok', lx(2), ly(2), 11.9, 14.6);
  // Diamonds
  S.cap('{D} <b>Diamonds</b> draw a card', 15.0);
  const p3 = sp('A', 3);
  const fd = play(S, H, 'fd', '5', 'D', p3.x, p3.y, 15.6, 13);
  S.ring(fd, 16.2, 21.5);
  tag(S, '5 ≤ 13 ✓', 'ok', lx(3), ly(3), 16.3, 21.5);
  H.draw(17.6);
  tag(S, '+1 card', 'A', HAND_CX.A - 70, HAND_Y - 120, 18.2, 21.5);
  void f0;
  scenes.push(S);
}

// =====================================================================
// 4. ATTACKING: plain cards (B attacks A)
const atkState = {
  A: [['10', 'C'], ['8', 'S'], ['K', 'H'], ['5', 'D']],
  B: [['9', 'D'], ['6', 'C'], ['4', 'S']],
  hand: { A: 4, B: 7 },
  disc: null,
};
{
  const S = new Scene('attack', 24);
  const { ids, H } = board(S, atkState);
  // hit
  S.cap('Attack: throw a card at the <b>top</b> story', 0.2, 4.6);
  const L3 = landOn('A', 3);
  const c7 = play(S, H.B, 'c7', '7', 'D', L3.x, L3.y, 1.0);
  S.ring(c7, 1.6, 3.9);
  S.ring(ids.A[3], 1.6, 3.9);
  mline(S, '7 ≥ 5 → HIT ✓', 'ok', 0, 1.8, 4.4);
  S.shake(ids.A[3], 1.8);
  S.cap('Hit! Both cards are discarded', 4.6, 8.0);
  toDiscard(S, ids.A[3], 4.4, -6);
  toDiscard(S, c7, 4.6, 4);
  // miss
  const L2 = landOn('A', 2);
  S.cap('Lower? A <b>miss</b>, card discarded anyway', 8.0, 12.0);
  const c4 = play(S, H.B, 'c4', '4', 'C', L2.x, L2.y, 8.4);
  S.ring(c4, 9.0, 11.0);
  S.ring(ids.A[2], 9.0, 11.0);
  mline(S, '4 < 13 → MISS ✗', 'bad', 0, 9.1, 11.6);
  S.shake(c4, 9.1);
  toDiscard(S, c4, 11.0, -3);
  // A builds Q on K
  S.cap('A builds a Queen on top', 12.0, 15.4);
  const qc = play(S, H.A, 'qc', 'Q', 'C', sp('A', 3).x, sp('A', 3).y, 12.4, 13);
  S.ring(qc, 13.0, 15.0);
  tag(S, '12 ≤ 13 ✓', 'ok', sp('A', 3).x - 220, sp('A', 3).y + 6, 13.1, 15.0);
  // pair
  S.cap('A <b>pair</b> counts as its sum', 15.4);
  const p1 = play(S, H.B, 'p1', '6', 'C', L3.x - 30, L3.y, 15.8);
  const p2 = play(S, H.B, 'p2', '6', 'H', L3.x + 40, L3.y + 12, 15.95, 61);
  S.ring(p1, 16.6, 19.4);
  S.ring(p2, 16.6, 19.4);
  S.ring(qc, 16.6, 19.4);
  mline(S, '6 + 6 = 12 ≥ 12 → HIT ✓', 'ok', 0, 16.8, 22.2);
  S.shake(qc, 16.8);
  toDiscard(S, qc, 19.6, -5);
  toDiscard(S, p1, 19.8, 6);
  toDiscard(S, p2, 20.0, -2);
  scenes.push(S);
  atkState.hand = { A: 3, B: 3 };
  atkState.disc = ['6', 'H'];
  atkState.A = [['10', 'C'], ['8', 'S'], ['K', 'H']];
}

// =====================================================================
// 5. SPECIAL ATTACKERS: Spades, Aces, Clubs
{
  const S = new Scene('special', 20.8);
  const { ids, H } = board(S, atkState);
  // Spade smashes through
  S.cap('{S} <b>Spades</b> smash through', 0.2, 11.0);
  const L = landOn('B', 2);
  const j = play(S, H.A, 'j', 'J', 'S', L.x, L.y, 0.8);
  S.ring(j, 1.4, 9.4);
  S.ring(ids.B[2], 1.4, 2.6);
  mline(S, '11 ≥ 4 → HIT ✓', 'ok', 0, 1.6, 10.6);
  S.shake(ids.B[2], 1.6);
  toDiscard(S, ids.B[2], 2.8, -6);
  const s1 = sp('B', 1);
  S.moveTo(j, 3.6, s1.x - Math.round(0.56 * cw()), s1.y - Math.round(0.34 * ch()), { dur: 0.5 });
  S.ring(ids.B[1], 4.1, 5.6);
  mline(S, '11 − 4 = 7 left over · 7 ≥ 6 → HIT ✓', 'ok', 1, 4.2, 10.6);
  S.shake(ids.B[1], 4.2);
  toDiscard(S, ids.B[1], 5.8, 4);
  const s0 = sp('B', 0);
  S.moveTo(j, 6.6, s0.x - Math.round(0.56 * cw()), s0.y - Math.round(0.34 * ch()), { dur: 0.5 });
  S.ring(ids.B[0], 7.1, 9.4);
  mline(S, '7 − 6 = 1 · 1 < 9 → stop', 'bad', 2, 7.2, 10.6);
  S.shake(ids.B[0], 7.2);
  toDiscard(S, j, 9.6, -3);
  // Ace
  S.cap('<b>Aces</b> kill J, Q and K', 11.0, 17.4);
  const L2 = landOn('A', 2);
  const ace = play(S, H.B, 'ace', 'A', 'C', L2.x, L2.y, 11.4);
  S.ring(ace, 12.0, 15.0);
  S.ring(ids.A[2], 12.0, 15.0);
  mline(S, 'Ace (1) vs King → DESTROYED ✓', 'ok', 0, 12.2, 15.2);
  S.shake(ids.A[2], 12.2);
  toDiscard(S, ids.A[2], 15.2, -8);
  toDiscard(S, ace, 15.4, 5);
  // Clubs
  S.cap('{C} <b>Clubs</b>: no power', 17.4);
  scenes.push(S);
  atkState.hand = { A: 2, B: 2 };
  atkState.disc = ['A', 'C'];
  atkState.A = [['10', 'C'], ['8', 'S']];
  atkState.B = [['9', 'D']];
}

// =====================================================================
// 6. TOPPLE
{
  const S = new Scene('topple', 8.5);
  const { ids, H } = board(S, atkState);
  S.cap('Destroy the <b>Foundation</b> → toppled!', 0.2);
  const L = landOn('B', 0);
  const k = play(S, H.A, 'k', 'K', 'C', L.x, L.y, 0.9);
  S.ring(k, 1.5, 3.2);
  S.ring(ids.B[0], 1.5, 3.2);
  mline(S, '13 ≥ 9 → HIT ✓', 'ok', 0, 1.7, 7.9);
  S.shake(ids.B[0], 1.7);
  toDiscard(S, ids.B[0], 3.3, 6);
  toDiscard(S, k, 3.5, -4);
  mline(S, 'B has no stories left: toppled', 'B', 1, 4.3);
  scenes.push(S);
}

// =====================================================================
// 7. SETUP (both players, the real start of a game)
const game = {
  A: [['10', 'C'], ['8', 'S'], ['Q', 'H']],
  B: [['9', 'D'], ['6', 'C'], ['4', 'S']],
};
{
  const S = new Scene('setup', 22);
  board(S, { A: [], B: [], hand: { A: 0, B: 0 }, disc: null }, { hands: false });
  const handA = [['10', 'C'], ['8', 'S'], ['Q', 'H'], ['5', 'D'], ['J', 'S'], ['3', 'D'], ['7', 'C'], ['2', 'S'], ['6', 'H'], ['K', 'D']];
  const fs = HAND_FS;
  const rowY = 250;
  const rowX = (i) => Math.round(TX.A - (cw(fs) + 9 * 62) / 2 + i * 62);
  const bX = (i) => Math.round(TX.B - (cw(fs) + 9 * 40) / 2 + i * 40);
  S.cap('Setup: deal <b>10 cards</b> each', 0.2, 3.2);
  const aIds = handA.map((c, i) => {
    const id = S.card('ha' + i, c[0], c[1], rowX(i), rowY, { fs, z: 30 + i });
    S.flyIn(id, 0.6 + i * 0.1, DRAW.x, DRAW.y, { dur: 0.45 });
    return id;
  });
  const bIds = Array.from({ length: 10 }, (_, i) => {
    const id = S.back('hb' + i, bX(i), rowY, { fs, z: 30 + i });
    S.flyIn(id, 0.65 + i * 0.1, DRAW.x, DRAW.y, { dur: 0.45 });
    return id;
  });
  const steps = [
    { t: 3.2, cap: 'Pick a <b>Foundation</b>, reveal together', a: '', b: '' },
    { t: 7.0, cap: '2nd story: follow the stacking rule', a: '8 ≤ 10 ✓', b: '6 ≤ 9 ✓' },
    { t: 10.8, cap: '3rd story: same rule (or a {H})', a: 'Q on 8 — Heart ✓', b: '4 ≤ 6 ✓' },
  ];
  steps.forEach((stp, i) => {
    S.cap(stp.cap, stp.t, stp.t + 3.8);
    const pa = sp('A', i);
    const pb = sp('B', i);
    S.hide(aIds[i], stp.t + 0.5, 0.1);
    const ta = S.card('ta' + i, game.A[i][0], game.A[i][1], pa.x, pa.y, { z: 10 + i });
    S.flyIn(ta, stp.t + 0.5, rowX(i), rowY, { dur: 0.6 });
    S.hide(bIds[9 - i], stp.t + 0.5, 0.1);
    const tb = S.card('tb' + i, game.B[i][0], game.B[i][1], pb.x, pb.y, { z: 10 + i });
    S.flyIn(tb, stp.t + 0.5, bX(9 - i), rowY, { dur: 0.6 });
    if (stp.a) {
      tag(S, stp.a, 'ok', pa.x + cw() + 30, pa.y + 6, stp.t + 1.2, stp.t + 3.5);
      tag(S, stp.b, 'ok', pb.x + cw() + 30, pb.y + 6, stp.t + 1.2, stp.t + 3.5);
    } else {
      tag(S, 'Foundation', 'A', pa.x + cw() + 30, pa.y + 46, stp.t + 1.2, stp.t + 3.5);
      tag(S, 'Foundation', 'B', pb.x + cw() + 30, pb.y + 46, stp.t + 1.2, stp.t + 3.5);
    }
  });
  // 7 left: move into the usual hand spots
  S.cap('3 stories built, <b>7 cards</b> left in hand', 14.6, 18.4);
  for (let i = 3; i < 10; i++) {
    const s = handSlot('A', i - 3);
    S.moveTo(aIds[i], 15.0 + (i - 3) * 0.04, s.x, s.y, { dur: 0.6 });
  }
  for (let i = 0; i < 7; i++) {
    const s = handSlot('B', i);
    S.moveTo(bIds[i], 15.0 + i * 0.04, s.x, s.y, { dur: 0.6 });
  }
  for (const p of ['A', 'B']) {
    const c = S.text('cnt' + p, '7 cards', `left:${HAND_CX[p] - 120}px;top:${HAND_Y - 50}px`, `hcount ${p}`);
    S.pop(c, 15.7);
    S.text(`hl${p}`, 'HAND', `left:${HAND_CX[p] - 62}px;top:${HAND_Y + ch(HAND_FS) + 14}px`, 'pile', 1);
  }
  S.cap('The <b>lower Foundation</b> goes first', 18.4);
  mline(S, '9 < 10 → B goes first', 'B', 0, 18.9);
  mline(S, 'tie: coin flip · 3–4 players: random', '', 1, 19.4);
  turnPill(S, 'B', 19.0);
  scenes.push(S);
}

// =====================================================================
// 8. YOUR TURN recap
{
  const S = new Scene('turn', 6.6);
  S.cap('Your turn', 0.2);
  const box = (k, x, title, body, t) => {
    const id = S.text(
      k,
      `<div style="font:900 64px/1 Outfit,sans-serif;letter-spacing:0.06em;margin-bottom:22px">${title}</div><div style="font:400 40px/1.3 Inter,sans-serif">${body}</div>`,
      `left:${x}px;top:300px;width:700px;height:360px;padding:50px;border-radius:28px;background:#fff;box-shadow:0 10px 40px rgba(30,36,48,0.12)`,
    );
    S.show(id, t, { dy: 30 });
  };
  const nd = S.text('nd', 'No draw. Take <b>one</b> action:', `left:0;right:0;top:180px;text-align:center;font:400 44px/1.2 Inter,sans-serif;color:${C.ink}`);
  S.show(nd, 0.6, { dy: 0 });
  box('b1', 220, 'BUILD', '<b>1–2 cards</b> onto your tower', 1.2);
  box('b2', 1000, 'ATTACK', 'with <b>1 card</b> or <b>a pair</b>', 1.8);
  const or = S.text('or', 'OR', `left:925px;top:455px;width:70px;text-align:center;font:800 40px/1 Outfit,sans-serif;color:${C.soft}`);
  S.show(or, 1.6, { dy: 0 });
  const n = S.text('n', 'Hold at most 7 cards at the end of your turn.', `left:160px;right:160px;top:740px;text-align:center;font:400 34px/1.4 Inter,sans-serif;color:${C.soft}`);
  S.show(n, 3.0, { dy: 0 });
  scenes.push(S);
}

// =====================================================================
// 9. WAVES (continues the game from setup)
{
  const S = new Scene('waves', 31.6);
  const { ids, H } = board(S, { A: game.A, B: game.B, hand: { A: 7, B: 7 }, disc: null });
  S.cap('Cards come in <b>waves</b>', 0.2, 3.0);
  S.cap('Hands shrink as you play', 3.0, 6.6);
  // montage of turns: counts tick down (B, A, B, A, ...)
  const seq = [
    ['B', 6], ['A', 6], ['B', 5], ['A', 5], ['B', 4], ['A', 4], ['B', 3], ['A', 3], ['A', 2], ['A', 1],
  ];
  seq.forEach(([p, n], i) => H[p].set(n, 3.3 + i * 0.32));
  // A's last card hits B's 4
  S.cap('A plays their last card…', 6.6, 9.4);
  const L = landOn('B', 2);
  const c = play(S, H.A, 'last', '7', 'C', L.x, L.y, 7.0);
  S.ring(c, 7.6, 8.8);
  mline(S, '7 ≥ 4 → HIT ✓', 'ok', 0, 7.7, 9.2);
  S.shake(ids.B[2], 7.7);
  toDiscard(S, ids.B[2], 8.9, -4);
  toDiscard(S, c, 9.1, 3);
  S.cap('A is out of cards: <b>sits out</b>', 9.4, 12.6);
  const so = S.text('so', 'sits out', `left:${HAND_CX.A - 100}px;top:${HAND_Y + 40}px;width:200px;text-align:center;font:700 34px/1 Outfit,sans-serif;color:${C.soft}`);
  S.show(so, 9.8, { dy: 0 });
  // B's last stand
  S.cap('<b>Last stand:</b> throw everything as one attack', 12.6, 20.6);
  S.cap('(or make one normal Build instead)', 13.0, 20.6, 'sub');
  turnPill(S, 'B', 12.8, 20.2);
  const last = [['6', 'S'], ['4', 'C'], ['2', 'H']];
  H.B.set(0, 13.6);
  const bx = (i) => handSlot('B', 0).x + 20 + i * 96;
  const bc = last.map((cc, i) => {
    const id = S.card('bl' + i, cc[0], cc[1], bx(i), HAND_Y - 10, { fs: 14, z: 50 + i });
    S.flyIn(id, 13.6 + i * 0.08, bx(i), HAND_Y + 30, { dur: 0.4 });
    return id;
  });
  const LA = landOn('A', 2);
  bc.forEach((id, i) => S.moveTo(id, 14.8 + i * 0.08, LA.x - 60 + i * 50, LA.y + i * 8, { dur: 0.6, extra: `,scale:${FS / 14},transformOrigin:'0 0'` }));
  bc.forEach((id) => S.ring(id, 15.6, 18.8));
  S.ring(ids.A[2], 15.6, 17.4);
  mline(S, '6 + 4 + 2 = 12 ≥ 12 → HIT ✓', 'ok', 0, 15.8, 20.2);
  S.shake(ids.A[2], 15.8);
  toDiscard(S, ids.A[2], 17.5, 4);
  mline(S, '{S} 12 − 12 = 0 left · stop', 'bad', 1, 18.0, 20.2);
  bc.forEach((id, i) => toDiscard(S, id, 19.0 + i * 0.12, i * 4 - 4));
  // new wave
  S.cap('New wave: <b>7 cards each</b>', 20.6, 24.4);
  S.hide(so, 20.6);
  H.A.set(7, 21.0);
  H.B.set(7, 21.1);
  S.cap('Shortest tower starts <span style="font-weight:400;color:' + C.soft + '">(tie: coin flip)</span>', 24.4, 28.6);
  mline(S, '2 stories vs 2 stories → coin flip', '', 0, 24.9, 28.4);
  S.cap('Deck empty? <b>Shuffle the discards.</b>', 28.6);
  // the discard pile slides over onto the draw pile
  [c, ids.B[2], ids.A[2], ...bc].forEach((id, i) => {
    const p = S.pos[id];
    S.tw(`tl.to('#${id}',{x:${DRAW.x - p.x},y:${DRAW.y - p.y},rotation:0,duration:0.6,ease:'power3.inOut'},${(29.0 + i * 0.05).toFixed(3)});`);
    S.tw(`tl.to('#${id}',{opacity:0,duration:0.2},${(29.7 + i * 0.05).toFixed(3)});`);
  });
  scenes.push(S);
}

// =====================================================================
// 10. WINNING
{
  const S = new Scene('win', 13.6);
  S.cap('Reach <b>10 stories</b>: you win', 0.2, 6.0);
  const tw = [['K', 'S'], ['Q', 'D'], ['J', 'C'], ['10', 'H'], ['9', 'S'], ['8', 'D'], ['7', 'C'], ['6', 'H'], ['5', 'S'], ['4', 'D']];
  const base = 960;
  tw.forEach((c, i) => {
    const p = storyPos(TX.A, i, base, 20);
    const id = S.card('w' + i, c[0], c[1], p.x, p.y, { z: 10 + i, fs: 20 });
    S.flyIn(id, 0.6 + i * 0.3, p.x, p.y - 200, { dur: 0.4 });
    const n = S.text('wn' + i, String(i + 1), `left:${p.x - 70}px;top:${p.y + ch(20) - 52}px;width:50px;text-align:right;font:800 34px/1 Outfit,sans-serif;color:${C.A}`);
    S.show(n, 0.75 + i * 0.3, { dy: 0 });
  });
  tag(S, '10 stories — WIN!', 'A', TX.A + 100, storyPos(TX.A, 9, base, 20).y, 3.9);
  S.cap('…or topple your last opponent', 6.0, 10.0);
  const fp = storyPos(TX.B, 0, base);
  const fd = S.card('fd', '9', 'D', fp.x, fp.y, { z: 10 });
  S.show(fd, 6.2, { dy: 0 });
  const nm = S.text('nm', 'PLAYER B', `left:${fp.x - 370}px;top:${fp.y + 90}px`, 'pname B');
  S.show(nm, 6.2, { dy: 0 });
  const at = S.card('at', '10', 'C', fp.x - 70, fp.y - 60, { z: 30 });
  S.flyIn(at, 6.8, 600, 300, { dur: 0.6, rot: -15 });
  S.shake(fd, 7.4);
  S.tw(`tl.to('#${fd}',{x:200,y:300,rotation:40,opacity:0,duration:0.8,ease:'power2.in'},7.9);`);
  S.tw(`tl.to('#${at}',{x:260,y:320,rotation:30,opacity:0,duration:0.8,ease:'power2.in'},8.0);`);
  tag(S, 'TOPPLED — WIN!', 'A', TX.B - 140, fp.y + 40, 8.6);
  S.cap('3–4 players: play to <b>8 stories</b>', 10.0);
  S.cap('A toppled player is out; last one standing wins.', 10.4, null, 'sub');
  scenes.push(S);
}

// =====================================================================
// 11. QUICK REFERENCE (end card)
{
  const S = new Scene('reference', 10);
  S.cap('<b>Spires</b>: Build High, Knock Them Down', 0.2);
  S.cap('Quick reference', 0.5, null, 'sub');
  const rows = [
    ['Your turn', 'No draw. Build 1–2 cards <b>or</b> attack with 1 card / a pair.'],
    ['Stacking', 'Each new story ≤ the one below it.'],
    ['{H} Hearts', 'Ignore the stacking rule when built.'],
    ['{D} Diamonds', 'Draw 1 card when built.'],
    ['{S} Spades', 'Leftover attack damage carries down.'],
    ['Aces', 'Destroy a J, Q or K they attack.'],
    ['{C} Clubs', 'No power.'],
    ['Out of cards', 'Sit out. Last player: all-in attack or one Build. New wave of 7; shortest tower starts.'],
    ['Win', '10 stories (8 with 3–4 players), or topple the last opponent.'],
  ];
  rows.forEach((r, i) => {
    const y = 205 + i * 84;
    const id = S.text(
      'r' + i,
      `<div style="position:absolute;left:0;top:0;width:330px;font:800 34px/1.2 Outfit,sans-serif;color:${C.ink}">${fmt(r[0])}</div><div style="position:absolute;left:350px;top:0;width:1120px;font:400 32px/1.25 Inter,sans-serif;color:${C.ink}">${fmt(r[1])}</div>`,
      `left:200px;top:${y}px;width:1520px;height:80px;border-top:2px solid #ddd5c6;padding-top:12px`,
    );
    S.show(id, 0.6 + i * 0.12, { dy: 12 });
  });
  scenes.push(S);
}

// ---------- write files ----------
let tstart = 0;
const hosts = [];
for (const S of scenes) {
  fs.writeFileSync(path.join(COMP, `${S.id}.html`), S.emit());
  hosts.push(
    `      <div id="${S.id}" class="clip" data-composition-id="${S.id}" data-composition-src="compositions/${S.id}.html" data-start="${tstart}" data-duration="${S.dur}" data-track-index="1" data-track-kind="graphics" data-width="1920" data-height="1080"></div>`,
  );
  tstart = +(tstart + S.dur).toFixed(3);
}
const total = tstart;
const index = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <title>Spires: Build High, Knock Them Down - how to play</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: ${C.ground}; }
      #bg { position: absolute; inset: 0; background: ${C.ground}; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="1920" data-height="1080">
      <div id="bg"></div>
${hosts.join('\n')}
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
fs.writeFileSync(path.join(DIR, 'index.html'), index);
console.log(`wrote ${scenes.length} scenes, total ${total}s`);
const starts = [];
let acc = 0;
for (const S of scenes) {
  starts.push(`${S.id}@${acc}`);
  acc += S.dur;
}
console.log(starts.join(' '));
