// Celebraciones al abrir una casilla del calendario de Adviento: confeti, fuegos artificiales,
// estrellas, Papá Noel en trineo y nevada (por turnos), y el 24 la gran final con todo junto.
// Todo se dibuja en el navegador (canvas y sonidos de Web Audio), sin archivos.
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
let lienzo = null, g = null, W = 0, H = 0, R = 1, conSonido = true, audio = null;
function medir() { R = Math.min(2, devicePixelRatio || 1); W = lienzo.width = innerWidth * R; H = lienzo.height = innerHeight * R; }
function preparar() {
  if (lienzo) return;
  lienzo = document.createElement('canvas');
  lienzo.className = 'fiesta-lienzo'; lienzo.setAttribute('aria-hidden', 'true');
  document.body.appendChild(lienzo);
  g = lienzo.getContext('2d');
  medir(); addEventListener('resize', medir);
}

// ---------- Partículas ----------
let parts = [], animando = false;
const COLORES = ['#f3c969', '#c8312f', '#ffffff', '#3fa66a', '#4da3ff', '#ff8ad8', '#ffb347'];
const al = (a, b) => a + Math.random() * (b - a);
function bucle() {
  g.clearRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  parts = parts.filter((p) => p.vida > 0);
  if (parts.length > 900) parts.splice(0, parts.length - 900);
  for (const p of parts) {
    p.vida -= 1; p.t += 1;
    p.vx *= p.roce; p.vy = p.vy * p.roce + p.grav;
    p.x += p.vx; p.y += p.vy; p.giro += p.vgiro;
    if (p.tipo === 'cohete') {
      p.estela.push([p.x, p.y]); if (p.estela.length > 10) p.estela.shift();
      if (p.vy >= -1.5 || p.t > p.max) { p.vida = 0; estallar(p.x, p.y, p.color); }
    }
    dibujar(p);
  }
  g.globalCompositeOperation = 'source-over';
  if (parts.length) requestAnimationFrame(bucle); else { animando = false; g.clearRect(0, 0, W, H); }
}
function lanzar() { if (!animando) { animando = true; requestAnimationFrame(bucle); } }
function dibujar(p) {
  const a = Math.min(1, p.vida / 40);
  g.save(); g.globalAlpha = a;
  if (p.tipo === 'papel') {
    g.globalCompositeOperation = 'source-over';
    g.translate(p.x, p.y); g.rotate(p.giro); g.scale(1, Math.cos(p.t * p.aleteo));
    g.fillStyle = p.color; g.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
  } else if (p.tipo === 'cohete') {
    g.strokeStyle = p.color; g.lineWidth = 2.5 * R; g.beginPath();
    p.estela.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  } else if (p.tipo === 'chispa') {
    g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, p.r * (0.6 + 0.4 * Math.random()), 0, 6.283); g.fill();
  } else if (p.tipo === 'estrella') {
    g.translate(p.x, p.y); g.rotate(p.giro); g.fillStyle = p.color; g.globalAlpha = a * 0.22; g.beginPath(); g.arc(0, 0, p.r * 1.7, 0, 6.283); g.fill(); g.globalAlpha = a;
    g.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? p.r * 0.45 : p.r; const an = (i * Math.PI) / 5 - Math.PI / 2; g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } g.closePath(); g.fill();
  } else if (p.tipo === 'copo') {
    g.globalCompositeOperation = 'source-over';
    g.translate(p.x + Math.sin(p.t / 30 + p.fase) * 12 * R, p.y); g.rotate(p.giro); g.strokeStyle = '#fff'; g.lineWidth = 1.6 * R; 
    for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, p.r); g.moveTo(0, p.r * .55); g.lineTo(p.r * .25, p.r * .75); g.moveTo(0, p.r * .55); g.lineTo(-p.r * .25, p.r * .75); g.stroke(); }
  } else if (p.tipo === 'anillo') {
    g.strokeStyle = p.color; g.lineWidth = 3 * R; g.beginPath(); g.arc(p.x, p.y, p.r + p.t * 9 * R, 0, 6.283); g.stroke();
  }
  g.restore();
}
const base = (o) => ({ vx: 0, vy: 0, grav: 0, roce: 1, giro: 0, vgiro: 0, t: 0, vida: 200, r: 4 * R, color: '#fff', ...o });

function confeti() {
  for (let i = 0; i < 160; i++) parts.push(base({ tipo: 'papel', x: al(0, W), y: al(-H * 0.6, -10), vx: al(-1, 1) * R, vy: al(2, 5) * R, grav: 0.05 * R, roce: 0.995, vgiro: al(-0.2, 0.2), aleteo: al(0.05, 0.2), r: al(4, 7) * R, color: COLORES[i % COLORES.length], vida: al(200, 320) }));
  [[0, -1], [W, 1]].forEach(([x, lado]) => {
    for (let i = 0; i < 70; i++) { const an = al(-1.25, -0.6); parts.push(base({ tipo: 'papel', x, y: H * 0.85, vx: -lado * Math.cos(an) * al(9, 20) * R, vy: Math.sin(an) * al(14, 24) * R, grav: 0.32 * R, roce: 0.975, vgiro: al(-0.3, 0.3), aleteo: al(0.08, 0.25), r: al(4, 7) * R, color: COLORES[(i * 3) % COLORES.length], vida: al(160, 240) })); }
  });
  lanzar();
}
function estallar(x, y, color) {
  const n = 70, tono = [color, '#fff', COLORES[Math.floor(Math.random() * COLORES.length)]];
  for (let i = 0; i < n; i++) { const an = (i / n) * 6.283 + al(0, 0.1), v = al(2, 6.5) * R; parts.push(base({ tipo: 'chispa', x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, grav: 0.06 * R, roce: 0.965, r: al(1.6, 2.8) * R, color: tono[i % 3], vida: al(60, 100) })); }
  parts.push(base({ tipo: 'anillo', x, y, r: 4 * R, color, vida: 22 }));
  sonar('pum');
}
function fuegos(cuantos = 6) {
  for (let i = 0; i < cuantos; i++) setTimeout(() => {
    parts.push(base({ tipo: 'cohete', x: al(W * 0.15, W * 0.85), y: H, vx: al(-1, 1) * R, vy: -al(11, 15) * R, grav: 0.18 * R, roce: 0.995, color: COLORES[i % COLORES.length], estela: [], max: 90, vida: 200 }));
    lanzar(); sonar('silbido');
  }, i * 380);
}
function estrellas() {
  parts.push(base({ tipo: 'anillo', x: W / 2, y: H * 0.45, r: 10 * R, color: '#f3c969', vida: 30 }));
  for (let i = 0; i < 40; i++) { const an = al(0, 6.283), v = al(3, 9) * R; parts.push(base({ tipo: 'estrella', x: W / 2, y: H * 0.45, vx: Math.cos(an) * v, vy: Math.sin(an) * v, grav: 0.05 * R, roce: 0.96, vgiro: al(-0.08, 0.08), r: al(5, 10) * R, color: i % 4 ? '#f3c969' : '#fff', vida: al(90, 140) })); }
  for (let i = 0; i < 60; i++) parts.push(base({ tipo: 'estrella', x: al(0, W), y: al(-H, 0), vy: al(1.5, 3.5) * R, vgiro: al(-0.05, 0.05), r: al(3, 7) * R, color: i % 3 ? '#f3c969' : '#fff7d6', vida: al(260, 380) }));
  lanzar();
}
function nieve() {
  for (let i = 0; i < 70; i++) parts.push(base({ tipo: 'copo', x: al(0, W), y: al(-H, -20), vy: al(1, 2.4) * R, vgiro: al(-0.02, 0.02), r: al(6, 14) * R, fase: al(0, 6), vida: al(320, 460) }));
  lanzar();
}
function trineo() {
  const t = document.createElement('div'); t.className = 'fiesta-trineo'; t.innerHTML = TRINEO; document.body.appendChild(t); setTimeout(() => t.remove(), 3600);
  const j = document.createElement('div'); j.className = 'fiesta-jojo'; j.textContent = '¡Jo, jo, jo!'; document.body.appendChild(j); setTimeout(() => j.remove(), 3300);
  // estela de chispas detrás del trineo
  const t0 = performance.now();
  const estela = () => {
    const r = t.getBoundingClientRect();
    if (performance.now() - t0 < 3300) {
      for (let i = 0; i < 3; i++) parts.push(base({ tipo: 'estrella', x: (r.left + 10) * R, y: (r.top + r.height * 0.6) * R, vx: al(-1, 0.2) * R, vy: al(0.2, 1.5) * R, vgiro: 0.05, r: al(2, 4) * R, color: i ? '#f3c969' : '#fff', vida: al(50, 80) }));
      lanzar(); requestAnimationFrame(estela);
    }
  };
  requestAnimationFrame(estela);
  sonar('cascabeles');
}
const TRINEO = `<svg viewBox="0 0 300 90" xmlns="http://www.w3.org/2000/svg">
  <g fill="#7a4a2a"><path d="M150 50c4-12 14-16 22-14l-4 6c6 0 10 4 10 10l-18 4z"/><rect x="152" y="54" width="34" height="10" rx="5"/><path d="M156 64l-4 14h4l5-12zM178 64l2 14h4l-1-13z"/><path d="M172 36l-6-12m6 12l2-14m-4 8l-8-4m10 2l6-6" stroke="#7a4a2a" stroke-width="2.5" fill="none" stroke-linecap="round"/></g>
  <circle cx="172" cy="44" r="2.5" fill="#c8312f"/>
  <g fill="#7a4a2a"><path d="M210 48c4-12 14-16 22-14l-4 6c6 0 10 4 10 10l-18 4z"/><rect x="212" y="52" width="34" height="10" rx="5"/><path d="M216 62l-4 14h4l5-12zM238 62l2 14h4l-1-13z"/><path d="M232 34l-6-12m6 12l2-14m-4 8l-8-4m10 2l6-6" stroke="#7a4a2a" stroke-width="2.5" fill="none" stroke-linecap="round"/></g>
  <circle cx="232" cy="42" r="3" fill="#ff3b30"/>
  <path d="M120 58Q150 52 158 58M120 60Q190 50 216 56" stroke="#f3c969" stroke-width="1.5" fill="none"/>
  <path d="M40 50h76q8 0 6 10l-4 12H52q-12 0-12-12z" fill="#c8312f"/><path d="M44 56h74" stroke="#f3c969" stroke-width="2"/>
  <path d="M30 80h96q10 0 12-8" stroke="#f3c969" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M56 72v8M108 72v8" stroke="#f3c969" stroke-width="3"/>
  <rect x="52" y="32" width="14" height="18" fill="#3f7a4a"/><rect x="66" y="36" width="12" height="14" fill="#f3c969"/>
  <circle cx="92" cy="34" r="9" fill="#f4c7a1"/><path d="M82 32q10-16 22-2z" fill="#c8312f"/><circle cx="105" cy="30" r="3" fill="#fff"/><path d="M83 38q9 14 18 0z" fill="#fff"/><rect x="84" y="42" width="18" height="10" fill="#c8312f"/></svg>`;

// ---------- Sonidos hechos por el navegador ----------
let ac = null;
function sonar(cual) {
  if (!conSonido) return;
  try {
    ac = ac || audio?.() || new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.();
    const t0 = ac.currentTime + 0.01;
    const tono = (f, t, dur, vol, tipo = 'sine') => { const o = ac.createOscillator(), gg = ac.createGain(); o.type = tipo; o.frequency.value = f; gg.gain.setValueAtTime(0, t0 + t); gg.gain.linearRampToValueAtTime(vol, t0 + t + 0.01); gg.gain.exponentialRampToValueAtTime(0.0001, t0 + t + dur); o.connect(gg).connect(ac.destination); o.start(t0 + t); o.stop(t0 + t + dur + 0.05); return o; };
    if (cual === 'campanas') [[76, 0], [79, .12], [84, .24], [88, .38], [91, .52]].forEach(([n, t]) => { const f = 440 * 2 ** ((n - 69) / 12); tono(f, t, 1.4, .2); tono(f * 2.76, t, .5, .05); });
    if (cual === 'pum') { const b = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); const s = ac.createBufferSource(), f = ac.createBiquadFilter(), gg = ac.createGain(); f.type = 'lowpass'; f.frequency.value = 900; gg.gain.value = .5; s.buffer = b; s.connect(f).connect(gg).connect(ac.destination); s.start(); }
    if (cual === 'silbido') { const o = tono(900, 0, .7, .05, 'triangle'); o.frequency.setValueAtTime(600, t0); o.frequency.exponentialRampToValueAtTime(1800, t0 + .7); }
    if (cual === 'cascabeles') for (let i = 0; i < 14; i++) { tono(al(2400, 3200), i * 0.12 + al(0, .04), .25, .06, 'triangle'); tono(al(3200, 4200), i * 0.12 + .05, .18, .04); }
    if (cual === 'fanfarria') [[67, 0, .2], [72, .2, .2], [76, .4, .2], [79, .6, .6], [76, .95, .2], [79, 1.15, .9]].forEach(([n, t, d]) => { const f = 440 * 2 ** ((n - 69) / 12); tono(f, t, d + .2, .12, 'triangle'); tono(f / 2, t, d + .2, .06, 'sine'); });
  } catch {}
}


const TURNOS = ['confeti', 'fuegos', 'estrellas', 'trineo', 'nieve'];
export const GRITOS = { confeti: '¡Sorpresa!', fuegos: '¡Bravo!', estrellas: '¡Qué ilusión!', trineo: '¡Hurra!', nieve: '¡Mira!', final: '¡Feliz Navidad!' };
export const celebracionDelDia = (d) => (d === 24 ? 'final' : TURNOS[(d - 1) % TURNOS.length]);

// ac: el AudioContext de la página (se crea al tocar, para que el móvil deje sonar)
export function celebrar(d, { sonido = true, ac: contexto = null } = {}) {
  const ef = celebracionDelDia(d);
  conSonido = sonido; if (contexto) ac = contexto;
  preparar();
  if (!quieto) {
    if (ef === 'confeti') confeti();
    if (ef === 'fuegos') fuegos();
    if (ef === 'estrellas') estrellas();
    if (ef === 'trineo') trineo();
    if (ef === 'nieve') nieve();
    if (ef === 'final') { fuegos(9); setTimeout(confeti, 400); setTimeout(trineo, 900); setTimeout(estrellas, 1800); }
  }
  if (ef === 'final') sonar('fanfarria');
  const gr = document.createElement('div');
  gr.className = 'fiesta-grito'; gr.textContent = GRITOS[ef];
  document.body.appendChild(gr); setTimeout(() => gr.remove(), 1900);
  return ef;
}
