// Presentación de un álbum: las fotos pasan solas, con transiciones, el efecto Ken Burns
// (la foto se mueve y se acerca despacio) y música. También se puede guardar como vídeo.
import { MUSICAS_APP, CANCIONES_PIXABAY, crearMusica } from './musica.js?v=35';

const TRANSICIONES = { fundido: 'Fundido', deslizar: 'Deslizar', acercar: 'Acercar', azar: 'Variadas', ninguna: 'Sin transición' };
const VELOCIDADES = [[3, 'Rápida'], [5, 'Normal'], [7, 'Lenta']];
const T_TRANS = 1.1;   // segundos de transición
const T_TITULO = 3.2;  // segundos de la portada
const PREFS = 'album-presentacion';

const azar = (a, b) => a + Math.random() * (b - a);
const suave = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const mezclar = (xs) => { for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]]; } return xs; };

const COMPARTIDAS = 'album-presentaciones-compartidas';
const CUBO_COMPARTIDOS = 'compartidos';
const DIEZ_AÑOS = 10 * 365 * 24 * 3600;

// sb y ventana pueden faltar en la página pública (ver.html), que solo usa empezar()
export function crearPresentacion({ sb, esc, I, aviso, ventana, confirmar, urlsFirmadas, mantenerDespierto, bucket = 'fotos', enOrden, pedirEnOrden }) {
  let cancionPropia = null;

  function leerPrefs() {
    try { return { musica: 'pop', transicion: 'fundido', movimiento: true, segundos: 5, orden: 'fecha', ...JSON.parse(localStorage.getItem(PREFS) || '{}') }; } catch { return { musica: 'pop', transicion: 'fundido', movimiento: true, segundos: 5, orden: 'fecha' }; }
  }
  const guardarPrefs = (p) => { try { localStorage.setItem(PREFS, JSON.stringify(p)); } catch {} };

  // album.mio: uno de «Mis álbumes», con fotos de varias carpetas
  async function fotosDelAlbum(album) {
    const fotos = [];
    for (let desde = 0; ; desde += 1000) {
      // en el orden del álbum (el elegido a mano o, si no, por fecha)
      const { data, error } = await pedirEnOrden((o) => enOrden(sb.from(album.mio ? 'fotos_de_mis_albumes' : 'fotos').select('id, ruta_media, ruta_mini, tomada_en, ancho, alto')
        .eq(album.mio ? 'mi_album_id' : 'album_id', album.id), o).range(desde, desde + 999));
      if (error) throw error;
      fotos.push(...data);
      if (data.length < 1000) return fotos;
    }
  }

  // ---------- Diálogo de opciones ----------
  async function abrir(album) {
    const { formatoVideo } = await import('./video.js?v=35');
    const puedeGrabar = !!formatoVideo();
    const p = leerPrefs();
    const n = album.num_fotos || 0;
    const chips = (lista, attr) => lista.map(([k, v]) => `<button class="chip-año" data-${attr}="${k}">${esc(v)}</button>`).join('');
    let muestra = null;
    const callar = () => { if (muestra) { muestra.parar(0.4); muestra = null; } };
    const escuchar = (m) => {
      callar();
      if (m === 'ninguna' || (m === 'propia' && !cancionPropia)) return;
      try {
        const yo = crearMusica(m === 'propia' ? 'ninguna' : m, { cancion: m === 'propia' ? cancionPropia : null });
        muestra = yo; yo.empezar();
        setTimeout(() => { if (muestra === yo) callar(); }, 12000);
      } catch {}
    };
    const duracion = () => {
      const s = Math.round(T_TITULO + n * p.segundos + 2);
      return s < 60 ? `${s} segundos` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
    };
    await ventana({
      titulo: `Presentación de «${album.nombre}»`,
      html: `${album.seleccion ? `<p><b>Solo con las ${n} fotos que has elegido.</b></p>` : ''}<p>Las fotos pasan solas, con música, para verlas en el móvil, el ordenador o la tele.</p>
        <p class="nota" style="margin:12px 0 6px;font-weight:600">Música <small>(toca una para escucharla)</small></p>
        <div class="chips-años">${chips(Object.entries(CANCIONES_PIXABAY).map(([k, v]) => [k, v.nombre]), 'm')}${chips(Object.entries(MUSICAS_APP), 'm')}${chips([['propia', '🎵 Una canción mía'], ['ninguna', 'Sin música']], 'm')}</div>
        <input type="file" id="p-cancion" accept="audio/*" hidden>
        <p class="nota" id="p-cancion-nombre" hidden></p>
        <p class="nota" style="margin:12px 0 6px;font-weight:600">Transición entre fotos</p>
        <div class="chips-años">${chips(Object.entries(TRANSICIONES), 't')}</div>
        <p class="nota" style="margin:12px 0 6px;font-weight:600">Movimiento</p>
        <div class="chips-años">${chips([['si', '✨ Fotos que se mueven y se acercan'], ['no', 'Quietas']], 'k')}</div>
        <p class="nota" style="margin:12px 0 6px;font-weight:600">Velocidad y orden</p>
        <div class="chips-años">${chips(VELOCIDADES, 's')}${chips([['fecha', 'En su orden'], ['azar', 'Al azar']], 'o')}</div>
        <p class="nota" id="p-dur"></p>
        ${sb ? '<button class="btn" id="p-compartir" style="margin-top:8px;width:100%">🔗 Compartir por enlace (WhatsApp…)</button>' : ''}`,
      acciones: [
        { texto: 'Cerrar', valor: () => { callar(); guardarPrefs(p); return null; } },
        ...(puedeGrabar ? [{ texto: 'Guardar vídeo', valor: () => {
          callar(); guardarPrefs(p);
          const ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.();
          empezar(album, p, { grabar: true, ac });
          return 'video';
        } }] : []),
        { texto: '▶ Empezar', clase: 'primario', valor: () => {
          callar(); guardarPrefs(p);
          const ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.();
          empezar(album, p, { ac });
          return 'ver';
        } },
      ],
      alAbrir: (v, cerrarV) => {
        v.querySelector('#p-compartir')?.addEventListener('click', () => { callar(); guardarPrefs(p); cerrarV(null); compartir(album, p); });
        const marcar = () => {
          v.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('activo', b.dataset.m === p.musica));
          v.querySelectorAll('[data-t]').forEach((b) => b.classList.toggle('activo', b.dataset.t === p.transicion));
          v.querySelectorAll('[data-k]').forEach((b) => b.classList.toggle('activo', (b.dataset.k === 'si') === p.movimiento));
          v.querySelectorAll('[data-s]').forEach((b) => b.classList.toggle('activo', +b.dataset.s === p.segundos));
          v.querySelectorAll('[data-o]').forEach((b) => b.classList.toggle('activo', b.dataset.o === p.orden));
          const nom = v.querySelector('#p-cancion-nombre');
          nom.hidden = p.musica !== 'propia';
          nom.textContent = cancionPropia ? `Canción: ${cancionPropia.name}` : 'Elige una canción de tu móvil o de tu ordenador.';
          v.querySelector('#p-dur').textContent = `Con ${n} fotos dura unos ${duracion()}.${n > 80 ? ' Para un vídeo, mejor un álbum más corto: el vídeo tarda en hacerse lo mismo que dura.' : ''}`;
        };
        v.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { p.musica = b.dataset.m; if (p.musica === 'propia') v.querySelector('#p-cancion').click(); escuchar(p.musica); marcar(); }));
        v.querySelector('#p-cancion').onchange = (e) => { const f = e.target.files[0]; if (f) { cancionPropia = f; escuchar('propia'); } marcar(); };
        v.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { p.transicion = b.dataset.t; marcar(); }));
        v.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => { p.movimiento = b.dataset.k === 'si'; marcar(); }));
        v.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { p.segundos = +b.dataset.s; marcar(); }));
        v.querySelectorAll('[data-o]').forEach((b) => (b.onclick = () => { p.orden = b.dataset.o; marcar(); }));
        new MutationObserver((_, o) => { if (!v.isConnected) { callar(); o.disconnect(); } }).observe(document.body, { childList: true });
        marcar();
      },
    });
  }

  // ---------- Cargar fotos (por delante de la que se ve) ----------
  function cargador(fotos) {
    const listas = new Map();
    const pedir = (i) => {
      if (i < 0 || i >= fotos.length) return null;
      if (!listas.has(i)) {
        const f = fotos[i];
        listas.set(i, (async () => {
          const ruta = f.ruta_media || f.ruta_mini;
          const urls = await urlsFirmadas([ruta]);
          const r = await fetch(urls[ruta]);
          if (!r.ok) throw new Error('foto');
          const img = await createImageBitmap(await r.blob());
          // versión diminuta para el fondo difuminado
          const fondo = document.createElement('canvas');
          fondo.width = 24; fondo.height = Math.max(8, Math.round((24 * img.height) / img.width));
          fondo.getContext('2d').drawImage(img, 0, 0, fondo.width, fondo.height);
          return { img, fondo };
        })().catch(() => null));
      }
      return listas.get(i);
    };
    const soltar = (i) => { const x = listas.get(i); if (x) { x.then((d) => d?.img.close?.()); listas.delete(i); } };
    return { pedir, soltar };
  }

  // ---------- Dibujar ----------
  function plan(n, p) {
    const tipos = ['fundido', 'deslizar', 'acercar'];
    return Array.from({ length: n }, (_, k) => {
      const acerca = Math.random() < 0.6;
      const lejos = azar(1.0, 1.03), cerca = azar(1.13, 1.2);
      return {
        z0: acerca ? lejos : cerca, z1: acerca ? cerca : lejos,
        x0: azar(-1, 1), y0: azar(-0.6, 0.6), x1: azar(-1, 1), y1: azar(-0.6, 0.6),
        trans: p.transicion === 'azar' ? tipos[Math.floor(Math.random() * 3)] : p.transicion,
      };
    });
  }

  function dibujarFoto(g, W, H, d, s, prog, { movimiento, alfa = 1, dx = 0, zoom = 1 }) {
    if (!d) return;
    const { img, fondo } = d;
    const iw = img.width, ih = img.height;
    const cubre = Math.abs(Math.log((iw / ih) / (W / H))) < 0.3;
    const q = suave(prog);
    const kb = movimiento ? s.z0 + (s.z1 - s.z0) * q : 1;
    g.save();
    g.globalAlpha = alfa;
    g.translate(dx, 0);
    if (!cubre) {
      // fondo: la misma foto muy difuminada, para no dejar bandas negras
      const k = Math.max(W / fondo.width, H / fondo.height) * 1.15;
      g.imageSmoothingQuality = 'high';
      g.drawImage(fondo, (W - fondo.width * k) / 2, (H - fondo.height * k) / 2, fondo.width * k, fondo.height * k);
      g.fillStyle = 'rgba(20,12,6,.28)'; g.fillRect(0, 0, W, H);
    }
    const base = cubre ? Math.max(W / iw, H / ih) : Math.min(W / iw, H / ih) * 0.92;
    const escala = base * kb * zoom;
    const dw = iw * escala, dh = ih * escala;
    const holgX = cubre ? Math.max(0, (dw - W) / 2) : (dw - iw * base) / 2;
    const holgY = cubre ? Math.max(0, (dh - H) / 2) : (dh - ih * base) / 2;
    const fx = movimiento ? s.x0 + (s.x1 - s.x0) * q : 0, fy = movimiento ? s.y0 + (s.y1 - s.y0) * q : 0;
    const x = W / 2 - dw / 2 + fx * holgX, y = H / 2 - dh / 2 + fy * holgY;
    if (!cubre) { g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = Math.round(W / 40); g.shadowOffsetY = Math.round(W / 160); }
    g.drawImage(img, x, y, dw, dh);
    g.restore();
  }

  function dibujarTitulo(g, W, H, album, alfa) {
    g.save();
    g.globalAlpha = alfa;
    const gr = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, Math.max(W, H) * 0.75);
    gr.addColorStop(0, '#6b4f3a'); gr.addColorStop(0.6, '#3a2a20'); gr.addColorStop(1, '#1d1510');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const t = Math.min(W, H);
    g.fillStyle = '#fff6ea'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let tam = t * 0.13;
    g.font = `600 ${tam}px "Dancing Script", Georgia, serif`;
    while (g.measureText(album.nombre).width > W * 0.86 && tam > 12) { tam *= 0.92; g.font = `600 ${tam}px "Dancing Script", Georgia, serif`; }
    g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = t * 0.02;
    g.fillText(album.nombre, W / 2, H / 2 - t * 0.02);
    if (album.fechas) {
      g.font = `400 ${t * 0.04}px Nunito, system-ui, sans-serif`;
      g.fillStyle = 'rgba(255,246,234,.8)';
      g.fillText(album.fechas, W / 2, H / 2 + tam * 0.75);
    }
    g.restore();
  }

  // ---------- Reproducir (y grabar) ----------
  async function empezar(album, p, { grabar = false, ac, alTerminar } = {}) {
    aviso('Preparando la presentación…', 2500);
    let fotos;
    try { fotos = album.fotos ? [...album.fotos] : await fotosDelAlbum(album); } catch { aviso('No se pudieron cargar las fotos'); return; }
    if (!fotos.length) { aviso('El álbum no tiene fotos'); return; }
    if (p.orden === 'azar') mezclar(fotos);
    try { const f = new FontFace('Dancing Script', 'url(js/vendor/fuentes/dancing-script-latin-600-normal.woff2)', { weight: '600' }); await f.load(); document.fonts.add(f); } catch {}
    const n = fotos.length, D = p.segundos, T = p.transicion === 'ninguna' ? 0 : T_TRANS;
    const pasos = plan(n, p);
    const carga = cargador(fotos);
    for (let i = 0; i < 3; i++) carga.pedir(i);
    const datos = new Map(); // i -> {img, fondo} ya listas
    const asegurar = (i) => { const pr = carga.pedir(i); pr?.then((d) => { if (d) datos.set(i, d); }); };

    const velo = document.createElement('div');
    velo.className = 'presentacion';
    velo.innerHTML = `<canvas></canvas>
      <div class="pr-arriba"><b>${esc(album.nombre)}</b><span id="pr-info"></span>
        ${grabar ? '' : '<button class="btn icono" id="pr-pausa" aria-label="Pausa">⏸</button>'}
        ${!grabar && document.fullscreenEnabled ? '<button class="btn icono" id="pr-pantalla" aria-label="Pantalla completa">⛶</button>' : ''}
        <button class="btn icono" id="pr-cerrar" aria-label="Cerrar">${I.cerrar}</button></div>
      ${grabar ? '<div class="pr-grabando"><b>● Grabando el vídeo</b><span id="pr-prog"></span><small>No cierres la app ni apagues la pantalla</small></div>' : ''}`;
    document.body.appendChild(velo);
    const lienzo = velo.querySelector('canvas');
    const g = lienzo.getContext('2d');
    let W, H;
    const medir = () => {
      if (grabar) { W = 1280; H = 720; } else {
        const r = Math.min(2, devicePixelRatio || 1);
        W = Math.round(velo.clientWidth * r); H = Math.round(velo.clientHeight * r);
      }
      lienzo.width = W; lienzo.height = H;
    };
    medir();
    addEventListener('resize', medir);
    mantenerDespierto(true);

    // música
    const conMusica = p.musica !== 'ninguna' && !(p.musica === 'propia' && !cancionPropia);
    let destino = null;
    if (grabar) destino = ac.createMediaStreamDestination();
    const musica = conMusica ? crearMusica(p.musica === 'propia' ? 'ninguna' : p.musica, { ac, salidas: grabar ? [destino, ac.destination] : [ac.destination], cancion: p.musica === 'propia' ? cancionPropia : null }) : null;

    // grabadora
    let grabadora = null, trozos = [], formato = null;
    if (grabar) {
      const { formatoVideo } = await import('./video.js?v=35');
      formato = formatoVideo();
      const flujo = lienzo.captureStream(30);
      if (musica) destino.stream.getAudioTracks().forEach((t) => flujo.addTrack(t));
      grabadora = new MediaRecorder(flujo, { mimeType: formato.tipo, videoBitsPerSecond: 6_000_000 });
      grabadora.ondataavailable = (e) => { if (e.data.size) trozos.push(e.data); };
    }

    // espera a las primeras fotos y a la canción
    await Promise.all([carga.pedir(0), carga.pedir(1)].filter(Boolean)).then((ds) => ds.forEach((d, i) => d && datos.set(i, d)));
    await musica?.listo;

    const total = T_TITULO + n * D + 1.5;
    let t = 0, ultimo = performance.now(), pausado = false, vivo = true, ocultarT = null;
    const reloj = { saltar: null };
    musica?.empezar();
    grabadora?.start(1000);

    const info = velo.querySelector('#pr-info');
    const fin = () => {
      if (!vivo) return;
      vivo = false;
      removeEventListener('resize', medir);
      document.removeEventListener('keydown', tecla);
      mantenerDespierto(false);
      musica?.parar(grabar ? 0.1 : 0.8);
      if (grabadora && grabadora.state !== 'inactive') grabadora.stop();
      if (!grabar) {
        velo.remove();
        if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
        setTimeout(() => ac?.close?.().catch?.(() => {}), 1000);
        alTerminar?.();
      }
      for (let i = 0; i < n; i++) carga.soltar(i);
    };
    const mostrarBarra = () => { velo.classList.remove('limpio'); clearTimeout(ocultarT); ocultarT = setTimeout(() => velo.classList.add('limpio'), 2600); };
    const ir = (d) => { const k = Math.max(0, Math.min(n - 1, Math.floor(Math.max(0, t - T_TITULO) / D) + d)); t = T_TITULO + k * D + T; };
    const tecla = (e) => {
      if (e.key === 'Escape') fin();
      if (grabar) return;
      if (e.key === ' ') { e.preventDefault(); pausar(); }
      if (e.key === 'ArrowRight') ir(1);
      if (e.key === 'ArrowLeft') ir(-1);
    };
    const pausar = () => {
      pausado = !pausado;
      velo.querySelector('#pr-pausa').textContent = pausado ? '▶' : '⏸';
      if (musica?.ac) pausado ? musica.ac.suspend() : musica.ac.resume();
      mostrarBarra();
    };
    document.addEventListener('keydown', tecla);
    velo.querySelector('#pr-cerrar').onclick = () => { reloj.cancelado = true; fin(); if (grabar) velo.remove(); };
    if (!grabar) {
      velo.querySelector('#pr-pausa').onclick = pausar;
      velo.querySelector('#pr-pantalla')?.addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : velo.requestFullscreen()).catch?.(() => {}));
      lienzo.addEventListener('click', (e) => {
        const x = e.clientX / velo.clientWidth;
        if (x < 0.25) ir(-1); else if (x > 0.75) ir(1); else mostrarBarra();
      });
      let x0 = null;
      lienzo.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
      lienzo.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) ir(dx < 0 ? 1 : -1); }, { passive: true });
      mostrarBarra();
    }

    const cuadro = (ahora) => {
      if (!vivo) return;
      const dt = Math.min(0.1, (ahora - ultimo) / 1000); ultimo = ahora;
      if (!pausado) t += dt;
      g.fillStyle = '#1a1411'; g.fillRect(0, 0, W, H);
      const tf = t - T_TITULO;
      if (tf < T) dibujarTitulo(g, W, H, album, 1);
      if (tf >= 0) {
        const k = Math.min(n - 1, Math.floor(tf / D)), local = tf - k * D;
        for (let i = k - 1; i <= k + 3; i++) asegurar(i);
        if (k > 2) carga.soltar(k - 3);
        const prog = (i) => (tf - i * D) / (D + T);
        const s = pasos[k];
        const q = T ? suave(local / T) : 1;
        // la anterior (o la portada) sigue debajo mientras entra la nueva
        if (q < 1 && k > 0) {
          const ant = { movimiento: p.movimiento };
          if (s.trans === 'deslizar') ant.dx = -q * W * 0.35;
          dibujarFoto(g, W, H, datos.get(k - 1), pasos[k - 1], prog(k - 1), ant);
        }
        const opc = { movimiento: p.movimiento };
        if (s.trans === 'fundido') opc.alfa = q;
        if (s.trans === 'deslizar') opc.dx = (1 - q) * W;
        if (s.trans === 'acercar') { opc.alfa = q; opc.zoom = 1 + (1 - q) * 0.18; }
        if (!datos.get(k) && k > 0) dibujarFoto(g, W, H, datos.get(k - 1), pasos[k - 1], prog(k - 1), { movimiento: p.movimiento });
        dibujarFoto(g, W, H, datos.get(k), s, prog(k), opc);
        if (info) info.textContent = `${k + 1} / ${n}`;
      }
      // viñeta cálida y fundido al final
      const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(25,12,0,.35)');
      g.fillStyle = v; g.fillRect(0, 0, W, H);
      const resto = total - t;
      if (resto < 1.5) { g.fillStyle = `rgba(0,0,0,${Math.min(1, 1 - resto / 1.5)})`; g.fillRect(0, 0, W, H); }
      if (grabar) { const pr = velo.querySelector('#pr-prog'); if (pr) pr.textContent = `${Math.round((t / total) * 100)}%`; }
      if (t >= total) { terminar(); return; }
      requestAnimationFrame(cuadro);
    };
    requestAnimationFrame(cuadro);

    async function terminar() {
      if (!grabar) { fin(); return; }
      const parado = new Promise((ok) => (grabadora.onstop = ok));
      fin();
      await parado;
      if (reloj.cancelado) return;
      const blob = new Blob(trozos, { type: formato.tipo.split(';')[0] });
      const nombre = `${album.nombre.replace(/[\\/:*?"<>|]+/g, '').slice(0, 60) || 'presentacion'}.${formato.ext}`;
      const archivo = new File([blob], nombre, { type: blob.type });
      const url = URL.createObjectURL(blob);
      const compartible = navigator.canShare?.({ files: [archivo] });
      velo.innerHTML = `<div class="pr-listo"><h2>¡Vídeo listo!</h2>
        <video src="${url}" controls playsinline></video>
        <p><b>${esc(nombre)}</b> · ${(blob.size / 1048576).toFixed(1)} MB</p>
        <div class="acciones"><button class="btn" id="pr-cerrar2">Cerrar</button>
          <a class="btn ${compartible ? '' : 'primario'}" id="pr-guardar" href="${url}">${I.bajar} Guardar</a>
          ${compartible ? '<button class="btn primario" id="pr-compartir">💬 Compartir</button>' : ''}</div></div>`;
      velo.querySelector('#pr-guardar').download = nombre;
      velo.querySelector('#pr-cerrar2').onclick = () => { velo.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
      if (compartible) velo.querySelector('#pr-compartir').onclick = () => navigator.share({ files: [archivo], title: album.nombre }).catch(() => {});
      if (ac && ac.state !== 'closed') ac.close?.().catch?.(() => {});
    }
  }

  // ---------- Compartir por enlace ----------
  // No se copian fotos: el enlace guarda unos permisos de lectura de larga duración de las
  // copias que ya están en la app, más los ajustes elegidos. Así no ocupa espacio.
  const leerComp = () => { try { return JSON.parse(localStorage.getItem(COMPARTIDAS) || '{}'); } catch { return {}; } };
  const guardarComp = (x) => { try { localStorage.setItem(COMPARTIDAS, JSON.stringify(x)); } catch {} };
  const enlace = (token) => new URL(`ver.html#${token}`, location.href.split('#')[0]).href;

  async function compartir(album, p) {
    // una selección de fotos siempre crea un enlace nuevo; el álbum entero recuerda el suyo
    const todas = leerComp();
    const ya = album.seleccion ? null : todas[album.id];
    const nota = p.musica === 'propia' ? '<p class="nota">Tu canción no se puede mandar por enlace: sonará «Pop para bailar». Si prefieres otra, elígela en la presentación y actualiza.</p>' : '';
    const r = await ventana({
      titulo: 'Compartir la presentación',
      html: ya
        ? `<p>Esta presentación ya está compartida. Puedes volver a mandar el enlace o actualizarla (con las fotos nuevas o la música y transiciones que tengas elegidas ahora).</p>
           <input class="campo" readonly value="${esc(enlace(ya.token))}" onclick="this.select()">
           <ul class="lista-sel">
             <li class="clic" data-op="enviar"><span><b>Mandar el enlace</b><br><small>Por WhatsApp o como quieras.</small></span></li>
             <li class="clic" data-op="subir"><span><b>Actualizar</b><br><small>El enlace sigue siendo el mismo.</small></span></li>
             <li class="clic" data-op="quitar"><span><b style="color:var(--peligro)">Dejar de compartir</b><br><small>El enlace deja de funcionar para todos.</small></span></li>
           </ul>${nota}`
        : `<p>Se crea un enlace para que <b>cualquiera que lo reciba</b> vea la presentación de «${esc(album.nombre)}»${album.seleccion ? ` (solo las ${album.fotos.length} fotos elegidas)` : ''} en el móvil, el ordenador o la tele, con la música y las transiciones que has elegido. Sin cuenta ni contraseña.</p>
           <p>Solo se ven ${album.seleccion ? 'esas fotos' : 'las fotos de este álbum'}. El enlace es secreto y lo puedes anular cuando quieras. No ocupa espacio extra.</p>${nota}`,
      acciones: ya ? [{ texto: 'Cerrar', valor: null }] : [{ texto: 'Cancelar', valor: null }, { texto: 'Crear el enlace', clase: 'primario', valor: 'subir' }],
      alAbrir: (v, cerrar) => v.querySelectorAll('[data-op]').forEach((li) => (li.onclick = () => cerrar(li.dataset.op))),
    });
    if (r === 'enviar') return mandarEnlace(album, ya.token);
    if (r === 'quitar') {
      if (confirmar && !(await confirmar('¿Dejar de compartir?', 'Quien tenga el enlace ya no podrá ver la presentación.', 'Dejar de compartir'))) return;
      try {
        const { error } = await sb.storage.from(CUBO_COMPARTIDOS).remove([`${ya.token}/libro.json`]);
        if (error) throw error;
        delete todas[album.id]; guardarComp(todas); aviso('Enlace anulado');
      } catch (e) { console.error(e); aviso('No se pudo anular. Comprueba la conexión.', 5000); }
      return;
    }
    if (r === 'subir') {
      const token = await subir(album, p, ya?.token);
      if (token) mandarEnlace(album, token);
    }
  }

  async function subir(album, p, token) {
    token = token || (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, '').slice(0, 40);
    aviso('Preparando el enlace…', 3000);
    try {
      const fotos = album.fotos || await fotosDelAlbum(album);
      if (!fotos.length) { aviso('El álbum no tiene fotos'); return null; }
      const rutas = fotos.map((f) => f.ruta_media || f.ruta_mini);
      const urls = new Map();
      for (let i = 0; i < rutas.length; i += 200) {
        const { data, error } = await sb.storage.from(bucket).createSignedUrls(rutas.slice(i, i + 200), DIEZ_AÑOS);
        if (error) throw error;
        data.forEach((d) => d.signedUrl && urls.set(d.path, d.signedUrl));
      }
      const datos = {
        tipo: 'presentacion', titulo: album.nombre, fechas: album.fechas || '', version: Date.now(), creado: new Date().toISOString(),
        musica: p.musica === 'propia' ? 'pop' : p.musica, transicion: p.transicion, movimiento: p.movimiento, segundos: p.segundos, orden: p.orden,
        fotos: rutas.map((r) => urls.get(r)).filter(Boolean),
      };
      const blob = new Blob([JSON.stringify(datos)], { type: 'application/json' });
      const { error } = await sb.storage.from(CUBO_COMPARTIDOS).upload(`${token}/libro.json`, blob, { contentType: 'application/json', cacheControl: '60', upsert: true });
      if (error) {
        if (/bucket not found|not found/i.test(error.message || '') || error.statusCode === '404') {
          await ventana({ titulo: 'Falta un paso en Supabase', html: '<p>Para poder compartir hay que pegar una vez el archivo <b>pegar_compartir_en_supabase.sql</b> en el SQL Editor de Supabase. Cuando esté, vuelve a pulsar Compartir.</p>' });
          return null;
        }
        throw error;
      }
      if (!album.seleccion) { const todas = leerComp(); todas[album.id] = { token, fecha: new Date().toISOString() }; guardarComp(todas); }
      return token;
    } catch (e) {
      console.error(e);
      aviso('No se pudo compartir. Comprueba la conexión y vuelve a intentarlo.', 5000);
      return null;
    }
  }

  async function mandarEnlace(album, token) {
    const url = enlace(token);
    const texto = `🎬 ${album.nombre}`;
    await ventana({
      titulo: '¡Listo para compartir!',
      html: `<p>Cualquiera con este enlace puede ver la presentación:</p>
        <input class="campo" id="enlace-pres" readonly value="${esc(url)}">
        <div class="fila-botones" style="margin-top:12px">
          <a class="btn primario" href="https://wa.me/?text=${encodeURIComponent(`${texto}\n${url}`)}" target="_blank" rel="noopener">💬 WhatsApp</a>
          ${navigator.share ? '<button class="btn" id="por-otros">Otras apps…</button>' : ''}
          <button class="btn" id="copiar-enlace">Copiar enlace</button>
          <a class="btn" href="${esc(url)}" target="_blank" rel="noopener">Verlo</a>
        </div>`,
      acciones: [{ texto: 'Cerrar', valor: null }],
      alAbrir: (v) => {
        v.querySelector('#enlace-pres').onclick = (e) => e.target.select();
        v.querySelector('#copiar-enlace').onclick = async () => {
          try { await navigator.clipboard.writeText(url); aviso('Enlace copiado'); } catch { v.querySelector('#enlace-pres').select(); document.execCommand?.('copy'); aviso('Enlace copiado'); }
        };
        v.querySelector('#por-otros')?.addEventListener('click', () => navigator.share({ title: album.nombre, text: texto, url }).catch(() => {}));
      },
    });
  }

  return { abrir, empezar };
}
