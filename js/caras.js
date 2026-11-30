// Caras: detección y reconocimiento en el propio navegador (face-api + modelos en js/vendor/modelos).
// Ninguna foto sale hacia servicios externos: solo se guardan en Supabase la "huella" de cada cara
// (128 números) y un recorte pequeño para mostrarla.

const MODELOS = 'js/vendor/modelos';
const UMBRAL_GRUPO = 0.45;      // distancia máxima para agrupar caras sin nombre
const UMBRAL_SUGERENCIA = 0.5;  // distancia máxima para proponer "¿Es X?"
const UMBRAL_AUTO = 0.42;       // más cerca que esto: se etiqueta sola…
const MARGEN_AUTO = 0.06;       // …si la segunda persona más parecida queda claramente más lejos
const LADO_MIN_CARA = 36;       // px en la copia de 1600: más pequeñas se ignoran
const MAX_MUESTRA = 250;        // caras confirmadas por persona que se usan para comparar

let faceapi = null;
async function cargarModelos(alAvisar) {
  if (faceapi) return faceapi;
  alAvisar?.('Cargando el reconocimiento de caras (solo la primera vez)…');
  const m = await import('./vendor/face-api.esm.js');
  await m.nets.ssdMobilenetv1.loadFromUri(MODELOS);
  await m.nets.faceLandmark68Net.loadFromUri(MODELOS);
  await m.nets.faceRecognitionNet.loadFromUri(MODELOS);
  faceapi = m;
  return m;
}

// Huella <-> texto (Float32 en base64: 128 números = 684 caracteres)
const aTexto = (f32) => btoa(String.fromCharCode(...new Uint8Array(new Float32Array(f32).buffer)));
const deTexto = (t) => new Float32Array(Uint8Array.from(atob(t), (c) => c.charCodeAt(0)).buffer);
function distancia(a, b) {
  let s = 0;
  for (let i = 0; i < 128; i++) { const d = a[i] - b[i]; s += d * d; }
  return Math.sqrt(s);
}

// Persona más parecida a una huella. muestras: Map persona_id -> [huellas]
// Devuelve { pid, dist, auto } o null. "auto" = tan clara que se etiqueta sin preguntar.
function reconocer(d, muestras, noEs = []) {
  const porPersona = [];
  for (const [pid, ds] of muestras) {
    if (noEs?.includes(pid) || !ds.length) continue;
    let min = Infinity;
    for (const x of ds) { const v = distancia(d, x); if (v < min) min = v; }
    porPersona.push([pid, min]);
  }
  porPersona.sort((a, b) => a[1] - b[1]);
  const [pri, seg] = porPersona;
  if (!pri || pri[1] >= UMBRAL_SUGERENCIA) return null;
  const auto = pri[1] < UMBRAL_AUTO && (!seg || seg[1] - pri[1] >= MARGEN_AUTO);
  return { pid: pri[0], dist: pri[1], auto };
}

// ¿Dos recuadros son la misma cara? (se solapan mucho o el centro de uno cae dentro del otro)
function mismaCara(a, b) {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const inter = ix * iy, union = a.w * a.h + b.w * b.h - inter;
  if (union > 0 && inter / union > 0.3) return true;
  const [p, g] = a.w * a.h < b.w * b.h ? [a, b] : [b, a];
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  return cx > g.x && cx < g.x + g.w && cy > g.y && cy < g.y + g.h;
}
// De una lista de caras (ordenadas de más antigua a más nueva), las que sobran por estar repetidas
function repetidas(lista) {
  const valor = (c) => (c.persona_id && c.confirmada ? 3 : c.persona_id ? 2 : c.descartada ? 0 : 1);
  const porFoto = new Map();
  for (const c of lista) { if (!porFoto.has(c.foto_id)) porFoto.set(c.foto_id, []); porFoto.get(c.foto_id).push(c); }
  const sobran = [];
  for (const cs of porFoto.values()) {
    const quedan = [];
    for (const c of [...cs].sort((a, b) => valor(b) - valor(a))) {
      if (quedan.some((q) => mismaCara(q, c))) sobran.push(c);
      else quedan.push(c);
    }
  }
  return sobran;
}

function anadirMuestra(muestras, pid, d) {
  if (!muestras.has(pid)) muestras.set(pid, []);
  const arr = muestras.get(pid);
  if (arr.length < MAX_MUESTRA) arr.push(d);
  else arr[Math.floor(Math.random() * MAX_MUESTRA)] = d;
}

export function crearCaras(ctx) {
  const { sb, $, esc, plural, I, aviso, ventana, confirmar, pedirTexto, urlsFirmadas, BUCKET, app, mantenerDespierto } = ctx;

  // ---------- Análisis de fotos ----------
  const analisis = { activo: false, parar: false, hechas: 0, total: 0, caras: 0, reconocidas: 0, dudosas: 0, fallos: 0, antes: '', titulo: '' };

  function pintarAnalisis(fin = false) {
    const el = $('#subidas');
    el.hidden = false;
    if (fin) {
      el.innerHTML = `<b>${analisis.parar ? 'Búsqueda de caras detenida' : analisis.titulo || (analisis.antes ? 'Subida y caras terminadas' : 'Búsqueda de caras terminada')}</b>
        ${analisis.antes ? `<small>${analisis.antes}</small>` : ''}
        <small>${analisis.total ? `${plural(analisis.hechas, 'foto revisada', 'fotos revisadas')} · ${plural(analisis.caras, 'cara encontrada', 'caras encontradas')}` : ''}${analisis.reconocidas ? ` · <b>${plural(analisis.reconocidas, 'reconocida sola', 'reconocidas solas')}</b>` : ''}${analisis.dudosas ? ` · ${plural(analisis.dudosas, 'dudosa', 'dudosas')} para revisar` : ''}${analisis.fallos ? ` · ${analisis.fallos} con error` : ''}</small>
        ${analisis.caras > analisis.reconocidas || analisis.dudosas ? '<div class="fila"><a class="btn" href="#/caras" onclick="this.closest(\'.subidas\').hidden=true">Revisar caras</a></div>' : ''}
        <div class="fila"><button class="btn primario" id="cerrar-analisis">Vale</button></div>`;
      $('#cerrar-analisis').onclick = () => { el.hidden = true; };
      return;
    }
    const pct = analisis.total ? Math.round((analisis.hechas / analisis.total) * 100) : 0;
    el.innerHTML = `${analisis.antes ? `<small>${analisis.antes}</small>` : ''}<b>Buscando caras: ${analisis.hechas.toLocaleString('es-ES')} de ${analisis.total.toLocaleString('es-ES')}</b>
      <small>${plural(analisis.caras, 'cara encontrada', 'caras encontradas')}${analisis.reconocidas ? ` · ${plural(analisis.reconocidas, 'reconocida', 'reconocidas')}` : ''}</small>
      <div class="progreso"><div style="width:${pct}%"></div></div>
      <div class="fila"><small style="flex:1;margin:0">Deja la app abierta</small><button class="btn" id="parar-analisis">Parar</button></div>`;
    $('#parar-analisis').onclick = () => { analisis.parar = true; $('#parar-analisis').disabled = true; };
  }

  async function cargarImagen(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('no se pudo descargar');
    return createImageBitmap(await r.blob());
  }

  function recortar(bmp, box) {
    const m = Math.max(box.width, box.height) * 0.25;
    const lado = Math.max(box.width, box.height) + m * 2;
    const sx = Math.max(0, box.x + box.width / 2 - lado / 2), sy = Math.max(0, box.y + box.height / 2 - lado / 2);
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(bmp, sx, sy, Math.min(lado, bmp.width - sx), Math.min(lado, bmp.height - sy), 0, 0, 128, 128);
    return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.82));
  }

  async function analizarFoto(api, foto, m) {
    let reconocidas = 0;
    const urls = await urlsFirmadas([foto.ruta_media]);
    const bmp = await cargarImagen(urls[foto.ruta_media]);
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    c.getContext('2d').drawImage(bmp, 0, 0);
    const res = await api.detectAllFaces(c, new api.SsdMobilenetv1Options({ minConfidence: 0.55 }))
      .withFaceLandmarks().withFaceDescriptors();
    const filas = [];
    // caras que ya tiene la foto (p. ej. marcadas a mano): no se repiten
    const { data: yaHay } = await sb.from('caras').select('x, y, w, h').eq('foto_id', foto.id);
    for (const r of res) {
      const b = r.detection.box;
      if (Math.min(b.width, b.height) < LADO_MIN_CARA) continue;
      const rel = { x: b.x / bmp.width, y: b.y / bmp.height, w: b.width / bmp.width, h: b.height / bmp.height };
      if ((yaHay || []).some((c) => mismaCara(c, rel))) continue;
      const id = crypto.randomUUID();
      const ruta = `caras/${id}.jpg`;
      const mini = await recortar(bmp, b);
      const { error } = await sb.storage.from(BUCKET).upload(ruta, mini, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: true });
      if (error) throw error;
      const fila = {
        id, foto_id: foto.id, ruta_mini: ruta, descriptor: aTexto(r.descriptor),
        x: b.x / bmp.width, y: b.y / bmp.height, w: b.width / bmp.width, h: b.height / bmp.height,
        // todas las filas con las mismas columnas: si no, Supabase pone null en las que faltan
        persona_id: null, confirmada: false,
      };
      // Si se parece mucho a alguien ya conocido, se etiqueta sola
      const rec = m && reconocer(r.descriptor, m.huellas);
      if (rec?.auto && !filas.some((f) => f.persona_id === rec.pid)) {
        Object.assign(fila, { persona_id: rec.pid, confirmada: true });
        fila._d = r.descriptor;
        reconocidas++;
      }
      filas.push(fila);
    }
    bmp.close?.();
    c.width = 0;
    if (filas.length) {
      const nuevas = filas.map(({ _d, ...f }) => f);
      const { error } = await sb.from('caras').insert(nuevas);
      if (error) {
        await sb.storage.from(BUCKET).remove(filas.map((f) => f.ruta_mini));
        throw error;
      }
    }
    const { error } = await sb.from('fotos').update({ caras_analizadas: true }).eq('id', foto.id);
    if (error) throw error;
    for (const f of filas) if (f._d) anadirMuestra(m.huellas, f.persona_id, f._d);
    return { caras: filas.length, reconocidas };
  }

  // Evita analizar dos veces la misma foto (visor y búsqueda en segundo plano a la vez)
  const enCurso = new Map(), yaHechas = new Set();
  function analizarUna(api, foto, m) {
    if (yaHechas.has(foto.id)) return Promise.resolve({ caras: 0, reconocidas: 0 });
    if (!enCurso.has(foto.id)) {
      enCurso.set(foto.id, analizarFoto(api, foto, m)
        .then((r) => { yaHechas.add(foto.id); return r; })
        .finally(() => enCurso.delete(foto.id)));
    }
    return enCurso.get(foto.id);
  }

  async function analizarPendientes(total, antes = '', { albumId, despues, titulo = '' } = {}) {
    if (analisis.activo) return;
    if (total == null) {
      const { count } = await sb.from('fotos').select('id', { count: 'exact', head: true }).eq('caras_analizadas', false);
      total = count || 0;
      if (!total) return;
    }
    Object.assign(analisis, { activo: true, parar: false, hechas: 0, total, caras: 0, reconocidas: 0, dudosas: 0, fallos: 0, antes, titulo });
    mantenerDespierto(true);
    pintarAnalisis();
    try {
      const api = await cargarModelos((t) => aviso(t, 8000));
      const m = await cargarMuestras();
      const fallidas = new Set();
      while (!analisis.parar) {
        if (!total) break;
        let q = sb.from('fotos').select('id, ruta_media').eq('caras_analizadas', false).order('created_at').limit(40);
        if (albumId) q = q.eq('album_id', albumId);
        if (fallidas.size) q = q.not('id', 'in', `(${[...fallidas].join(',')})`);
        const { data, error } = await q;
        if (error || !data.length) break;
        for (const f of data) {
          if (analisis.parar) break;
          try { const r = await analizarUna(api, f, m); analisis.caras += r.caras; analisis.reconocidas += r.reconocidas; }
          catch { analisis.fallos++; fallidas.add(f.id); }
          analisis.hechas++;
          pintarAnalisis();
        }
      }
    } catch (e) {
      aviso('No se pudo cargar el reconocimiento de caras en este dispositivo');
    }
    if (despues && !analisis.parar) {
      try { await despues(); } catch { analisis.fallos++; }
    }
    analisis.activo = false;
    muestras = null;
    mantenerDespierto(false);
    pintarAnalisis(true);
    if (location.hash.startsWith('#/caras')) pintarCaras();
  }

  async function borrarRepetidas(lista) {
    const sobran = repetidas(lista);
    if (!sobran.length) return new Set();
    const ids = sobran.map((c) => c.id);
    for (let i = 0; i < ids.length; i += 200) {
      const { error } = await sb.from('caras').delete().in('id', ids.slice(i, i + 200));
      if (error) throw error;
    }
    const rutas = sobran.map((c) => c.ruta_mini).filter(Boolean);
    for (let i = 0; i < rutas.length; i += 200) await sb.storage.from(BUCKET).remove(rutas.slice(i, i + 200));
    muestras = null;
    return new Set(ids);
  }

  // Revisa un álbum entero: busca caras en las fotos que falten y etiqueta solas las que reconoce
  async function buscarEnAlbum(albumId, nombre) {
    if (analisis.activo) return aviso('Ya estoy buscando caras. Espera a que termine.');
    const { count } = await sb.from('fotos').select('id', { count: 'exact', head: true }).eq('album_id', albumId).eq('caras_analizadas', false);
    await analizarPendientes(count || 0, '', { albumId, titulo: `Caras de «${nombre}» revisadas`, despues: () => etiquetarAlbum(albumId) });
  }

  async function etiquetarAlbum(albumId) {
    const ids = [];
    for (let desde = 0; ; desde += 1000) {
      const { data, error } = await sb.from('fotos').select('id').eq('album_id', albumId).range(desde, desde + 999);
      if (error) throw error;
      ids.push(...data.map((f) => f.id));
      if (data.length < 1000) break;
    }
    const lista = [];
    for (let i = 0; i < ids.length; i += 150) {
      const { data, error } = await sb.from('caras').select('id, foto_id, persona_id, confirmada, descartada, no_es, descriptor, ruta_mini, x, y, w, h').in('foto_id', ids.slice(i, i + 150)).order('created_at');
      if (error) throw error;
      lista.push(...data);
    }
    const fuera = await borrarRepetidas(lista);
    for (let i = lista.length - 1; i >= 0; i--) if (fuera.has(lista[i].id)) lista.splice(i, 1);
    muestras = null;
    const m = await cargarMuestras();
    const ocupadas = new Set(lista.filter((c) => c.persona_id && c.confirmada).map((c) => `${c.foto_id}|${c.persona_id}`));
    const porPersona = new Map();
    for (const c of lista) {
      if (c.persona_id || c.descartada) continue;
      const r = reconocer(deTexto(c.descriptor), m.huellas, c.no_es);
      if (!r) continue;
      const k = `${c.foto_id}|${r.pid}`;
      if (r.auto && !ocupadas.has(k)) {
        ocupadas.add(k);
        if (!porPersona.has(r.pid)) porPersona.set(r.pid, []);
        porPersona.get(r.pid).push(c.id);
      } else analisis.dudosas++;
    }
    for (const [pid, cids] of porPersona) { await asignar(cids, pid); analisis.reconocidas += cids.length; }
    if (!analisis.reconocidas && !analisis.dudosas) analisis.titulo += ': no he reconocido a nadie más';
  }

  // ---------- Datos ----------
  async function todasLasCaras() {
    const todas = [];
    for (let desde = 0; ; desde += 1000) {
      const { data, error } = await sb.from('caras')
        .select('id, foto_id, persona_id, descriptor, ruta_mini, confirmada, descartada, no_es, x, y, w, h')
        .order('created_at').range(desde, desde + 999);
      if (error) throw error;
      data.forEach((c) => { c.d = deTexto(c.descriptor); delete c.descriptor; });
      todas.push(...data);
      if (data.length < 1000) break;
    }
    return todas;
  }

  // Agrupa caras sin nombre que se parecen entre sí (por centroide)
  function agrupar(caras) {
    const grupos = [];
    for (const c of caras) {
      let mejor = null, dmin = UMBRAL_GRUPO;
      for (const g of grupos) {
        const d = distancia(c.d, g.centro);
        if (d < dmin) { dmin = d; mejor = g; }
      }
      if (mejor) {
        const n = mejor.caras.push(c);
        for (let i = 0; i < 128; i++) mejor.centro[i] += (c.d[i] - mejor.centro[i]) / n;
      } else grupos.push({ caras: [c], centro: Float32Array.from(c.d) });
    }
    return grupos.sort((a, b) => b.caras.length - a.caras.length);
  }

  // Para cada cara sin nombre, la persona más parecida (si se parece lo bastante)
  function sugerir(sinNombre, confirmadas, personas) {
    const muestras = new Map();
    for (const c of confirmadas) {
      if (!muestras.has(c.persona_id)) muestras.set(c.persona_id, []);
      const arr = muestras.get(c.persona_id);
      if (arr.length < MAX_MUESTRA) arr.push(c.d);
      else arr[Math.floor(Math.random() * MAX_MUESTRA)] = c.d;
    }
    const porPersona = new Map(personas.map((p) => [p.id, []]));
    const auto = new Map(); // persona_id -> [ids de caras que se etiquetan solas]
    for (const c of sinNombre) {
      const r = reconocer(c.d, muestras, c.no_es);
      if (!r || !porPersona.has(r.pid)) continue;
      if (r.auto) { if (!auto.has(r.pid)) auto.set(r.pid, []); auto.get(r.pid).push(c.id); }
      else porPersona.get(r.pid).push({ ...c, dist: r.dist });
    }
    for (const arr of porPersona.values()) arr.sort((a, b) => a.dist - b.dist);
    return { porPersona, auto };
  }

  async function asignar(ids, personaId) {
    muestras = null;
    for (let i = 0; i < ids.length; i += 200) {
      const { error } = await sb.from('caras').update({ persona_id: personaId, confirmada: true, descartada: false }).in('id', ids.slice(i, i + 200));
      if (error) throw error;
    }
  }

  async function elegirPersona(titulo, personas) {
    return ventana({
      titulo,
      html: `<label class="nota" for="np">Nombre nuevo</label>
        <input id="np" class="campo" maxlength="100" placeholder="Por ejemplo: Pablo">
        ${personas.length ? `<p class="nota">o elige una persona que ya existe:</p><ul class="lista-sel">${personas.map((p) => `<li class="clic" data-id="${p.id}"><span>${esc(p.nombre)}</span><small>${p.num_fotos}</small></li>`).join('')}</ul>` : ''}`,
      acciones: [{ texto: 'Cancelar', valor: null }, { texto: 'Guardar', clase: 'primario', valor: (v) => ({ nuevo: v.querySelector('#np').value.trim() }) }],
      alAbrir: (v, cerrar) => {
        v.querySelectorAll('li[data-id]').forEach((li) => (li.onclick = () => cerrar({ id: li.dataset.id })));
        v.querySelector('#np').addEventListener('keydown', (e) => { if (e.key === 'Enter') cerrar({ nuevo: e.target.value.trim() }); });
      },
    }).then(async (r) => {
      if (!r) return null;
      if (r.id) return r.id;
      if (!r.nuevo) return null;
      const igual = personas.find((p) => p.nombre.toLowerCase() === r.nuevo.toLowerCase());
      if (igual) return igual.id;
      const { data, error } = await sb.from('personas').insert({ nombre: r.nuevo }).select('id').single();
      if (error) { aviso('No se pudo crear la persona'); return null; }
      return data.id;
    });
  }

  const htmlCara = (c, extra = '') => `<button class="cara" data-id="${c.id}" ${extra}><img alt="" loading="lazy" data-ruta="${esc(c.ruta_mini)}"><span class="marca"></span></button>`;
  async function ponerImagenes(raiz) {
    const imgs = [...raiz.querySelectorAll('img[data-ruta]:not([src])')];
    for (let i = 0; i < imgs.length; i += 300) {
      const trozo = imgs.slice(i, i + 300);
      try {
        const urls = await urlsFirmadas(trozo.map((x) => x.dataset.ruta));
        trozo.forEach((x) => { x.onload = () => x.classList.add('lista'); x.src = urls[x.dataset.ruta]; });
      } catch { /* sin imagen */ }
    }
  }

  // ---------- Vista previa al pasar el ratón: la foto entera con la cara recuadrada ----------
  const infoCara = new Map();
  function activarVistaPrevia(raiz) {
    if (!matchMedia('(hover: hover)').matches) return;
    let panel = document.getElementById('vista-cara');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'vista-cara';
      panel.className = 'vista-cara';
      panel.hidden = true;
      panel.innerHTML = '<div class="lienzo"><img alt=""><span class="recuadro"></span></div>';
      document.body.appendChild(panel);
    }
    let actual = null, temporizador = null, ultimo = null;
    const colocar = (e) => {
      const r = panel.getBoundingClientRect();
      let x = e.clientX + 18, y = e.clientY + 18;
      if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 18;
      if (y + r.height > innerHeight - 8) y = Math.max(8, innerHeight - r.height - 8);
      panel.style.left = Math.max(8, x) + 'px';
      panel.style.top = y + 'px';
    };
    raiz.addEventListener('mouseover', (e) => {
      const b = e.target.closest('.cara');
      if (!b || b === actual) return;
      actual = b;
      clearTimeout(temporizador);
      temporizador = setTimeout(async () => {
        const id = b.dataset.id;
        try {
          if (!infoCara.has(id)) {
            const { data } = await sb.from('caras').select('x, y, w, h, foto:fotos(ruta_media)').eq('id', id).single();
            infoCara.set(id, data);
          }
          const d = infoCara.get(id);
          if (actual !== b || !d?.foto) return;
          const urls = await urlsFirmadas([d.foto.ruta_media]);
          const img = panel.querySelector('img');
          const rec = panel.querySelector('.recuadro');
          img.onload = () => {
            if (actual !== b) return;
            Object.assign(rec.style, { left: d.x * 100 + '%', top: d.y * 100 + '%', width: d.w * 100 + '%', height: d.h * 100 + '%' });
            panel.hidden = false;
            if (ultimo) colocar(ultimo);
          };
          img.src = urls[d.foto.ruta_media];
        } catch { /* sin vista previa */ }
      }, 250);
    });
    raiz.addEventListener('mousemove', (e) => { ultimo = e; if (actual && !panel.hidden) colocar(e); });
    raiz.addEventListener('mouseout', (e) => {
      const b = e.target.closest('.cara');
      if (b && !b.contains(e.relatedTarget)) { actual = null; clearTimeout(temporizador); panel.hidden = true; }
    });
    window.addEventListener('hashchange', () => { panel.hidden = true; }, { once: true });
  }

  // ---------- Pantalla Caras ----------
  async function pintarCaras() {
    app.innerHTML = `
      <header class="cabecera">
        <a class="btn icono plano" href="#/" aria-label="Volver">${I.atras}</a>
        <h1>Caras<span class="sub" id="sub-caras">&nbsp;</span></h1>
      </header>
      <main class="contenedor"><div id="caras-cont"><div class="cargando-pagina"><div class="spinner"></div></div></div></main>`;
    const cont = $('#caras-cont');

    const [{ count: totalFotos }, { count: pendientes, error: errP }, { data: personas, error: errPer }] = await Promise.all([
      sb.from('fotos').select('id', { count: 'exact', head: true }),
      sb.from('fotos').select('id', { count: 'exact', head: true }).eq('caras_analizadas', false),
      sb.from('personas_resumen').select('*').order('nombre'),
    ]);
    if (errP || errPer) {
      cont.innerHTML = `<div class="vacio"><h2>Falta preparar las caras</h2><p>Hay que pegar en Supabase el bloque de «caras» que te pasé. Después recarga esta página.</p></div>`;
      return;
    }
    let caras = [];
    try { caras = await todasLasCaras(); } catch { aviso('No se pudieron cargar las caras'); }
    try {
      const fuera = await borrarRepetidas(caras);
      if (fuera.size) { caras = caras.filter((c) => !fuera.has(c.id)); aviso(`He quitado ${plural(fuera.size, 'cara repetida', 'caras repetidas')}`, 4000); }
    } catch { /* se queda como está */ }
    const confirmadas = caras.filter((c) => c.persona_id && c.confirmada);
    const sinNombre = caras.filter((c) => !c.persona_id && !c.descartada);
    const { porPersona: sugerencias, auto } = sugerir(sinNombre, confirmadas, personas);
    // Las que se parecen muchísimo a alguien conocido se etiquetan solas (en una misma foto, solo una por persona)
    const fotoDe = new Map(caras.map((c) => [c.id, c.foto_id]));
    const ocupadas = new Set(confirmadas.map((c) => `${c.foto_id}|${c.persona_id}`));
    let nAuto = 0;
    try {
      for (const [pid, ids] of auto) {
        const ok = ids.filter((id) => {
          const k = `${fotoDe.get(id)}|${pid}`;
          if (!ocupadas.has(k)) { ocupadas.add(k); return true; }
          sugerencias.get(pid).push({ ...caras.find((c) => c.id === id), dist: 0 }); // dudosa: se pregunta
          return false;
        });
        if (!ok.length) continue;
        await asignar(ok, pid);
        nAuto += ok.length;
      }
    } catch { aviso('No se pudieron guardar todas las caras reconocidas'); }
    if (nAuto) return aviso(`He reconocido solas ${plural(nAuto, 'cara', 'caras')}`, 4000), pintarCaras();
    const sugeridas = new Set([...sugerencias.values()].flat().map((c) => c.id));
    const grupos = agrupar(sinNombre.filter((c) => !sugeridas.has(c.id)));
    $('#sub-caras').textContent = `${plural(personas.length, 'persona', 'personas')} · ${plural(caras.length, 'cara', 'caras')}`;

    const analizadas = totalFotos - pendientes;
    const bloqueAnalisis = pendientes
      ? `<div class="instalar"><span>${analizadas ? `Ya he revisado ${analizadas.toLocaleString('es-ES')} de ${totalFotos.toLocaleString('es-ES')} fotos.` : 'Todavía no he buscado caras en tus fotos.'} Quedan <b>${pendientes.toLocaleString('es-ES')}</b>. Mejor desde el ordenador: tarda aprox. ${Math.max(1, Math.round(pendientes / 120))} min.</span>
          <button class="btn primario" id="analizar" ${analisis.activo ? 'disabled' : ''}>${analisis.activo ? 'Buscando…' : 'Buscar caras'}</button></div>`
      : `<p class="nota" style="margin-top:0">Todas las fotos están revisadas. Cuando subas fotos nuevas, busco las caras y etiqueto solas las de la gente que ya conozco.</p>`;

    const grandes = grupos.filter((g) => g.caras.length > 1).slice(0, 40);
    const sueltas = grupos.filter((g) => g.caras.length === 1).map((g) => g.caras[0]).slice(0, 300);

    cont.innerHTML = `
      ${bloqueAnalisis}
      ${personas.length ? `<h2 class="titulo-seccion">Personas</h2>
        <div class="personas">${personas.map((p) => `
          <a class="persona" href="#/persona/${p.id}">
            <div class="circulo">${p.portada_mini ? `<img alt="" data-ruta="${esc(p.portada_mini)}">` : ''}</div>
            <b>${esc(p.nombre)}</b><small>${plural(p.num_fotos, 'foto', 'fotos')}</small>
          </a>`).join('')}</div>` : ''}
      ${[...sugerencias].filter(([, arr]) => arr.length).map(([pid, arr]) => {
        const p = personas.find((x) => x.id === pid);
        return `<section class="grupo-caras" data-persona="${pid}">
          <div class="grupo-cab"><h3>¿Es ${esc(p.nombre)}? <small>${arr.length}</small></h3>
            <button class="btn" data-acc="no-sug">Ninguna</button><button class="btn primario" data-acc="si-sug">Sí, ${esc(p.nombre)}</button></div>
          <p class="nota">Toca las que <b>no</b> sean ${esc(p.nombre)} para quitarlas antes de confirmar.</p>
          <div class="caras">${arr.slice(0, 60).map((c) => htmlCara(c)).join('')}</div>
        </section>`;
      }).join('')}
      ${grandes.length ? `<h2 class="titulo-seccion">Caras sin nombre</h2>
        <p class="nota" style="margin-top:-6px">Las he agrupado por parecido. Toca las que sobren y luego pon el nombre.</p>
        ${grandes.map((g, i) => `<section class="grupo-caras" data-grupo="${i}">
          <div class="grupo-cab"><h3>${plural(g.caras.length, 'cara', 'caras')}</h3>
            <button class="btn" data-acc="ignorar">Ignorar</button><button class="btn primario" data-acc="nombrar">¿Quién es?</button></div>
          <div class="caras">${g.caras.slice(0, 40).map((c) => htmlCara(c)).join('')}</div>
          ${g.caras.length > 40 ? `<p class="nota">y ${g.caras.length - 40} más del mismo grupo</p>` : ''}
        </section>`).join('')}` : ''}
      ${sueltas.length ? `<h2 class="titulo-seccion">Caras sueltas <small class="nota" id="n-sueltas"></small></h2>
        <p class="nota" style="margin-top:-6px">Toca para marcar varias y luego ignóralas o ponles nombre de golpe.</p>
        <div class="barra" id="barra-sueltas">
          <button class="btn" id="sueltas-todas">Marcar todas</button>
          <button class="btn" id="sueltas-ignorar" disabled>${I.papelera} Ignorar</button>
          <button class="btn primario" id="sueltas-nombre" disabled>¿Quién es?</button>
        </div>
        <div class="caras" id="sueltas">${sueltas.map((c) => htmlCara(c)).join('')}</div>` : ''}
      ${!caras.length && !pendientes ? '<div class="vacio"><h2>No hay caras todavía</h2><p>Sube fotos y pulsa «Buscar caras».</p></div>' : ''}`;
    ponerImagenes(cont);
    activarVistaPrevia(cont);

    $('#analizar')?.addEventListener('click', () => analizarPendientes(pendientes));
    // Si quedan pocas fotos sin revisar (p. ej. una subida reciente), se revisan solas
    if (pendientes && pendientes <= 300 && !analisis.activo && !analisis.parar) analizarPendientes(pendientes);

    // Tocar una cara dentro de un grupo la marca para excluirla
    cont.querySelectorAll('.grupo-caras .caras').forEach((el) => el.addEventListener('click', (e) => {
      const b = e.target.closest('.cara');
      if (b) b.classList.toggle('fuera');
    }));
    const marcadas = (sec, fuera) => [...sec.querySelectorAll('.cara')].filter((b) => b.classList.contains('fuera') === fuera).map((b) => b.dataset.id);

    cont.querySelectorAll('[data-acc]').forEach((b) => b.addEventListener('click', async () => {
      const sec = b.closest('.grupo-caras');
      const acc = b.dataset.acc;
      try {
        if (acc === 'si-sug') {
          const pid = sec.dataset.persona;
          const si = marcadas(sec, false), no = marcadas(sec, true);
          await asignar(si, pid);
          await rechazar(no, pid, caras);
        }
        if (acc === 'no-sug') await rechazar(marcadas(sec, false).concat(marcadas(sec, true)), sec.dataset.persona, caras);
        if (acc === 'nombrar') {
          const ids = marcadas(sec, false);
          if (!ids.length) return aviso('Has quitado todas las caras del grupo');
          const pid = await elegirPersona(`¿Quién es? (${plural(ids.length, 'cara', 'caras')})`, personas);
          if (!pid) return;
          await asignar(ids, pid);
        }
        if (acc === 'ignorar') {
          if (!(await confirmar('¿Ignorar estas caras?', 'No volverán a salir aquí (útil para desconocidos).', 'Ignorar'))) return;
          const ids = marcadas(sec, false).concat(marcadas(sec, true));
          for (let i = 0; i < ids.length; i += 200) await sb.from('caras').update({ descartada: true }).in('id', ids.slice(i, i + 200));
        }
        pintarCaras();
      } catch { aviso('No se pudo guardar'); }
    }));

    const sueltasEl = $('#sueltas');
    if (sueltasEl) {
      const elegidas = () => [...sueltasEl.querySelectorAll('.cara.elegida')].map((b) => b.dataset.id);
      const refrescar = () => {
        const n = elegidas().length;
        $('#sueltas-ignorar').disabled = $('#sueltas-nombre').disabled = !n;
        $('#sueltas-ignorar').lastChild.textContent = n ? ` Ignorar (${n})` : ' Ignorar';
        $('#sueltas-todas').textContent = n === sueltas.length ? 'Desmarcar todas' : 'Marcar todas';
      };
      sueltasEl.addEventListener('click', (e) => {
        const b = e.target.closest('.cara');
        if (b) { b.classList.toggle('elegida'); refrescar(); }
      });
      $('#sueltas-todas').onclick = () => {
        const todas = elegidas().length !== sueltas.length;
        sueltasEl.querySelectorAll('.cara').forEach((b) => b.classList.toggle('elegida', todas));
        refrescar();
      };
      $('#sueltas-ignorar').onclick = async () => {
        const ids = elegidas();
        try {
          for (let i = 0; i < ids.length; i += 200) {
            const { error } = await sb.from('caras').update({ descartada: true }).in('id', ids.slice(i, i + 200));
            if (error) throw error;
          }
          aviso(`${plural(ids.length, 'cara ignorada', 'caras ignoradas')}`);
          pintarCaras();
        } catch { aviso('No se pudo guardar'); }
      };
      $('#sueltas-nombre').onclick = async () => {
        const ids = elegidas();
        const pid = await elegirPersona(`¿Quién es? (${plural(ids.length, 'cara', 'caras')})`, personas);
        if (!pid) return;
        try { await asignar(ids, pid); pintarCaras(); } catch { aviso('No se pudo guardar'); }
      };
    }
  }

  async function rechazar(ids, personaId, caras) {
    const porId = new Map(caras.map((c) => [c.id, c]));
    for (const id of ids) {
      const no_es = [...new Set([...(porId.get(id)?.no_es || []), personaId])];
      await sb.from('caras').update({ no_es }).eq('id', id);
    }
  }

  // ---------- Una persona ----------
  async function pintarPersona(id) {
    const { data: p } = await sb.from('personas_resumen').select('*').eq('id', id).maybeSingle();
    if (!p) { location.hash = '#/caras'; return; }
    app.innerHTML = `
      <header class="cabecera">
        <a class="btn icono plano" href="#/caras" aria-label="Volver a caras">${I.atras}</a>
        <h1>${esc(p.nombre)}<span class="sub">${plural(p.num_fotos, 'foto', 'fotos')}</span></h1>
        <button class="btn icono plano" id="menu-persona" aria-label="Opciones">${I.menu}</button>
      </header>
      <main class="contenedor">
        <p class="nota" style="margin-top:0">Toca una foto para verla o para quitar a ${esc(p.nombre)} si está mal.</p>
        <div class="rejilla" id="rejilla-persona"><div class="cargando-pagina"><div class="spinner"></div></div></div>
      </main>`;

    const filas = [];
    for (let desde = 0; ; desde += 1000) {
      const { data, error } = await sb.from('caras')
        .select('id, ruta_mini, foto:fotos(id, ruta_mini, ruta_media, tomada_en, album_id, nombre_archivo)')
        .eq('persona_id', id).eq('confirmada', true).range(desde, desde + 999);
      if (error) break;
      filas.push(...data);
      if (data.length < 1000) break;
    }
    filas.sort((a, b) => (a.foto?.tomada_en || '').localeCompare(b.foto?.tomada_en || ''));
    const rej = $('#rejilla-persona');
    rej.innerHTML = filas.filter((f) => f.foto).map((f, i) => `<button class="miniatura" data-i="${i}"><img alt="" loading="lazy" data-ruta="${esc(f.foto.ruta_mini)}"></button>`).join('')
      || '<div class="vacio"><p>Sin fotos confirmadas.</p></div>';
    ponerImagenes(rej);

    rej.onclick = async (e) => {
      const m = e.target.closest('.miniatura');
      if (!m) return;
      const f = filas[+m.dataset.i];
      const urls = await urlsFirmadas([f.foto.ruta_media]);
      const r = await ventana({
        titulo: f.foto.tomada_en ? ctx.fechaLarga(new Date(f.foto.tomada_en)) : f.foto.nombre_archivo,
        html: `<img class="foto-ventana" src="${urls[f.foto.ruta_media]}" alt="">`,
        acciones: [
          { texto: `No es ${p.nombre}`, clase: 'peligro', valor: 'quitar' },
          { texto: 'Usar como su cara', valor: 'portada' },
          { texto: 'Ver álbum', valor: 'album' },
          { texto: 'Cerrar', clase: 'primario', valor: null },
        ],
      });
      if (r === 'quitar') {
        const c = (await sb.from('caras').select('no_es').eq('id', f.id).single()).data;
        await sb.from('caras').update({ persona_id: null, confirmada: false, no_es: [...new Set([...(c?.no_es || []), id])] }).eq('id', f.id);
        aviso(`Quitada de ${p.nombre}`);
        pintarPersona(id);
      }
      if (r === 'portada') { await sb.from('personas').update({ portada_cara_id: f.id }).eq('id', id); aviso('Cara principal cambiada'); }
      if (r === 'album') location.hash = `#/a/${f.foto.album_id}`;
    };

    $('#menu-persona').onclick = async () => {
      const r = await ventana({ titulo: p.nombre, acciones: [
        { texto: 'Borrar persona', clase: 'peligro', valor: 'borrar' },
        { texto: 'Cambiar nombre', valor: 'nombre' },
        { texto: 'Cerrar', clase: 'primario', valor: null },
      ] });
      if (r === 'nombre') {
        const n = await pedirTexto('Cambiar nombre', p.nombre);
        if (n) { await sb.from('personas').update({ nombre: n }).eq('id', id); pintarPersona(id); }
      }
      if (r === 'borrar') {
        if (!(await confirmar(`¿Borrar a ${p.nombre}?`, 'Las fotos no se borran: solo se olvida quién es. Sus caras volverán a «Caras sin nombre».', 'Borrar'))) return;
        await sb.from('caras').update({ persona_id: null, confirmada: false }).eq('persona_id', id);
        await sb.from('personas').delete().eq('id', id);
        location.hash = '#/caras';
      }
    };
  }

  // Personas que salen en una foto (para el visor)
  async function personasEnFoto(fotoId) {
    const { data } = await sb.from('caras').select('persona_id').eq('foto_id', fotoId).eq('confirmada', true);
    const ids = [...new Set((data || []).map((d) => d.persona_id).filter(Boolean))];
    if (!ids.length) return [];
    const { data: ps } = await sb.from('personas').select('id, nombre').in('id', ids);
    return ps || [];
  }

  // ---------- Caras dentro del visor de un álbum ----------
  let muestras = null; // { nombres: persona_id -> nombre, huellas: persona_id -> [huellas confirmadas] }
  async function cargarMuestras() {
    if (muestras) return muestras;
    const nombres = new Map(), huellas = new Map();
    const { data: ps } = await sb.from('personas').select('id, nombre');
    (ps || []).forEach((p) => { nombres.set(p.id, p.nombre); huellas.set(p.id, []); });
    for (let desde = 0; ; desde += 1000) {
      const { data, error } = await sb.from('caras').select('persona_id, descriptor')
        .eq('confirmada', true).not('persona_id', 'is', null).range(desde, desde + 999);
      if (error) break;
      for (const c of data) if (huellas.has(c.persona_id)) anadirMuestra(huellas, c.persona_id, deTexto(c.descriptor));
      if (data.length < 1000) break;
    }
    muestras = { nombres, huellas };
    return muestras;
  }

  async function carasDeFoto(foto, alAvisar) {
    if (!foto.caras_analizadas) {
      const { data: f } = await sb.from('fotos').select('caras_analizadas').eq('id', foto.id).single();
      if (!f?.caras_analizadas) {
        alAvisar?.('Buscando caras en esta foto…');
        const api = await cargarModelos(alAvisar);
        await analizarUna(api, foto, await cargarMuestras());
      }
      foto.caras_analizadas = true;
    }
    const { data, error } = await sb.from('caras')
      .select('id, foto_id, x, y, w, h, persona_id, confirmada, descartada, no_es, descriptor, ruta_mini')
      .eq('foto_id', foto.id).order('created_at');
    if (error) throw error;
    try {
      const fuera = await borrarRepetidas(data);
      if (fuera.size) for (let i = data.length - 1; i >= 0; i--) if (fuera.has(data[i].id)) data.splice(i, 1);
    } catch { /* si no se pueden borrar, se enseñan igual */ }
    const m = await cargarMuestras();
    for (const c of data) if (c.persona_id && m.nombres.has(c.persona_id)) c.persona = { id: c.persona_id, nombre: m.nombres.get(c.persona_id) };
    for (const c of data) {
      c.d = deTexto(c.descriptor); delete c.descriptor;
      if (c.persona_id || c.descartada) continue;
      const r = reconocer(c.d, m.huellas, c.no_es);
      if (r) c.sugerida = { id: r.pid, nombre: m.nombres.get(r.pid) };
    }
    return data; // las ignoradas también, para poder recuperarlas desde la foto
  }

  // Devuelve true si se cambió algo
  async function editarCara(c, recorte) {
    const { data: personas } = await sb.from('personas').select('id, nombre').order('nombre');
    const actual = c.persona?.nombre;
    const r = await ventana({
      titulo: actual ? `Es ${actual}` : '¿Quién es?',
      html: `${recorte ? `<img class="cara-grande" src="${recorte}" alt="">` : ''}
        ${c.sugerida && !actual ? `<button class="btn primario ancho" data-sug>Sí, es ${esc(c.sugerida.nombre)}</button>` : ''}
        <label class="nota" for="np">${actual ? 'Cambiar por un nombre nuevo' : 'Nombre nuevo'}</label>
        <input id="np" class="campo" maxlength="100" placeholder="Por ejemplo: Pablo">
        ${(personas || []).length ? `<p class="nota">o elige quién es:</p><ul class="lista-sel">${personas.map((p) => `<li class="clic" data-id="${p.id}"><span>${esc(p.nombre)}</span>${p.id === c.persona_id ? '<small>✓</small>' : ''}</li>`).join('')}</ul>` : ''}`,
      acciones: [
        { texto: 'No es una cara / ignorar', clase: 'peligro', valor: { ignorar: true } },
        ...(actual ? [{ texto: `No es ${actual}`, valor: { quitar: true } }] : []),
        { texto: 'Cancelar', valor: null },
        { texto: 'Guardar', clase: 'primario', valor: (v) => ({ nuevo: v.querySelector('#np').value.trim() }) },
      ],
      alAbrir: (v, cerrar) => {
        v.querySelectorAll('li[data-id]').forEach((li) => (li.onclick = () => cerrar({ id: li.dataset.id })));
        v.querySelector('[data-sug]')?.addEventListener('click', () => cerrar({ id: c.sugerida.id }));
        v.querySelector('#np').addEventListener('keydown', (e) => { if (e.key === 'Enter') cerrar({ nuevo: e.target.value.trim() }); });
      },
    });
    if (!r) return false;
    try {
      if (r.ignorar) { await sb.from('caras').update({ descartada: true, persona_id: null, confirmada: false }).eq('id', c.id); return true; }
      if (r.quitar) {
        await sb.from('caras').update({ persona_id: null, confirmada: false, no_es: [...new Set([...(c.no_es || []), c.persona_id])] }).eq('id', c.id);
        return true;
      }
      let pid = r.id;
      if (!pid && r.nuevo) {
        const igual = (personas || []).find((p) => p.nombre.toLowerCase() === r.nuevo.toLowerCase());
        if (igual) pid = igual.id;
        else {
          const { data, error } = await sb.from('personas').insert({ nombre: r.nuevo }).select('id, nombre').single();
          if (error) throw error;
          pid = data.id;
        }
      }
      if (!pid) return false;
      await asignar([c.id], pid);
      return true;
    } catch { aviso('No se pudo guardar'); return false; }
  }

  // Cara marcada a mano (el detector no la vio): caja relativa {x, y, w, h}
  async function crearCaraManual(foto, caja, recorte) {
    const { data: personas } = await sb.from('personas_resumen').select('*').order('nombre');
    const pid = await elegirPersona('¿Quién es?', personas || []);
    if (!pid) return false;
    try {
      // Si ya había una cara en ese sitio, se le pone el nombre en vez de crear otra
      const { data: ya } = await sb.from('caras').select('id, x, y, w, h').eq('foto_id', foto.id);
      const igual = (ya || []).find((c) => mismaCara(c, caja));
      if (igual) { await asignar([igual.id], pid); aviso('Cara guardada'); return true; }
      aviso('Guardando la cara…', 15000);
      const api = await cargarModelos((t) => aviso(t, 15000));
      const urls = await urlsFirmadas([foto.ruta_media]);
      const bmp = await cargarImagen(urls[foto.ruta_media]);
      const b = { x: caja.x * bmp.width, y: caja.y * bmp.height, width: caja.w * bmp.width, height: caja.h * bmp.height };
      const c = document.createElement('canvas');
      c.width = c.height = 160;
      c.getContext('2d').drawImage(bmp, b.x, b.y, b.width, b.height, 0, 0, 160, 160);
      const d = await api.computeFaceDescriptor(c);
      const huella = Array.isArray(d) ? d[0] : d;
      const id = crypto.randomUUID();
      const ruta = `caras/${id}.jpg`;
      const mini = await recortar(bmp, b);
      bmp.close?.();
      const { error: e1 } = await sb.storage.from(BUCKET).upload(ruta, mini, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: true });
      if (e1) throw e1;
      const { error: e2 } = await sb.from('caras').insert({
        id, foto_id: foto.id, persona_id: pid, confirmada: true, ruta_mini: ruta,
        descriptor: aTexto(huella), x: caja.x, y: caja.y, w: caja.w, h: caja.h,
      });
      if (e2) { await sb.storage.from(BUCKET).remove([ruta]); throw e2; }
      muestras = null;
      aviso('Cara guardada');
      return true;
    } catch (e) { console.error(e); aviso(`No se pudo guardar la cara (${e?.message || e})`, 8000); return false; }
  }

  return { analizarPendientes, buscarEnAlbum, pintarCaras, pintarPersona, personasEnFoto, carasDeFoto, editarCara, crearCaraManual };
}
