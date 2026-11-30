// Página pública: hojear un fotolibro compartido por enlace (ver.html#código).
// Solo lee las páginas ya montadas del almacén público "compartidos"; no necesita cuenta.
import { CONFIG } from './config.js';
import { hojear } from './hojear.js?v=30';

const raiz = document.getElementById('ver');
const token = location.hash.replace(/^#/, '').replace(/[^a-z0-9]/gi, '');
const base = `${CONFIG.supabaseUrl}/storage/v1/object/public/compartidos/${token}`;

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
  const src = (p) => `${base}/p${String(p + 1).padStart(3, '0')}.jpg?v=${libro.version || ''}`;
  raiz.innerHTML = '';
  hojear({
    titulo: libro.titulo, n: libro.paginas, asp: libro.ancho / libro.alto, dentro: raiz,
    pie: 'Hecho con el Álbum de la familia',
    musica: () => ({ estilo: libro.musica || 'emotiva', segundos: libro.segundos || 3.5 }),
    cara: (p, el) => { if (!el.firstChild) el.innerHTML = `<img src="${src(p)}" alt="Página ${p + 1}" decoding="async">`; },
  });
}
iniciar();
