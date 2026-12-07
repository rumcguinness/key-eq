(() => {
'use strict';

/* ---------- music ---------- */
const NOTES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const BLACK = new Set([1,3,6,8,10]);
// Names and order follow Live 12's scale chooser for the ones that exist there.
const SCALES = [
  {id:'minor',      name:'Minor',             iv:[0,2,3,5,7,8,10]},
  {id:'phrygian',   name:'Phrygian',          iv:[0,1,3,5,7,8,10]},
  {id:'dorian',     name:'Dorian',            iv:[0,2,3,5,7,9,10]},
  {id:'harmonic',   name:'Harmonic Minor',    iv:[0,2,3,5,7,8,11]},
  {id:'locrian',    name:'Locrian',           iv:[0,1,3,5,6,8,10]},
  {id:'phrygdom',   name:'Phrygian Dominant', iv:[0,1,4,5,7,8,10]},
  {id:'minpent',    name:'Minor Pentatonic',  iv:[0,3,5,7,10]},
  {id:'major',      name:'Major',             iv:[0,2,4,5,7,9,11]},
  {id:'mixolydian', name:'Mixolydian',        iv:[0,2,4,5,7,9,10]},
  {id:'lydian',     name:'Lydian',            iv:[0,2,4,6,7,9,11]}
];
const DEG = ['1','♭2','2','♭3','3','4','♯4','5','♭6','6','♭7','7'];

const mf = m => 440 * 2 ** ((m - 69) / 12);
const fm = f => 69 + 12 * Math.log2(f / 440);

/* ---------- state ---------- */
const DEF = {root:5, scale:'minor', bpm:132, kick:'fifth', oct:'live', track:'kick'};
let st = {...DEF};
try { Object.assign(st, JSON.parse(localStorage.getItem('keyeq2') || '{}')); } catch (e) {}

function readHash(){
  const p = decodeURIComponent(location.hash.slice(1)).split('/').filter(Boolean);
  if (!p.length) return;
  const r = NOTES.indexOf(p[0]); if (r >= 0) st.root = r;
  if (p[1] && SCALES.some(s => s.id === p[1])) st.scale = p[1];
  if (p[2] && +p[2] >= 60 && +p[2] <= 200) st.bpm = Math.round(+p[2]);
  if (p[3] && TRACKS_IDS.includes(p[3])) st.track = p[3];
}
function save(){
  try { localStorage.setItem('keyeq2', JSON.stringify(st)); } catch (e) {}
  const h = `#${NOTES[st.root]}/${st.scale}/${st.bpm}/${st.track}`;
  if (location.hash !== h) history.replaceState(null, '', h);
}

/* ---------- key context ---------- */
function ctx(){
  const sc = SCALES.find(s => s.id === st.scale);
  const R = st.root, F5 = (R + 7) % 12;
  const inScale = new Set(sc.iv.map(i => (R + i) % 12));
  const at = (pc, lo, hi) => { for (let m = 0; m < 136; m++) if (((m % 12) + 12) % 12 === pc) { const f = mf(m); if (f >= lo && f < hi) return f; } return null; };
  const sub = at(R, 31, 62);
  const kickPc = st.kick === 'root' ? R : F5;
  const kick = at(kickPc, 40, 80);
  const fifth = at(F5, 40, 80);
  const snap = f => { let m = Math.round(fm(f)); for (let d = 0; d < 7; d++) { if (inScale.has(((m+d)%12+12)%12)) return mf(m+d); if (inScale.has(((m-d)%12+12)%12)) return mf(m-d); } return f; };
  return {sc, R, F5, inScale, at, sub, kick, kickPc, fifth, snap,
    rootIn:(lo,hi) => at(R, lo, hi), fifthIn:(lo,hi) => at(F5, lo, hi)};
}

function noteOf(f){
  const m = fm(f), n = Math.round(m), cents = Math.round((m - n) * 100);
  const oct = Math.floor(n / 12) - (st.oct === 'live' ? 2 : 1);
  return {pc:((n%12)+12)%12, name:NOTES[((n%12)+12)%12] + oct, cents};
}
const octName = sciOct => st.oct === 'live' ? sciOct - 1 : sciOct;

/* ---------- tracks ---------- */
const T = {
  LC48:{label:'Low Cut 48', kind:'hp', order:8},
  LC12:{label:'Low Cut 12', kind:'hp', order:2},
  LS:  {label:'Low Shelf',  kind:'ls'},
  BELL:{label:'Bell',       kind:'pk'},
  NOTCH:{label:'Notch',     kind:'notch'},
  HS:  {label:'High Shelf', kind:'hs'},
  HC12:{label:'High Cut 12',kind:'lp', order:2},
  HC48:{label:'High Cut 48',kind:'lp', order:8}
};
const b = (t, f, g, q, why, tonal) => ({t, f, g:g||0, q:q||0.71, why, tonal:!!tonal, on:true});

const TRACKS = [
  {id:'kick', name:'Kick', c:'#ffae2b', make:k => [
    b('LC48', Math.max(20, k.kick*0.62), 0, .71, 'Clears rumble under the fundamental'),
    b('BELL', k.kick, 3, 4, `Weight on the kick, tuned to the ${st.kick}`, true),
    b('BELL', 320, -3, 1.4, 'Box and cardboard. Sweep 250 to 400 Hz'),
    b('BELL', 3800, 2, 1.2, 'Beater click, so it cuts on small speakers')
  ], tip:'Tune the kick itself to the fundamental shown, then EQ.'},
  {id:'sub', name:'Sub', c:'#ff7a3d', make:k => {
    const same = Math.abs(k.kick - k.sub) < .5;
    return [
      b('LC48', Math.max(20, k.sub*.72), 0, .71, 'Just under the lowest note'),
      same ? b('BELL', k.kick, -3, 3, 'Kick and sub share the root. Cut here or sidechain', true)
           : b('BELL', k.kick, -2, 5, 'A dip where the kick lands', true),
      b('BELL', k.sub, 1.5, 2.5, 'Locks the sub on the root', true),
      b('HC48', Math.max(90, k.sub*2.6), 0, .71, 'Keeps it a clean, pure sub')
    ];
  }, tip:'Keep the sub mono. Sidechain it to the kick if the low end pumps unevenly.'},
  {id:'bass', name:'Bass', c:'#e8577a', make:k => {
    const lc = k.sub * 1.6, out = [b('LC48', lc, 0, .71, 'Leaves the octave below to the sub')];
    if (k.kick > lc * 1.05) out.push(b('BELL', k.kick, -4, 4, 'Notch where the kick lands', true));
    else out.push(b('BELL', k.kick*2, -2.5, 4, "Dip at the kick's 2nd harmonic", true));
    out.push(
      b('BELL', k.rootIn(80,160), 2, 1.6, 'Root weight that survives small speakers', true),
      b('BELL', 280, -2.5, 1, 'Mud'),
      b('BELL', k.rootIn(700,1400), 1.5, 2, "Growl on the root's harmonics", true),
      b('HC12', 5000, 0, .71, 'Takes fizz out of the hats\' space')
    );
    return out;
  }, tip:'If there is no separate sub, drop band 1 to the sub high-pass and keep the rest.'},
  {id:'lead', name:'Leads and stabs', c:'#b07cf0', make:k => [
    b('LC48', 160, 0, .71, 'Clears space for kick, sub and bass'),
    b('BELL', 350, -2.5, 1, 'Mud where it stacks with pads'),
    b('BELL', k.rootIn(1000,2000), 2, 2.2, 'Presence on the root', true),
    b('HS', 9000, -2, .71, 'Tames fizz'),
    b('HC12', 14000, 0, .71, 'Softens the top so hats stay in front')
  ], tip:'For stabs, set band 3 by ear to the note that rings most, then check it lands on a scale note.'},
  {id:'pad', name:'Pads and drones', c:'#6f8cff', make:k => [
    b('LC48', k.rootIn(110,220)*.9, 0, .71, 'Just under the root around 150 Hz'),
    b('BELL', 420, -3, .8, 'Boxy build-up'),
    b('BELL', k.fifthIn(600,1200), 1.5, 1.4, 'Lift on the fifth', true),
    b('HS', 8000, -2.5, .71, 'Darker top so it sits behind'),
    b('HC12', 11000, 0, .71, 'Roll off')
  ], tip:'Try M/S mode and set a higher low cut on Mid than on Side, so the centre stays clear for the kick.'},
  {id:'hats', name:'Hats and cymbals', c:'#52c7e0', make:k => [
    b('LC48', 420, 0, .71, 'Nothing below here is needed'),
    b('BELL', 900, -2, 1, 'Clang'),
    b('BELL', 7000, -2.5, 5, 'Sweep for the harsh ring and park the cut there'),
    b('HS', 11000, 2, .71, 'Air')
  ], tip:'Not tonal, so the key does not move these.'},
  {id:'perc', name:'Metal and noise', c:'#5fd39a', make:k => [
    b('LC48', 220, 0, .71, 'Clears the low end'),
    b('BELL', 500, -2, 1, 'Body you do not need'),
    b('BELL', k.rootIn(800,1600), 2.5, 8, 'Tunes the metal: a narrow boost on the root pulls noise into key', true),
    b('BELL', 3000, -3, 6, 'Sweep for the ring that fights the lead'),
    b('HC12', 15000, 0, .71, 'Roll off')
  ], tip:'Made for Metal Fetishist, Field Kit and Perkons noise. Raise band 3 Q for a more pitched ring.'},
  {id:'verb', name:'Reverb return', c:'#c9d36a', make:k => [
    b('LC48', 300, 0, .71, 'No low end in the tail'),
    b('BELL', 600, -2, .8, 'Stops the wash going boxy'),
    b('HS', 4500, -3, .71, 'Darker tail sits further back'),
    b('HC12', 8000, 0, .71, 'Roll off')
  ], tip:'In M/S mode, a low cut of 500 Hz on Mid keeps the centre dry.'},
  {id:'delay', name:'Delay return', c:'#a8b2c0', make:k => [
    b('LC48', 220, 0, .71, 'Keeps repeats out of the bass'),
    b('BELL', 2500, -2, 1, 'Softens repeats under the lead'),
    b('HC12', 6000, 0, .71, 'Each repeat sits darker')
  ], tip:'Times for this tempo are in the timing section below.'}
];
const TRACKS_IDS = TRACKS.map(t => t.id);
readHash();
if (!TRACKS_IDS.includes(st.track)) st.track = 'kick';

// Lay bands out the way you'd set up EQ Eight: 1 low cut, 8 high cut, the rest by frequency.
function layout(list){
  const slots = Array(8).fill(null);
  const hp = list.filter(x => T[x.t].kind === 'hp'), lp = list.filter(x => T[x.t].kind === 'lp');
  const mid = list.filter(x => !['hp','lp'].includes(T[x.t].kind)).sort((a,b) => a.f - b.f);
  if (hp[0]) slots[0] = hp[0];
  if (lp[0]) slots[7] = lp[0];
  mid.forEach((x, i) => slots[1 + i] = x);
  return slots.map(x => x || {t:'BELL', f:0, g:0, q:.71, on:false});
}

/* ---------- filter maths (RBJ biquads at 48 kHz) ---------- */
const FS = 48000;
function coefs(kind, f, g, q){
  const w = 2*Math.PI*f/FS, cs = Math.cos(w), sn = Math.sin(w), A = 10**(g/40), al = sn/(2*q);
  switch(kind){
    case 'pk': return [1+al*A, -2*cs, 1-al*A, 1+al/A, -2*cs, 1-al/A];
    case 'notch': return [1, -2*cs, 1, 1+al, -2*cs, 1-al];
    case 'hp': return [(1+cs)/2, -(1+cs), (1+cs)/2, 1+al, -2*cs, 1-al];
    case 'lp': return [(1-cs)/2, 1-cs, (1-cs)/2, 1+al, -2*cs, 1-al];
    case 'ls': { const s = 2*Math.sqrt(A)*al;
      return [A*((A+1)-(A-1)*cs+s), 2*A*((A-1)-(A+1)*cs), A*((A+1)-(A-1)*cs-s), (A+1)+(A-1)*cs+s, -2*((A-1)+(A+1)*cs), (A+1)+(A-1)*cs-s]; }
    case 'hs': { const s = 2*Math.sqrt(A)*al;
      return [A*((A+1)+(A-1)*cs+s), -2*A*((A-1)+(A+1)*cs), A*((A+1)+(A-1)*cs-s), (A+1)-(A-1)*cs+s, 2*((A-1)-(A+1)*cs), (A+1)-(A-1)*cs-s]; }
  }
}
function magDb(c, f){
  const w = 2*Math.PI*f/FS, c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2*w), s2 = Math.sin(2*w);
  const nr = c[0]+c[1]*c1+c[2]*c2, ni = -(c[1]*s1+c[2]*s2);
  const dr = c[3]+c[4]*c1+c[5]*c2, di = -(c[4]*s1+c[5]*s2);
  return 10*Math.log10((nr*nr+ni*ni)/(dr*dr+di*di) + 1e-30);
}
const BW8 = [.5098, .6013, .9000, 2.5629];
function bandStages(bd){
  const ty = T[bd.t];
  const f = Math.min(bd.f, FS*.45);
  if (ty.order === 8) return BW8.map((qq, i) => coefs(ty.kind, f, 0, i === 3 ? qq * bd.q/.71 : qq));
  if (ty.order === 2) return [coefs(ty.kind, f, 0, bd.q)];
  return [coefs(ty.kind, f, bd.g, bd.q)];
}
function response(bands, freqs){
  const st8 = bands.filter(x => x.on).flatMap(bandStages);
  return freqs.map(f => st8.reduce((a, c) => a + magDb(c, f), 0));
}

/* ---------- display geometry ---------- */
const FMIN = 20, FMAX = 20000, DB = 15, NPTS = 360;
const FREQS = Array.from({length:NPTS}, (_, i) => FMIN * (FMAX/FMIN) ** (i/(NPTS-1)));
const xf = (f, W) => Math.log10(f/FMIN) / Math.log10(FMAX/FMIN) * W;
const fx = (x, W) => FMIN * (FMAX/FMIN) ** (x/W);

const $ = id => document.getElementById(id);
const fmtHz = f => f >= 1000 ? (f/1000).toFixed(f >= 10000 ? 1 : 2).replace(/\.?0+$/,'') + ' kHz' : (f < 100 ? f.toFixed(1) : Math.round(f)) + ' Hz';
const fmtHzParts = f => f >= 1000 ? [(f/1000).toFixed(f >= 10000 ? 1 : 2).replace(/\.?0+$/,''), 'kHz'] : [f < 100 ? f.toFixed(1) : String(Math.round(f)), 'Hz'];
const fmtG = g => (g > 0 ? '+' : g < 0 ? '−' : '') + Math.abs(g).toFixed(1);

let cur = null, anim = null;   // current drawn dB array, tween handle

function drawStatic(svg, k, W, H, top, plotH){
  const yd = d => top + plotH/2 - d/DB * plotH/2;
  let o = `<defs>
    <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="6" fill="var(--clash)"/></pattern>
    <linearGradient id="fillg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--tc)" stop-opacity=".45"/><stop offset="1" stop-color="var(--tc)" stop-opacity=".02"/></linearGradient>
  </defs>`;
  // clash zones below 250 Hz
  clashList(k).forEach(c => {
    for (let m = 0; m < 128; m++) if (m % 12 === c.pc) {
      const f = mf(m); if (f < FMIN || f > 200) continue;
      const x1 = xf(f * 2**(-1/24), W), x2 = xf(f * 2**(1/24), W);
      o += `<rect x="${x1.toFixed(1)}" y="${top}" width="${(x2-x1).toFixed(1)}" height="${plotH}" fill="url(#hatch)" opacity=".16"/>`;
    }
  });
  // frequency grid
  const minor = [30,40,50,60,70,80,90,300,400,500,600,700,800,900,3000,4000,5000,6000,7000,8000,9000];
  minor.forEach(f => { const x = xf(f, W); o += `<line x1="${x}" x2="${x}" y1="${top}" y2="${top+plotH}" stroke="var(--grid)" stroke-width="1" opacity=".5"/>`; });
  const major = W < 560 ? [20,50,100,200,500,1000,2000,5000,10000] : [20,50,100,200,500,1000,2000,5000,10000,20000];
  major.forEach(f => { const x = xf(f, W); o += `<line x1="${x}" x2="${x}" y1="${top}" y2="${top+plotH}" stroke="var(--grid)" stroke-width="1"/>`;
    o += `<text x="${x + (f === 20 ? 4 : f === 20000 ? -4 : 0)}" y="${top+plotH+16}" text-anchor="${f === 20 ? 'start' : f === 20000 ? 'end' : 'middle'}" font-size="11" fill="var(--mute)">${f >= 1000 ? f/1000 + 'k' : f}</text>`; });
  [-12,-6,0,6,12].forEach(d => { const y = yd(d);
    o += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="var(--grid)" stroke-width="1" ${d === 0 ? '' : 'stroke-dasharray="2 4"'}/>`;
    o += `<text x="${W-6}" y="${y-4}" text-anchor="end" font-size="11" fill="var(--mute)">${d > 0 ? '+' + d : d === 0 ? '0 dB' : '−' + Math.abs(d)}</text>`; });
  // scale lines through the whole spectrum
  for (let m = 12; m < 136; m++) {
    const pc = m % 12; if (!k.inScale.has(pc)) continue;
    const f = mf(m); if (f < FMIN || f > FMAX) continue;
    const x = xf(f, W).toFixed(1);
    const isR = pc === k.R, is5 = pc === k.F5;
    const col = isR ? 'var(--root)' : is5 ? 'var(--fifth)' : 'var(--scale)';
    const op = isR ? .55 : is5 ? .4 : .22;
    o += `<line x1="${x}" x2="${x}" y1="${top}" y2="${top+plotH}" stroke="${col}" stroke-width="${isR ? 1.5 : 1}" opacity="${op}"/>`;
    if (isR && f < 9000) o += `<text x="${x}" y="${top-6}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--root)">${noteOf(f).name}</text>`;
  }
  // keyboard ribbon
  const kbY = top + plotH + 24, kbH = H - kbY - 2;
  for (let m = 15; m < 136; m++) {
    const f = mf(m); if (f < FMIN*.97 || f > FMAX*1.03) continue;
    const x1 = Math.max(0, xf(f * 2**(-1/24), W)), x2 = Math.min(W, xf(f * 2**(1/24), W));
    const pc = m % 12;
    let fill = BLACK.has(pc) ? '#12161c' : '#262e39';
    if (pc === k.R) fill = 'var(--root)'; else if (pc === k.F5 && k.inScale.has(pc)) fill = 'var(--fifth)'; else if (k.inScale.has(pc)) fill = 'var(--scale)';
    o += `<rect x="${(x1+.3).toFixed(1)}" y="${kbY + (BLACK.has(pc) ? 0 : 0)}" width="${Math.max(.6, x2-x1-.6).toFixed(1)}" height="${kbH}" fill="${fill}"/>`;
  }
  return o;
}

function curvePath(db, W, top, plotH){
  const yd = d => top + plotH/2 - Math.max(-DB-3, Math.min(DB+3, d))/DB * plotH/2;
  let p = '';
  FREQS.forEach((f, i) => { p += (i ? 'L' : 'M') + xf(f, W).toFixed(1) + ',' + yd(db[i]).toFixed(1); });
  return {line:p, fill:p + `L${W},${top+plotH}L0,${top+plotH}Z`, yd};
}

function render(){
  const k = ctx(), tr = TRACKS.find(t => t.id === st.track);
  const bands = layout(tr.make(k));
  document.documentElement.style.setProperty('--tc', tr.c);

  // hero
  $('kn-root').textContent = NOTES[st.root];
  $('kn-scale').textContent = k.sc.name.toLowerCase();
  document.title = `${NOTES[st.root]} ${k.sc.name.toLowerCase()} at ${st.bpm} BPM · Key EQ`.replace(' · ', ', ');
  $('bpm').value = st.bpm; $('bpmt').textContent = st.bpm;
  document.querySelectorAll('.rk').forEach(el => {
    const pc = +el.dataset.pc; el.setAttribute('aria-pressed', pc === st.root);
    el.style.setProperty('--hue', k.inScale.has(pc) ? (pc === st.root ? 'var(--root)' : pc === k.F5 ? 'var(--fifth)' : 'var(--scale)') : 'transparent');
  });
  document.querySelectorAll('.sc').forEach(el => el.setAttribute('aria-pressed', el.dataset.id === st.scale));
  document.querySelectorAll('.tk').forEach(el => { const on = el.dataset.id === st.track; el.setAttribute('aria-selected', on); el.tabIndex = on ? 0 : -1; });
  document.querySelectorAll('#kseg button').forEach(el => el.setAttribute('aria-pressed', el.dataset.k === st.kick));
  document.querySelectorAll('#oseg button').forEach(el => el.setAttribute('aria-pressed', el.dataset.o === st.oct));
  $('trackname').textContent = tr.name;

  renderBands(bands, tr);
  drawEq(k, bands, tr);
  renderLow(k);
  renderSlots(k);
  renderTiming();
  save();
}

let lastGeom = null;
function drawEq(k, bands, tr){
  const svg = $('eq'), W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  const top = 26, bottomPad = 24 + Math.max(14, Math.min(24, H*.06)), plotH = H - top - bottomPad;
  const target = response(bands, FREQS);
  const stat = drawStatic(svg, k, W, H, top, plotH);
  const from = cur && cur.length === NPTS ? cur.slice() : target.map(() => 0);
  lastGeom = {W, H, top, plotH, k, bands};
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now(), dur = reduce ? 0 : 420;
  cancelAnimationFrame(anim);
  const frame = now => {
    const t = dur ? Math.min(1, (now - t0)/dur) : 1, e = 1 - (1-t)**3;
    cur = from.map((v, i) => v + (target[i] - v) * e);
    const {line, fill, yd} = curvePath(cur, W, top, plotH);
    let o = stat + `<path d="${fill}" fill="url(#fillg)"/><path d="${line}" fill="none" stroke="var(--curve)" stroke-width="2.25" stroke-linejoin="round"/>`;
    bands.forEach((bd, i) => {
      if (!bd.on) return;
      const x = xf(Math.max(FMIN, Math.min(FMAX, bd.f)), W);
      const kind = T[bd.t].kind;
      const d = (kind === 'hp' || kind === 'lp') ? 0 : kind === 'pk' || kind === 'notch' ? bd.g * e + 0 : bd.g * e;
      const y = yd(kind === 'hp' || kind === 'lp' ? 0 : d);
      o += `<g class="node" data-i="${i}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" fill="var(--tc)" stroke="#151a20" stroke-width="2"/><text x="${x.toFixed(1)}" y="${(y+4).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="#151a20">${i+1}</text></g>`;
    });
    svg.innerHTML = o;
    if (t < 1) anim = requestAnimationFrame(frame);
  };
  anim = requestAnimationFrame(frame);
  svg.setAttribute('aria-label', `EQ Eight curve for ${tr.name} in ${NOTES[st.root]} ${k.sc.name}. ` +
    bands.filter(x => x.on).map((x, i) => `${T[x.t].label} at ${fmtHz(x.f)}`).join(', '));
}

const typeIcon = kind => {
  const p = {
    hp:'M2 14 C8 14 9 4 14 4 L26 4', lp:'M2 4 L14 4 C19 4 20 14 26 14',
    pk:'M2 10 L9 10 C12 10 12 3 14 3 C16 3 16 10 19 10 L26 10',
    notch:'M2 4 L11 4 C13 4 13 14 14 14 C15 14 15 4 17 4 L26 4',
    ls:'M2 4 L8 4 C12 4 12 10 16 10 L26 10', hs:'M2 10 L12 10 C16 10 16 4 20 4 L26 4'
  }[kind];
  return `<svg viewBox="0 0 28 16" aria-hidden="true"><path d="${p}" fill="none" stroke="currentColor" stroke-width="1.75"/></svg>`;
};

function renderBands(bands, tr){
  $('bands').tBodies[0].innerHTML = bands.map((bd, i) => {
    if (!bd.on) return `<tr class="off"><td><span class="bn">${i+1}</span></td><td>Off</td><td></td><td></td><td></td><td></td><td></td></tr>`;
    const ty = T[bd.t], n = noteOf(bd.f), [fv, fu] = fmtHzParts(bd.f);
    const showGain = ['pk','ls','hs'].includes(ty.kind);
    const inS = ctxCache.inScale.has(n.pc);
    const pc = n.pc === st.root ? 'var(--root)' : n.pc === ctxCache.F5 ? 'var(--fifth)' : 'var(--ink)';
    return `<tr data-i="${i}"><td><span class="bn">${i+1}</span></td>
      <td><span class="ft">${typeIcon(ty.kind)}${ty.label}</span></td>
      <td class="r"><span class="big num">${fv}</span><span class="unit">${fu}</span></td>
      <td class="r">${showGain ? `<span class="big num">${fmtG(bd.g)}</span><span class="unit">dB</span>` : '<span class="unit">n/a</span>'}</td>
      <td class="r"><span class="num">${bd.q.toFixed(2)}</span></td>
      <td class="c-note">${bd.tonal || Math.abs(n.cents) < 8 ? `<span class="pill${inS ? ' in' : ''}" style="--pc:${pc}">${n.name}</span>` : `<span class="pill">${n.name}</span><span class="cents">${n.cents > 0 ? '+' : ''}${n.cents}¢</span>`}</td>
      <td class="c-why">${bd.why}</td></tr>`;
  }).join('') + `<tr class="tip"><td colspan="7" class="c-why" style="background:transparent;padding:8px 2px 0">${tr.tip}</td></tr>`;
  renderBands.text = trackText(tr, bands);
}

let ctxCache = null;

function trackText(tr, bands){
  const k = ctxCache;
  return [`${tr.name}: EQ Eight, ${NOTES[st.root]} ${k.sc.name}, ${st.bpm} BPM`,
    ...bands.map((bd, i) => bd.on
      ? `${i+1}. ${T[bd.t].label}  ${fmtHz(bd.f)}${['pk','ls','hs'].includes(T[bd.t].kind) ? '  ' + fmtG(bd.g) + ' dB' : ''}  Q ${bd.q.toFixed(2)}  (${noteOf(bd.f).name}) ${bd.why}`
      : `${i+1}. Off`), tr.tip].join('\n');
}

/* ---------- low end ---------- */
function clashList(k){
  const out = [];
  const add = (pc, why) => { const e = out.find(c => c.pc === pc); if (e) { if (!e.why.includes(why)) e.why += ', ' + why; } else out.push({pc, why}); };
  for (let pc = 0; pc < 12; pc++) if (!k.inScale.has(pc)) {
    const iv = (pc - k.R + 12) % 12;
    add(pc, iv === 1 ? 'out of scale, semitone above the root' : iv === 11 ? 'out of scale, semitone below the root' : iv === 6 ? 'out of scale, tritone' : 'out of scale');
  }
  add((k.kickPc + 1) % 12, 'semitone above the kick');
  add((k.kickPc + 11) % 12, 'semitone below the kick');
  return out.sort((a, b) => ((a.pc - k.R + 12) % 12) - ((b.pc - k.R + 12) % 12));
}

function renderLow(k){
  const sN = noteOf(k.sub), kN = noteOf(k.kick), fN = noteOf(k.fifth);
  const card = (l, c, f, n, s) => { const [v, u] = fmtHzParts(f); return `<div class="ro" style="--c:${c}"><div class="l"><i></i>${l}</div><div class="v num">${v}<small>${u}</small></div><div class="s">${n.name}. ${s}</div></div>`; };
  $('readouts').innerHTML =
    card('Sub root', 'var(--root)', k.sub, sN, `Octave up ${fmtHz(k.sub*2)}${k.sub < 40 ? '. Very low, so lean on the octave for small speakers' : ''}`) +
    card('Kick fundamental', st.kick === 'fifth' ? 'var(--fifth)' : 'var(--root)', k.kick, kN, `On the ${st.kick}. 2nd harmonic ${fmtHz(k.kick*2)}`) +
    (st.kick === 'fifth'
      ? card('Kick on the root instead', 'var(--root)', k.at(k.R, 40, 80), noteOf(k.at(k.R, 40, 80)), 'Tap Root above to switch every track to it')
      : card('Kick on the fifth instead', 'var(--fifth)', k.fifth, fN, `${k.inScale.has(k.F5) ? 'Tap Fifth above to switch every track to it' : 'Not in this scale, so the root is the safer choice'}`));

  const o1 = octName(1), o2 = octName(2);
  $('clash-o1').textContent = `Octave ${o1}`; $('clash-o2').textContent = `Octave ${o2}`;
  $('clash').tBodies[0].innerHTML = clashList(k).map(c =>
    `<tr><td><span class="tag"></span>${NOTES[c.pc]}</td><td>${c.why}</td><td class="r num">${fmtHz(mf(24 + c.pc))}</td><td class="r num">${fmtHz(mf(36 + c.pc))}</td></tr>`).join('');

  // scale wheel, root at the top, chromatic clockwise
  const R = 96, pts = [];
  let o = `<circle r="${R}" fill="none" stroke="var(--line)"/><circle r="${R-34}" fill="none" stroke="var(--grid)"/>`;
  for (let i = 0; i < 12; i++) {
    const a = (i/12) * 2*Math.PI - Math.PI/2, x = Math.cos(a)*R, y = Math.sin(a)*R;
    const pc = (k.R + i) % 12, on = k.inScale.has(pc);
    if (on) pts.push([x, y]);
  }
  o += `<polygon points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="var(--root)" fill-opacity=".1" stroke="var(--root)" stroke-opacity=".55" stroke-width="1.5"/>`;
  const kickIv = (k.kickPc - k.R + 12) % 12;
  for (let i = 0; i < 12; i++) {
    const a = (i/12) * 2*Math.PI - Math.PI/2, x = Math.cos(a)*R, y = Math.sin(a)*R;
    const pc = (k.R + i) % 12, on = k.inScale.has(pc);
    const col = i === 0 ? 'var(--root)' : (i === 7 && on) ? 'var(--fifth)' : on ? 'var(--ink)' : 'transparent';
    const cl = clashList(k).some(c => c.pc === pc);
    o += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${on ? 15 : 12}" fill="${on ? col : 'var(--bg)'}" stroke="${on ? col : cl ? 'var(--clash)' : 'var(--line)'}" stroke-width="1.5"${!on && cl ? ' stroke-dasharray="3 2"' : ''}/>`;
    o += `<text x="${x.toFixed(1)}" y="${(y+4.5).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="700" fill="${on ? '#151a20' : 'var(--mute)'}">${NOTES[pc]}</text>`;
    const xi = Math.cos(a)*(R-34), yi = Math.sin(a)*(R-34);
    o += `<text x="${xi.toFixed(1)}" y="${(yi+4).toFixed(1)}" text-anchor="middle" font-size="11" fill="${on ? 'var(--ink)' : 'var(--line)'}">${DEG[i]}</text>`;
    if (i === kickIv) o += `<text x="${(Math.cos(a)*(R+24)).toFixed(1)}" y="${(Math.sin(a)*(R+24)+4).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="600" fill="var(--ink)">kick</text>`;
  }
  o += `<text y="-4" text-anchor="middle" font-size="28" font-weight="900" font-family="Big Shoulders Display" fill="var(--root)">${NOTES[k.R]}</text><text y="16" text-anchor="middle" font-size="12" fill="var(--mute)">${k.sc.name}</text>`;
  $('wheel').innerHTML = o;
  $('wheel').setAttribute('aria-label', `${NOTES[k.R]} ${k.sc.name}: ${[...k.sc.iv].map(i => NOTES[(k.R+i)%12]).join(', ')}`);
}

/* ---------- slot map ---------- */
function renderSlots(k){
  const W = 1000, pos = f => (xf(Math.max(FMIN, Math.min(FMAX, f)), W) / W * 100).toFixed(2) + '%';
  const grid = [50,100,200,500,1000,2000,5000,10000].map(f => `<span class="gl" style="left:${pos(f)}"></span>`).join('');
  $('slots').innerHTML = TRACKS.map(tr => {
    const bands = tr.make(k);
    const hp = bands.find(x => T[x.t].kind === 'hp'), lp = bands.find(x => T[x.t].kind === 'lp');
    const lo = hp ? hp.f : FMIN, hi = lp ? lp.f : FMAX;
    const peaks = bands.filter(x => x.t === 'BELL' && x.g > 0 && x.tonal).map(x => `<span class="pk" style="left:${pos(x.f)}" title="${fmtHz(x.f)}"></span>`).join('');
    return `<button class="slot" data-id="${tr.id}" style="--tc:${tr.c}" aria-current="${tr.id === st.track}"><span class="nm"><i></i>${tr.name}</span><span class="lane">${grid}<span class="bar" style="left:${pos(lo)};right:calc(100% - ${pos(hi)})"></span>${peaks}</span></button>`;
  }).join('') + `<div class="axis"><span></span><div class="ticks">${[20,50,100,200,500,1000,2000,5000,10000].map(f => `<span style="left:${pos(f)}">${f >= 1000 ? f/1000 + 'k' : f}</span>`).join('')}</div></div>`;
}

/* ---------- timing ---------- */
function timingRows(){
  const q = 60000 / st.bpm;
  return [
    ['Delay 1/4', q], ['Delay 1/8', q/2], ['Delay dotted 1/8', q*.75], ['Delay 1/8 triplet', q/3],
    ['Delay 1/16', q/4], ['Delay dotted 1/16', q*.375],
    ['Pre-delay 1/64', q/16], ['Pre-delay 1/128', q/32],
    ['Reverb decay, half bar', q*2], ['Reverb decay, 1 bar', q*4], ['Reverb decay, 2 bars', q*8],
    ['Comp release 1/16', q/4], ['Sidechain release 1/8', q/2]
  ];
}
const ms = v => v < 100 ? v.toFixed(1) : String(Math.round(v));
function renderTiming(){
  $('time').innerHTML = timingRows().map(([l, v]) => `<div class="tm"><div class="l">${l}</div><div class="v num">${ms(v)}<small>ms</small></div></div>`).join('');
}

/* ---------- build controls ---------- */
$('roots').innerHTML = NOTES.map((n, i) => `<button class="rk${BLACK.has(i) ? ' black' : ''}" data-pc="${i}" aria-label="Root ${n}">${n}</button>`).join('');
$('scales').innerHTML = SCALES.map(s => `<button class="sc" data-id="${s.id}">${s.name}</button>`).join('');
$('tracks').innerHTML = TRACKS.map(t => `<button class="tk" role="tab" data-id="${t.id}" style="--tc:${t.c}"><i></i>${t.name}</button>`).join('');

const go = () => { ctxCache = ctx(); render(); };
$('roots').addEventListener('click', e => { const el = e.target.closest('[data-pc]'); if (el) { st.root = +el.dataset.pc; go(); } });
$('scales').addEventListener('click', e => { const el = e.target.closest('[data-id]'); if (el) { st.scale = el.dataset.id; go(); } });
const pickTrack = id => { st.track = id; go(); const el = document.querySelector(`.tk[data-id="${id}"]`); el && el.scrollIntoView({block:'nearest', inline:'nearest'}); };
$('tracks').addEventListener('click', e => { const el = e.target.closest('[data-id]'); if (el) pickTrack(el.dataset.id); });
$('tracks').addEventListener('keydown', e => {
  const i = TRACKS_IDS.indexOf(st.track);
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const n = (i + (e.key === 'ArrowRight' ? 1 : -1) + TRACKS.length) % TRACKS.length; pickTrack(TRACKS_IDS[n]); document.querySelector(`.tk[data-id="${TRACKS_IDS[n]}"]`).focus(); }
});
$('slots').addEventListener('click', e => { const el = e.target.closest('.slot'); if (el) { pickTrack(el.dataset.id); $('eqfig').scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'center'}); } });
$('kseg').addEventListener('click', e => { const el = e.target.closest('[data-k]'); if (el) { st.kick = el.dataset.k; go(); } });
$('oseg').addEventListener('click', e => { const el = e.target.closest('[data-o]'); if (el) { st.oct = el.dataset.o; go(); } });
const setBpm = v => { v = Math.round(+v); if (v >= 60 && v <= 200) { st.bpm = v; ctxCache = ctx(); $('bpm').value = v; $('bpmt').textContent = v; renderTiming(); save(); } };
$('bpm').addEventListener('change', e => setBpm(e.target.value));
document.querySelectorAll('.step').forEach(el => el.addEventListener('click', () => setBpm(st.bpm + +el.dataset.d)));

// probe: hover or drag across the display for frequency and note
const probe = $('probe'), fig = $('eqfig');
const showProbe = e => {
  if (!lastGeom) return;
  const r = fig.getBoundingClientRect(), x = e.clientX - r.left; if (x < 0 || x > r.width) return;
  const f = fx(x, r.width), n = noteOf(f), inS = ctxCache.inScale.has(n.pc);
  probe.hidden = false;
  probe.style.left = Math.max(70, Math.min(r.width - 70, x)) + 'px';
  probe.innerHTML = `<b class="num">${fmtHz(f)}</b>${n.name} <span class="cents">${n.cents > 0 ? '+' : ''}${n.cents}¢${inS ? '' : ', out of scale'}</span>`;
};
fig.addEventListener('pointermove', showProbe);
fig.addEventListener('pointerdown', showProbe);
fig.addEventListener('pointerleave', () => { probe.hidden = true; });

// highlight a band row from a node, and a node from a row
const hot = i => document.querySelectorAll('#bands tbody tr[data-i]').forEach(tr => tr.classList.toggle('hot', +tr.dataset.i === i));
$('eq').addEventListener('pointerover', e => { const g = e.target.closest('.node'); hot(g ? +g.dataset.i : -1); });
$('bands').addEventListener('pointerover', e => { const tr = e.target.closest('tr[data-i]'); hot(tr ? +tr.dataset.i : -1); });

// copy
const copy = async text => {
  try { await navigator.clipboard.writeText(text); $('toast').textContent = 'Copied'; $('fallback').hidden = true; }
  catch (err) { const f = $('fallback'); f.value = text; f.hidden = false; f.select(); $('toast').textContent = 'Select the text below and copy it'; }
  setTimeout(() => { $('toast').textContent = ''; }, 2500);
};
$('copy-track').addEventListener('click', () => copy(renderBands.text));
$('copy-all').addEventListener('click', () => {
  const k = ctxCache;
  copy([`${NOTES[st.root]} ${k.sc.name}, ${st.bpm} BPM. Kick on the ${st.kick}.`,
    `Sub root ${fmtHz(k.sub)} | Kick ${fmtHz(k.kick)} | Fifth ${fmtHz(k.fifth)}`, '',
    ...TRACKS.map(tr => trackText(tr, layout(tr.make(k))) + '\n'),
    'Clash frequencies:', ...clashList(k).map(c => `- ${NOTES[c.pc]}: ${fmtHz(mf(24+c.pc))} / ${fmtHz(mf(36+c.pc))} (${c.why})`), '',
    'Timing:', ...timingRows().map(([l, v]) => `- ${l}: ${ms(v)} ms`)].join('\n'));
});

window.addEventListener('hashchange', () => { readHash(); go(); });
let rz; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { if (lastGeom) { cur = null; const tr = TRACKS.find(t => t.id === st.track); drawEq(ctxCache, layout(tr.make(ctxCache)), tr); } }, 60); }).observe(fig);

go();
})();
