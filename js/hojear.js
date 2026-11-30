// Hojear un fotolibro como un libro de verdad. Lo usan "Ver como libro" (dentro de la app)
// y la página pública ver.html. Quien lo llama decide qué hay en cada página con `cara`.
//  - Móvil de pie: una página grande cada vez, que gira como una hoja.
//  - Móvil tumbado u ordenador: el libro abierto; en el móvil ocupa toda la pantalla
//    y los textos y botones se esconden para no tapar nada.

const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONO = {
  izq: svg('<path d="M15 18l-6-6 6-6"/>'),
  der: svg('<path d="M9 18l6-6-6-6"/>'),
  cerrar: svg('<path d="M18 6L6 18M6 6l12 12"/>'),
  ampliar: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  reducir: svg('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'),
};
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * @param {object} o
 * @param {string} o.titulo
 * @param {number} o.n          número de páginas
 * @param {number} o.asp        ancho / alto de una página
 * @param {(p:number, el:HTMLElement, anchoPx:number) => void} o.cara  rellena la página p
 * @param {(ps:number[], caraDe:(p:number)=>HTMLElement|null, anchoPx:number) => void} [o.mejorar]  páginas a la vista, ya quietas
 * @param {() => void} [o.alCerrar]  si se da, aparece la ✕
 * @param {string} [o.pie]      texto pequeño abajo
 * @param {HTMLElement} [o.dentro]
 * @param {number} [o.pagina]   página por la que abrir
 */
export function hojear({ titulo, n, asp, cara, mejorar, alCerrar, pie = '', dentro = document.body, pagina = 0 }) {
  const tactil = () => matchMedia('(hover: none)').matches;
  const pantallaCompleta = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  const velo = document.createElement('div');
  velo.className = 'hojeador';
  velo.innerHTML = `
    <div class="h-arriba">
      <span class="h-titulo"><b>${esc(titulo)}</b><small id="h-info"></small></span>
      ${pantallaCompleta ? `<button class="btn icono" id="h-pantalla" aria-label="Pantalla completa">${ICONO.ampliar}</button>` : ''}
      ${alCerrar ? `<button class="btn icono" id="h-cerrar" aria-label="Cerrar">${ICONO.cerrar}</button>` : ''}
    </div>
    <div class="h-escena"><div class="h-libro" id="h-libro"></div></div>
    <div class="h-abajo"><div class="h-barra"><i></i></div><span class="h-pista" id="h-pista"></span>${pie ? `<span class="h-firma">${esc(pie)}</span>` : ''}</div>
    <button class="btn icono h-flecha izq" id="h-ant" aria-label="Página anterior">${ICONO.izq}</button>
    <button class="btn icono h-flecha der" id="h-sig" aria-label="Página siguiente">${ICONO.der}</button>`;
  dentro.appendChild(velo);
  const $ = (s) => velo.querySelector(s);
  const librito = $('#h-libro');

  let modo = null;   // 'una' (móvil de pie) | 'doble'
  let hojas = 0;     // hojas que se pueden pasar
  let actual = 0;    // hojas ya pasadas
  let ancho = 0;     // ancho de una página en px
  const llenas = new Set();

  const hoja = (k) => librito.querySelector(`.h-hoja[data-k="${k}"]`);
  const caraDe = (p) => (modo === 'una' ? hoja(p)?.querySelector('.h-delante') : hoja(Math.floor(p / 2))?.querySelector(p % 2 ? '.h-detras' : '.h-delante')) || null;
  // primera página a la vista, la que se conserva al girar el móvil
  const primera = () => (modo === 'una' ? actual : Math.max(0, 2 * actual - 1));
  const aLaVista = () => (modo === 'una' ? [actual] : [2 * actual - 1, 2 * actual]).filter((p) => p >= 0 && p < n);
  const cerca = () => {
    const ps = modo === 'una' ? [actual - 1, actual, actual + 1, actual + 2] : [2 * actual - 3, 2 * actual - 2, 2 * actual - 1, 2 * actual, 2 * actual + 1, 2 * actual + 2];
    return ps.filter((p) => p >= 0 && p < n);
  };

  function montar(nuevo) {
    const p0 = modo ? primera() : Math.min(n - 1, Math.max(0, pagina));
    modo = nuevo;
    velo.classList.toggle('una', modo === 'una');
    velo.classList.toggle('doble', modo === 'doble');
    llenas.clear();
    if (modo === 'una') {
      // cada página es una hoja; por detrás, papel
      hojas = n - 1;
      actual = p0;
      librito.innerHTML = '<div class="h-canto"></div>' + Array.from({ length: n }, (_, k) => `<div class="h-hoja" data-k="${k}">
        <div class="h-cara h-delante"></div><div class="h-cara h-detras h-papel"></div></div>`).join('');
    } else {
      // hoja k: delante la página 2k, detrás la 2k+1
      hojas = Math.ceil(n / 2);
      actual = Math.ceil(p0 / 2);
      librito.innerHTML = Array.from({ length: hojas }, (_, k) => `<div class="h-hoja" data-k="${k}">
        <div class="h-cara h-delante"></div><div class="h-cara h-detras${2 * k + 1 < n ? '' : ' h-vacia'}"></div></div>`).join('');
    }
    medir();
    colocar(true);
  }

  function medir() {
    const W = velo.clientWidth, H = velo.clientHeight;
    const alto = $('.h-arriba').offsetHeight + $('.h-abajo').offsetHeight;
    let pw;
    if (modo === 'una') pw = Math.min(W - 34, (H - alto - 16) * asp);
    else if (tactil()) pw = Math.min((W - 12) / 2, (H - 8) * asp);          // a toda la pantalla
    else pw = Math.min((W - 150) / 2, (H - alto - 24) * asp);
    pw = Math.max(80, Math.floor(pw));
    if (pw !== ancho) { ancho = pw; llenas.clear(); librito.querySelectorAll('.h-delante, .h-detras:not(.h-papel)').forEach((c) => { c.innerHTML = ''; }); }
    librito.style.setProperty('--pw', `${pw}px`);
    librito.style.setProperty('--ph', `${Math.round(pw / asp)}px`);
  }

  function llenar() {
    for (const p of cerca()) {
      if (llenas.has(p)) continue;
      const el = caraDe(p);
      if (el) { cara(p, el, ancho); llenas.add(p); }
    }
  }

  function colocar() {
    for (let k = 0; k < librito.querySelectorAll('.h-hoja').length; k++) {
      const h = hoja(k), pasada = k < actual;
      h.classList.toggle('pasada', pasada);
      h.style.zIndex = pasada ? k + 1 : 1000 - k;
    }
    librito.classList.toggle('cerrado', modo === 'doble' && actual === 0);
    librito.classList.toggle('final', modo === 'doble' && actual === hojas && n % 2 === 0);
    librito.classList.toggle('ultima', modo === 'una' && actual >= n - 1);
    llenar();
    let info, hecho;
    if (modo === 'una') {
      info = actual === 0 ? `Portada · ${n} páginas` : `Página ${actual + 1} de ${n}`;
      hecho = (actual + 1) / n;
    } else {
      const i = 2 * actual - 1, d = 2 * actual;
      info = actual === 0 ? `Portada · ${n} páginas` : d < n ? `Páginas ${i + 1}–${d + 1} de ${n}` : `Página ${i + 1} de ${n}`;
      hecho = Math.min(n, d + 1) / n;
    }
    $('#h-info').textContent = info;
    $('.h-barra i').style.width = `${Math.round(hecho * 100)}%`;
    $('#h-pista').textContent = modo === 'una'
      ? (actual === 0 ? 'Desliza o toca el borde derecho para pasar' : '')
      : (tactil() ? 'Toca en el centro para ver u ocultar los botones' : 'Toca un lado del libro o usa las flechas');
    $('#h-ant').disabled = actual === 0;
    $('#h-sig').disabled = actual >= hojas;
    if (mejorar) { clearTimeout(colocar.t); colocar.t = setTimeout(() => velo.isConnected && mejorar(aLaVista(), caraDe, ancho), 350); }
  }

  function ir(d) {
    const a = Math.min(hojas, Math.max(0, actual + d));
    if (a === actual) return;
    const k = d > 0 ? actual : a; // la hoja que gira va por encima mientras se mueve
    actual = a;
    colocar();
    const h = hoja(k);
    h.style.zIndex = 2000;
    clearTimeout(h.t);
    h.t = setTimeout(() => { h.style.zIndex = k < actual ? k + 1 : 1000 - k; }, 950);
    if (modo === 'doble' && tactil()) esconder();
  }

  // textos y botones que se esconden (libro abierto en el móvil)
  const mostrar = (si) => velo.classList.toggle('limpio', !si);
  const esconder = () => { clearTimeout(esconder.t); esconder.t = setTimeout(() => mostrar(false), 2500); };

  function pantalla() {
    const d = document;
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else (velo.requestFullscreen || velo.webkitRequestFullscreen).call(velo).catch?.(() => {});
  }
  const alPantalla = () => {
    const b = $('#h-pantalla'), dentroPC = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (b) { b.innerHTML = dentroPC ? ICONO.reducir : ICONO.ampliar; b.setAttribute('aria-label', dentroPC ? 'Salir de pantalla completa' : 'Pantalla completa'); }
  };

  // tocar: en el libro abierto del móvil, el centro enseña los botones y los lados pasan;
  // con una sola página, el borde izquierdo vuelve y el resto avanza
  $('.h-escena').onclick = (e) => {
    const r = velo.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
    if (modo === 'una') return ir(x < 0.3 ? -1 : 1);
    if (tactil()) {
      if (x > 0.32 && x < 0.68) { const ver = velo.classList.contains('limpio'); mostrar(ver); if (ver) esconder(); return; }
      return ir(x < 0.5 ? -1 : 1);
    }
    const b = librito.getBoundingClientRect();
    ir(e.clientX > b.left + b.width / 2 ? 1 : -1);
  };
  let x0 = null, y0 = 0;
  velo.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  velo.addEventListener('touchend', (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) ir(dx < 0 ? 1 : -1);
  }, { passive: true });
  $('#h-ant').onclick = () => ir(-1);
  $('#h-sig').onclick = () => ir(1);
  $('#h-pantalla')?.addEventListener('click', pantalla);
  $('.h-arriba').addEventListener('click', () => { if (velo.classList.contains('doble') && tactil()) esconder(); });

  const tecla = (e) => {
    if (e.key === 'Escape' && alCerrar && !document.fullscreenElement) cerrar();
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); ir(1); }
    if (e.key === 'ArrowLeft') ir(-1);
  };
  const elegir = () => {
    const nuevo = innerHeight > innerWidth && innerWidth < 760 ? 'una' : 'doble';
    mostrar(true);
    if (nuevo !== modo) montar(nuevo); else { medir(); colocar(); }
    if (modo === 'doble' && tactil()) esconder();
  };
  const alCambiar = () => { clearTimeout(alCambiar.t); alCambiar.t = setTimeout(elegir, 150); };
  function cerrar() {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    velo.remove();
    document.removeEventListener('keydown', tecla);
    removeEventListener('resize', alCambiar);
    document.removeEventListener('fullscreenchange', alPantalla);
    alCerrar?.();
  }
  $('#h-cerrar')?.addEventListener('click', cerrar);
  document.addEventListener('keydown', tecla);
  document.addEventListener('fullscreenchange', alPantalla);
  addEventListener('resize', alCambiar);
  elegir();
  return { cerrar, velo };
}
