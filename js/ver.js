// Página pública: hojear un fotolibro compartido por enlace (ver.html#código).
// Solo lee las páginas ya montadas del almacén público "compartidos"; no necesita cuenta.
import { CONFIG } from './config.js';

const raiz = document.getElementById('ver');
const token = location.hash.replace(/^#/, '').replace(/[^a-z0-9]/gi, '');
const base = `${CONFIG.supabaseUrl}/storage/v1/object/public/compartidos/${token}`;
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const izq = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>';
const der = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>';

function noDisponible() {
  raiz.innerHTML = `<div class="ver-vacio"><div><h1>Este fotolibro no está disponible</h1><p>Puede que el enlace esté incompleto o que ya no se comparta.</p></div></div>`;
}

async function iniciar() {
  if (token.length < 20) return noDisponible();
  let libro;
  try {
    const r = await fetch(`${base}/libro.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return noDisponible();
    libro = await r.json();
  } catch { return noDisponible(); }
  document.title = libro.titulo || 'Fotolibro';
  const n = libro.paginas, asp = libro.ancho / libro.alto;
  const src = (p) => `${base}/p${String(p + 1).padStart(3, '0')}.jpg?v=${libro.version || ''}`;
  let modo = null, actual = 0;

  const cabecera = `<div class="h-arriba"><span class="h-titulo"><b>${esc(libro.titulo)}</b><small id="h-info"></small></span></div>`;
  const pie = '<div class="h-pie">Hecho con el Álbum de la familia</div>';

  function pintarPasar() {
    raiz.innerHTML = `<div class="hojeador">${cabecera}<div class="pasar" id="pasar">${Array.from({ length: n }, (_, p) =>
      `<div class="pg"><img src="${src(p)}" alt="Página ${p + 1}" loading="${p < 3 ? 'eager' : 'lazy'}" style="aspect-ratio:${asp}"></div>`).join('')}</div>${pie}</div>`;
    const cont = raiz.querySelector('#pasar');
    const info = () => { const p = Math.round(cont.scrollLeft / cont.clientWidth); raiz.querySelector('#h-info').textContent = p === 0 ? `Portada · ${n} páginas · desliza →` : `Página ${p + 1} de ${n}`; };
    cont.addEventListener('scroll', () => requestAnimationFrame(info), { passive: true });
    info();
  }

  function pintarLibro() {
    const hojas = Math.ceil(n / 2);
    raiz.innerHTML = `<div class="hojeador">${cabecera}
      <div class="h-escena"><div class="h-libro" id="h-libro">${Array.from({ length: hojas }, (_, k) => `<div class="h-hoja" data-k="${k}">
        <div class="h-cara h-delante">${2 * k < n ? `<img src="${src(2 * k)}" alt="">` : ''}</div>
        <div class="h-cara h-detras">${2 * k + 1 < n ? `<img src="${src(2 * k + 1)}" alt="">` : ''}</div></div>`).join('')}
      </div></div>${pie}
      <button class="btn icono h-flecha izq" id="h-ant" aria-label="Página anterior">${izq}</button>
      <button class="btn icono h-flecha der" id="h-sig" aria-label="Página siguiente">${der}</button></div>`;
    const librito = raiz.querySelector('#h-libro'), velo = raiz.querySelector('.hojeador');
    const hoja = (k) => librito.querySelector(`.h-hoja[data-k="${k}"]`);
    const medir = () => {
      const tactil = !matchMedia('(hover: hover)').matches;
      const aw = velo.clientWidth - (tactil ? 16 : 140), ah = velo.clientHeight - (tactil ? 150 : 110);
      const pw = Math.max(80, Math.floor(Math.min(aw / 2, ah * asp)));
      librito.style.setProperty('--pw', `${pw}px`);
      librito.style.setProperty('--ph', `${Math.round(pw / asp)}px`);
    };
    const colocar = () => {
      for (let k = 0; k < hojas; k++) { const h = hoja(k), pasada = k < actual; h.classList.toggle('pasada', pasada); h.style.zIndex = pasada ? k + 1 : hojas - k; }
      librito.classList.toggle('cerrado', actual === 0);
      librito.classList.toggle('final', actual === hojas && n % 2 === 0);
      const i = 2 * actual - 1, d = 2 * actual;
      raiz.querySelector('#h-info').textContent = actual === 0 ? `Portada · ${n} páginas` : d < n ? `Páginas ${i + 1}–${d + 1} de ${n}` : `Página ${i + 1} de ${n}`;
      raiz.querySelector('#h-ant').disabled = actual === 0;
      raiz.querySelector('#h-sig').disabled = actual >= hojas;
    };
    const ir = (dlt) => {
      const a = Math.min(hojas, Math.max(0, actual + dlt));
      if (a === actual) return;
      const k = dlt > 0 ? actual : a;
      actual = a; colocar();
      const h = hoja(k); h.style.zIndex = hojas + 5;
      clearTimeout(h.t); h.t = setTimeout(() => { h.style.zIndex = k < actual ? k + 1 : hojas - k; }, 950);
    };
    raiz.querySelector('#h-ant').onclick = () => ir(-1);
    raiz.querySelector('#h-sig').onclick = () => ir(1);
    librito.onclick = (e) => { const r = librito.getBoundingClientRect(); ir(e.clientX > r.left + r.width / 2 ? 1 : -1); };
    let x0 = null;
    velo.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    velo.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) ir(dx < 0 ? 1 : -1); x0 = null; }, { passive: true });
    document.onkeydown = (e) => { if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); ir(1); } if (e.key === 'ArrowLeft') ir(-1); };
    pintarLibro.medir = medir;
    medir(); colocar();
  }

  const elegir = () => {
    const vertical = innerHeight > innerWidth && innerWidth < 760;
    const nuevo = vertical ? 'pasar' : 'libro';
    if (nuevo !== modo) { modo = nuevo; document.onkeydown = null; actual = 0; (vertical ? pintarPasar : pintarLibro)(); }
    else if (modo === 'libro') pintarLibro.medir?.();
  };
  addEventListener('resize', () => { clearTimeout(elegir.t); elegir.t = setTimeout(elegir, 150); });
  elegir();
}
iniciar();
