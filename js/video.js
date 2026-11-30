// Vídeo del fotolibro: las páginas se pasan solas, doblándose, con música.
// Se graba en el propio navegador (MediaRecorder) a partir de un lienzo: MP4 donde se puede
// (iPhone, Chrome reciente) y WebM en el resto.
import { PageFlip } from './vendor/page-flip.module.js';
import { crearMusica } from './musica.js?v=31';

const ANCHO = 1280, ALTO = 720;

export function formatoVideo() {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null;
  const tipos = ['video/mp4;codecs="avc1.42E01E,mp4a.40.2"', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const t = tipos.find((x) => { try { return MediaRecorder.isTypeSupported(x); } catch { return false; } });
  return t ? { tipo: t, ext: t.startsWith('video/mp4') ? 'mp4' : 'webm' } : null;
}

/**
 * @param {object} o
 * @param {number} o.n                     páginas
 * @param {number} o.asp                   ancho / alto de una página
 * @param {(p:number, anchoPx:number, altoPx:number) => Promise<HTMLCanvasElement>} o.pagina  dibuja la página p
 * @param {string} o.estilo                música
 * @param {Blob} [o.cancion]
 * @param {number} [o.segundos]            por página doble
 * @param {HTMLCanvasElement} [o.vista]    donde enseñar cómo va quedando
 * @param {(fase:string, frac:number) => void} [o.alProgreso]
 * @param {{parar:boolean}} [o.control]
 * @param {AudioContext} [o.ac]            creado en el toque del usuario
 */
export async function hacerVideo({ n, asp, pagina, estilo, cancion, segundos = 3.5, vista, alProgreso, control = {}, ac }) {
  const formato = formatoVideo();
  if (!formato) throw new Error('Este navegador no puede grabar vídeo');
  // tamaño de cada página dentro del vídeo
  let ph = 620, pw = Math.round(ph * asp);
  if (2 * pw > 1180) { pw = 590; ph = Math.round(pw / asp); }

  // 1) cada página como imagen
  const urls = [];
  for (let p = 0; p < n; p++) {
    if (control.parar) throw new Error('parado');
    alProgreso?.('paginas', p / n);
    const c = await pagina(p, pw * 1.5, ph * 1.5);
    const b = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
    urls.push(URL.createObjectURL(b));
  }

  // 2) el libro, fuera de la vista, dibujándose en su propio lienzo
  const caja = document.createElement('div');
  Object.assign(caja.style, { position: 'fixed', left: '-5000px', top: '0', width: `${2 * pw}px`, height: `${ph}px`, pointerEvents: 'none' });
  document.body.appendChild(caja);
  const libro = new PageFlip(caja, {
    width: pw, height: ph, size: 'stretch', minWidth: 10, maxWidth: 4000, minHeight: 10, maxHeight: 4000,
    autoSize: false, usePortrait: false, showCover: true, flippingTime: 1400, maxShadowOpacity: 0.5, drawShadow: true, useMouseEvents: false,
  });
  caja.style.minWidth = '0';
  libro.loadFromImages(urls);
  await new Promise((ok) => { libro.on('init', ok); setTimeout(ok, 1500); });
  const render = libro.getRender();
  const lienzoLibro = caja.querySelector('canvas');
  render.clear = function () { this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); };
  let actual = 0;
  libro.on('flip', (e) => { actual = e.data; });

  // 3) lienzo del vídeo: fondo, libro centrado y fundidos
  const lienzo = document.createElement('canvas');
  lienzo.width = ANCHO; lienzo.height = ALTO;
  const g = lienzo.getContext('2d');
  const fondo = g.createRadialGradient(ANCHO / 2, ALTO / 2, 40, ANCHO / 2, ALTO / 2, ANCHO * 0.7);
  fondo.addColorStop(0, '#5a4a3e'); fondo.addColorStop(0.7, '#2a211b'); fondo.addColorStop(1, '#1a1411');
  let desplaza = -pw / 2, negro = 1, objetivoNegro = 0, vivo = true;
  const fin = () => (n % 2 === 0 && actual >= n - 1);
  const pintar = () => {
    if (!vivo) return;
    const objetivo = actual === 0 ? -pw / 2 : fin() ? pw / 2 : 0;
    desplaza += (objetivo - desplaza) * 0.06;
    negro += (objetivoNegro - negro) * 0.05;
    g.fillStyle = fondo; g.fillRect(0, 0, ANCHO, ALTO);
    g.save();
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 30; g.shadowOffsetY = 10;
    g.drawImage(lienzoLibro, (ANCHO - 2 * pw) / 2 + desplaza, (ALTO - ph) / 2, 2 * pw, ph);
    g.restore();
    if (negro > 0.003) { g.fillStyle = `rgba(0,0,0,${negro})`; g.fillRect(0, 0, ANCHO, ALTO); }
    if (vista) vista.getContext('2d').drawImage(lienzo, 0, 0, vista.width, vista.height);
    requestAnimationFrame(pintar);
  };
  requestAnimationFrame(pintar);

  // 4) grabar imagen y sonido
  ac = ac || new (window.AudioContext || window.webkitAudioContext)();
  await ac.resume?.();
  const destino = ac.createMediaStreamDestination();
  const musica = (estilo !== 'ninguna' || cancion) ? crearMusica(estilo, { ac, salidas: [destino, ac.destination], cancion }) : null;
  const flujo = lienzo.captureStream(30);
  if (musica) destino.stream.getAudioTracks().forEach((t) => flujo.addTrack(t));
  const trozos = [];
  const grabadora = new MediaRecorder(flujo, { mimeType: formato.tipo, videoBitsPerSecond: 6_000_000 });
  grabadora.ondataavailable = (e) => { if (e.data.size) trozos.push(e.data); };
  const terminado = new Promise((ok) => (grabadora.onstop = ok));
  const espera = (s) => new Promise((ok) => setTimeout(ok, s * 1000));

  await musica?.listo;
  try {
    grabadora.start(1000);
    musica?.empezar();
    const pasos = Math.floor(n / 2); // de la portada a la contraportada
    const total = 2.4 + pasos * segundos + 3;
    const t0 = performance.now();
    const marcar = () => alProgreso?.('grabando', Math.min(1, (performance.now() - t0) / 1000 / total));
    const tic = setInterval(marcar, 250);
    await espera(2.4);
    for (let k = 0; k < pasos && !control.parar; k++) {
      libro.flipNext('bottom');
      await espera(segundos);
    }
    await espera(1.6);
    objetivoNegro = 1;
    musica?.parar(1.4);
    await espera(1.5);
    clearInterval(tic);
    grabadora.stop();
    await terminado;
  } finally {
    vivo = false;
    flujo.getTracks().forEach((t) => t.stop());
    try { libro.destroy(); } catch {}
    caja.remove();
    urls.forEach((u) => URL.revokeObjectURL(u));
  }
  if (control.parar) throw new Error('parado');
  return { blob: new Blob(trozos, { type: formato.tipo.split(';')[0] }), ext: formato.ext };
}
