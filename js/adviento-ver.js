// Página pública del calendario de Adviento (adviento.html#código). Sin cuenta.
// Cada casilla solo se abre en su día: lo comprueba el móvil y, sobre todo, el servidor
// (el almacén «adviento» no entrega la foto ni la frase de un día que aún no ha llegado en España).
import { createClient } from './vendor/supabase.js';
import { CONFIG } from './config.js';
import { DIBUJOS, PAPEL, adornos } from './adviento-dibujos.js?v=38';
import { celebrar } from './adviento-fiesta.js?v=38';
import { CUBO_ADVIENTO, DIAS, hoyEnEspana, claveDia, diasEntre, LAZO, ordenCasillas } from './adviento-comun.js?v=38';

const $ = (s, el = document) => el.querySelector(s);
const raiz = $('#adv');
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const [codigo, modo] = location.hash.replace(/^#/, '').split('~');
const token = (codigo || '').replace(/[^a-z0-9]/gi, '');
const prueba = modo === 'prueba';
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Normalmente se entra como invitado (aunque quien lo abra sea de la familia), para que el
// servidor aplique las fechas. En modo prueba se usa la sesión de la app para poder verlo todo.
const sb = createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey, {
  auth: prueba
    ? { persistSession: true, autoRefreshToken: true, storageKey: 'album-familia-sesion', detectSessionInUrl: false }
    : { persistSession: false, autoRefreshToken: false, storageKey: 'adviento-invitado', detectSessionInUrl: false },
});

function aviso(texto, ms = 3400) {
  const el = $('#aviso');
  el.textContent = texto; el.hidden = false;
  clearTimeout(aviso.t); aviso.t = setTimeout(() => (el.hidden = true), ms);
}

const MESES_DIC = (d) => `${d} de diciembre`;
const clave = `adviento-abiertas-${token}`;
const leerAbiertas = () => { try { return new Set(JSON.parse(localStorage.getItem(clave) || '[]')); } catch { return new Set(); } };
const guardarAbiertas = (s) => { try { localStorage.setItem(clave, JSON.stringify([...s])); } catch {} };

let cal = null;          // calendario.json
let hoy = hoyEnEspana();
const abiertas = leerAbiertas();
const cache = new Map(); // día -> { foto (url), frase, recuerdo }

async function bajar(ruta) {
  const { data, error } = await sb.storage.from(CUBO_ADVIENTO).download(ruta);
  if (error || !data) throw error || new Error('sin datos');
  return data;
}

async function cargarDia(d) {
  if (cache.has(d)) return cache.get(d);
  const k = claveDia(cal.anio, d);
  const texto = JSON.parse(await (await bajar(`${token}/${k}.json`)).text());
  let foto = null;
  if (!texto.sinFoto) {
    try { foto = URL.createObjectURL(await bajar(`${token}/${k}.jpg`)); } catch { foto = null; }
  }
  const dia = { ...texto, foto };
  cache.set(d, dia);
  return dia;
}

function noDisponible() {
  raiz.innerHTML = `<div class="adv-vacio"><div><h1>Este calendario no está disponible</h1><p>Puede que el enlace esté incompleto o que ya no se comparta.</p></div></div>`;
}

async function iniciar() {
  luces();
  nieve();
  if (token.length < 20) return noDisponible();
  try { cal = JSON.parse(await (await bajar(`${token}/calendario.json`)).text()); } catch { return noDisponible(); }
  if (!cal?.anio) return noDisponible();
  document.title = `Calendario de Adviento de ${cal.para || ''}`.trim();
  pintar();
  // a medianoche (hora de España) se abre la casilla nueva sin recargar
  setInterval(() => { const h = hoyEnEspana(); if (h !== hoy) { hoy = h; pintar(); } }, 30_000);
}

function estado(d) {
  const k = claveDia(cal.anio, d);
  if (prueba) return abiertas.has(d) ? 'abierta' : k === hoy ? 'hoy' : 'pasado';
  if (k > hoy) return 'futuro';
  if (abiertas.has(d)) return 'abierta';
  return k === hoy ? 'hoy' : 'pasado';
}

function textoHoy() {
  const primero = claveDia(cal.anio, 1), ultimo = claveDia(cal.anio, DIAS);
  if (hoy < primero) {
    const n = diasEntre(hoy, primero);
    return `Empieza el 1 de diciembre${n <= 60 ? ` · faltan ${n} ${n === 1 ? 'día' : 'días'}` : ''} ✨`;
  }
  if (hoy > ultimo) return '¡Feliz Navidad! 🎄 Ya puedes abrir todas las casillas';
  const d = +hoy.slice(8);
  return abiertas.has(d) ? `Hoy es ${MESES_DIC(d)}. ¡Mañana, otra sorpresa! 🌟` : `Hoy es ${MESES_DIC(d)}: ¡abre tu casilla! 🎁`;
}

function pintar() {
  const orden = ordenCasillas(token);
  const finalAbierto = prueba || claveDia(cal.anio, DIAS) <= hoy;
  raiz.innerHTML = `
    <header class="adv-cab">
      <p class="adv-pre">Calendario de Adviento</p>
      <h1>${esc(cal.para || 'para ti')}</h1>
      ${cal.de ? `<p class="adv-de">Con cariño, de ${esc(cal.de)}</p>` : ''}
      <div class="adv-hoy">${esc(textoHoy())}</div>
      ${prueba ? '<p class="adv-prueba"><b>Modo prueba:</b> como eres de la familia puedes abrir todas las casillas. Quien reciba el enlace solo podrá abrir cada una en su día.</p>' : ''}
    </header>
    <main class="casillas" id="casillas">
      ${orden.map((d, i) => {
        const e = estado(d);
        const tam = d === 24 ? ' grande' : d === 6 ? ' ancha' : '';
        return `<button class="puerta p-${PAPEL[d - 1]} ${e}${tam}" data-d="${d}" aria-label="Día ${d}${e === 'futuro' ? ', todavía cerrado' : ''}">
          ${e === 'abierta' ? '' : `${adornos(d)}<span class="dibujo">${DIBUJOS[d - 1]}</span>`}
          ${e === 'futuro' ? '<span class="candado">🔒</span>' : ''}
          <span class="num">${d}</span></button>`;
      }).join('')}
    </main>
    <footer class="adv-pie">
      ${finalAbierto && (abiertas.has(DIAS) || prueba || hoy > claveDia(cal.anio, DIAS)) ? '<button class="btn oro" id="ver-todas">🎬 Ver todas las fotos con música</button>' : ''}
      <small>Hecho con cariño con el Álbum de la familia</small>
    </footer>`;
  // fotos de las casillas ya abiertas
  raiz.querySelectorAll('.puerta.abierta').forEach(async (b) => {
    try { const dia = await cargarDia(+b.dataset.d); if (dia.foto) b.style.setProperty('--foto', `url("${dia.foto}")`); } catch {}
  });
  $('#casillas').onclick = (e) => {
    const b = e.target.closest('.puerta');
    if (b) tocar(+b.dataset.d, b);
  };
  $('#ver-todas')?.addEventListener('click', verTodas);
}

function tocar(d, b) {
  const e = estado(d);
  if (e === 'futuro') {
    b.classList.remove('tiembla'); void b.offsetWidth; b.classList.add('tiembla');
    const n = diasEntre(hoy, claveDia(cal.anio, d));
    aviso(`¡Paciencia! 🎄 Esta casilla se abre el ${MESES_DIC(d)}${n <= 31 ? ` (${n === 1 ? 'mañana' : `faltan ${n} días`})` : ''}.`);
    return;
  }
  abrir(d, e !== 'abierta');
}

// ---------- Abrir un regalo ----------
async function abrir(d, conAnimacion) {
  const capa = document.createElement('div');
  capa.className = `abrir${conAnimacion && !quieto ? '' : ' ya'}`;
  capa.innerHTML = conAnimacion && !quieto
    ? `<div class="regalo"><div class="tapa">${LAZO}</div><div class="caja"></div></div>`
    : '';
  document.body.appendChild(capa);
  const cerrar = () => { capa.remove(); document.removeEventListener('keydown', tecla); };
  const tecla = (e) => { if (e.key === 'Escape') cerrar(); };
  document.addEventListener('keydown', tecla);

  const carga = cargarDia(d);
  let dia;
  if (conAnimacion && !quieto) {
    const espera = new Promise((r) => setTimeout(r, 1250));
    let saltar; const salto = new Promise((r) => (saltar = r));
    capa.addEventListener('click', () => saltar(), { once: true });
    await Promise.race([espera, salto]);
    try { dia = await carga; } catch { dia = null; }
    if (!dia) { cerrar(); return cerrado(d); }
    campanas();
    capa.classList.add('abre');
    chispas(capa);
    celebrar(d, { ac });
    await new Promise((r) => setTimeout(r, 450));
  } else {
    try { dia = await carga; } catch { dia = null; }
    if (!dia) { cerrar(); return cerrado(d); }
  }
  capa.insertAdjacentHTML('beforeend', `
    <article class="tarjeta-dia" role="dialog" aria-label="Día ${d}">
      <button class="td-cerrar" aria-label="Cerrar">✕</button>
      <p class="td-fecha"><span class="td-dibujo">${DIBUJOS[d - 1]}</span>${MESES_DIC(d)}</p>
      ${dia.foto ? `<div class="td-foto"><img src="${dia.foto}" alt="Foto del ${MESES_DIC(d)}"></div>` : `<div style="font-size:4rem;margin:10px 0">🎄</div>`}
      ${dia.frase ? `<p class="td-frase">${esc(dia.frase)}</p>` : ''}
      ${dia.recuerdo ? `<p class="td-recuerdo">${esc(dia.recuerdo)}</p>` : ''}
      ${progreso(d)}
      <div class="td-botones">
        ${d === DIAS ? '<button class="btn primario" data-a="todas">🎬 Ver todas con música</button>' : ''}
        <button class="btn ${d === DIAS ? '' : 'primario'}" data-a="cerrar">Cerrar</button>
      </div>
    </article>`);
  requestAnimationFrame(() => capa.classList.add('listo'));
  capa.querySelector('.regalo')?.addEventListener('animationend', (e) => { if (e.animationName === 'baja') e.target.closest('.regalo')?.remove(); });
  capa.onclick = (e) => {
    if (e.target === capa || e.target.closest('.td-cerrar, [data-a=cerrar]')) return cerrar();
    if (e.target.closest('[data-a=todas]')) { cerrar(); return verTodas(); }
    if (e.target.closest('.td-foto')) {
      const g = document.createElement('div');
      g.className = 'foto-grande';
      g.innerHTML = `<img src="${dia.foto}" alt="">`;
      g.onclick = () => g.remove();
      document.body.appendChild(g);
    }
  };
  if (!abiertas.has(d)) {
    abiertas.add(d); guardarAbiertas(abiertas);
    const b = raiz.querySelector(`.puerta[data-d="${d}"]`);
    if (b) {
      b.className = b.className.replace(/\b(hoy|pasado)\b/, 'abierta');
      b.querySelectorAll('.dibujo, .adornos').forEach((x) => x.remove());
      if (dia.foto) b.style.setProperty('--foto', `url("${dia.foto}")`);
    }
    if (d === DIAS || raiz.querySelector('.adv-hoy')) {
      raiz.querySelector('.adv-hoy').textContent = textoHoy();
      if (d === DIAS && !$('#ver-todas')) { pintar(); }
    }
  }
}

// Barrita «Llevas 5 de 24»: las casillas ya abiertas, con la de ahora resaltada
function progreso(d) {
  const ya = new Set([...abiertas, d]);
  const n = ya.size;
  const texto = n >= DIAS ? '¡Las 24 abiertas! 🎉' : `Llevas ${n} de ${DIAS}${d < DIAS ? ` · quedan ${DIAS - d} ${DIAS - d === 1 ? 'día' : 'días'} para Nochebuena` : ''}`;
  return `<div class="td-progreso" aria-hidden="true">${Array.from({ length: DIAS }, (_, i) => `<i class="${i + 1 === d ? 'hoy' : ya.has(i + 1) ? 'si' : ''}"></i>`).join('')}</div><p class="td-llevas">${texto}</p>`;
}

// El servidor no ha dado la casilla: o no es el día (en España) o no hay conexión
async function cerrado(d) {
  let conexion = navigator.onLine;
  if (conexion) { try { await bajar(`${token}/calendario.json`); } catch { conexion = false; } }
  if (!conexion) return aviso('No se pudo abrir. Comprueba la conexión y prueba otra vez.');
  aviso(`¡Nada de trampas! 😄 Esta casilla se abre el ${MESES_DIC(d)} (hora de España).`, 4500);
}

function chispas(capa) {
  if (quieto) return;
  const colores = ['#f3c969', '#c8302f', '#ffffff', '#1f9a5d', '#f7d886'];
  for (let i = 0; i < 46; i++) {
    const c = document.createElement('span');
    const ang = Math.random() * Math.PI * 2, dist = 120 + Math.random() * 220;
    c.className = `chispa${i % 6 === 0 ? ' estrella' : ''}`;
    if (i % 6 === 0) c.textContent = i % 12 === 0 ? '✨' : '⭐';
    c.style.background = colores[i % colores.length];
    c.style.setProperty('--x', `${Math.cos(ang) * dist}px`);
    c.style.setProperty('--y', `${Math.sin(ang) * dist - 60}px`);
    c.style.setProperty('--r', `${Math.random() * 720 - 360}deg`);
    c.style.animationDelay = `${Math.random() * 0.15}s`;
    capa.appendChild(c);
    setTimeout(() => c.remove(), 1600);
  }
}

// Unas campanitas al abrir (sonido hecho por el navegador)
let ac = null;
function campanas() {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    ac.resume?.();
    const t0 = ac.currentTime + 0.02;
    [[76, 0], [79, 0.12], [84, 0.24], [88, 0.38], [91, 0.52]].forEach(([n, t]) => {
      const f = 440 * 2 ** ((n - 69) / 12);
      [[1, 0.22], [2.76, 0.06], [5.4, 0.03]].forEach(([m, vol]) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = f * m;
        g.gain.setValueAtTime(0, t0 + t);
        g.gain.linearRampToValueAtTime(vol, t0 + t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + 1.6 / m);
        o.connect(g).connect(ac.destination);
        o.start(t0 + t); o.stop(t0 + t + 1.7);
      });
    });
  } catch {}
}

// ---------- Final: todas las fotos con música ----------
async function verTodas() {
  aviso('Preparando las fotos…', 3000);
  const fotos = [];
  for (let d = 1; d <= DIAS; d++) {
    try { const dia = await cargarDia(d); if (dia.foto) fotos.push({ ruta_media: dia.foto }); } catch {}
  }
  if (!fotos.length) return aviso('Aún no hay fotos para ver');
  const { crearPresentacion } = await import('./presentacion.js?v=38');
  let despierto = null;
  const pres = crearPresentacion({
    esc, I: { cerrar: '✕', bajar: '' }, aviso,
    urlsFirmadas: async (rs) => Object.fromEntries(rs.map((r) => [r, r])),
    mantenerDespierto: async (si) => {
      try { if (si) despierto = await navigator.wakeLock?.request('screen'); else { await despierto?.release(); despierto = null; } } catch {}
    },
  });
  ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.();
  pres.empezar({ nombre: `¡Feliz Navidad, ${cal.para || ''}!`.replace(', !', '!'), fechas: `Diciembre ${cal.anio}`, fotos },
    { musica: cal.musica || 'navidad-campanas', transicion: 'fundido', movimiento: true, segundos: 5, orden: 'fecha' },
    { ac, alTerminar: () => {} });
}

// ---------- Decoración: guirnalda de luces y nieve ----------
function luces() {
  const cont = $('#luces');
  const dibujar = () => {
    const W = cont.clientWidth, n = Math.max(8, Math.round(W / 46));
    const colores = ['#ff4d4d', '#f3c969', '#3ddc84', '#4da3ff', '#ff8ad8'];
    const y = (x) => 8 + 14 * Math.abs(Math.sin((x / W) * Math.PI * Math.max(2, Math.round(n / 4))));
    let cam = `M0 ${y(0)}`;
    for (let x = 6; x <= W; x += 6) cam += ` L${x} ${y(x).toFixed(1)}`;
    let bombillas = '';
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * W, yy = y(x);
      bombillas += `<g class="bombilla" style="color:${colores[i % colores.length]};animation-delay:${(i % 5) * 0.37}s">
        <rect x="${x - 3}" y="${yy - 1}" width="6" height="5" rx="1" fill="#2b3a33"/>
        <ellipse cx="${x}" cy="${yy + 11}" rx="5.5" ry="8" fill="currentColor"/></g>`;
    }
    cont.innerHTML = `<svg viewBox="0 0 ${W} 46" preserveAspectRatio="none"><path class="cable" d="${cam}"/>${bombillas}</svg>`;
  };
  dibujar();
  let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(dibujar, 150); });
}

function nieve() {
  const lienzo = $('#nieve');
  const g = lienzo.getContext('2d');
  let W, H, copos = [];
  const medir = () => {
    const r = Math.min(2, devicePixelRatio || 1);
    W = lienzo.width = innerWidth * r; H = lienzo.height = innerHeight * r;
    const n = Math.round(Math.min(140, (innerWidth * innerHeight) / 9000));
    copos = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: (0.8 + Math.random() * 2.4) * r, v: (0.3 + Math.random() * 0.9) * r, o: Math.random() * 6.28, a: 0.35 + Math.random() * 0.55 }));
  };
  medir();
  addEventListener('resize', medir);
  const paso = () => {
    g.clearRect(0, 0, W, H);
    for (const c of copos) {
      c.y += c.v; c.o += 0.01; c.x += Math.sin(c.o) * 0.4;
      if (c.y > H + 5) { c.y = -5; c.x = Math.random() * W; }
      g.globalAlpha = c.a; g.fillStyle = '#fff';
      g.beginPath(); g.arc(c.x, c.y, c.r, 0, 6.283); g.fill();
    }
    if (!quieto) requestAnimationFrame(paso);
  };
  paso();
}

iniciar();
