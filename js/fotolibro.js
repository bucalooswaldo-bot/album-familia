// Fotolibro para imprimir: se eligen fotos (por álbum, persona, mes o año), se arma una historia
// por capítulos con plantillas y fondos sacados de las propias fotos, y se descarga un PDF a 300 ppp
// con sangrado (o las páginas en JPG) para imprentas como Saal Digital u Hofmann.
// Todo se hace en el navegador; el libro se guarda en este dispositivo.

import { CONFIG } from './config.js';
import { hojear } from './hojear.js?v=29';
import { MUSICAS_APP, CANCIONES_PIXABAY, crearMusica, musicaDelTema } from './musica.js?v=29';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const may = (t) => t ? t[0].toUpperCase() + t.slice(1) : t;
const mesAnio = (d) => `${may(MESES[d.getMonth()])} ${d.getFullYear()}`;
const fechaLarga = (d) => `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
const PPP = 300; // puntos por pulgada al exportar
const MM_PULGADA = 25.4;

// ---------- Fuentes (incluidas en la app, se dibujan dentro de las páginas) ----------
const FUENTES = [
  ['Playfair Display', 'playfair-display-latin-400-normal.woff2', { weight: '400' }],
  ['Playfair Display', 'playfair-display-latin-400-italic.woff2', { weight: '400', style: 'italic' }],
  ['Playfair Display', 'playfair-display-latin-700-normal.woff2', { weight: '700' }],
  ['Dancing Script', 'dancing-script-latin-600-normal.woff2', { weight: '600' }],
  ['Nunito', 'nunito-latin-400-normal.woff2', { weight: '400' }],
  ['Nunito', 'nunito-latin-700-normal.woff2', { weight: '700' }],
  ['Amatic SC', 'amatic-sc-latin-700-normal.woff2', { weight: '700' }],
  ['Caveat', 'caveat-latin-700-normal.woff2', { weight: '700' }],
  ['Pacifico', 'pacifico-latin-400-normal.woff2', { weight: '400' }],
  ['Great Vibes', 'great-vibes-latin-400-normal.woff2', { weight: '400' }],
];
// Letras para los textos libres
const LETRAS = {
  manuscrita: { nombre: 'Manuscrita', f: ['Dancing Script', '600', ''] },
  boda: { nombre: 'Caligrafía', f: ['Great Vibes', '400', ''] },
  nota: { nombre: 'A mano', f: ['Caveat', '700', ''] },
  retro: { nombre: 'Retro', f: ['Pacifico', '400', ''] },
  elegante: { nombre: 'Elegante', f: ['Playfair Display', '400', 'italic'] },
  clasica: { nombre: 'Clásica', f: ['Playfair Display', '700', ''] },
  divertida: { nombre: 'Divertida', f: ['Amatic SC', '700', ''] },
  moderna: { nombre: 'Moderna', f: ['Nunito', '700', ''] },
  sencilla: { nombre: 'Sencilla', f: ['Nunito', '400', ''] },
};
const FONDOS_TEXTO = { nada: 'Sin fondo', sombra: 'Sombra', etiqueta: 'Etiqueta', cinta: 'Cinta' };
let fuentesListas = null;
function cargarFuentes() {
  fuentesListas ||= Promise.all(FUENTES.map(async ([fam, arch, d]) => {
    try { const f = new FontFace(fam, `url(js/vendor/fuentes/${arch})`, d); await f.load(); document.fonts.add(f); } catch { /* se usa la de respaldo */ }
  }));
  return fuentesListas;
}

// ---------- Plantillas ----------
const nombres = (ps) => ps.length <= 1 ? (ps[0] || '') : `${ps.slice(0, -1).join(', ')} y ${ps.at(-1)}`;
const TEMAS = {
  cumple: {
    nombre: 'Cumpleaños', emoji: '🎂', desc: 'Alegre, con confeti y los colores de las fotos',
    titulo: (p) => p.length ? `¡Feliz cumpleaños, ${nombres(p)}!` : '¡Feliz cumpleaños!',
    dedicatoria: 'Para que nunca olvides lo mucho que te queremos.', fin: '¡Y que cumplas muchos más!',
    fTitulo: ['Amatic SC', '700', ''], escTitulo: 1.35, fTexto: ['Nunito', '400', ''], fPie: ['Nunito', '700', ''],
    capitulos: 'anio', deco: 'confeti', papel: [255, 250, 243], tinta: [58, 42, 32], marco: 'blanco', portada: 'marco', ambiente: 'colores',
  },
  aniversario: {
    nombre: 'Aniversario', emoji: '💞', desc: 'Elegante, con filetes dorados y letra clásica',
    titulo: (p) => p.length > 1 ? `${nombres(p)}: nuestra historia` : 'Nuestra historia',
    dedicatoria: 'Gracias por cada día compartido.', fin: 'Y todo lo que nos queda por vivir.',
    fTitulo: ['Playfair Display', '400', 'italic'], escTitulo: 1, fTexto: ['Playfair Display', '400', 'italic'], fPie: ['Playfair Display', '400', 'italic'],
    capitulos: 'anio', deco: 'filetes', papel: [251, 247, 239], tinta: [60, 46, 36], oro: [176, 141, 87], marco: 'fino', portada: 'marco', ambiente: 'paisaje',
  },
  felicitacion: {
    nombre: 'Felicitación', emoji: '⭐', desc: 'Navidad, Reyes o cualquier fiesta, con estrellas',
    titulo: () => '¡Felices fiestas!',
    dedicatoria: 'Con todo nuestro cariño, para la familia.', fin: '¡Felices fiestas y mucha salud!',
    fTitulo: ['Dancing Script', '600', ''], escTitulo: 1.15, fTexto: ['Nunito', '400', ''], fPie: ['Nunito', '700', ''],
    capitulos: 'auto', deco: 'estrellas', papel: [252, 248, 242], tinta: [70, 30, 30], oro: [196, 156, 72], marco: 'blanco', portada: 'sangre', ambiente: 'paisaje',
  },
  anio: {
    nombre: 'Nuestro año', emoji: '📅', desc: 'Un capítulo por mes, moderno y limpio',
    titulo: (p, años) => años.length === 1 ? `Nuestro ${años[0]}` : `Nuestros años ${años[0]}–${años.at(-1)}`,
    dedicatoria: 'Doce meses, mil recuerdos.', fin: 'Hasta el año que viene.',
    fTitulo: ['Nunito', '700', ''], escTitulo: 1, fTexto: ['Nunito', '400', ''], fPie: ['Nunito', '700', ''],
    capitulos: 'mes', deco: 'numero', papel: [255, 255, 255], tinta: [40, 40, 44], marco: 'ninguno', portada: 'sangre', ambiente: 'colores',
  },
  historia: {
    nombre: 'La historia de…', emoji: '📖', desc: 'Una o varias personas, año a año',
    titulo: (p) => p.length ? `La historia de ${nombres(p)}` : 'Nuestra historia',
    dedicatoria: 'Cada foto es un trocito de tu vida.', fin: 'Y la historia continúa…',
    fTitulo: ['Playfair Display', '700', ''], escTitulo: 1, fTexto: ['Playfair Display', '400', 'italic'], fPie: ['Nunito', '400', ''],
    capitulos: 'anio', deco: 'linea', papel: [250, 247, 242], tinta: [44, 36, 32], marco: 'fino', portada: 'marco', ambiente: 'paisaje',
  },
  clasico: {
    nombre: 'Álbum clásico', emoji: '🖼️', desc: 'Un capítulo por álbum, sobrio y blanco',
    titulo: (p, años, albs) => albs.length === 1 ? albs[0] : 'Álbum de la familia',
    dedicatoria: '', fin: '',
    fTitulo: ['Playfair Display', '400', ''], escTitulo: 1, fTexto: ['Playfair Display', '400', 'italic'], fPie: ['Nunito', '400', ''],
    capitulos: 'album', deco: null, papel: [255, 255, 255], tinta: [34, 34, 34], marco: 'ninguno', portada: 'marco', ambiente: 'sencillo',
  },
};

const FORMATOS = {
  c20: { nombre: 'Cuadrado 20 × 20 cm', ancho: 200, alto: 200 },
  c21: { nombre: 'Cuadrado 21 × 21 cm', ancho: 210, alto: 210 },
  c30: { nombre: 'Cuadrado 30 × 30 cm', ancho: 300, alto: 300 },
  a4h: { nombre: 'Horizontal A4 (29,7 × 21 cm)', ancho: 297, alto: 210 },
  a4v: { nombre: 'Vertical A4 (21 × 29,7 cm)', ancho: 210, alto: 297 },
  h28: { nombre: 'Horizontal 28 × 21 cm', ancho: 280, alto: 210 },
};

const AMBIENTES = {
  paisaje: 'Paisajes: fondos con las propias fotos difuminadas',
  colores: 'Colores: cada página toma el color de sus fotos',
  sencillo: 'Sencillo: papel liso',
};

// ---------- Diseños de página (rectángulos relativos dentro de la zona útil) ----------
const DISENIOS = {
  1: [[[0, 0, 1, 1]], 'sangre', [[0.1, 0.06, 0.8, 0.88]]],
  2: [[[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]], [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]], [[0, 0, 0.62, 1], [0.62, 0.2, 0.38, 0.6]], [[0.38, 0, 0.62, 1], [0, 0.2, 0.38, 0.6]]],
  3: [
    [[0, 0, 0.6, 1], [0.6, 0, 0.4, 0.5], [0.6, 0.5, 0.4, 0.5]],
    [[0.4, 0, 0.6, 1], [0, 0, 0.4, 0.5], [0, 0.5, 0.4, 0.5]],
    [[0, 0, 1, 0.6], [0, 0.6, 0.5, 0.4], [0.5, 0.6, 0.5, 0.4]],
    [[0, 0.4, 1, 0.6], [0, 0, 0.5, 0.4], [0.5, 0, 0.5, 0.4]],
    [[0, 0, 1 / 3, 1], [1 / 3, 0, 1 / 3, 1], [2 / 3, 0, 1 / 3, 1]],
    [[0, 0, 1, 1 / 3], [0, 1 / 3, 1, 1 / 3], [0, 2 / 3, 1, 1 / 3]],
  ],
  4: [
    [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
    [[0, 0, 0.62, 1], [0.62, 0, 0.38, 1 / 3], [0.62, 1 / 3, 0.38, 1 / 3], [0.62, 2 / 3, 0.38, 1 / 3]],
    [[0, 0, 1, 0.6], [0, 0.6, 1 / 3, 0.4], [1 / 3, 0.6, 1 / 3, 0.4], [2 / 3, 0.6, 1 / 3, 0.4]],
    [[0, 0, 0.5, 0.62], [0.5, 0, 0.5, 0.38], [0, 0.62, 0.5, 0.38], [0.5, 0.38, 0.5, 0.62]],
  ],
};
const DENSIDAD = { pocas: [1, 2, 1, 2, 3, 1, 2], normal: [1, 3, 2, 4, 2, 3, 1, 2, 4, 3], muchas: [3, 4, 4, 2, 4, 3, 4] };

// ---------- Colores ----------
function aHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function deHsl([h, s, l]) {
  if (!s) return [l * 255, l * 255, l * 255].map(Math.round);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(v * 255));
}
const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const tono = (c, s, l) => { const [h, s0] = aHsl(c); return deHsl([h, Math.min(s0, s), l]); };
function mediaColores(cs) {
  const v = cs.filter(Boolean);
  if (!v.length) return [190, 170, 150];
  // media en HSL ponderando el color más vivo
  let x = 0, y = 0, s = 0, l = 0, w = 0;
  v.forEach((c) => { const [h, sa, li] = aHsl(c); const p = 0.2 + sa; x += Math.cos(h * 2 * Math.PI) * p; y += Math.sin(h * 2 * Math.PI) * p; s += sa * p; l += li * p; w += p; });
  return deHsl([((Math.atan2(y, x) / (2 * Math.PI)) + 1) % 1, s / w, l / w]);
}
function paletaDe(img) {
  const c = document.createElement('canvas');
  c.width = c.height = 40;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, 40, 40);
  const d = g.getImageData(0, 0, 40, 40).data;
  const cubos = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  let tr = 0, tg = 0, tb = 0;
  for (let i = 0; i < d.length; i += 4) {
    const px = [d[i], d[i + 1], d[i + 2]];
    tr += px[0]; tg += px[1]; tb += px[2];
    const [h, s, l] = aHsl(px);
    if (l < 0.12 || l > 0.92) continue;
    const w = s * s * (1 - Math.abs(l - 0.5));
    const k = cubos[Math.floor(h * 12) % 12];
    k.w += w; k.r += px[0] * w; k.g += px[1] * w; k.b += px[2] * w;
  }
  const mejor = cubos.reduce((a, b) => (b.w > a.w ? b : a));
  const n = d.length / 4;
  if (mejor.w < 4) return [tr / n, tg / n, tb / n].map(Math.round);
  return [mejor.r / mejor.w, mejor.g / mejor.w, mejor.b / mejor.w].map(Math.round);
}

// Números "al azar" pero siempre iguales para la misma página
function azar(semilla) {
  let s = semilla >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}
const hash = (t) => [...String(t)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);

// ---------- Guardado en este dispositivo ----------
const CLAVE = 'album-libros';
const leerIndice = () => { try { return JSON.parse(localStorage.getItem(CLAVE) || '[]'); } catch { return []; } };
function guardarLibro(l) {
  l.actualizado = new Date().toISOString();
  try {
    localStorage.setItem(`${CLAVE}-${l.id}`, JSON.stringify(l));
    const ind = leerIndice().filter((x) => x.id !== l.id);
    const portada = l.paginas[0]?.fotos?.[0];
    ind.unshift({ id: l.id, nombre: l.titulo, tema: l.tema, actualizado: l.actualizado, paginas: l.paginas.length, mini: l.fotos[portada]?.rm || null });
    localStorage.setItem(CLAVE, JSON.stringify(ind));
    return true;
  } catch { return false; }
}
const leerLibro = (id) => { try { return JSON.parse(localStorage.getItem(`${CLAVE}-${id}`)); } catch { return null; } };
function borrarLibro(id) {
  try { localStorage.removeItem(`${CLAVE}-${id}`); localStorage.setItem(CLAVE, JSON.stringify(leerIndice().filter((x) => x.id !== id))); } catch {}
}

export function crearFotolibro(ctx) {
  const { sb, $, esc, plural, I, aviso, ventana, confirmar, pedirTexto, urlsFirmadas, app, mantenerDespierto } = ctx;
  if (!document.querySelector('link[data-fotolibro]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = 'css/fotolibro.css?v=29'; l.dataset.fotolibro = '1';
    document.head.appendChild(l);
  }
  const ICONO_LIBRO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 21V5M8 7h7"/></svg>';

  // ---------- Imágenes ----------
  const minis = new Map(); // ruta -> Promise<ImageBitmap>
  async function bajarImagen(ruta) {
    const urls = await urlsFirmadas([ruta]);
    const r = await fetch(urls[ruta]);
    if (!r.ok) throw new Error('no se pudo descargar');
    return createImageBitmap(await r.blob());
  }
  function mini(ruta) {
    if (!minis.has(ruta)) minis.set(ruta, bajarImagen(ruta).catch((e) => { minis.delete(ruta); throw e; }));
    return minis.get(ruta);
  }
  async function enParalelo(lista, n, fn, alAvanzar) {
    let i = 0, hechas = 0;
    await Promise.all(Array.from({ length: n }, async () => {
      while (i < lista.length) { const k = i++; try { await fn(lista[k], k); } catch { /* sigue */ } alAvanzar?.(++hechas); }
    }));
  }
  const difuminadas = new Map();
  function difuminada(img, clave) {
    if (difuminadas.has(clave)) return difuminadas.get(clave);
    const a = document.createElement('canvas'); a.width = 24; a.height = Math.max(1, Math.round(24 * img.height / img.width));
    const ga = a.getContext('2d'); ga.imageSmoothingQuality = 'high'; ga.drawImage(img, 0, 0, a.width, a.height);
    const b = document.createElement('canvas'); b.width = 160; b.height = Math.round(160 * a.height / a.width);
    const gb = b.getContext('2d'); gb.imageSmoothingQuality = 'high'; gb.drawImage(a, 0, 0, b.width, b.height);
    difuminadas.set(clave, b);
    return b;
  }

  // ---------- Dibujo de una página (en milímetros; vale para la vista previa y para imprimir) ----------
  function fuente(f, tam) { return `${f[2] || 'normal'} ${f[1]} ${tam}px "${f[0]}", Georgia, serif`; }

  function cubrir(g, img, x, y, w, h, foco = [0.5, 0.5], zoom = 1) {
    const iw = img.width, ih = img.height;
    const esc_ = Math.max(w / iw, h / ih) * Math.max(1, zoom);
    const sw = w / esc_, sh = h / esc_;
    const sx = Math.min(iw - sw, Math.max(0, foco[0] * iw - sw / 2));
    const sy = Math.min(ih - sh, Math.max(0, foco[1] * ih - sh / 2));
    g.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  function lineas(g, texto, maxW) {
    const res = [];
    for (const parrafo of String(texto).split('\n')) {
      let linea = '';
      for (const p of parrafo.split(/\s+/)) {
        const prueba = linea ? `${linea} ${p}` : p;
        if (g.measureText(prueba).width > maxW && linea) { res.push(linea); linea = p; } else linea = prueba;
      }
      res.push(linea);
    }
    return res;
  }
  // Escribe texto centrado ajustando el tamaño para que quepa en maxW × maxH
  function escribir(g, texto, cx, cy, maxW, maxH, f, tam, color, { alinear = 'center', interlineado = 1.18, base = 'middle' } = {}) {
    if (!texto) return 0;
    let ls;
    for (let i = 0; i < 12; i++) {
      g.font = fuente(f, tam);
      ls = lineas(g, texto, maxW);
      if (ls.length * tam * interlineado <= maxH && ls.every((l) => g.measureText(l).width <= maxW)) break;
      tam *= 0.88;
    }
    g.fillStyle = color; g.textAlign = alinear; g.textBaseline = 'middle';
    const alto = ls.length * tam * interlineado;
    const y0 = base === 'middle' ? cy - alto / 2 + (tam * interlineado) / 2 : cy + (tam * interlineado) / 2;
    ls.forEach((l, i) => g.fillText(l, cx, y0 + i * tam * interlineado));
    return alto;
  }

  function estrella(g, x, y, r) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  }

  function decorar(g, libro, pag, W, H, color, zonaLibre) {
    const t = TEMAS[libro.tema];
    const rnd = azar(hash(pag.id));
    if (t.deco === 'confeti') {
      const cs = [color, tono(color, 0.8, 0.6), tono(color, 0.7, 0.72), [244, 180, 60], [230, 110, 120], [90, 170, 200]];
      for (let i = 0; i < 70; i++) {
        const x = rnd() * W, y = rnd() * H;
        if (zonaLibre && x > zonaLibre[0] && x < zonaLibre[0] + zonaLibre[2] && y > zonaLibre[1] && y < zonaLibre[1] + zonaLibre[3]) continue;
        g.fillStyle = css(cs[Math.floor(rnd() * cs.length)], 0.85);
        g.save(); g.translate(x, y); g.rotate(rnd() * Math.PI);
        const r = W * (0.006 + rnd() * 0.01);
        if (rnd() < 0.5) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); } else g.fillRect(-r, -r * 0.4, r * 2, r * 0.8);
        g.restore();
      }
    } else if (t.deco === 'estrellas') {
      g.fillStyle = css(t.oro, 0.9);
      for (let i = 0; i < 26; i++) {
        const x = rnd() * W, y = rnd() * H;
        if (zonaLibre && x > zonaLibre[0] && x < zonaLibre[0] + zonaLibre[2] && y > zonaLibre[1] && y < zonaLibre[1] + zonaLibre[3]) continue;
        estrella(g, x, y, W * (0.005 + rnd() * 0.012));
      }
    } else if (t.deco === 'filetes') {
      g.strokeStyle = css(t.oro); g.lineWidth = 0.5;
      const m = W * 0.045; g.strokeRect(m, m, W - 2 * m, H - 2 * m);
      g.lineWidth = 0.25; g.strokeRect(m + 1.6, m + 1.6, W - 2 * m - 3.2, H - 2 * m - 3.2);
    }
  }

  function fondoDe(libro, pag) {
    const t = TEMAS[libro.tema];
    const f = pag.fondo || {};
    const color = f.color || mediaColores((pag.fotos || []).map((id) => libro.fotos[id]?.pal)) || t.papel;
    return { tipo: f.tipo || 'sencillo', color, foto: f.foto || pag.fotos?.[0] };
  }

  // imgs: (fotoId) => ImageBitmap (mini o alta calidad);  imgMini: (fotoId) => ImageBitmap pequeña para difuminar
  // marcos: si se pasa un array, se apuntan ahí los huecos de fotos y textos (en mm) para poder tocarlos
  function dibujarPagina(g, libro, pag, px, imgs, imgMini, { sangrado = libro.formato.sangrado, marcos = null } = {}) {
    const t = TEMAS[libro.tema];
    const W = libro.formato.ancho, H = libro.formato.alto, s = sangrado;
    g.setTransform(px, 0, 0, px, 0, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.translate(s, s);
    const fd = fondoDe(libro, pag);
    const tinta = css(t.tinta);
    const acento = tono(fd.color, 0.55, 0.32);
    const lado = Math.min(W, H);
    const foco = (id) => pag.recortes?.[id]?.foco || libro.fotos[id]?.foco || [0.5, 0.45];
    // pone una foto recortada en su hueco con el encuadre y el zoom elegidos
    const pon = (id, img, x, y, w, h) => {
      if (img) cubrir(g, img, x, y, w, h, foco(id), pag.recortes?.[id]?.zoom || 1);
      marcos?.push({ tipo: 'foto', id, x, y, w, h });
    };

    // Fondo
    const pintarFondo = (tipo) => {
      if (tipo === 'paisaje' && fd.foto && imgMini(fd.foto)) {
        cubrir(g, difuminada(imgMini(fd.foto), fd.foto), -s, -s, W + 2 * s, H + 2 * s);
        g.fillStyle = css(t.papel, pag.tipo === 'fotos' ? 0.72 : 0.35); g.fillRect(-s, -s, W + 2 * s, H + 2 * s);
      } else if (tipo === 'colores') {
        g.fillStyle = css(tono(fd.color, 0.42, 0.92)); g.fillRect(-s, -s, W + 2 * s, H + 2 * s);
      } else { g.fillStyle = css(t.papel); g.fillRect(-s, -s, W + 2 * s, H + 2 * s); }
    };
    pintarFondo(fd.tipo);

    const foto = (id, x, y, w, h, marco = t.marco) => {
      const img = imgs(id);
      if (marco === 'blanco') {
        const b = Math.max(1.6, lado * 0.012);
        g.save(); g.shadowColor = 'rgba(0,0,0,.22)'; g.shadowBlur = 2.2 * px; g.shadowOffsetY = 0.6 * px;
        g.fillStyle = '#fff'; g.fillRect(x, y, w, h); g.restore();
        x += b; y += b; w -= 2 * b; h -= 2 * b;
      }
      if (img) pon(id, img, x, y, w, h);
      else { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x, y, w, h); }
      if (marco === 'fino') { g.strokeStyle = css(t.oro || acento, 0.9); g.lineWidth = 0.3; g.strokeRect(x - 0.9, y - 0.9, w + 1.8, h + 1.8); }
    };

    const m = lado * 0.07; // margen
    if (pag.tipo === 'portada') {
      const titulo = pag.titulo ?? libro.titulo, sub = pag.subtitulo ?? '';
      const tam = lado * 0.085 * t.escTitulo;
      if ((pag.disenio ?? 0) === 1 || (pag.disenio == null && t.portada === 'sangre')) {
        // foto a sangre con el título sobre una franja
        if (pag.fotos[0]) { const img = imgs(pag.fotos[0]); pon(pag.fotos[0], img, -s, -s, W + 2 * s, H + 2 * s); }
        const gr = g.createLinearGradient(0, H * 0.5, 0, H + s);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.62)');
        g.fillStyle = gr; g.fillRect(-s, H * 0.5, W + 2 * s, H * 0.5 + s);
        escribir(g, titulo, W / 2, H * 0.8, W - 2 * m, H * 0.18, t.fTitulo, tam, '#fff');
        escribir(g, sub, W / 2, H * 0.92, W - 2 * m, H * 0.05, t.fTexto, lado * 0.032, 'rgba(255,255,255,.92)');
        if (t.deco === 'estrellas') decorar(g, libro, pag, W, H * 0.4, fd.color);
      } else {
        decorar(g, libro, pag, W, H, fd.color, [W * 0.12, H * 0.08, W * 0.76, H * 0.84]);
        const fw = W * 0.74, fh = H * 0.56;
        if (pag.fotos[0]) foto(pag.fotos[0], (W - fw) / 2, H * 0.1, fw, fh, t.marco === 'ninguno' ? 'ninguno' : t.marco);
        escribir(g, titulo, W / 2, H * 0.77, W - 2 * m, H * 0.14, t.fTitulo, tam, tinta);
        if (t.deco === 'linea' || t.deco === 'filetes') { g.fillStyle = css(t.oro || acento); g.fillRect(W / 2 - lado * 0.06, H * 0.855, lado * 0.12, 0.4); }
        escribir(g, sub, W / 2, H * 0.89, W - 2 * m, H * 0.05, t.fTexto, lado * 0.03, css(acento));
      }
    } else if (pag.tipo === 'capitulo') {
      const dis = pag.disenio ?? (libro.ambiente === 'paisaje' ? 0 : 1);
      if (dis === 0) {
        pintarFondo('paisaje');
        if (fd.foto && imgMini(fd.foto)) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(-s, -s, W + 2 * s, H + 2 * s); }
        if (t.deco === 'numero' && pag.numero) { g.font = fuente(['Nunito', '700', ''], lado * 0.55); g.fillStyle = 'rgba(255,255,255,.25)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(pag.numero, W / 2, H / 2); }
        const pw = W * 0.7, ph = H * 0.3;
        g.fillStyle = css(t.papel, 0.86); g.fillRect((W - pw) / 2, (H - ph) / 2, pw, ph);
        if (t.deco === 'filetes' || t.deco === 'linea') { g.strokeStyle = css(t.oro || acento); g.lineWidth = 0.35; g.strokeRect((W - pw) / 2 + 2, (H - ph) / 2 + 2, pw - 4, ph - 4); }
        escribir(g, pag.titulo, W / 2, H / 2 - ph * 0.1, pw * 0.86, ph * 0.5, t.fTitulo, lado * 0.09 * t.escTitulo, tinta);
        escribir(g, pag.subtitulo, W / 2, H / 2 + ph * 0.28, pw * 0.86, ph * 0.22, t.fTexto, lado * 0.03, css(acento));
        decorar(g, libro, pag, W, H, fd.color, [(W - pw) / 2, (H - ph) / 2, pw, ph]);
      } else {
        // media página foto, media página título
        const vertical = H > W * 1.1;
        if (pag.fotos[0]) {
          const img = imgs(pag.fotos[0]);
          if (vertical) pon(pag.fotos[0], img, -s, -s, W + 2 * s, H * 0.55 + s);
          else pon(pag.fotos[0], img, -s, -s, W * 0.55 + s, H + 2 * s);
        }
        const zx = vertical ? 0 : W * 0.55, zy = vertical ? H * 0.55 : 0, zw = vertical ? W : W * 0.45, zh = vertical ? H * 0.45 : H;
        if (t.deco === 'numero' && pag.numero) { g.font = fuente(['Nunito', '700', ''], Math.min(zw, zh) * 0.7); g.fillStyle = css(tono(fd.color, 0.5, 0.84)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(pag.numero, zx + zw / 2, zy + zh / 2); }
        decorar(g, libro, pag, zw, zh, fd.color, [zw * 0.1, zh * 0.3, zw * 0.8, zh * 0.4]);
        escribir(g, pag.titulo, zx + zw / 2, zy + zh * 0.45, zw * 0.8, zh * 0.3, t.fTitulo, lado * 0.075 * t.escTitulo, tinta);
        g.fillStyle = css(t.oro || acento); g.fillRect(zx + zw / 2 - lado * 0.04, zy + zh * 0.6, lado * 0.08, 0.4);
        escribir(g, pag.subtitulo, zx + zw / 2, zy + zh * 0.7, zw * 0.8, zh * 0.14, t.fTexto, lado * 0.028, css(acento));
      }
    } else if (pag.tipo === 'texto') {
      decorar(g, libro, pag, W, H, fd.color, [W * 0.1, H * 0.25, W * 0.8, H * 0.5]);
      if (pag.fotos[0]) { const d = lado * 0.3; foto(pag.fotos[0], W / 2 - d / 2, H * 0.14, d, d); }
      const y = pag.fotos[0] ? H * 0.62 : H * 0.48;
      escribir(g, pag.texto || '', W / 2, y, W * 0.7, H * 0.3, t.fTexto[2] === 'italic' ? t.fTexto : ['Playfair Display', '400', 'italic'], lado * 0.05, tinta, { interlineado: 1.35 });
      if (pag.firma) escribir(g, pag.firma, W / 2, y + H * 0.17, W * 0.7, H * 0.06, t.fPie, lado * 0.028, css(acento));
    } else {
      // página de fotos
      const ids = pag.fotos;
      const pie = pag.pie || '';
      const cab = pag.titulo || '';
      const mArriba = cab ? m * 1.9 : m, mAbajo = pie ? m * 1.35 : m;
      if (cab) escribir(g, cab, W / 2, mArriba * 0.55, W - 2 * m, mArriba * 0.6, t.fTitulo, lado * 0.055 * t.escTitulo, tinta);
      const dis = disenioDe(ids.length, pag.disenio);
      if (dis === 'sangre') {
        const img = imgs(ids[0]);
        pon(ids[0], img, -s, -s, W + 2 * s, H + 2 * s);
        if (pie) {
          const gr = g.createLinearGradient(0, H * 0.78, 0, H + s);
          gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.5)');
          g.fillStyle = gr; g.fillRect(-s, H * 0.78, W + 2 * s, H * 0.22 + s);
          escribir(g, pie, W / 2, H - m * 0.7, W - 2 * m, m * 0.6, t.fPie, lado * 0.026, '#fff');
        }
      } else {
        const hueco = lado * 0.018;
        const zx = m - hueco / 2, zy = mArriba - hueco / 2, zw = W - 2 * m + hueco, zh = H - mArriba - mAbajo + hueco;
        dis.forEach(([rx, ry, rw, rh], i) => {
          if (!ids[i]) return;
          foto(ids[i], zx + rx * zw + hueco / 2, zy + ry * zh + hueco / 2, rw * zw - hueco, rh * zh - hueco);
        });
        if (pie) escribir(g, pie, W / 2, H - mAbajo * 0.55, W - 2 * m, mAbajo * 0.5, t.fPie, lado * 0.024, fd.tipo === 'paisaje' ? tinta : css(acento));
      }
    }
    (pag.textos || []).forEach((tx, k) => dibujarTexto(g, tx, W, H, lado, px, marcos, k, { tinta: t.tinta, oro: t.oro || acento, color: fd.color }));
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Texto libre: posición relativa (0–1) del centro, tamaño relativo al lado de la página, giro en grados
  function dibujarTexto(g, tx, W, H, lado, px, marcos, k, cols) {
    const f = (LETRAS[tx.letra] || LETRAS.manuscrita).f;
    const tam = (tx.tam || 0.07) * lado;
    const texto = tx.texto || '';
    g.save();
    g.translate(tx.x * W, tx.y * H);
    g.rotate(((tx.giro || 0) * Math.PI) / 180);
    g.font = fuente(f, tam);
    const ls = String(texto).split('\n');
    const anchoT = Math.max(tam * 0.6, ...ls.map((l) => g.measureText(l).width));
    const inter = tam * 1.15, altoT = ls.length * inter;
    const color = tx.color || css(cols.tinta);
    const pad = tam * 0.35;
    const caja = { w: anchoT + 2 * pad, h: altoT + pad * 1.2 };
    if (tx.fondo === 'etiqueta') {
      g.save(); g.shadowColor = 'rgba(0,0,0,.18)'; g.shadowBlur = 1.5 * px; g.shadowOffsetY = 0.4 * px;
      g.fillStyle = tx.colorFondo || 'rgba(255,255,255,.88)';
      g.beginPath(); if (g.roundRect) g.roundRect(-caja.w / 2, -caja.h / 2, caja.w, caja.h, tam * 0.25); else g.rect(-caja.w / 2, -caja.h / 2, caja.w, caja.h); g.fill(); g.restore();
    } else if (tx.fondo === 'cinta') {
      g.fillStyle = tx.colorFondo || css(tono(cols.color, 0.5, 0.78), 0.85);
      const cw = caja.w + tam * 0.6;
      g.beginPath();
      g.moveTo(-cw / 2, -caja.h / 2); g.lineTo(cw / 2, -caja.h / 2); g.lineTo(cw / 2 - tam * 0.2, 0); g.lineTo(cw / 2, caja.h / 2);
      g.lineTo(-cw / 2, caja.h / 2); g.lineTo(-cw / 2 + tam * 0.2, 0); g.closePath(); g.fill();
    }
    if (tx.fondo === 'sombra') { g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = tam * 0.25 * px; g.shadowOffsetY = tam * 0.04 * px; }
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    ls.forEach((l, i) => g.fillText(l, 0, (i - (ls.length - 1) / 2) * inter));
    g.restore();
    marcos?.push({ tipo: 'texto', k, cx: tx.x * W, cy: tx.y * H, w: caja.w, h: caja.h, giro: tx.giro || 0 });
  }

  function disenioDe(n, k) {
    const lista = DISENIOS[Math.min(4, Math.max(1, n))];
    return lista[((k ?? 0) % lista.length + lista.length) % lista.length];
  }
  // Elige el diseño que menos recorta las fotos (y no repite el de la página anterior)
  function mejorDisenio(libro, ids, anterior, W, H, rnd) {
    const n = ids.length;
    const lista = DISENIOS[n];
    const asp = ids.map((id) => { const f = libro.fotos[id]; return f.w && f.h ? f.w / f.h : 1.5; });
    let mejor = null;
    lista.forEach((d, k) => {
      let coste;
      if (d === 'sangre') coste = Math.abs(Math.log((W / H) / asp[0])) + 0.15;
      else coste = d.reduce((c, [, , rw, rh], i) => c + Math.abs(Math.log((rw * W) / (rh * H) / asp[i])), 0) / n;
      if (n === 1 && k === 2) coste += 0.25;
      if (k === anterior) coste += 0.18;
      coste += rnd() * 0.12;
      if (!mejor || coste < mejor.coste) mejor = { k, coste };
    });
    return mejor.k;
  }

  // ---------- Armar la historia ----------
  function claveCapitulo(modo, f) {
    const d = f.t ? new Date(f.t) : null;
    if (modo === 'album') return f.a;
    if (!d) return 'sin-fecha';
    if (modo === 'mes') return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return String(d.getFullYear());
  }

  function armar(libro, semilla = Date.now()) {
    const t = TEMAS[libro.tema];
    const rnd = azar(semilla);
    const W = libro.formato.ancho, H = libro.formato.alto;
    const todas = Object.values(libro.fotos).filter((f) => libro.elegidas.includes(f.id))
      .sort((a, b) => (a.t || '9').localeCompare(b.t || '9') || a.n.localeCompare(b.n));
    const fechas = todas.map((f) => f.t).filter(Boolean);
    const años = [...new Set(fechas.map((x) => new Date(x).getFullYear()))].sort();
    let modo = t.capitulos;
    if (modo === 'auto') {
      const dias = fechas.length ? (new Date(fechas.at(-1)) - new Date(fechas[0])) / 864e5 : 0;
      modo = dias > 730 ? 'anio' : dias > 75 ? 'mes' : 'album';
    }
    // capítulos
    const grupos = [];
    const porClave = new Map();
    for (const f of todas) {
      const k = claveCapitulo(modo, f);
      if (!porClave.has(k)) { const gr = { k, fotos: [] }; porClave.set(k, gr); grupos.push(gr); }
      porClave.get(k).fotos.push(f);
    }
    // juntar capítulos con muy pocas fotos al anterior
    for (let i = grupos.length - 1; i > 0; i--) if (grupos[i].fotos.length < 3) { grupos[i - 1].fotos.push(...grupos[i].fotos); grupos.splice(i, 1); }
    const patron = DENSIDAD[libro.densidad] || DENSIDAD.normal;
    const media = patron.reduce((a, b) => a + b, 0) / patron.length;
    const aperturas = grupos.length > 1 && grupos.length <= Math.max(3, todas.length / media / 3);

    const nombreAlbum = (id) => libro.albumes[id] || '';
    const tituloCap = (gr) => {
      const f = gr.fotos[0];
      if (modo === 'album') return nombreAlbum(f.a) || 'Sin título';
      if (gr.k === 'sin-fecha') return 'Otros recuerdos';
      if (modo === 'mes') return mesAnio(new Date(f.t));
      return gr.k;
    };
    const subCap = (gr) => {
      if (modo === 'album') {
        const fs = gr.fotos.map((f) => f.t).filter(Boolean);
        if (!fs.length) return '';
        const a = new Date(fs[0]), b = new Date(fs.at(-1));
        return a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear() ? mesAnio(a) : `${mesAnio(a)} – ${mesAnio(b)}`;
      }
      // nombres de los álbumes del capítulo: cuentan la historia
      const cuenta = new Map();
      gr.fotos.forEach((f) => cuenta.set(f.a, (cuenta.get(f.a) || 0) + 1));
      const ns = [...cuenta.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => nombreAlbum(a)).filter((n) => n && !/^\d{4}([-_ ]\d{1,2})?$/.test(n.trim()));
      return ns.slice(0, 3).join(' · ');
    };
    const pieDe = (fs) => {
      const ds = fs.map((f) => f.t).filter(Boolean).map((x) => new Date(x));
      let fecha = '';
      if (ds.length) {
        const a = ds[0], b = ds.at(-1);
        fecha = a.toDateString() === b.toDateString() ? fechaLarga(a) : (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) ? mesAnio(a) : '';
      }
      const alb = modo !== 'album' && new Set(fs.map((f) => f.a)).size === 1 ? nombreAlbum(fs[0].a) : '';
      return [alb && !/^\d{4}([-_ ]\d{1,2})?$/.test(alb.trim()) ? alb : '', fecha].filter(Boolean).join(' · ');
    };

    const viejas = libro.paginas || [];
    const vieja = (tipo) => viejas.find((p) => p.tipo === tipo);
    const nid = () => Math.random().toString(36).slice(2, 10);
    const paginas = [];
    const estrellaFoto = todas.slice().sort((a, b) => (b.ncaras || 0) - (a.ncaras || 0) || (b.w / b.h > 1 ? 1 : -1))[0];
    const portadaVieja = vieja('portada');
    const fotoPortada = portadaVieja?.fotos?.[0] && libro.elegidas.includes(portadaVieja.fotos[0]) ? portadaVieja.fotos[0] : estrellaFoto?.id;
    const rango = años.length ? (años.length === 1 ? String(años[0]) : `${años[0]} – ${años.at(-1)}`) : '';
    paginas.push({
      id: nid(), tipo: 'portada', fotos: fotoPortada ? [fotoPortada] : [], titulo: portadaVieja?.titulo ?? libro.titulo,
      subtitulo: portadaVieja?.subtitulo ?? rango, disenio: portadaVieja?.disenio, fondo: portadaVieja?.fondo || { tipo: t.ambiente === 'sencillo' ? 'sencillo' : 'colores' },
    });
    const dedV = vieja('texto');
    if (dedV || t.dedicatoria) paginas.push({ id: nid(), tipo: 'texto', rol: 'dedicatoria', fotos: [], texto: dedV?.texto ?? t.dedicatoria, firma: dedV?.firma ?? '', fondo: dedV?.fondo || { tipo: 'colores', color: mediaColores(todas.slice(0, 12).map((f) => f.pal)) } });

    let k = Math.floor(rnd() * patron.length);
    let anterior = null;
    grupos.forEach((gr, gi) => {
      const color = mediaColores(gr.fotos.map((f) => f.pal));
      const portadaCap = gr.fotos.slice().sort((a, b) => (b.ncaras || 0) - (a.ncaras || 0) + (rnd() - 0.5))[0];
      let fotos = gr.fotos;
      if (aperturas) {
        const d = gr.k.match(/^\d{4}-(\d{2})$/);
        paginas.push({ id: nid(), tipo: 'capitulo', fotos: [portadaCap.id], titulo: tituloCap(gr), subtitulo: subCap(gr), numero: d ? String(+d[1]) : (modo === 'anio' ? '' : ''), fondo: { tipo: 'paisaje', color, foto: portadaCap.id } });
        fotos = fotos.filter((f) => f.id !== portadaCap.id || gr.fotos.length < 4);
      }
      let primera = true;
      for (let i = 0; i < fotos.length;) {
        let n = Math.min(patron[k++ % patron.length], fotos.length - i);
        // no dejar una foto sola al final si la anterior tenía hueco
        if (fotos.length - i - n === 1 && n < 4) n++;
        const ids = fotos.slice(i, i + n).map((f) => f.id);
        i += n;
        const dis = mejorDisenio(libro, ids, anterior, W, H, rnd);
        anterior = dis;
        paginas.push({
          id: nid(), tipo: 'fotos', fotos: ids, disenio: dis, pie: pieDe(fotos.slice(i - n, i)),
          titulo: !aperturas && primera && grupos.length > 1 ? tituloCap(gr) : '',
          fondo: { tipo: libro.ambiente, color: mediaColores(ids.map((id) => libro.fotos[id].pal)), foto: ids[0] },
        });
        primera = false;
      }
      void gi;
    });
    const finV = viejas.find((p) => p.rol === 'fin');
    if (finV || t.fin) {
      const ult = todas.at(-1);
      const hoy = new Date();
      paginas.push({ id: nid(), tipo: 'texto', rol: 'fin', fotos: finV?.fotos ?? (ult ? [ult.id] : []), texto: finV?.texto ?? t.fin, firma: finV?.firma ?? `Hecho con cariño · ${mesAnio(hoy)}`, fondo: finV?.fondo || { tipo: 'colores', color: ult?.pal } });
    }
    // número par de páginas (las imprentas lo piden)
    if (paginas.length % 2) paginas.splice(paginas.length - 1, 0, { id: nid(), tipo: 'texto', rol: 'notas', fotos: [], texto: '', firma: '', fondo: { tipo: 'sencillo' } });
    libro.paginas = paginas;
    libro.modo = modo;
    return libro;
  }

  // Elige las mejores fotos si hay demasiadas: quita ráfagas casi iguales y reparte por el tiempo.
  // Si caben todas, no quita ninguna (ojo: fotos sin fecha de cámara llevan la del archivo y pueden parecer ráfagas).
  function escoger(fotos, objetivo, personas) {
    const orden = fotos.slice().sort((a, b) => (a.t || '9').localeCompare(b.t || '9'));
    if (orden.length <= objetivo) return orden.map((f) => f.id);
    const puntos = (f) => (f.ncaras || 0) * 2 + (personas.length ? personas.filter((p) => f.pers?.includes(p)).length * 3 : 0) + (f.w * f.h > 3e6 ? 1 : 0);
    const repartir = (lista, n) => {
      const res = [], paso = lista.length / n;
      for (let i = 0; i < n; i++) {
        const tramo = lista.slice(Math.floor(i * paso), Math.max(Math.floor(i * paso) + 1, Math.floor((i + 1) * paso)));
        res.push(tramo.reduce((a, b) => (puntos(b) > puntos(a) ? b : a)));
      }
      return res;
    };
    // 1) ráfagas: fotos a menos de 20 s entre sí → la mejor
    const sinRafagas = [], quitadas = [];
    for (const f of orden) {
      const prev = sinRafagas.at(-1);
      if (prev && f.t && prev.t && Math.abs(new Date(f.t) - new Date(prev.t)) < 20000) {
        if (puntos(f) > puntos(prev)) { quitadas.push(prev); sinRafagas[sinRafagas.length - 1] = f; } else quitadas.push(f);
      } else sinRafagas.push(f);
    }
    // 2) si quitando ráfagas faltan fotos, se recuperan algunas repartidas
    if (sinRafagas.length < objetivo) {
      const extra = repartir(quitadas, objetivo - sinRafagas.length);
      const ids = new Set([...sinRafagas, ...extra].map((f) => f.id));
      return orden.filter((f) => ids.has(f.id)).map((f) => f.id);
    }
    // 3) repartir: en cada tramo de tiempo, la de más puntos
    return repartir(sinRafagas, objetivo).map((f) => f.id);
  }

  // ---------- Datos de Supabase ----------
  async function todasLasFilas(consulta) {
    const res = [];
    for (let desde = 0; ; desde += 1000) {
      const { data, error } = await consulta().range(desde, desde + 999);
      if (error) throw error;
      res.push(...data);
      if (data.length < 1000) break;
    }
    return res;
  }
  const COLS = 'id, album_id, nombre_archivo, ruta_original, ruta_media, ruta_mini, ancho, alto, tomada_en';

  async function buscarFotos(c) {
    let ids = null;
    if (c.personas.length) {
      const filas = await todasLasFilas(() => sb.from('caras').select('foto_id, persona_id').eq('confirmada', true).in('persona_id', c.personas));
      const porFoto = new Map();
      filas.forEach((r) => { if (!porFoto.has(r.foto_id)) porFoto.set(r.foto_id, new Set()); porFoto.get(r.foto_id).add(r.persona_id); });
      ids = [...porFoto.entries()].filter(([, s]) => !c.juntas || c.personas.every((p) => s.has(p))).map(([id]) => id);
      if (!ids.length) return [];
    }
    const filtrar = (q) => {
      if (c.albumes.length) q = q.in('album_id', c.albumes);
      if (c.desde) q = q.gte('tomada_en', c.desde);
      if (c.hasta) q = q.lt('tomada_en', c.hasta);
      return q.order('tomada_en', { ascending: true, nullsFirst: false }).order('nombre_archivo');
    };
    if (!ids) return todasLasFilas(() => filtrar(sb.from('fotos').select(COLS)));
    const res = [];
    for (let i = 0; i < ids.length; i += 150) {
      const { data, error } = await filtrar(sb.from('fotos').select(COLS).in('id', ids.slice(i, i + 150))).limit(1000);
      if (error) throw error;
      res.push(...data);
    }
    return res;
  }

  async function carasDe(ids) {
    const res = [];
    for (let i = 0; i < ids.length; i += 150) {
      const { data } = await sb.from('caras').select('foto_id, persona_id, x, y, w, h, confirmada').eq('descartada', false).in('foto_id', ids.slice(i, i + 150)).limit(2000);
      if (data) res.push(...data);
    }
    return res;
  }

  // ---------- Pantallas ----------
  function cabecera(titulo, sub = '', atras = '#/', extra = '') {
    return `<header class="cabecera">
      <a class="btn icono plano" href="${atras}" aria-label="Volver">${I.atras}</a>
      <h1>${esc(titulo)}<span class="sub" id="sub-cab">${esc(sub) || '&nbsp;'}</span></h1>${extra}
    </header>`;
  }

  async function pintar() {
    const h = location.hash.replace(/^#\/?/, '');
    const partes = h.split('?')[0].split('/');
    const params = new URLSearchParams(h.split('?')[1] || '');
    if (partes[1] === 'nuevo') return pintarNuevo(params);
    if (partes[1]) return pintarEditor(partes[1]);
    return pintarLista();
  }

  function pintarLista() {
    const libros = leerIndice();
    app.innerHTML = `${cabecera('Fotolibros', 'Para imprimir y regalar')}
      <main class="contenedor">
        <div class="barra"><a class="btn primario" href="#/libro/nuevo">${I.mas} Nuevo fotolibro</a></div>
        ${libros.length ? `<div class="albumes">${libros.map((l) => `
          <div class="libro-tarjeta"><a class="album" href="#/libro/${l.id}">
            <div class="portada libro-portada">${l.mini ? `<img data-ruta="${esc(l.mini)}" alt="">` : ICONO_LIBRO}</div>
            <h3>${esc(l.nombre)}</h3>
            <p>${TEMAS[l.tema]?.emoji || ''} ${esc(TEMAS[l.tema]?.nombre || '')} · ${l.paginas} páginas</p>
          </a><button class="btn icono borrar-libro" data-borrar="${l.id}" aria-label="Borrar fotolibro" title="Borrar fotolibro">${I.papelera}</button></div>`).join('')}</div>`
        : `<div class="vacio">${ICONO_LIBRO}<h2>Todavía no hay fotolibros</h2><p>Elige un tema, las fotos (por álbum, persona, mes o año)<br>y la app monta la historia. Luego descargas el PDF para la imprenta.</p></div>`}
        <p class="nota">Los fotolibros se guardan en este dispositivo. Para hacer el PDF final, mejor desde el ordenador.</p>
      </main>`;
    const imgs = [...app.querySelectorAll('img[data-ruta]')];
    urlsFirmadas(imgs.map((i) => i.dataset.ruta)).then((u) => imgs.forEach((i) => (i.src = u[i.dataset.ruta]))).catch(() => {});
    app.querySelectorAll('[data-borrar]').forEach((b) => (b.onclick = async () => {
      const l = libros.find((x) => x.id === b.dataset.borrar);
      if (!(await confirmar(`¿Borrar «${l.nombre}»?`, 'Se borra el diseño del fotolibro. Las fotos siguen en sus álbumes.', 'Borrar fotolibro'))) return;
      borrarLibro(l.id); aviso('Fotolibro borrado'); pintarLista();
    }));
  }

  async function pintarNuevo(params) {
    app.innerHTML = `${cabecera('Nuevo fotolibro', 'Elige el tema y las fotos', '#/libro')}
      <main class="contenedor estrecho"><div class="cargando-pagina"><div class="spinner"></div></div></main>`;
    const [{ data: albumes }, { data: personas }] = await Promise.all([
      sb.from('albums_resumen').select('id, nombre, num_fotos, desde, hasta').order('nombre'),
      sb.from('personas_resumen').select('id, nombre, num_fotos, portada_mini').order('nombre'),
    ]);
    const albs = (albumes || []).filter((a) => a.num_fotos > 0);
    const pers = (personas || []).filter((p) => p.num_fotos > 0);
    const años = new Set();
    albs.forEach((a) => { if (a.desde) for (let y = new Date(a.desde).getFullYear(); y <= new Date(a.hasta).getFullYear(); y++) años.add(y); });
    const listaAños = [...años].sort((a, b) => b - a);
    const estado = { tema: 'historia', albumes: new Set(params.get('a') ? [params.get('a')] : []), personas: new Set(params.get('p') ? [params.get('p')] : []), juntas: false };
    if (params.get('a')) estado.tema = 'clasico';
    const opcAño = (sel) => `<option value="">—</option>${listaAños.map((y) => `<option ${sel === y ? 'selected' : ''}>${y}</option>`).join('')}`;
    const opcMes = `<option value="">Todo el año</option>${MESES.map((m, i) => `<option value="${i}">${may(m)}</option>`).join('')}`;

    $('main').innerHTML = `
      <h2 class="titulo-seccion">1. ¿Para qué es?</h2>
      <div class="temas">${Object.entries(TEMAS).map(([k, t]) => `
        <button class="tema" data-tema="${k}"><span class="emoji">${t.emoji}</span><b>${esc(t.nombre)}</b><small>${esc(t.desc)}</small></button>`).join('')}</div>

      <h2 class="titulo-seccion">2. ¿Qué fotos?</h2>
      ${pers.length ? `<h3 class="sub-seccion">Personas <small>(opcional)</small></h3>
        <div class="personas personas-libro">${pers.map((p) => `
          <button class="persona elegible" data-persona="${p.id}"><div class="circulo">${p.portada_mini ? `<img data-ruta="${esc(p.portada_mini)}" alt="">` : ''}</div><b>${esc(p.nombre)}</b><small>${plural(p.num_fotos, 'foto', 'fotos')}</small></button>`).join('')}</div>
        <label class="casilla" id="fila-juntas" hidden><input type="checkbox" id="juntas"> Solo fotos donde salgan <b>todas juntas</b></label>`
      : `<p class="nota">Si en <a href="#/caras">Caras</a> pones nombre a las personas, aquí podrás hacer un libro de una persona.</p>`}

      <h3 class="sub-seccion">Fechas <small>(opcional)</small></h3>
      <div class="chips-años">${listaAños.map((y) => `<button class="chip-año" data-año="${y}">${y}</button>`).join('')}</div>
      <div class="fechas">
        <label>Desde <span><select class="campo" id="mes-desde">${opcMes}</select><select class="campo" id="año-desde">${opcAño()}</select></span></label>
        <label>Hasta <span><select class="campo" id="mes-hasta">${opcMes}</select><select class="campo" id="año-hasta">${opcAño()}</select></span></label>
      </div>

      <h3 class="sub-seccion">Álbumes <small>(opcional; si no marcas ninguno, se buscan en todos)</small></h3>
      <input class="campo" id="buscar-alb" type="search" placeholder="Buscar álbum…" style="margin-bottom:8px">
      <ul class="lista-sel lista-albumes">${albs.map((a) => `
        <li class="clic" data-album="${a.id}"><span><input type="checkbox" tabindex="-1"> ${esc(a.nombre)}</span><small>${plural(a.num_fotos, 'foto', 'fotos')}</small></li>`).join('')}</ul>

      <h2 class="titulo-seccion">3. Tamaño y estilo</h2>
      <div class="ajustes">
        <label>Tamaño del libro<select class="campo" id="formato">${Object.entries(FORMATOS).map(([k, f]) => `<option value="${k}">${esc(f.nombre)}</option>`).join('')}</select></label>
        <label>Páginas aproximadas<select class="campo" id="paginas"><option value="24">24 páginas</option><option value="32" selected>32 páginas</option><option value="40">40 páginas</option><option value="60">60 páginas</option><option value="80">80 páginas</option><option value="0">Todas las fotos que encuentre</option></select></label>
        <label>Fotos por página<select class="campo" id="densidad"><option value="pocas">Pocas y grandes</option><option value="normal" selected>Normal</option><option value="muchas">Muchas</option></select></label>
        <label>Ambiente<select class="campo" id="ambiente">${Object.entries(AMBIENTES).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
        <label class="ancho-total">Título<input class="campo" id="titulo" maxlength="80"></label>
      </div>
      <div class="pie-nuevo">
        <span id="cuenta" class="nota"></span>
        <button class="btn primario" id="crear">${ICONO_LIBRO} Crear el fotolibro</button>
      </div>`;

    const imgs = [...app.querySelectorAll('img[data-ruta]')];
    urlsFirmadas(imgs.map((i) => i.dataset.ruta)).then((u) => imgs.forEach((i) => (i.src = u[i.dataset.ruta]))).catch(() => {});

    let tituloTocado = false;
    const criterios = () => {
      const md = $('#mes-desde').value, ad = $('#año-desde').value, mh = $('#mes-hasta').value, ah = $('#año-hasta').value;
      return {
        albumes: [...estado.albumes], personas: [...estado.personas], juntas: estado.juntas,
        desde: ad ? new Date(+ad, md === '' ? 0 : +md, 1).toISOString() : null,
        hasta: ah ? new Date(+ah, mh === '' ? 12 : +mh + 1, 1).toISOString() : (ad && md !== '' && !ah ? new Date(+ad, +md + 1, 1).toISOString() : null),
      };
    };
    const ponerTitulo = () => {
      if (tituloTocado) return;
      const t = TEMAS[estado.tema];
      const ps = pers.filter((p) => estado.personas.has(p.id)).map((p) => p.nombre);
      const ad = $('#año-desde').value, ah = $('#año-hasta').value || ad;
      const elegidos = albs.filter((a) => estado.albumes.has(a.id));
      const an = elegidos.map((a) => a.nombre);
      // sin fechas: los años de los álbumes elegidos (o de todos)
      const deAlbs = [...new Set((elegidos.length ? elegidos : albs).filter((a) => a.desde).flatMap((a) => [new Date(a.desde).getFullYear(), new Date(a.hasta).getFullYear()]))].sort();
      const años = ad ? Array.from({ length: Math.max(1, ah - ad + 1) }, (_, i) => +ad + i) : (deAlbs.length ? [deAlbs[0], deAlbs.at(-1)].filter((x, i, v) => v.indexOf(x) === i) : [new Date().getFullYear()]);
      $('#titulo').value = t.titulo(ps, años, an);
    };
    const elegirTema = (k) => {
      estado.tema = k;
      app.querySelectorAll('.tema').forEach((b) => b.classList.toggle('activo', b.dataset.tema === k));
      $('#ambiente').value = TEMAS[k].ambiente;
      ponerTitulo();
    };
    let tContar = null;
    const contar = () => {
      clearTimeout(tContar);
      $('#cuenta').textContent = 'Contando fotos…';
      tContar = setTimeout(async () => {
        try {
          const fs = await buscarFotos(criterios());
          $('#cuenta').textContent = fs.length ? `${plural(fs.length, 'foto encontrada', 'fotos encontradas')}` : 'Ninguna foto cumple esto. Prueba a quitar algún filtro.';
          $('#crear').disabled = !fs.length;
        } catch { $('#cuenta').textContent = ''; }
      }, 350);
    };
    const pintarMarcas = () => {
      app.querySelectorAll('[data-persona]').forEach((b) => b.classList.toggle('elegida', estado.personas.has(b.dataset.persona)));
      app.querySelectorAll('[data-album]').forEach((li) => { const s = estado.albumes.has(li.dataset.album); li.classList.toggle('marcado', s); li.querySelector('input').checked = s; });
      const fj = $('#fila-juntas'); if (fj) fj.hidden = estado.personas.size < 2;
    };
    app.querySelectorAll('.tema').forEach((b) => (b.onclick = () => elegirTema(b.dataset.tema)));
    app.querySelectorAll('[data-persona]').forEach((b) => (b.onclick = () => {
      const id = b.dataset.persona;
      estado.personas.has(id) ? estado.personas.delete(id) : estado.personas.add(id);
      if (estado.personas.size && estado.tema === 'clasico') elegirTema('historia');
      pintarMarcas(); ponerTitulo(); contar();
    }));
    $('#juntas')?.addEventListener('change', (e) => { estado.juntas = e.target.checked; contar(); });
    app.querySelectorAll('[data-album]').forEach((li) => (li.onclick = () => {
      const id = li.dataset.album;
      estado.albumes.has(id) ? estado.albumes.delete(id) : estado.albumes.add(id);
      pintarMarcas(); ponerTitulo(); contar();
    }));
    $('#buscar-alb').oninput = (e) => { const q = e.target.value.trim().toLowerCase(); app.querySelectorAll('[data-album]').forEach((li) => (li.hidden = q && !li.textContent.toLowerCase().includes(q))); };
    app.querySelectorAll('[data-año]').forEach((b) => (b.onclick = () => {
      const y = b.dataset.año, activo = b.classList.contains('activo');
      app.querySelectorAll('[data-año]').forEach((x) => x.classList.remove('activo'));
      $('#mes-desde').value = ''; $('#mes-hasta').value = '';
      $('#año-desde').value = activo ? '' : y; $('#año-hasta').value = activo ? '' : y;
      if (!activo) b.classList.add('activo');
      ponerTitulo(); contar();
    }));
    ['#mes-desde', '#año-desde', '#mes-hasta', '#año-hasta'].forEach((s) => ($(s).onchange = () => { app.querySelectorAll('[data-año]').forEach((x) => x.classList.remove('activo')); ponerTitulo(); contar(); }));
    $('#titulo').oninput = () => (tituloTocado = true);
    elegirTema(estado.tema);
    pintarMarcas();
    contar();

    $('#crear').onclick = async () => {
      const c = criterios();
      const ajustes = {
        tema: estado.tema, formato: { ...FORMATOS[$('#formato').value], clave: $('#formato').value, sangrado: 3 },
        objetivoPaginas: +$('#paginas').value, densidad: $('#densidad').value, ambiente: $('#ambiente').value,
        titulo: $('#titulo').value.trim() || TEMAS[estado.tema].nombre,
      };
      $('#crear').disabled = true;
      try {
        const libro = await prepararLibro(c, ajustes, albs);
        if (!libro) return;
        if (!guardarLibro(libro)) aviso('No se pudo guardar en este dispositivo (¿poco espacio?)', 5000);
        location.hash = `#/libro/${libro.id}`;
      } catch (e) {
        console.error(e);
        aviso('No se pudo preparar el fotolibro. Comprueba la conexión.', 5000);
      } finally { const b = $('#crear'); if (b) b.disabled = false; $('#subidas').hidden = true; }
    };
  }

  function progreso(texto, hechas, total) {
    const el = $('#subidas');
    el.hidden = false;
    const pct = total ? Math.round((hechas / total) * 100) : 0;
    el.innerHTML = `<b>${esc(texto)}</b>${total ? `<small>${hechas.toLocaleString('es-ES')} de ${total.toLocaleString('es-ES')}</small><div class="progreso"><div style="width:${pct}%"></div></div>` : '<div class="progreso"><div style="width:100%;opacity:.4"></div></div>'}`;
  }

  async function prepararLibro(c, ajustes, albs) {
    progreso('Buscando las fotos…');
    const filas = await buscarFotos(c);
    if (!filas.length) { aviso('No hay fotos con esos filtros'); return null; }
    const caras = await carasDe(filas.map((f) => f.id));
    const porFoto = new Map();
    caras.forEach((k) => { if (!porFoto.has(k.foto_id)) porFoto.set(k.foto_id, []); porFoto.get(k.foto_id).push(k); });
    const fotos = {};
    for (const f of filas) {
      const cs = porFoto.get(f.id) || [];
      // punto donde centrar los recortes: las caras (las de las personas elegidas pesan más)
      let foco = [0.5, 0.42];
      if (cs.length) {
        let x = 0, y = 0, w = 0;
        cs.forEach((k) => { const p = (c.personas.includes(k.persona_id) ? 3 : 1) * k.w * k.h; x += (k.x + k.w / 2) * p; y += (k.y + k.h / 2) * p; w += p; });
        foco = [x / w, y / w];
      }
      fotos[f.id] = {
        id: f.id, a: f.album_id, n: f.nombre_archivo, t: f.tomada_en, w: f.ancho || 1600, h: f.alto || 1200,
        rm: f.ruta_mini, rd: f.ruta_media, ro: f.ruta_original, foco, ncaras: cs.length,
        pers: [...new Set(cs.filter((k) => k.confirmada && k.persona_id).map((k) => k.persona_id))],
      };
    }
    const patron = DENSIDAD[ajustes.densidad];
    const media = patron.reduce((a, b) => a + b, 0) / patron.length;
    const objetivo = ajustes.objetivoPaginas ? Math.round((ajustes.objetivoPaginas - 4) * media * 0.92) : Infinity;
    const elegidas = escoger(Object.values(fotos), objetivo, c.personas);
    // colores de cada foto (de las copias pequeñas)
    let hechas = 0;
    progreso('Mirando los colores de las fotos…', 0, elegidas.length);
    await enParalelo(elegidas, 6, async (id) => {
      const img = await mini(fotos[id].rm);
      fotos[id].pal = paletaDe(img);
    }, (n) => { hechas = n; progreso('Mirando los colores de las fotos…', hechas, elegidas.length); });
    const albumes = {};
    albs.forEach((a) => (albumes[a.id] = a.nombre));
    const libro = {
      id: crypto.randomUUID().slice(0, 8), ...ajustes, criterios: c, fotos, elegidas,
      albumes: Object.fromEntries(Object.entries(albumes).filter(([id]) => elegidas.some((e) => fotos[e].a === id))),
      creado: new Date().toISOString(),
    };
    // guardamos solo los datos de fotos que pueden hacer falta (elegidas + candidatas para cambiar)
    armar(libro);
    return libro;
  }

  // ---------- Editor ----------
  let ed = null; // { libro, lienzos }

  const imgMiniSync = new Map(); // id -> ImageBitmap ya cargada
  async function cargarMinis(libro, ids) {
    const faltan = ids.filter((id) => libro.fotos[id] && !imgMiniSync.has(id));
    await enParalelo(faltan, 6, async (id) => { imgMiniSync.set(id, await mini(libro.fotos[id].rm)); });
  }
  const getMini = (id) => imgMiniSync.get(id);

  function calidad(libro, pag) {
    // resolución efectiva (ppp) de la foto peor impresa de la página
    const W = libro.formato.ancho, H = libro.formato.alto, lado = Math.min(W, H);
    let peor = Infinity;
    const medir = (id, w, h) => {
      const f = libro.fotos[id]; if (!f) return;
      const max = f.ro ? Math.max(f.w, f.h) : Math.min(1600, Math.max(f.w, f.h));
      const k = max / Math.max(f.w, f.h);
      // la foto "cubre" el hueco: manda el lado que menos píxeles tiene por milímetro
      peor = Math.min(peor, Math.min((f.w * k) / w, (f.h * k) / h) * MM_PULGADA);
    };
    const s = libro.formato.sangrado;
    if (pag.tipo === 'fotos') {
      const d = disenioDe(pag.fotos.length, pag.disenio);
      if (d === 'sangre') medir(pag.fotos[0], W + 2 * s, H + 2 * s);
      else d.forEach(([, , rw, rh], i) => pag.fotos[i] && medir(pag.fotos[i], rw * (W - lado * 0.14), rh * (H - lado * 0.14)));
    } else if (pag.tipo === 'portada' && pag.fotos[0]) {
      const sangre = (pag.disenio ?? (TEMAS[libro.tema].portada === 'sangre' ? 1 : 0)) === 1;
      medir(pag.fotos[0], sangre ? W + 2 * s : W * 0.74, sangre ? H + 2 * s : H * 0.56);
    } else if (pag.tipo === 'capitulo' && pag.fotos[0] && (pag.disenio ?? (libro.ambiente === 'paisaje' ? 0 : 1)) === 1) medir(pag.fotos[0], W * 0.55, H);
    return peor;
  }

  function pintarMiniaturaPagina(lienzo, libro, pag) {
    const anchoCss = lienzo.clientWidth || 220;
    const px = Math.min(4, (anchoCss * (devicePixelRatio || 1)) / libro.formato.ancho);
    lienzo.width = Math.round(libro.formato.ancho * px);
    lienzo.height = Math.round(libro.formato.alto * px);
    dibujarPagina(lienzo.getContext('2d'), libro, pag, px, getMini, getMini, { sangrado: 0 });
  }

  const nombrePagina = (libro, i) => {
    const p = libro.paginas[i];
    if (p.tipo === 'portada') return 'Portada';
    if (p.rol === 'dedicatoria') return 'Dedicatoria';
    if (p.rol === 'fin') return 'Final';
    if (p.rol === 'notas') return 'Página libre';
    if (p.rol === 'libre') return `Página de texto (${i + 1})`;
    if (p.tipo === 'capitulo') return `Capítulo: ${p.titulo}`;
    return `Página ${i + 1}`;
  };

  async function pintarEditor(id) {
    const libro = leerLibro(id);
    if (!libro) { aviso('Ese fotolibro no está en este dispositivo'); location.hash = '#/libro'; return; }
    ed = { libro };
    app.innerHTML = `${cabecera(libro.titulo, '', '#/libro', `<button class="btn icono plano" id="menu-libro" aria-label="Opciones del fotolibro">${I.menu}</button>`)}
      <main class="contenedor">
        <div class="barra">
          <button class="btn primario" id="descargar">${I.bajar} Descargar para imprimir</button>
          <button class="btn" id="compartir">💬 Compartir</button>
          <button class="btn" id="ver-libro">📖 Ver como libro</button>
          <button class="btn" id="video">🎬 Vídeo con música</button>
          <button class="btn" id="anadir-pagina">${I.mas} Añadir página</button>
          <button class="btn" id="elegir-fotos">${I.foto} Fotos</button>
          <button class="btn" id="rehacer">🎲 Otra composición</button>
          <button class="btn" id="ajustes">Estilo y tamaño</button>
        </div>
        <div id="avisos-libro"></div>
        <div class="pliegos" id="pliegos"><div class="cargando-pagina"><div class="spinner"></div></div></div>
        <p class="nota">Toca una página para cambiar su diseño, el fondo, los textos o las fotos.</p>
      </main>`;
    $('#menu-libro').onclick = menuLibro;
    $('#descargar').onclick = descargar;
    $('#compartir').onclick = compartir;
    $('#ver-libro').onclick = () => verLibro();
    $('#video').onclick = dialogoVideo;
    $('#anadir-pagina').onclick = () => {
      // al final, antes de la página de despedida si la hay
      const ps = ed.libro.paginas;
      let k = ps.length - 1;
      while (k > 0 && (ps[k].rol === 'fin' || ps[k].rol === 'notas')) k--;
      nuevaPagina(k);
    };
    $('#rehacer').onclick = async () => {
      if (!(await confirmar('Otra composición', 'Se vuelven a repartir las fotos en páginas con otros diseños. Los textos de capítulos y pies que hayas cambiado se pierden (la portada y la dedicatoria se mantienen).', 'Rehacer'))) return;
      armar(ed.libro); guardar(); pintarPliegos();
    };
    $('#elegir-fotos').onclick = elegirFotosLibro;
    $('#ajustes').onclick = ajustesLibro;
    await cargarFuentes();
    progreso('Cargando las fotos del libro…');
    await cargarMinis(libro, libro.elegidas);
    $('#subidas').hidden = true;
    pintarPliegos();
  }

  // ---------- Ver como libro: hojas que se pasan ----------
  const medias = new Map(); // id -> Promise<ImageBitmap> (alta calidad para el visor)
  function media(id) {
    const f = ed.libro.fotos[id];
    if (!medias.has(id)) {
      if (medias.size > 40) { const [k, v] = medias.entries().next().value; v.then((b) => b.close?.()).catch(() => {}); medias.delete(k); }
      medias.set(id, bajarImagen(f.rd).catch((e) => { medias.delete(id); throw e; }));
    }
    return medias.get(id);
  }

  // música elegida para este libro (la canción propia solo vive mientras la app está abierta)
  const musicaLibro = (libro) => ({
    estilo: libro.musica === 'propia' ? (ed.cancion ? 'propia' : musicaDelTema(libro.tema)) : (libro.musica || musicaDelTema(libro.tema)),
    cancion: libro.musica === 'propia' ? ed.cancion : null,
    segundos: libro.segundos || 3.5,
  });

  function verLibro(desde = 0, reproducir = false) {
    const { libro } = ed;
    const n = libro.paginas.length;
    const dibujar = (c, p, ancho, fotos) => {
      const px = (ancho * Math.min(2, devicePixelRatio || 1)) / libro.formato.ancho;
      c.width = Math.round(libro.formato.ancho * px); c.height = Math.round(libro.formato.alto * px);
      dibujarPagina(c.getContext('2d'), libro, libro.paginas[p], px, (id) => fotos?.get(id) || getMini(id), getMini, { sangrado: 0 });
    };
    const buenas = new Map(); // página -> ancho al que ya se pintó con buena calidad
    hojear({
      titulo: libro.titulo, n, asp: libro.formato.ancho / libro.formato.alto, pagina: Math.max(0, 2 * desde - 1),
      // primero rápido con las miniaturas…
      cara: (p, el, ancho) => { el.innerHTML = '<canvas></canvas>'; dibujar(el.firstChild, p, ancho); buenas.delete(p); },
      // …y las páginas a la vista, luego con más calidad
      mejorar: async (ps, caraDe, ancho) => {
        ps = ps.filter((p) => buenas.get(p) !== ancho);
        const ids = [...new Set(ps.flatMap((p) => libro.paginas[p].fotos))];
        const altas = new Map();
        await Promise.all(ids.map(async (id) => { try { altas.set(id, await media(id)); } catch {} }));
        ps.forEach((p) => { const c = caraDe(p)?.querySelector('canvas'); if (c) { dibujar(c, p, ancho, altas); buenas.set(p, ancho); } });
      },
      alCerrar: () => {},
      musica: () => musicaLibro(libro),
      reproducir,
    });
  }

  async function dialogoVideo() {
    const { libro } = ed;
    const { formatoVideo } = await import('./video.js?v=29');
    const puedeGrabar = !!formatoVideo();
    let estilo = libro.musica || musicaDelTema(libro.tema), segundos = libro.segundos || 3.5;
    const chips = (lista) => lista.map(([k, v]) => `<button class="chip-año" data-m="${k}">${esc(v)}</button>`).join('');
    // al elegir una música suena un trocito para escucharla
    let muestra = null;
    const callar = () => { if (muestra) { muestra.parar(0.4); muestra = null; } };
    const escuchar = (m) => {
      callar();
      if (m === 'ninguna' || (m === 'propia' && !ed.cancion)) return;
      try {
        const yo = crearMusica(m === 'propia' ? 'ninguna' : m, { cancion: m === 'propia' ? ed.cancion : null });
        muestra = yo; yo.empezar();
        setTimeout(() => { if (muestra === yo) callar(); }, 12000);
      } catch {}
    };
    const duracion = () => {
      const s = Math.round(2.4 + Math.floor(libro.paginas.length / 2) * segundos + 3);
      return s < 60 ? `${s} segundos` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
    };
    const guardarEleccion = () => { libro.musica = estilo; libro.segundos = segundos; guardar(); };
    await ventana({
      titulo: 'Vídeo con música',
      html: `<p>Las páginas se pasan solas, doblándose, mientras suena la música.</p>
        <p class="nota" style="margin:12px 0 6px;font-weight:600">Música <small>(toca una para escucharla)</small></p>
        <div class="chips-años">${chips(Object.entries(CANCIONES_PIXABAY).map(([k, v]) => [k, v.nombre]))}</div>
        <p class="nota" style="margin:8px 0 6px">Tocadas por la app</p>
        <div class="chips-años">${chips(Object.entries(MUSICAS_APP))}${chips([['propia', '🎵 Una canción mía'], ['ninguna', 'Sin música']])}</div>
        <p class="nota" style="margin:2px 0 0;font-size:.75rem">Canciones de Pixabay (licencia de Pixabay).</p>
        <input type="file" id="v-cancion" accept="audio/*" hidden>
        <p class="nota" id="v-cancion-nombre" hidden></p>
        <p class="nota" style="margin:12px 0 6px;font-weight:600">Velocidad</p>
        <div class="chips-años" id="v-vel">${[[2.5, 'Rápido'], [3.5, 'Normal'], [5, 'Lento']].map(([k, v]) => `<button class="chip-año" data-s="${k}">${v}</button>`).join('')}</div>
        <p class="nota" id="v-dur"></p>
        ${puedeGrabar ? '' : '<p class="nota">Este navegador no puede grabar vídeo. Prueba desde Chrome o desde el iPhone con Safari.</p>'}`,
      acciones: [
        { texto: 'Cerrar', valor: () => { callar(); guardarEleccion(); return null; } },
        { texto: '▶ Verlo ahora', valor: () => { callar(); guardarEleccion(); verLibro(0, true); return 'ver'; } },
        ...(puedeGrabar ? [{ texto: 'Descargar vídeo', clase: 'primario', valor: () => {
          callar(); guardarEleccion();
          // el sonido tiene que arrancar en el mismo toque
          const ac = new (window.AudioContext || window.webkitAudioContext)();
          ac.resume?.();
          grabarVideo(ac);
          return 'video';
        } }] : []),
      ],
      alAbrir: (v) => {
        const marcar = () => {
          v.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('activo', b.dataset.m === estilo));
          v.querySelectorAll('[data-s]').forEach((b) => b.classList.toggle('activo', +b.dataset.s === segundos));
          v.querySelector('#v-dur').textContent = `El vídeo durará unos ${duracion()}.`;
          const nom = v.querySelector('#v-cancion-nombre');
          nom.hidden = estilo !== 'propia';
          nom.textContent = ed.cancion ? `Canción: ${ed.cancion.name}` : 'Elige una canción de tu móvil o de tu ordenador.';
        };
        v.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => {
          estilo = b.dataset.m;
          if (estilo === 'propia') v.querySelector('#v-cancion').click();
          escuchar(estilo);
          marcar();
        }));
        v.querySelector('#v-cancion').onchange = (e) => { const f = e.target.files[0]; if (f) { ed.cancion = f; escuchar('propia'); } marcar(); };
        // si se cierra tocando fuera o con Escape, que deje de sonar
        new MutationObserver((_, o) => { if (!v.isConnected) { callar(); o.disconnect(); } }).observe(document.body, { childList: true });
        v.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { segundos = +b.dataset.s; marcar(); }));
        marcar();
      },
    });
  }

  async function grabarVideo(ac) {
    const { libro } = ed;
    const { hacerVideo } = await import('./video.js?v=29');
    const m = musicaLibro(libro);
    const control = { parar: false };
    const capa = document.createElement('div');
    capa.className = 'velo';
    capa.innerHTML = `<div class="ventana ventana-video" role="dialog" aria-modal="true" aria-label="Grabando el vídeo">
      <h2>Haciendo el vídeo</h2>
      <canvas id="v-vista" width="640" height="360"></canvas>
      <p id="v-estado"><b>Preparando las páginas…</b></p>
      <div class="progreso"><div id="v-barra" style="width:0"></div></div>
      <p class="nota">No cierres la app ni apagues la pantalla hasta que termine.</p>
      <div class="acciones" id="v-acciones"><button class="btn" id="v-parar">Parar</button></div>
    </div>`;
    document.body.appendChild(capa);
    const q = (s) => capa.querySelector(s);
    q('#v-parar').onclick = () => { control.parar = true; };
    mantenerDespierto(true);
    try {
      await cargarFuentes();
      await cargarMinis(libro, libro.paginas.flatMap((p) => p.fotos));
      const lienzo = document.createElement('canvas');
      const { blob, ext } = await hacerVideo({
        n: libro.paginas.length, asp: libro.formato.ancho / libro.formato.alto,
        estilo: m.estilo === 'propia' ? 'ninguna' : m.estilo, cancion: m.cancion, segundos: m.segundos,
        vista: q('#v-vista'), control, ac,
        pagina: async (p, w) => {
          const pag = libro.paginas[p];
          const grandes = new Map();
          await enParalelo(pag.fotos, 3, async (id) => { try { grandes.set(id, await media(id)); } catch {} });
          const px = w / libro.formato.ancho;
          lienzo.width = Math.round(w); lienzo.height = Math.round(libro.formato.alto * px);
          dibujarPagina(lienzo.getContext('2d'), libro, pag, px, (id) => grandes.get(id) || getMini(id), getMini, { sangrado: 0 });
          return lienzo;
        },
        alProgreso: (fase, f) => {
          q('#v-estado').innerHTML = fase === 'paginas' ? `<b>Preparando las páginas…</b>` : `<b>Grabando…</b> ${Math.round(f * 100)}%`;
          q('#v-barra').style.width = `${Math.round((fase === 'paginas' ? f * 0.15 : 0.15 + f * 0.85) * 100)}%`;
        },
      });
      const nombre = `${libro.titulo.replace(/[\\/:*?"<>|]+/g, '').slice(0, 60) || 'fotolibro'}.${ext}`;
      const archivo = new File([blob], nombre, { type: blob.type });
      const url = URL.createObjectURL(blob);
      q('h2').textContent = '¡Vídeo listo!';
      q('#v-estado').innerHTML = `<b>${esc(nombre)}</b> · ${(blob.size / 1048576).toFixed(1)} MB`;
      q('#v-barra').style.width = '100%';
      q('.nota').textContent = ext === 'webm' ? 'Se puede mandar por WhatsApp y verlo en el móvil o en el ordenador.' : 'Se puede mandar por WhatsApp, subirlo a redes o verlo en la tele.';
      const vid = document.createElement('video');
      vid.src = url; vid.controls = true; vid.playsInline = true; vid.className = 'v-video';
      q('#v-vista').replaceWith(vid);
      const compartible = navigator.canShare?.({ files: [archivo] });
      q('#v-acciones').innerHTML = `<button class="btn" id="v-cerrar">Cerrar</button>
        <a class="btn ${compartible ? '' : 'primario'}" id="v-guardar" href="${url}" download="${esc(nombre)}">${I.bajar} Guardar</a>
        ${compartible ? '<button class="btn primario" id="v-compartir">💬 Compartir</button>' : ''}`;
      q('#v-guardar').download = nombre;
      q('#v-cerrar').onclick = () => { capa.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
      if (compartible) q('#v-compartir').onclick = () => navigator.share({ files: [archivo], title: libro.titulo }).catch(() => {});
    } catch (e) {
      capa.remove();
      if (e.message !== 'parado') { console.error(e); aviso('No se pudo hacer el vídeo en este dispositivo.', 5000); }
    } finally {
      mantenerDespierto(false);
      ac.close?.().catch?.(() => {});
    }
  }

  function guardar() { if (!guardarLibro(ed.libro)) aviso('No se pudo guardar en este dispositivo', 4000); }

  function pintarPliegos() {
    const { libro } = ed;
    $('#sub-cab').textContent = `${TEMAS[libro.tema].nombre} · ${libro.paginas.length} páginas · ${libro.formato.nombre} · ${plural(new Set(libro.paginas.flatMap((p) => p.fotos)).size, 'foto', 'fotos')}`;
    $('.cabecera h1').firstChild.textContent = libro.titulo;
    // portada sola, luego de dos en dos como se ve el libro abierto
    const grupos = [[0]];
    for (let i = 1; i < libro.paginas.length; i += 2) grupos.push(i + 1 < libro.paginas.length ? [i, i + 1] : [i]);
    const asp = libro.formato.ancho / libro.formato.alto;
    $('#pliegos').innerHTML = grupos.map((g) => `<div class="pliego ${g.length === 1 ? 'solo' : ''}" style="--asp:${asp}">${g.map((i) => `
      <div class="hoja" role="button" tabindex="0" data-i="${i}" aria-label="${esc(nombrePagina(libro, i))}"><canvas></canvas><span class="num">${i === 0 ? 'Portada' : i + 1}</span><span class="aviso-ppp" hidden>Poca resolución</span>
        <span class="hoja-acc"><button class="btn icono" data-mas="${i}" title="Añadir una página detrás" aria-label="Añadir una página detrás">${I.mas}</button>${i > 0 ? `<button class="btn icono" data-menos="${i}" title="Quitar esta página" aria-label="Quitar esta página">${I.papelera}</button>` : ''}</span></div>`).join('')}</div>`).join('');
    app.querySelectorAll('.hoja').forEach((b) => {
      const i = +b.dataset.i, p = libro.paginas[i];
      pintarMiniaturaPagina(b.querySelector('canvas'), libro, p);
      const q = calidad(libro, p);
      b.querySelector('.aviso-ppp').hidden = q >= 140;
      b.onclick = (e) => {
        if (e.target.closest('[data-mas]')) return nuevaPagina(i);
        if (e.target.closest('[data-menos]')) return quitarPagina(i);
        editarPagina(i);
      };
      b.onkeydown = (e) => { if (e.key === 'Enter' && e.target === b) editarPagina(i); };
    });
    if (libro.paginas.length % 2) avisos_impar = true; else avisos_impar = false;
    const bajas = libro.paginas.filter((p) => calidad(libro, p) < 140).length;
    const avisos = [];
    if (avisos_impar) avisos.push(`El libro tiene ${libro.paginas.length} páginas: las imprentas lo quieren con número par. Añade o quita una página.`);
    if (libro.paginas.length < 24) avisos.push(`El libro tiene ${libro.paginas.length} páginas. Muchas imprentas piden un mínimo de 24 o 26: puedes añadir fotos o elegir "Pocas y grandes" en Estilo y tamaño.`);
    if (bajas) avisos.push(`${plural(bajas, 'página tiene', 'páginas tienen')} alguna foto que puede verse algo borrosa al imprimirla tan grande (marcadas en amarillo). Prueba otro diseño en esa página o un tamaño de libro más pequeño.`);
    $('#avisos-libro').innerHTML = avisos.map((a) => `<div class="instalar"><span>${esc(a)}</span></div>`).join('');
  }

  let avisos_impar = false;
  async function quitarPagina(i) {
    const { libro } = ed;
    if (!(await confirmar('¿Quitar esta página?', `Se quita «${esc(nombrePagina(libro, i))}». Sus fotos siguen disponibles para usarlas en otra página.`, 'Quitar página'))) return;
    libro.paginas.splice(i, 1);
    guardar(); pintarPliegos(); aviso('Página quitada');
  }
  async function nuevaPagina(despuesDe) {
    const { libro } = ed;
    const tipo = await ventana({
      titulo: 'Añadir página',
      html: `<ul class="lista-sel">
        <li class="clic" data-tipo="fotos"><span><b>Página de fotos</b><br><small>Eliges una foto y luego puedes añadir más (hasta 4).</small></span></li>
        <li class="clic" data-tipo="texto"><span><b>Página de texto</b><br><small>Una frase, una dedicatoria o un recuerdo.</small></span></li>
      </ul>`,
      acciones: [{ texto: 'Cancelar', valor: null }],
      alAbrir: (v, cerrar) => v.querySelectorAll('[data-tipo]').forEach((li) => (li.onclick = () => cerrar(li.dataset.tipo))),
    });
    if (!tipo) return;
    const nid = Math.random().toString(36).slice(2, 10);
    let nueva;
    if (tipo === 'fotos') {
      const id = await elegirFoto('Foto para la página nueva');
      if (!id) return;
      await asegurarDatosFoto(id);
      // la foto deja de estar en otra página de fotos
      libro.paginas.forEach((p) => { if (p.tipo === 'fotos') { const j = p.fotos.indexOf(id); if (j >= 0) p.fotos.splice(j, 1); } });
      for (let k = libro.paginas.length - 1; k >= 0; k--) if (libro.paginas[k].tipo === 'fotos' && !libro.paginas[k].fotos.length) { libro.paginas.splice(k, 1); if (k <= despuesDe) despuesDe--; }
      nueva = { id: nid, tipo: 'fotos', fotos: [id], disenio: 0, pie: '', titulo: '', fondo: { tipo: libro.ambiente, color: libro.fotos[id].pal, foto: id } };
      if (!libro.elegidas.includes(id)) libro.elegidas.push(id);
    } else {
      nueva = { id: nid, tipo: 'texto', rol: 'libre', fotos: [], texto: 'Escribe aquí tu texto', firma: '', fondo: { tipo: 'colores' } };
    }
    libro.paginas.splice(despuesDe + 1, 0, nueva);
    guardar(); pintarPliegos();
    editarPagina(despuesDe + 1);
  }

  function repintarHoja(i) {
    const b = app.querySelector(`.hoja[data-i="${i}"]`);
    if (!b) return pintarPliegos();
    pintarMiniaturaPagina(b.querySelector('canvas'), ed.libro, ed.libro.paginas[i]);
    b.querySelector('.aviso-ppp').hidden = calidad(ed.libro, ed.libro.paginas[i]) >= 140;
  }

  async function elegirFoto(titulo, excluir = []) {
    const { libro } = ed;
    const usadas = new Set(libro.paginas.flatMap((p) => p.fotos));
    const lista = Object.values(libro.fotos).filter((f) => !excluir.includes(f.id))
      .sort((a, b) => (usadas.has(a.id) - usadas.has(b.id)) || (a.t || '9').localeCompare(b.t || '9'));
    return ventana({
      titulo,
      html: `<p>Las fotos que ya están en el libro aparecen al final, más claras.</p><div class="rejilla rejilla-elegir">${lista.map((f) => `<button class="miniatura ${usadas.has(f.id) ? 'usada' : ''}" data-id="${f.id}"><img data-ruta="${esc(f.rm)}" alt="" loading="lazy"></button>`).join('')}</div>`,
      acciones: [{ texto: 'Cancelar', valor: null }],
      alAbrir: (v, cerrar) => {
        v.querySelector('.ventana').classList.add('ventana-ancha');
        const imgs = [...v.querySelectorAll('img[data-ruta]')];
        urlsFirmadas(imgs.map((i) => i.dataset.ruta)).then((u) => imgs.forEach((i) => { i.src = u[i.dataset.ruta]; i.onload = () => i.classList.add('lista'); })).catch(() => {});
        v.querySelector('.rejilla-elegir').onclick = (e) => { const b = e.target.closest('[data-id]'); if (b) cerrar(b.dataset.id); };
      },
    });
  }

  async function asegurarDatosFoto(id) {
    const f = ed.libro.fotos[id];
    if (!imgMiniSync.has(id)) imgMiniSync.set(id, await mini(f.rm));
    if (!f.pal) f.pal = paletaDe(imgMiniSync.get(id));
  }

  function editarPagina(i) {
    const { libro } = ed;
    const pag = () => libro.paginas[i];
    const asp = libro.formato.ancho / libro.formato.alto;
    const t = TEMAS[libro.tema];
    const html = () => {
      const p = pag();
      const textos = p.tipo === 'portada' || p.tipo === 'capitulo'
        ? `<label class="nota">Título</label><input class="campo" id="e-titulo" maxlength="90" value="${esc(p.titulo ?? '')}">
           <label class="nota">Subtítulo</label><input class="campo" id="e-sub" maxlength="120" value="${esc(p.subtitulo ?? '')}">`
        : p.tipo === 'texto'
          ? `<label class="nota">Texto</label><textarea class="campo area" id="e-texto" maxlength="400" rows="3">${esc(p.texto ?? '')}</textarea>
             <label class="nota">Firma o línea pequeña</label><input class="campo" id="e-firma" maxlength="120" value="${esc(p.firma ?? '')}">`
          : `<label class="nota">Título arriba (opcional)</label><input class="campo" id="e-titulo" maxlength="90" value="${esc(p.titulo ?? '')}">
             <label class="nota">Pie de foto</label><input class="campo" id="e-pie" maxlength="120" value="${esc(p.pie ?? '')}">`;
      const fd = fondoDe(libro, p);
      const muestras = [...new Set(p.fotos.map((id) => libro.fotos[id]?.pal).filter(Boolean).map((c) => c.join(',')))].slice(0, 5);
      const maxFotos = p.tipo === 'fotos' ? 4 : 1;
      return `<div class="editor-pagina">
        <div><div class="ed-vista" style="--asp:${asp}"><canvas id="e-lienzo"></canvas><div class="sel-caja" id="e-caja" hidden></div></div>
          <p class="nota ed-pista">Arrastra una foto para encuadrarla. Toca un texto para cambiarlo o arrástralo para moverlo.</p></div>
        <div class="ed-controles">
          <div id="e-sel"></div>
          <button class="btn ancho" id="e-nuevo-texto">✏️ Añadir un texto</button>
          ${p.tipo !== 'texto' || p.rol === 'fin' ? `<button class="btn ancho" id="e-disenio">🔀 Otro diseño</button>` : ''}
          <label class="nota">Fondo</label>
          <div class="fila-botones">
            <button class="btn peq ${fd.tipo === 'paisaje' ? 'activo' : ''}" data-fondo="paisaje">Paisaje</button>
            <button class="btn peq ${fd.tipo === 'colores' ? 'activo' : ''}" data-fondo="colores">Color</button>
            <button class="btn peq ${fd.tipo === 'sencillo' ? 'activo' : ''}" data-fondo="sencillo">Liso</button>
          </div>
          ${muestras.length > 1 ? `<div class="muestras">${muestras.map((c) => `<button class="muestra" data-color="${c}" style="background:rgb(${c})" aria-label="Color"></button>`).join('')}</div>` : ''}
          ${textos}
          ${p.tipo !== 'texto' || p.rol !== 'notas' ? `<label class="nota">Fotos</label>
          <div class="fotos-pagina">${p.fotos.map((id, k) => `<div class="fp"><img data-ruta="${esc(libro.fotos[id]?.rm || '')}" alt=""><button class="btn peq" data-cambiar="${k}">Cambiar</button>${p.tipo === 'fotos' || p.tipo === 'texto' ? `<button class="btn peq peligro" data-quitar="${k}">Quitar</button>` : ''}</div>`).join('')}
          ${p.fotos.length < maxFotos ? `<button class="btn peq" id="e-anadir">${I.mas} Añadir foto</button>` : ''}</div>` : ''}
          <label class="nota">Página</label>
          <div class="fila-botones">
            ${i > 1 ? '<button class="btn peq" id="e-antes">← Antes</button>' : ''}
            ${i > 0 && i < libro.paginas.length - 1 ? '<button class="btn peq" id="e-despues">Después →</button>' : ''}
            ${i > 0 ? '<button class="btn peq" id="e-nueva">＋ Página de fotos detrás</button>' : ''}
            ${i > 0 ? '<button class="btn peq peligro" id="e-borrar">Quitar página</button>' : ''}
          </div>
        </div></div>`;
    };
    let velo = null;
    let sel = null; // { tipo: 'foto', id } | { tipo: 'texto', k }
    let marcos = [];
    const W = libro.formato.ancho, H = libro.formato.alto, lado = Math.min(W, H);
    const dibujarSolo = () => {
      const p = pag();
      const lz = velo.querySelector('#e-lienzo');
      const px = Math.min(5, ((lz.clientWidth || 360) * (devicePixelRatio || 1)) / W);
      lz.width = Math.round(W * px); lz.height = Math.round(H * px);
      marcos = [];
      dibujarPagina(lz.getContext('2d'), libro, p, px, getMini, getMini, { sangrado: 0, marcos });
      ponerCaja();
    };
    const refrescar = (todo = false) => {
      dibujarSolo();
      guardar();
      if (todo) pintarPliegos(); else repintarHoja(i);
    };
    // recuadro de lo seleccionado, encima de la vista previa
    const ponerCaja = () => {
      const caja = velo.querySelector('#e-caja');
      const m = sel && marcos.find((x) => x.tipo === sel.tipo && (sel.tipo === 'foto' ? x.id === sel.id : x.k === sel.k));
      if (!m) { caja.hidden = true; return; }
      caja.hidden = false;
      const x0 = sel.tipo === 'foto' ? Math.max(0, m.x) : m.cx - m.w / 2, y0 = sel.tipo === 'foto' ? Math.max(0, m.y) : m.cy - m.h / 2;
      const w = sel.tipo === 'foto' ? Math.min(W, m.x + m.w) - x0 : m.w, h = sel.tipo === 'foto' ? Math.min(H, m.y + m.h) - y0 : m.h;
      Object.assign(caja.style, { left: `${(x0 / W) * 100}%`, top: `${(y0 / H) * 100}%`, width: `${(w / W) * 100}%`, height: `${(h / H) * 100}%`, transform: sel.tipo === 'texto' ? `rotate(${m.giro}deg)` : '' });
      caja.classList.toggle('es-texto', sel.tipo === 'texto');
    };
    const tocar = (mx, my) => {
      for (let j = marcos.length - 1; j >= 0; j--) {
        const m = marcos[j];
        if (m.tipo !== 'texto') continue;
        const a = (-m.giro * Math.PI) / 180, dx = mx - m.cx, dy = my - m.cy;
        const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
        if (Math.abs(lx) <= m.w / 2 + 2 && Math.abs(ly) <= m.h / 2 + 2) return { tipo: 'texto', k: m.k };
      }
      for (let j = marcos.length - 1; j >= 0; j--) {
        const m = marcos[j];
        if (m.tipo === 'foto' && mx >= m.x && mx <= m.x + m.w && my >= m.y && my <= m.y + m.h) return { tipo: 'foto', id: m.id };
      }
      return null;
    };
    const recorte = (id) => {
      const p = pag();
      p.recortes ||= {};
      p.recortes[id] ||= { foco: [...(libro.fotos[id]?.foco || [0.5, 0.45])], zoom: 1 };
      return p.recortes[id];
    };
    // qué parte de la foto se ve en su hueco (para mover el encuadre de forma natural)
    const visible = (id) => {
      const m = marcos.find((x) => x.tipo === 'foto' && x.id === id), img = getMini(id);
      if (!m || !img) return null;
      const z = pag().recortes?.[id]?.zoom || 1;
      const e = Math.max(m.w / img.width, m.h / img.height) * z;
      return { m, fx: m.w / (e * img.width), fy: m.h / (e * img.height) };
    };
    const limitar = (v, frac) => (frac >= 1 ? 0.5 : Math.min(1 - frac / 2, Math.max(frac / 2, v)));
    const colores = (p) => {
      const fd = fondoDe(libro, p);
      return [...new Set(['#ffffff', css(t.tinta), '#1f1f1f', t.oro ? css(t.oro) : '#b08d57', css(tono(fd.color, 0.6, 0.35)), css(tono(fd.color, 0.7, 0.55)), '#c0392b', '#e98aa6', '#2f6fb0'])];
    };
    const pintarSel = () => {
      const p = pag(), cont = velo.querySelector('#e-sel');
      if (!sel) { cont.innerHTML = ''; return; }
      if (sel.tipo === 'foto') {
        const r = p.recortes?.[sel.id];
        cont.innerHTML = `<div class="panel-sel"><b>Foto seleccionada</b>
          <label class="nota">Acercar</label><input type="range" id="s-zoom" min="1" max="3" step="0.02" value="${r?.zoom || 1}">
          <p class="nota" style="margin:4px 0 8px">Arrastra la foto en la página para moverla dentro de su hueco.</p>
          <div class="fila-botones"><button class="btn peq" id="s-reset">Encuadre automático</button><button class="btn peq" id="s-nada">Hecho</button></div></div>`;
        const z = cont.querySelector('#s-zoom');
        z.oninput = () => { const rc = recorte(sel.id); rc.zoom = +z.value; const v = visible(sel.id); if (v) { rc.foco[0] = limitar(rc.foco[0], v.fx); rc.foco[1] = limitar(rc.foco[1], v.fy); } dibujarSolo(); };
        z.onchange = () => refrescar();
        cont.querySelector('#s-reset').onclick = () => { if (p.recortes) delete p.recortes[sel.id]; pintarSel(); refrescar(); };
        cont.querySelector('#s-nada').onclick = () => { sel = null; pintarSel(); ponerCaja(); };
        return;
      }
      const tx = p.textos[sel.k];
      cont.innerHTML = `<div class="panel-sel"><b>Texto</b>
        <textarea class="campo area" id="s-texto" rows="2" maxlength="300">${esc(tx.texto)}</textarea>
        <label class="nota">Letra</label>
        <div class="letras">${Object.entries(LETRAS).map(([k, l]) => `<button class="letra ${k === tx.letra ? 'activo' : ''}" data-letra="${k}" style="font:${l.f[2] || 'normal'} ${l.f[1]} 19px '${l.f[0]}'">${esc(l.nombre)}</button>`).join('')}</div>
        <label class="nota">Tamaño</label><input type="range" id="s-tam" min="0.025" max="0.22" step="0.002" value="${tx.tam}">
        <label class="nota">Color</label>
        <div class="muestras">${colores(p).map((c) => `<button class="muestra ${c === tx.color ? 'activa' : ''}" data-tcolor="${c}" style="background:${c}" aria-label="Color"></button>`).join('')}<input type="color" id="s-color" value="${/^#/.test(tx.color || '') ? tx.color : '#333333'}" aria-label="Otro color"></div>
        <label class="nota">Adorno</label>
        <div class="fila-botones">${Object.entries(FONDOS_TEXTO).map(([k, v]) => `<button class="btn peq ${(tx.fondo || 'nada') === k ? 'activo' : ''}" data-tfondo="${k}">${v}</button>`).join('')}</div>
        <label class="nota">Girar</label><input type="range" id="s-giro" min="-35" max="35" step="1" value="${tx.giro || 0}">
        <div class="fila-botones" style="margin-top:10px"><button class="btn peq" id="s-centrar">Centrar</button><button class="btn peq" id="s-copiar">Duplicar</button><button class="btn peq peligro" id="s-borrar">Borrar texto</button><button class="btn peq" id="s-nada">Hecho</button></div></div>`;
      const q = (x) => cont.querySelector(x);
      q('#s-texto').oninput = (e) => { tx.texto = e.target.value; refrescar(); };
      cont.querySelectorAll('[data-letra]').forEach((b) => (b.onclick = () => { tx.letra = b.dataset.letra; cont.querySelectorAll('[data-letra]').forEach((x) => x.classList.toggle('activo', x === b)); refrescar(); }));
      q('#s-tam').oninput = (e) => { tx.tam = +e.target.value; dibujarSolo(); };
      q('#s-tam').onchange = () => refrescar();
      cont.querySelectorAll('[data-tcolor]').forEach((b) => (b.onclick = () => { tx.color = b.dataset.tcolor; cont.querySelectorAll('[data-tcolor]').forEach((x) => x.classList.toggle('activa', x === b)); refrescar(); }));
      q('#s-color').oninput = (e) => { tx.color = e.target.value; dibujarSolo(); };
      q('#s-color').onchange = () => refrescar();
      cont.querySelectorAll('[data-tfondo]').forEach((b) => (b.onclick = () => { tx.fondo = b.dataset.tfondo; cont.querySelectorAll('[data-tfondo]').forEach((x) => x.classList.toggle('activo', x === b)); refrescar(); }));
      q('#s-giro').oninput = (e) => { tx.giro = +e.target.value; dibujarSolo(); };
      q('#s-giro').onchange = () => refrescar();
      q('#s-centrar').onclick = () => { tx.x = 0.5; refrescar(); };
      q('#s-copiar').onclick = () => { p.textos.push({ ...tx, y: Math.min(0.95, tx.y + 0.08) }); sel = { tipo: 'texto', k: p.textos.length - 1 }; pintarSel(); refrescar(); };
      q('#s-borrar').onclick = () => { p.textos.splice(sel.k, 1); sel = null; pintarSel(); refrescar(); };
      q('#s-nada').onclick = () => { sel = null; pintarSel(); ponerCaja(); };
    };
    const activarVista = () => {
      const vista = velo.querySelector('.ed-vista');
      let arrastre = null, pendiente = false;
      const aMm = (e) => { const r = vista.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
      vista.onpointerdown = (e) => {
        const [mx, my] = aMm(e);
        const t_ = tocar(mx, my);
        const cambia = JSON.stringify(t_) !== JSON.stringify(sel);
        sel = t_;
        if (cambia) pintarSel();
        ponerCaja();
        if (!sel) return;
        e.preventDefault();
        vista.setPointerCapture(e.pointerId);
        const p = pag();
        if (sel.tipo === 'foto') { const rc = recorte(sel.id); arrastre = { mx, my, f: [...rc.foco], v: visible(sel.id), movido: false }; }
        else { const tx = p.textos[sel.k]; arrastre = { mx, my, x: tx.x, y: tx.y, movido: false }; }
      };
      vista.onpointermove = (e) => {
        if (!arrastre) return;
        const [mx, my] = aMm(e), dx = mx - arrastre.mx, dy = my - arrastre.my;
        if (Math.abs(dx) + Math.abs(dy) > 0.5) arrastre.movido = true;
        const p = pag();
        if (sel.tipo === 'foto' && arrastre.v) {
          const rc = recorte(sel.id), v = arrastre.v;
          rc.foco = [limitar(arrastre.f[0] - (dx / v.m.w) * v.fx, v.fx), limitar(arrastre.f[1] - (dy / v.m.h) * v.fy, v.fy)];
        } else if (sel.tipo === 'texto') {
          const tx = p.textos[sel.k];
          tx.x = Math.min(1, Math.max(0, arrastre.x + dx / W)); tx.y = Math.min(1, Math.max(0, arrastre.y + dy / H));
        }
        if (!pendiente) { pendiente = true; requestAnimationFrame(() => { pendiente = false; dibujarSolo(); }); }
      };
      vista.onpointerup = vista.onpointercancel = () => { if (arrastre?.movido) refrescar(); arrastre = null; };
      vista.onwheel = (e) => {
        if (sel?.tipo !== 'foto') return;
        e.preventDefault();
        const rc = recorte(sel.id);
        rc.zoom = Math.min(3, Math.max(1, (rc.zoom || 1) * (e.deltaY < 0 ? 1.06 : 1 / 1.06)));
        const v = visible(sel.id); if (v) { rc.foco[0] = limitar(rc.foco[0], v.fx); rc.foco[1] = limitar(rc.foco[1], v.fy); }
        const z = velo.querySelector('#s-zoom'); if (z) z.value = rc.zoom;
        dibujarSolo(); clearTimeout(vista.tGuardar); vista.tGuardar = setTimeout(() => refrescar(), 400);
      };
    };
    const montar = () => {
      velo.querySelector('.ventana').innerHTML = `<h2>${esc(nombrePagina(libro, i))}</h2>${html()}<div class="acciones"><button class="btn primario" id="e-listo">Listo</button></div>`;
      const imgs = [...velo.querySelectorAll('.fotos-pagina img[data-ruta]')];
      urlsFirmadas(imgs.map((x) => x.dataset.ruta)).then((u) => imgs.forEach((x) => (x.src = u[x.dataset.ruta]))).catch(() => {});
      enlazar();
      activarVista();
      refrescar();
      pintarSel();
    };
    const enlazar = () => {
      const p = pag();
      const q = (s) => velo.querySelector(s);
      q('#e-listo').onclick = () => cerrarEd();
      q('#e-nuevo-texto').onclick = () => {
        p.textos ||= [];
        const fd = fondoDe(libro, p);
        const sobreFoto = p.tipo === 'fotos' && disenioDe(p.fotos.length, p.disenio) === 'sangre';
        p.textos.push({ texto: 'Escribe aquí', x: 0.5, y: p.tipo === 'fotos' ? 0.88 : 0.5, tam: 0.075, letra: 'manuscrita', color: sobreFoto ? '#ffffff' : css(tono(fd.color, 0.6, 0.3)), fondo: sobreFoto ? 'sombra' : 'nada', giro: 0 });
        sel = { tipo: 'texto', k: p.textos.length - 1 };
        refrescar(); pintarSel();
        const ta = velo.querySelector('#s-texto'); ta?.focus(); ta?.select();
        velo.querySelector('#e-sel').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      };
      q('#e-disenio') && (q('#e-disenio').onclick = () => {
        const n = p.tipo === 'fotos' ? DISENIOS[Math.min(4, p.fotos.length)].length : 2;
        const actual = p.disenio ?? (p.tipo === 'portada' ? (t.portada === 'sangre' ? 1 : 0) : p.tipo === 'capitulo' ? (libro.ambiente === 'paisaje' ? 0 : 1) : 0);
        p.disenio = (actual + 1) % n;
        refrescar();
      });
      velo.querySelectorAll('[data-fondo]').forEach((b) => (b.onclick = () => {
        p.fondo = { ...(p.fondo || {}), tipo: b.dataset.fondo };
        if (!p.fondo.foto && p.fotos[0]) p.fondo.foto = p.fotos[0];
        velo.querySelectorAll('[data-fondo]').forEach((x) => x.classList.toggle('activo', x === b));
        refrescar();
      }));
      velo.querySelectorAll('[data-color]').forEach((b) => (b.onclick = () => {
        p.fondo = { ...(p.fondo || {}), color: b.dataset.color.split(',').map(Number) };
        if (p.fondo.tipo === 'sencillo' || !p.fondo.tipo) p.fondo.tipo = 'colores';
        montar();
      }));
      const campo = (sel, clave) => { const el = q(sel); if (el) el.oninput = () => { p[clave] = el.value; refrescar(); }; };
      campo('#e-titulo', 'titulo'); campo('#e-sub', 'subtitulo'); campo('#e-texto', 'texto'); campo('#e-firma', 'firma'); campo('#e-pie', 'pie');
      if (p.tipo === 'portada') { const el = q('#e-titulo'); el.addEventListener('input', () => { libro.titulo = el.value || libro.titulo; }); }
      velo.querySelectorAll('[data-cambiar]').forEach((b) => (b.onclick = async () => {
        const k = +b.dataset.cambiar;
        const id = await elegirFoto('Cambiar foto', [p.fotos[k]]);
        if (!id) return;
        await asegurarDatosFoto(id);
        quitarDeOtras(id, i);
        if (p.fondo?.foto === p.fotos[k]) p.fondo.foto = id;
        p.fotos[k] = id;
        if (!libro.elegidas.includes(id)) libro.elegidas.push(id);
        montar(); pintarPliegos();
      }));
      velo.querySelectorAll('[data-quitar]').forEach((b) => (b.onclick = () => {
        const k = +b.dataset.quitar;
        p.fotos.splice(k, 1);
        if (p.tipo === 'fotos' && !p.fotos.length) { libro.paginas.splice(i, 1); guardar(); cerrarEd(); pintarPliegos(); return; }
        if (p.tipo === 'fotos') p.disenio = mejorDisenio(libro, p.fotos, null, libro.formato.ancho, libro.formato.alto, azar(hash(p.id)));
        montar(); pintarPliegos();
      }));
      q('#e-anadir') && (q('#e-anadir').onclick = async () => {
        const id = await elegirFoto('Añadir foto', p.fotos);
        if (!id) return;
        await asegurarDatosFoto(id);
        quitarDeOtras(id, i);
        p.fotos.push(id);
        if (!libro.elegidas.includes(id)) libro.elegidas.push(id);
        if (p.tipo === 'fotos') p.disenio = mejorDisenio(libro, p.fotos, null, libro.formato.ancho, libro.formato.alto, azar(hash(p.id)));
        montar(); pintarPliegos();
      });
      const mover = (d) => { const [x] = libro.paginas.splice(i, 1); i += d; libro.paginas.splice(i, 0, x); montar(); pintarPliegos(); };
      q('#e-antes') && (q('#e-antes').onclick = () => mover(-1));
      q('#e-despues') && (q('#e-despues').onclick = () => mover(1));
      q('#e-nueva') && (q('#e-nueva').onclick = async () => {
        const id = await elegirFoto('Foto para la página nueva');
        if (!id) return;
        await asegurarDatosFoto(id);
        quitarDeOtras(id, -1);
        const nueva = { id: Math.random().toString(36).slice(2, 10), tipo: 'fotos', fotos: [id], disenio: 0, pie: '', titulo: '', fondo: { tipo: libro.ambiente, color: libro.fotos[id].pal, foto: id } };
        libro.paginas.splice(i + 1, 0, nueva);
        if (!libro.elegidas.includes(id)) libro.elegidas.push(id);
        i += 1; montar(); pintarPliegos();
      });
      q('#e-borrar') && (q('#e-borrar').onclick = async () => {
        libro.paginas.splice(i, 1); guardar(); cerrarEd(); pintarPliegos();
        aviso('Página quitada');
      });
    };
    // una foto solo puede estar una vez en las páginas de fotos
    const quitarDeOtras = (id, excepto) => {
      libro.paginas.forEach((p, k) => {
        if (k === excepto || p.tipo !== 'fotos') return;
        const j = p.fotos.indexOf(id);
        if (j >= 0) p.fotos.splice(j, 1);
      });
      for (let k = libro.paginas.length - 1; k >= 0; k--) {
        if (libro.paginas[k].tipo === 'fotos' && !libro.paginas[k].fotos.length) { libro.paginas.splice(k, 1); if (k < i) i--; }
      }
    };
    const cerrarEd = () => { velo?.remove(); document.removeEventListener('keydown', tecla); };
    const tecla = (e) => { if (e.key === 'Escape' && !document.querySelectorAll('.velo')[1]) cerrarEd(); };
    velo = document.createElement('div');
    velo.className = 'velo';
    velo.innerHTML = '<div class="ventana ventana-ancha" role="dialog" aria-modal="true"></div>';
    velo.addEventListener('click', (e) => { if (e.target === velo) cerrarEd(); });
    document.addEventListener('keydown', tecla);
    document.body.appendChild(velo);
    montar();
  }

  async function elegirFotosLibro() {
    const { libro } = ed;
    const usadas = new Set(libro.paginas.flatMap((p) => p.fotos));
    const sel = new Set(usadas);
    const lista = Object.values(libro.fotos).sort((a, b) => (a.t || '9').localeCompare(b.t || '9'));
    const r = await ventana({
      titulo: 'Fotos del libro',
      html: `<p>Marcadas: las que van en el libro. Toca para quitar o añadir. Hay ${plural(lista.length, 'foto', 'fotos')} que cumplen lo que elegiste.</p>
        <div class="barra"><b id="n-elegidas">${sel.size}</b>&nbsp;elegidas</div>
        <div class="rejilla rejilla-elegir seleccionando">${lista.map((f) => `<button class="miniatura ${sel.has(f.id) ? 'elegida' : ''}" data-id="${f.id}"><img data-ruta="${esc(f.rm)}" alt="" loading="lazy"><span class="marca"></span></button>`).join('')}</div>`,
      acciones: [{ texto: 'Cancelar', valor: null }, { texto: 'Montar el libro con estas', clase: 'primario', valor: true }],
      alAbrir: (v) => {
        v.querySelector('.ventana').classList.add('ventana-ancha');
        const imgs = [...v.querySelectorAll('img[data-ruta]')];
        urlsFirmadas(imgs.map((i) => i.dataset.ruta)).then((u) => imgs.forEach((i) => { i.src = u[i.dataset.ruta]; i.onload = () => i.classList.add('lista'); })).catch(() => {});
        v.querySelector('.rejilla-elegir').onclick = (e) => {
          const b = e.target.closest('[data-id]'); if (!b) return;
          const id = b.dataset.id;
          sel.has(id) ? sel.delete(id) : sel.add(id);
          b.classList.toggle('elegida', sel.has(id));
          v.querySelector('#n-elegidas').textContent = sel.size;
        };
      },
    });
    if (!r) return;
    if (!sel.size) { aviso('Elige al menos una foto'); return; }
    progreso('Preparando las fotos…');
    const nuevas = [...sel].filter((id) => !libro.fotos[id].pal);
    await enParalelo(nuevas, 6, asegurarDatosFoto);
    await cargarMinis(libro, [...sel]);
    $('#subidas').hidden = true;
    libro.elegidas = [...sel];
    armar(libro); guardar(); pintarPliegos();
  }

  async function ajustesLibro() {
    const { libro } = ed;
    const r = await ventana({
      titulo: 'Estilo y tamaño',
      html: `<div class="ajustes una">
        <label>Tema<select class="campo" id="a-tema">${Object.entries(TEMAS).map(([k, t]) => `<option value="${k}" ${k === libro.tema ? 'selected' : ''}>${t.emoji} ${esc(t.nombre)}</option>`).join('')}</select></label>
        <label>Tamaño<select class="campo" id="a-formato">${Object.entries(FORMATOS).map(([k, f]) => `<option value="${k}" ${k === libro.formato.clave ? 'selected' : ''}>${esc(f.nombre)}</option>`).join('')}<option value="otro" ${libro.formato.clave === 'otro' ? 'selected' : ''}>Otro tamaño…</option></select></label>
        <div class="fila-medidas" id="a-medidas" ${libro.formato.clave === 'otro' ? '' : 'hidden'}>
          <label>Ancho (mm)<input class="campo" id="a-ancho" type="number" min="90" max="450" value="${libro.formato.ancho}"></label>
          <label>Alto (mm)<input class="campo" id="a-alto" type="number" min="90" max="450" value="${libro.formato.alto}"></label>
        </div>
        <label>Sangrado (lo que la imprenta corta por cada lado)<select class="campo" id="a-sangrado">${[0, 2, 3, 5].map((v) => `<option value="${v}" ${v === libro.formato.sangrado ? 'selected' : ''}>${v ? `${v} mm` : 'Sin sangrado'}</option>`).join('')}</select></label>
        <label>Fotos por página<select class="campo" id="a-densidad"><option value="pocas">Pocas y grandes</option><option value="normal">Normal</option><option value="muchas">Muchas</option></select></label>
        <label>Ambiente<select class="campo" id="a-ambiente">${Object.entries(AMBIENTES).map(([k, v]) => `<option value="${k}" ${k === libro.ambiente ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
        <p class="nota">Al cambiar el tema, el ambiente o las fotos por página se vuelven a montar las páginas.</p>
      </div>`,
      acciones: [{ texto: 'Cancelar', valor: null }, { texto: 'Aplicar', clase: 'primario', valor: (v) => ({
        tema: v.querySelector('#a-tema').value, formato: v.querySelector('#a-formato').value, ancho: +v.querySelector('#a-ancho').value, alto: +v.querySelector('#a-alto').value,
        sangrado: +v.querySelector('#a-sangrado').value, densidad: v.querySelector('#a-densidad').value, ambiente: v.querySelector('#a-ambiente').value,
      }) }],
      alAbrir: (v) => {
        v.querySelector('#a-densidad').value = libro.densidad;
        v.querySelector('#a-formato').onchange = (e) => (v.querySelector('#a-medidas').hidden = e.target.value !== 'otro');
      },
    });
    if (!r) return;
    const rehacer = r.tema !== libro.tema || r.densidad !== libro.densidad || r.ambiente !== libro.ambiente;
    const cambiaTema = r.tema !== libro.tema;
    if (r.formato === 'otro') libro.formato = { nombre: `${r.ancho / 10} × ${r.alto / 10} cm`, ancho: Math.min(450, Math.max(90, r.ancho || 200)), alto: Math.min(450, Math.max(90, r.alto || 200)), clave: 'otro', sangrado: r.sangrado };
    else libro.formato = { ...FORMATOS[r.formato], clave: r.formato, sangrado: r.sangrado };
    libro.tema = r.tema; libro.densidad = r.densidad; libro.ambiente = r.ambiente;
    if (cambiaTema) {
      // textos propios del tema nuevo
      const t = TEMAS[r.tema];
      libro.paginas = libro.paginas.filter((p) => p.tipo !== 'texto' || p.rol === 'notas');
      const portada = libro.paginas.find((p) => p.tipo === 'portada');
      if (portada) { delete portada.disenio; portada.fondo = { tipo: t.ambiente === 'sencillo' ? 'sencillo' : 'colores' }; }
      void t;
    }
    if (rehacer) armar(libro);
    guardar(); pintarPliegos();
  }

  async function menuLibro() {
    const { libro } = ed;
    const r = await ventana({
      titulo: libro.titulo,
      html: `<p>${TEMAS[libro.tema].emoji} ${esc(TEMAS[libro.tema].nombre)} · ${libro.paginas.length} páginas</p>`,
      acciones: [{ texto: 'Cambiar título', valor: 'titulo' }, { texto: 'Hacer una copia', valor: 'copia' }, { texto: 'Borrar', clase: 'peligro', valor: 'borrar' }, { texto: 'Cerrar', clase: 'primario', valor: null }],
    });
    if (r === 'titulo') {
      const n = await pedirTexto('Título del fotolibro', libro.titulo, 'Título');
      if (!n) return;
      libro.titulo = n;
      const p = libro.paginas.find((x) => x.tipo === 'portada'); if (p) p.titulo = n;
      guardar(); pintarPliegos();
    }
    if (r === 'copia') {
      const copia = { ...JSON.parse(JSON.stringify(libro)), id: crypto.randomUUID().slice(0, 8), titulo: `${libro.titulo} (copia)` };
      if (guardarLibro(copia)) location.hash = `#/libro/${copia.id}`; else aviso('No hay espacio para la copia');
    }
    if (r === 'borrar' && await confirmar('Borrar fotolibro', 'Se borra el diseño del libro. Las fotos siguen en sus álbumes.')) {
      borrarLibro(libro.id); location.hash = '#/libro';
    }
  }

  // ---------- Exportar ----------
  // ---------- Compartir por enlace (WhatsApp…) ----------
  // Las páginas ya montadas se suben a un almacén público aparte, en una carpeta con código secreto.
  // Quien tenga el enlace lo hojea en ver.html sin cuenta. Las fotos originales siguen privadas.
  const CUBO_COMPARTIDOS = 'compartidos';
  const enlaceLibro = (token) => new URL(`ver.html#${token}`, location.href.split('#')[0]).href;

  async function compartir() {
    const { libro } = ed;
    const ya = libro.compartido;
    const r = await ventana({
      titulo: 'Compartir el fotolibro',
      html: ya
        ? `<p>Este libro ya está compartido. Puedes volver a mandar el enlace o actualizarlo si has hecho cambios.</p>
           <input class="campo" readonly value="${esc(enlaceLibro(ya.token))}" onclick="this.select()">
           <ul class="lista-sel">
             <li class="clic" data-op="enviar"><span><b>Mandar el enlace</b><br><small>Por WhatsApp o como quieras.</small></span></li>
             <li class="clic" data-op="subir"><span><b>Actualizar con los últimos cambios</b><br><small>El enlace sigue siendo el mismo.</small></span></li>
             <li class="clic" data-op="quitar"><span><b style="color:var(--peligro)">Dejar de compartir</b><br><small>El enlace deja de funcionar para todos.</small></span></li>
           </ul>`
        : `<p>Se crea un enlace para que <b>cualquiera que lo reciba</b> pueda hojear el libro en el móvil o el ordenador, sin cuenta ni contraseña.</p>
           <p>Solo se sube una copia de las páginas ya montadas (no el resto de fotos de la app). El enlace es secreto y lo puedes anular cuando quieras.</p>`,
      acciones: ya ? [{ texto: 'Cerrar', valor: null }] : [{ texto: 'Cancelar', valor: null }, { texto: 'Crear el enlace', clase: 'primario', valor: 'subir' }],
      alAbrir: (v, cerrar) => v.querySelectorAll('[data-op]').forEach((li) => (li.onclick = () => cerrar(li.dataset.op))),
    });
    if (r === 'enviar') return mandarEnlace();
    if (r === 'quitar') {
      if (!(await confirmar('¿Dejar de compartir?', 'Quien tenga el enlace ya no podrá ver el libro.', 'Dejar de compartir'))) return;
      try {
        const { data } = await sb.storage.from(CUBO_COMPARTIDOS).list(ya.token, { limit: 1000 });
        const rutas = (data || []).map((f) => `${ya.token}/${f.name}`);
        if (rutas.length) { const { error } = await sb.storage.from(CUBO_COMPARTIDOS).remove(rutas); if (error) throw error; }
        delete libro.compartido; guardar(); aviso('Enlace anulado');
      } catch (e) { console.error(e); aviso('No se pudo anular. Comprueba la conexión.', 5000); }
      return;
    }
    if (r === 'subir') {
      const ok = await subirCompartido();
      if (ok) mandarEnlace();
    }
  }

  async function subirCompartido() {
    const { libro } = ed;
    const token = libro.compartido?.token || (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, '').slice(0, 40);
    const f = libro.formato;
    // tamaño pensado para pantalla: ~1400 px el lado mayor
    const px = 1400 / Math.max(f.ancho, f.alto);
    const anchoPx = Math.round(f.ancho * px), altoPx = Math.round(f.alto * px);
    const lienzo = document.createElement('canvas');
    lienzo.width = anchoPx; lienzo.height = altoPx;
    const g = lienzo.getContext('2d');
    const n = libro.paginas.length;
    const sello = Date.now();
    const panel = (k, texto) => {
      const el = $('#subidas'); el.hidden = false;
      el.innerHTML = `<b>${texto}</b><small>Deja la app abierta</small><div class="progreso"><div style="width:${Math.round((k / n) * 100)}%"></div></div>`;
    };
    mantenerDespierto(true);
    try {
      await cargarFuentes();
      await cargarMinis(libro, libro.paginas.flatMap((p) => p.fotos));
      const subirArchivo = async (ruta, blob, tipo) => {
        for (let intento = 1; ; intento++) {
          const { error } = await sb.storage.from(CUBO_COMPARTIDOS).upload(ruta, blob, { contentType: tipo, cacheControl: '60', upsert: true });
          if (!error) return;
          if (/bucket not found|not found/i.test(error.message || '') || error.statusCode === '404') throw Object.assign(new Error('sin-cubo'), { sinCubo: true });
          if (intento >= 3) throw error;
          await new Promise((ok) => setTimeout(ok, 1200 * intento));
        }
      };
      for (let k = 0; k < n; k++) {
        panel(k, `Preparando página ${k + 1} de ${n}`);
        const pag = libro.paginas[k];
        const grandes = new Map();
        await enParalelo(pag.fotos, 3, async (id) => { grandes.set(id, await media(id)); });
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, anchoPx, altoPx);
        dibujarPagina(g, libro, pag, px, (id) => grandes.get(id) || getMini(id), getMini, { sangrado: 0 });
        const blob = await new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.86));
        await subirArchivo(`${token}/p${String(k + 1).padStart(3, '0')}.jpg`, blob, 'image/jpeg');
      }
      // si el libro tenía más páginas antes, se borran las que sobran
      try {
        const { data } = await sb.storage.from(CUBO_COMPARTIDOS).list(token, { limit: 1000 });
        const sobran = (data || []).filter((x) => /^p(\d+)\.jpg$/.test(x.name) && +x.name.slice(1, 4) > n).map((x) => `${token}/${x.name}`);
        if (sobran.length) await sb.storage.from(CUBO_COMPARTIDOS).remove(sobran);
      } catch { /* no pasa nada */ }
      const datos = {
        titulo: libro.titulo, ancho: f.ancho, alto: f.alto, paginas: n, version: sello, creado: new Date().toISOString(),
        musica: !libro.musica || libro.musica === 'propia' ? musicaDelTema(libro.tema) : libro.musica, segundos: libro.segundos || 3.5,
      };
      await subirArchivo(`${token}/libro.json`, new Blob([JSON.stringify(datos)], { type: 'application/json' }), 'application/json');
      libro.compartido = { token, fecha: new Date().toISOString() };
      guardar();
      $('#subidas').hidden = true;
      return true;
    } catch (e) {
      console.error(e);
      $('#subidas').hidden = true;
      if (e.sinCubo) await ventana({ titulo: 'Falta un paso en Supabase', html: '<p>Para poder compartir hay que pegar una vez el archivo <b>pegar_compartir_en_supabase.sql</b> en el SQL Editor de Supabase. Cuando esté, vuelve a pulsar Compartir.</p>' });
      else aviso('No se pudo compartir. Comprueba la conexión y vuelve a intentarlo.', 5000);
      return false;
    } finally {
      mantenerDespierto(false);
      lienzo.width = lienzo.height = 0;
    }
  }

  async function mandarEnlace() {
    const { libro } = ed;
    const url = enlaceLibro(libro.compartido.token);
    const texto = `📖 ${libro.titulo}`;
    const r = await ventana({
      titulo: '¡Listo para compartir!',
      html: `<p>Cualquiera con este enlace puede hojear el libro:</p>
        <input class="campo" id="enlace-libro" readonly value="${esc(url)}">
        <div class="fila-botones" style="margin-top:12px">
          <a class="btn primario" id="por-whatsapp" href="https://wa.me/?text=${encodeURIComponent(`${texto}\n${url}`)}" target="_blank" rel="noopener">💬 WhatsApp</a>
          ${navigator.share ? '<button class="btn" id="por-otros">Otras apps…</button>' : ''}
          <button class="btn" id="copiar-enlace">Copiar enlace</button>
          <a class="btn" href="${esc(url)}" target="_blank" rel="noopener">Verlo</a>
        </div>`,
      acciones: [{ texto: 'Cerrar', valor: null }],
      alAbrir: (v) => {
        v.querySelector('#enlace-libro').onclick = (e) => e.target.select();
        v.querySelector('#copiar-enlace').onclick = async () => {
          try { await navigator.clipboard.writeText(url); aviso('Enlace copiado'); } catch { v.querySelector('#enlace-libro').select(); document.execCommand?.('copy'); aviso('Enlace copiado'); }
        };
        v.querySelector('#por-otros')?.addEventListener('click', () => navigator.share({ title: libro.titulo, text: texto, url }).catch(() => {}));
      },
    });
    void r;
  }

  async function descargar() {
    const { libro } = ed;
    const f = libro.formato;
    const r = await ventana({
      titulo: 'Descargar para imprimir',
      html: `<p>Se prepara cada página a ${PPP} ppp, ${f.nombre}${f.sangrado ? ` con ${f.sangrado} mm de sangrado` : ''}. Tarda un poco: deja la app abierta.</p>
        <ul class="lista-sel">
          <li class="clic" data-op="pdf"><span><b>PDF del libro</b><br><small>Para imprentas que aceptan PDF (por ejemplo Saal Digital, en su zona profesional). La portada es la primera página.</small></span></li>
          <li class="clic" data-op="jpg"><span><b>Páginas en JPG (archivo .zip)</b><br><small>Para editores como el de Hofmann: se pone cada imagen a página completa.</small></span></li>
        </ul>
        <p class="nota">Consejo: haz esto desde el ordenador mejor que desde el móvil.</p>`,
      acciones: [{ texto: 'Cancelar', valor: null }],
      alAbrir: (v, cerrar) => v.querySelectorAll('[data-op]').forEach((li) => (li.onclick = () => cerrar(li.dataset.op))),
    });
    if (!r) return;
    await exportar(r);
  }

  async function exportar(modo) {
    const { libro } = ed;
    const f = libro.formato, s = f.sangrado;
    const px = PPP / MM_PULGADA;
    const anchoPx = Math.round((f.ancho + 2 * s) * px), altoPx = Math.round((f.alto + 2 * s) * px);
    const lienzo = document.createElement('canvas');
    lienzo.width = anchoPx; lienzo.height = altoPx;
    const g = lienzo.getContext('2d');
    const partes = [];
    let parar = false;
    mantenerDespierto(true);
    const panel = (k) => {
      const el = $('#subidas'); el.hidden = false;
      el.innerHTML = `<b>Preparando página ${k + 1} de ${libro.paginas.length}</b><small>Deja la app abierta</small>
        <div class="progreso"><div style="width:${Math.round((k / libro.paginas.length) * 100)}%"></div></div>
        <div class="fila"><span style="flex:1"></span><button class="btn" id="parar-exp">Parar</button></div>`;
      $('#parar-exp').onclick = () => { parar = true; };
    };
    try {
      await cargarFuentes();
      await cargarMinis(libro, libro.paginas.flatMap((p) => p.fotos));
      for (let k = 0; k < libro.paginas.length && !parar; k++) {
        panel(k);
        const pag = libro.paginas[k];
        const grandes = new Map();
        await enParalelo(pag.fotos, 3, async (id) => {
          const fo = libro.fotos[id];
          try { grandes.set(id, await bajarImagen(fo.ro || fo.rd)); } catch { grandes.set(id, await bajarImagen(fo.rd)); }
        });
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, anchoPx, altoPx);
        dibujarPagina(g, libro, pag, px, (id) => grandes.get(id) || getMini(id), getMini, { sangrado: s });
        const blob = await new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.92));
        partes.push(blob);
        grandes.forEach((b) => b.close?.());
      }
      if (parar) { aviso('Descarga cancelada'); return; }
      const el = $('#subidas'); el.innerHTML = '<b>Juntando las páginas…</b>';
      const nombre = libro.titulo.replace(/[\\/:*?"<>|]+/g, '').slice(0, 60) || 'fotolibro';
      let final;
      if (modo === 'pdf') final = await hacerPDF(partes, anchoPx, altoPx, f, libro.titulo);
      else final = await hacerZip(partes.map((b, i) => ({ nombre: `${String(i + 1).padStart(3, '0')}-${i === 0 ? 'portada' : 'pagina'}.jpg`, blob: b })));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(final);
      a.download = `${nombre}.${modo === 'pdf' ? 'pdf' : 'zip'}`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      el.innerHTML = `<b>¡Listo!</b><small>${esc(a.download)} · ${(final.size / 1048576).toFixed(0)} MB · ${libro.paginas.length} páginas</small><div class="fila"><button class="btn primario" id="cerrar-exp">Vale</button></div>`;
      $('#cerrar-exp').onclick = () => (el.hidden = true);
    } catch (e) {
      console.error(e);
      $('#subidas').hidden = true;
      aviso('No se pudo preparar la descarga. Comprueba la conexión y vuelve a intentarlo.', 5000);
    } finally {
      mantenerDespierto(false);
      lienzo.width = lienzo.height = 0;
    }
  }

  // PDF mínimo: una imagen JPEG por página, con TrimBox/BleedBox para la imprenta
  async function hacerPDF(jpgs, anchoPx, altoPx, formato, titulo) {
    const pt = (mm) => (mm / MM_PULGADA) * 72;
    const W = pt(formato.ancho + 2 * formato.sangrado), H = pt(formato.alto + 2 * formato.sangrado), S = pt(formato.sangrado);
    const n = (x) => x.toFixed(2);
    const cod = new TextEncoder();
    const partes = [];
    const offsets = [];
    let pos = 0;
    const añadir = (p) => { const b = typeof p === 'string' ? cod.encode(p) : p; partes.push(b); pos += b.size ?? b.length; };
    const obj = (num, cuerpo) => { offsets[num] = pos; añadir(`${num} 0 obj\n${cuerpo}\nendobj\n`); };
    añadir('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const npag = jpgs.length;
    const idPag = (i) => 4 + i * 3;
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Count ${npag} /Kids [${jpgs.map((_, i) => `${idPag(i)} 0 R`).join(' ')}] >>`);
    const tituloPdf = [...titulo].map((c) => (c.charCodeAt(0) < 128 && !'()\\'.includes(c) ? c : '')).join('');
    obj(3, `<< /Title (${tituloPdf}) /Producer (Album de la familia) >>`);
    for (let i = 0; i < npag; i++) {
      const id = idPag(i);
      const contenido = `q ${n(W)} 0 0 ${n(H)} 0 0 cm /Im0 Do Q`;
      obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(W)} ${n(H)}] /BleedBox [0 0 ${n(W)} ${n(H)}] /TrimBox [${n(S)} ${n(S)} ${n(W - S)} ${n(H - S)}] /Resources << /XObject << /Im0 ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
      obj(id + 1, `<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`);
      offsets[id + 2] = pos;
      añadir(`${id + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${anchoPx} /Height ${altoPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpgs[i].size} >>\nstream\n`);
      añadir(jpgs[i]);
      añadir('\nendstream\nendobj\n');
    }
    const total = 4 + npag * 3;
    const xref = pos;
    let tabla = `xref\n0 ${total}\n0000000000 65535 f \n`;
    for (let k = 1; k < total; k++) tabla += `${String(offsets[k]).padStart(10, '0')} 00000 n \n`;
    añadir(`${tabla}trailer\n<< /Size ${total} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(partes, { type: 'application/pdf' });
  }

  // ZIP sin comprimir (los JPG ya van comprimidos)
  const TABLA_CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
  const crc32 = (u8) => { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = TABLA_CRC[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  async function hacerZip(archivos) {
    const partes = [], central = [];
    let pos = 0;
    for (const a of archivos) {
      const datos = new Uint8Array(await a.blob.arrayBuffer());
      const nombre = new TextEncoder().encode(a.nombre);
      const crc = crc32(datos);
      const cab = new DataView(new ArrayBuffer(30));
      cab.setUint32(0, 0x04034b50, true); cab.setUint16(4, 20, true); cab.setUint16(8, 0, true);
      cab.setUint32(14, crc, true); cab.setUint32(18, datos.length, true); cab.setUint32(22, datos.length, true); cab.setUint16(26, nombre.length, true);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true);
      c.setUint32(16, crc, true); c.setUint32(20, datos.length, true); c.setUint32(24, datos.length, true); c.setUint16(28, nombre.length, true); c.setUint32(42, pos, true);
      central.push(c.buffer, nombre);
      partes.push(cab.buffer, nombre, datos);
      pos += 30 + nombre.length + datos.length;
    }
    const tamCentral = central.reduce((s, b) => s + (b.byteLength ?? b.length), 0);
    const fin = new DataView(new ArrayBuffer(22));
    fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, archivos.length, true); fin.setUint16(10, archivos.length, true);
    fin.setUint32(12, tamCentral, true); fin.setUint32(16, pos, true);
    return new Blob([...partes, ...central, fin.buffer], { type: 'application/zip' });
  }

  return { pintar };
}
