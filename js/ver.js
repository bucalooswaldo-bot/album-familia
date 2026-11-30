// Página pública: hojear un fotolibro o ver una presentación compartidos por enlace (ver.html#código).
// Solo lee lo compartido del almacén público "compartidos"; no necesita cuenta.
import { CONFIG } from './config.js';
import { hojear } from './hojear.js?v=32';

const raiz = document.getElementById('ver');
const token = location.hash.replace(/^#/, '').replace(/[^a-z0-9]/gi, '');
const base = `${CONFIG.supabaseUrl}/storage/v1/object/public/compartidos/${token}`;
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function noDisponible() {
  raiz.innerHTML = `<div class="ver-vacio"><div><h1>Esto ya no está disponible</h1><p>Puede que el enlace esté incompleto o que ya no se comparta.</p></div></div>`;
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
  if (libro.tipo === 'presentacion') return presentacion(libro);
  const src = (p) => `${base}/p${String(p + 1).padStart(3, '0')}.jpg?v=${libro.version || ''}`;
  raiz.innerHTML = '';
  hojear({
    titulo: libro.titulo, n: libro.paginas, asp: libro.ancho / libro.alto, dentro: raiz,
    pie: 'Hecho con el Álbum de la familia',
    musica: () => ({ estilo: libro.musica || 'emotiva', segundos: libro.segundos || 3.5 }),
    cara: (p, el) => { if (!el.firstChild) el.innerHTML = `<img src="${src(p)}" alt="Página ${p + 1}" decoding="async">`; },
  });
}

// Presentación de un álbum: portada con «▶ Ver», y al acabar vuelve a la portada
async function presentacion(d) {
  const fotos = (d.fotos || []).map((u) => ({ ruta_media: u }));
  if (!fotos.length) return noDisponible();
  const { crearPresentacion } = await import('./presentacion.js?v=32');
  let despierto = null;
  const pres = crearPresentacion({
    esc, I: { cerrar: '✕', bajar: '' }, aviso: () => {},
    urlsFirmadas: async (rs) => Object.fromEntries(rs.map((r) => [r, r])),
    mantenerDespierto: async (si) => {
      try { if (si) despierto = await navigator.wakeLock?.request('screen'); else { await despierto?.release(); despierto = null; } } catch {}
    },
  });
  const ajustes = { musica: d.musica || 'pop', transicion: d.transicion || 'fundido', movimiento: d.movimiento !== false, segundos: d.segundos || 5, orden: d.orden || 'fecha' };
  const portada = (otraVez) => {
    raiz.innerHTML = `<div class="ver-vacio ver-pres"><div>
      <p class="ver-pre">Una presentación para ti</p>
      <h1>${esc(d.titulo)}</h1>
      <p class="ver-datos">${d.fechas ? `${esc(d.fechas)} · ` : ''}${fotos.length} fotos${ajustes.musica !== 'ninguna' ? ' · con música 🎶' : ''}</p>
      <button class="btn primario grande" id="ver-empezar">▶ ${otraVez ? 'Verla otra vez' : 'Verla'}</button>
      <small>Hecho con el Álbum de la familia</small></div></div>`;
    raiz.querySelector('#ver-empezar').onclick = () => {
      const ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.();
      pres.empezar({ nombre: d.titulo, fechas: d.fechas, fotos }, ajustes, { ac, alTerminar: () => portada(true) });
    };
  };
  portada(false);
}
iniciar();
