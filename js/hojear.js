// Hojear un fotolibro como un libro de verdad. Lo usan "Ver como libro" (dentro de la app)
// y la página pública ver.html. Quien lo llama decide qué hay en cada página con `cara`.
// Las hojas se doblan como papel (StPageFlip): se pueden arrastrar desde cualquier esquina
// y se doblan por arriba o por abajo según dónde se toquen.
//  - Móvil de pie: una página grande cada vez.
//  - Móvil tumbado u ordenador: el libro abierto; en el móvil ocupa toda la pantalla
//    y los textos y botones se esconden para no tapar nada.
import { PageFlip } from './vendor/page-flip.module.js';
import { crearMusica } from './musica.js?v=31';

const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONO = {
  izq: svg('<path d="M15 18l-6-6 6-6"/>'),
  der: svg('<path d="M9 18l6-6-6-6"/>'),
  cerrar: svg('<path d="M18 6L6 18M6 6l12 12"/>'),
  ampliar: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
  pausa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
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
 * @param {() => {estilo:string, cancion?:Blob, segundos?:number}} [o.musica]  para «Reproducir»
 * @param {boolean} [o.reproducir]  empezar a reproducir nada más abrir (llamar desde un toque)
 */
export function hojear({ titulo, n, asp, cara, mejorar, alCerrar, pie = '', dentro = document.body, pagina = 0, musica, reproducir = false }) {
  // móvil o tableta: dedo en vez de ratón, o pantalla muy bajita (móvil tumbado)
  const movil = () => matchMedia('(pointer: coarse)').matches || innerHeight < 520
    || (navigator.maxTouchPoints > 0 && Math.min(innerWidth, innerHeight) < 600);
  const pantallaCompleta = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  const velo = document.createElement('div');
  velo.className = 'hojeador';
  velo.innerHTML = `
    <div class="h-escena" id="h-escena"></div>
    <div class="h-arriba">
      <span class="h-titulo"><b>${esc(titulo)}</b><small id="h-info"></small></span>
      <button class="btn icono h-play" id="h-play" aria-label="Reproducir con música">${ICONO.play}</button>
      ${pantallaCompleta ? `<button class="btn icono" id="h-pantalla" aria-label="Pantalla completa">${ICONO.ampliar}</button>` : ''}
      ${alCerrar ? `<button class="btn icono" id="h-cerrar" aria-label="Cerrar">${ICONO.cerrar}</button>` : ''}
    </div>
    <div class="h-abajo"><div class="h-barra"><i></i></div><span class="h-pista" id="h-pista"></span>${pie ? `<span class="h-firma">${esc(pie)}</span>` : ''}</div>
    <button class="btn icono h-flecha izq" id="h-ant" aria-label="Página anterior">${ICONO.izq}</button>
    <button class="btn icono h-flecha der" id="h-sig" aria-label="Página siguiente">${ICONO.der}</button>`;
  dentro.appendChild(velo);
  const $ = (s) => velo.querySelector(s);
  const escena = $('#h-escena');

  let modo = null;   // 'una' (móvil de pie) | 'doble'
  let libro = null;  // PageFlip
  let caja = null;   // donde vive el libro
  let actual = Math.min(n - 1, Math.max(0, pagina));
  const llenas = new Set();

  const caraDe = (p) => caja?.querySelector(`.h-pag[data-p="${p}"]`) || null;
  const ancho = () => libro?.getRender().getRect().pageWidth || 300;
  const aLaVista = () => {
    if (modo === 'una' || actual === 0) return [actual];
    return [actual, actual + 1].filter((p) => p < n);
  };
  function llenar() {
    const w = ancho();
    for (let p = actual - 2; p <= actual + 3; p++) {
      if (p < 0 || p >= n || llenas.has(p)) continue;
      const el = caraDe(p);
      if (el) { cara(p, el, w); llenas.add(p); }
    }
  }

  function montar(nuevo) {
    if (libro) { actual = libro.getCurrentPageIndex(); libro.destroy(); }
    modo = nuevo;
    velo.classList.toggle('una', modo === 'una');
    velo.classList.toggle('doble', modo === 'doble');
    velo.classList.toggle('tactil', movil());
    llenas.clear();
    escena.innerHTML = '<div class="h-libro"></div>';
    caja = escena.firstChild;
    // hueco para el libro: de pie deja sitio arriba y abajo; tumbado en el móvil, toda la pantalla
    const arriba = $('.h-arriba').offsetHeight, abajo = $('.h-abajo').offsetHeight;
    const m = modo === 'una' ? [arriba, 10, abajo, 10] : movil() ? [4, 4, 4, 4] : [arriba + 4, 74, abajo + 4, 74];
    Object.assign(caja.style, { top: `${m[0]}px`, right: `${m[1]}px`, bottom: `${m[2]}px`, left: `${m[3]}px` });
    const paginas = Array.from({ length: n }, (_, p) => {
      const d = document.createElement('div');
      d.className = `h-pag ${p % 2 ? 'izq' : 'der'}`;
      d.dataset.p = p;
      return d;
    });
    const W = caja.clientWidth;
    libro = new PageFlip(caja, {
      width: 1000, height: Math.round(1000 / asp), size: 'stretch',
      // con minWidth se decide si se ve una página o el libro abierto
      minWidth: modo === 'una' ? Math.ceil(W / 2) + 2 : 20, maxWidth: 4000, minHeight: 20, maxHeight: 4000,
      autoSize: false, usePortrait: true, showCover: true, startPage: actual,
      flippingTime: 850, maxShadowOpacity: 0.45, drawShadow: true, showPageCorners: !movil(),
      mobileScrollSupport: false, swipeDistance: 25,
    });
    caja.style.minWidth = '0'; caja.style.minHeight = '0';
    libro.loadFromHTML(paginas);
    libro.on('flip', (e) => { actual = e.data; colocar(); });
    // con ratón: cuando la esquina se levanta al pasar por encima, la hoja sigue al ratón
    // sin tener que pulsar, y al cruzar el lomo termina de pasar sola
    let guiada = null;
    const posLibro = (e) => { const r = caja.querySelector('.stf__block').getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const soltar = (pos) => { if (guiada) { guiada = null; libro.userStop(pos); } };
    caja.addEventListener('mousemove', (e) => {
      if (e.buttons || movil()) return;
      const pos = posLibro(e), b = libro.getRender().getRect(), lomo = b.left + b.pageWidth;
      if (!guiada) {
        if (libro.getState() !== 'fold_corner') return;
        guiada = { adelante: pos.x > lomo };
        libro.startUserTouch(pos);
        return;
      }
      const fuera = pos.y < b.top - 10 || pos.y > b.top + b.height + 10 || pos.x > b.left + b.width + 10 || pos.x < b.left - 10;
      const cruza = guiada.adelante ? pos.x < lomo - b.pageWidth * 0.08 : pos.x > lomo + b.pageWidth * 0.08;
      if (fuera || cruza) soltar(pos);
    });
    caja.addEventListener('mousedown', () => { guiada = null; });
    caja.addEventListener('mouseleave', (e) => soltar(posLibro(e)));
    // un toque rápido con el dedo también pasa la hoja (la librería solo lo hace al arrastrar);
    // se dobla por arriba o por abajo según dónde se toque
    let toque = null;
    caja.addEventListener('touchstart', (e) => { const t = e.touches[0]; toque = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, t: Date.now() } : null; }, { passive: true });
    caja.addEventListener('touchend', (e) => {
      const t = e.changedTouches[0], a = toque; toque = null;
      if (!a || Date.now() - a.t > 240 || Math.hypot(t.clientX - a.x, t.clientY - a.y) > 12 || libro.getState() !== 'read') return;
      const r = caja.querySelector('.stf__block').getBoundingClientRect(), b = libro.getRender().getRect();
      const x = t.clientX - r.left - b.left, y = t.clientY - r.top - b.top;
      if (x < 0 || x > b.width || y < 0 || y > b.height) return;
      const esquina = y < b.height / 2 ? 'top' : 'bottom';
      // getRect mide siempre dos páginas; con una sola, la que se ve es la de la derecha
      const pw = b.pageWidth;
      if (modo === 'una' && x < pw) return;
      const atras = modo === 'una' ? x - pw < pw * 0.3 : actual > 0 && x < pw;
      if (atras) libro.flipPrev(esquina); else libro.flipNext(esquina);
    }, { passive: true });
    libro.on('changeState', (e) => { if (e.data === 'user_fold' || e.data === 'flipping') llenar(); });
    colocar();
  }

  function colocar() {
    llenar();
    let info, hecho;
    if (modo === 'una') {
      info = actual === 0 ? `Portada · ${n} páginas` : `Página ${actual + 1} de ${n}`;
      hecho = (actual + 1) / n;
    } else {
      const d = actual + 1;
      info = actual === 0 ? `Portada · ${n} páginas` : d < n ? `Páginas ${actual + 1}–${d + 1} de ${n}` : `Página ${actual + 1} de ${n}`;
      hecho = Math.min(n, d + 1) / n;
    }
    $('#h-info').textContent = info;
    $('.h-barra i').style.width = `${Math.round(hecho * 100)}%`;
    $('#h-pista').textContent = actual > 0 || velo.classList.contains('sonando') ? ''
      : (movil() ? (modo === 'una' ? 'Arrastra la esquina de la hoja o toca un lado para pasar' : 'Arrastra una esquina para pasar · toca fuera del libro para ver los botones')
        : 'Pasa el ratón por una esquina y llévala al otro lado, o toca un lado del libro') + ' · ▶ para verlo solo con música';
    $('#h-ant').disabled = actual === 0;
    $('#h-sig').disabled = (modo === 'una' || actual === 0 ? actual : actual + 1) >= n - 1;
    if (mejorar) { clearTimeout(colocar.t); colocar.t = setTimeout(() => velo.isConnected && mejorar(aLaVista(), caraDe, ancho()), 350); }
  }

  // textos y botones que se esconden (libro abierto en el móvil)
  const mostrar = (si) => velo.classList.toggle('limpio', !si);
  const esconder = () => { clearTimeout(esconder.t); esconder.t = setTimeout(() => { if (modo === 'doble' && movil()) mostrar(false); }, 2500); };
  velo.addEventListener('pointerdown', (e) => {
    if (!(modo === 'doble' && movil())) return;
    if (e.target.closest('.h-pag, button')) return;
    const ver = velo.classList.contains('limpio');
    mostrar(ver);
    if (ver) esconder();
  });

  function pantalla() {
    const d = document;
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else (velo.requestFullscreen || velo.webkitRequestFullscreen).call(velo)?.catch?.(() => {});
  }
  const alPantalla = () => {
    const b = $('#h-pantalla'), si = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (b) { b.innerHTML = si ? ICONO.reducir : ICONO.ampliar; b.setAttribute('aria-label', si ? 'Salir de pantalla completa' : 'Pantalla completa'); }
  };

  // Reproducir: las páginas se pasan solas con música
  let sonando = null, turno = null;
  const enMarcha = () => !!turno;
  function ultimaALaVista() { return modo === 'una' || actual === 0 ? actual : actual + 1; }
  function siguiente(seg) {
    clearTimeout(turno);
    turno = setTimeout(() => {
      if (!velo.isConnected) return;
      if (ultimaALaVista() >= n - 1) return terminar();
      libro.flipNext('bottom');
      siguiente(seg);
    }, seg * 1000);
  }
  function play() {
    const m = musica?.() || { estilo: 'emotiva' };
    const seg = m.segundos || 3.5;
    if (ultimaALaVista() >= n - 1) libro.turnToPage(0);
    try { if (m.estilo !== 'ninguna' || m.cancion) { sonando = crearMusica(m.estilo, { cancion: m.cancion }); sonando.empezar(); } } catch (e) { console.warn(e); }
    $('#h-play').innerHTML = ICONO.pausa; $('#h-play').setAttribute('aria-label', 'Pausa');
    velo.classList.add('sonando');
    if (movil()) esconder();
    turno = setTimeout(() => siguiente(seg), 900);
  }
  function terminar(fundido = 1.8) {
    clearTimeout(turno); turno = null;
    sonando?.parar(fundido); sonando = null;
    $('#h-play').innerHTML = ICONO.play; $('#h-play').setAttribute('aria-label', 'Reproducir con música');
    velo.classList.remove('sonando');
    mostrar(true);
  }
  $('#h-play').onclick = () => (enMarcha() ? terminar(0.6) : play());
  // si se toca el libro mientras se reproduce, se para
  escena.addEventListener('pointerdown', () => { if (enMarcha()) terminar(0.6); });

  $('#h-ant').onclick = () => libro?.flipPrev('bottom');
  $('#h-sig').onclick = () => libro?.flipNext('bottom');
  $('#h-pantalla')?.addEventListener('click', pantalla);
  const tecla = (e) => {
    if (e.key === 'Escape' && alCerrar && !document.fullscreenElement) cerrar();
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); libro?.flipNext('bottom'); }
    if (e.key === 'ArrowLeft') libro?.flipPrev('bottom');
  };
  let medida = '';
  const elegir = () => {
    const nuevo = innerHeight > innerWidth && innerWidth < 760 ? 'una' : 'doble';
    const ahora = `${nuevo} ${velo.clientWidth}x${velo.clientHeight}`;
    mostrar(true);
    if (ahora !== medida) { medida = ahora; montar(nuevo); }
    esconder();
  };
  const alCambiar = () => { clearTimeout(alCambiar.t); alCambiar.t = setTimeout(elegir, 200); };
  function cerrar() {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    if (enMarcha()) terminar(0.3);
    try { libro?.destroy(); } catch {}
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
  if (reproducir) play();
  return { cerrar, velo };
}
