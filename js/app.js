import { createClient } from './vendor/supabase.js';
import { CONFIG } from './config.js';

const sb = createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'album-familia-sesion' },
});
const BUCKET = 'fotos';
const TAM_PAGINA = 150;
const SUBIDAS_A_LA_VEZ = 3;

// ---------- Utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, uno, varios) => `${n.toLocaleString('es-ES')} ${n === 1 ? uno : varios}`;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mesAnio = (d) => `${MESES[d.getMonth()][0].toUpperCase()}${MESES[d.getMonth()].slice(1)} ${d.getFullYear()}`;
const fechaLarga = (d) => `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
function rangoFechas(desde, hasta) {
  if (!desde) return '';
  const a = new Date(desde), b = new Date(hasta || desde);
  if (a.getFullYear() === b.getFullYear()) {
    return a.getMonth() === b.getMonth() ? mesAnio(a) : `${MESES[a.getMonth()]}–${MESES[b.getMonth()]} ${a.getFullYear()}`;
  }
  return `${a.getFullYear()}–${b.getFullYear()}`;
}

// ---------- Orden de las fotos ----------
// Cada foto puede tener un puesto elegido a mano (columna «orden»); si no, va por fecha.
// Si aún no se ha pegado el SQL del orden, la app sigue funcionando por fecha.
let hayOrden = true;
const faltaOrden = (e) => /orden|ordenar_/i.test(e?.message || '') && /does not exist|42703|42883|PGRST202|schema cache|could not find/i.test(`${e?.message} ${e?.code}`);
function enOrden(q, conOrden = hayOrden) {
  if (conOrden) q = q.order('orden', { ascending: true, nullsFirst: false });
  return q.order('tomada_en', { ascending: true, nullsFirst: false }).order('nombre_archivo', { ascending: true }).order('id');
}
// hacer(conOrden) devuelve la consulta; si falta la columna, se repite sin ella
async function pedirEnOrden(hacer) {
  const r = await hacer(hayOrden);
  if (r.error && hayOrden && faltaOrden(r.error)) { hayOrden = false; return hacer(false); }
  return r;
}

const I = {
  atras: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  subir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3"/></svg>',
  carpeta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></svg>',
  foto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  cerrar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  izq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  der: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
  bajar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 20h16"/></svg>',
  papelera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  ordenar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/></svg>',
  estrella: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
  persona: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>',
  ampliar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  libro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 21V5M8 7h7"/></svg>',
  mover: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><path d="M10 13h6M13 10l3 3-3 3" stroke-linecap="round"/></svg>',
};

function aviso(texto, ms = 3200) {
  const el = $('#aviso');
  el.textContent = texto;
  el.hidden = false;
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => (el.hidden = true), ms);
}

function ventana({ titulo, html = '', acciones = [{ texto: 'Aceptar', clase: 'primario', valor: true }], alAbrir }) {
  return new Promise((resolver) => {
    const velo = document.createElement('div');
    velo.className = 'velo';
    velo.innerHTML = `<div class="ventana" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
      <h2>${esc(titulo)}</h2>${html}
      <div class="acciones">${acciones.map((a, i) => `<button class="btn ${a.clase || ''}" data-i="${i}">${esc(a.texto)}</button>`).join('')}</div>
    </div>`;
    const cerrar = (v) => { velo.remove(); document.removeEventListener('keydown', tecla); resolver(v); };
    const tecla = (e) => { if (e.key === 'Escape') cerrar(null); };
    velo.addEventListener('click', (e) => {
      if (e.target === velo) return cerrar(null);
      const b = e.target.closest('[data-i]');
      if (b) {
        const a = acciones[+b.dataset.i];
        cerrar(typeof a.valor === 'function' ? a.valor(velo) : a.valor);
      }
    });
    document.addEventListener('keydown', tecla);
    document.body.appendChild(velo);
    alAbrir?.(velo, cerrar);
    const input = velo.querySelector('input');
    if (input) setTimeout(() => input.focus(), 50);
  });
}

const confirmar = (titulo, texto, botón = 'Borrar') =>
  ventana({ titulo, html: `<p>${texto}</p>`, acciones: [{ texto: 'Cancelar', valor: false }, { texto: botón, clase: 'lleno-peligro', valor: true }] });

async function pedirTexto(titulo, valor = '', etiqueta = 'Nombre', botón = 'Guardar') {
  const r = await ventana({
    titulo,
    html: `<label class="nota" for="pt">${esc(etiqueta)}</label><input id="pt" class="campo" maxlength="200" value="${esc(valor)}">`,
    acciones: [{ texto: 'Cancelar', valor: null }, { texto: botón, clase: 'primario', valor: (v) => v.querySelector('#pt').value.trim() }],
    alAbrir: (v, cerrar) => v.querySelector('#pt').addEventListener('keydown', (e) => { if (e.key === 'Enter') cerrar(e.target.value.trim()); }),
  });
  return r || null;
}

// ---------- Enlaces temporales a las fotos (el almacén es privado) ----------
const enlaces = new Map(); // ruta -> { url, caduca }
async function urlsFirmadas(rutas) {
  const ahora = Date.now();
  const faltan = [...new Set(rutas.filter((r) => r && !(enlaces.get(r)?.caduca > ahora + 60_000)))];
  for (let i = 0; i < faltan.length; i += 200) {
    const trozo = faltan.slice(i, i + 200);
    const { data, error } = await sb.storage.from(BUCKET).createSignedUrls(trozo, 3600);
    if (error) throw error;
    data.forEach((d) => d.signedUrl && enlaces.set(d.path, { url: d.signedUrl, caduca: ahora + 3600_000 }));
  }
  return Object.fromEntries(rutas.map((r) => [r, enlaces.get(r)?.url]));
}

// ---------- Sesión ----------
let sesion = null;
let yo = null; // fila de "familia"

async function iniciar() {
  if (CONFIG.supabaseUrl === 'PENDIENTE') {
    app.innerHTML = `<div class="entrar"><div class="tarjeta"><h1>Casi lista</h1><p class="lema">Falta conectar la app con su base de datos.</p></div></div>`;
    return;
  }
  const { data } = await sb.auth.getSession();
  sesion = data.session;
  sb.auth.onAuthStateChange((evento, s) => {
    if (evento === 'PASSWORD_RECOVERY') setTimeout(nuevaContrasena, 0);
    const antes = sesion?.user?.id;
    sesion = s;
    if ((s?.user?.id || null) !== (antes || null)) { yo = null; enrutar(); }
  });
  window.addEventListener('hashchange', enrutar);
  enrutar();
}

async function cargarYo() {
  if (yo || !sesion) return yo;
  const email = sesion.user.email.toLowerCase();
  const { data } = await sb.from('familia').select('*').eq('email', email).maybeSingle();
  yo = data;
  return yo;
}

async function enrutar() {
  cerrarVisor();
  document.onkeydown = null;
  if (!sesion) return pintarEntrar();
  await cargarYo();
  if (!yo) {
    app.innerHTML = `<div class="entrar"><div class="tarjeta"><h1>Sin acceso</h1>
      <p class="lema">Tu correo ya no está en la lista de la familia.</p>
      <button class="btn" id="salir">Salir</button></div></div>`;
    $('#salir').onclick = () => sb.auth.signOut();
    return;
  }
  const h = location.hash.replace(/^#\/?/, '');
  const [ruta, id] = h.split('/');
  if (ruta === 'a' && id) return pintarAlbum(id);
  if (ruta === 'm' && id) return pintarAlbum(id, true);
  if (ruta === 'mis') return pintarAlbumes(true);
  if (ruta === 'familia' && yo.es_admin) return pintarFamilia();
  if (ruta === 'caras') return (await caras()).pintarCaras();
  if (ruta === 'persona' && id) return (await caras()).pintarPersona(id);
  if (ruta === 'libro' || ruta.startsWith('libro?')) return (await fotolibro()).pintar();
  if (ruta === 'adviento') return id ? (await adviento()).pintarEditor(id) : (await adviento()).pintarLista();
  return pintarAlbumes();
}

function pintarEntrar(modo = 'entrar') {
  const primera = modo === 'primera';
  app.innerHTML = `<div class="entrar"><form class="tarjeta" id="f" novalidate>
    <img class="logo" src="icons/icon-192.png" alt="">
    <h1>Álbum de la familia</h1>
    <p class="lema">Solo para la familia</p>
    <div class="pestanas" role="tablist">
      <button type="button" class="${primera ? '' : 'activa'}" data-m="entrar">Entrar</button>
      <button type="button" class="${primera ? 'activa' : ''}" data-m="primera">Primera vez</button>
    </div>
    <label for="em">Correo</label>
    <input id="em" class="campo" type="email" autocomplete="email" inputmode="email" required>
    <label for="pw">${primera ? 'Elige una contraseña (mínimo 8 caracteres)' : 'Contraseña'}</label>
    <input id="pw" class="campo" type="password" autocomplete="${primera ? 'new-password' : 'current-password'}" minlength="${primera ? 8 : 1}" required>
    <button class="btn primario" type="submit">${primera ? 'Crear mi contraseña y entrar' : 'Entrar'}</button>
    <div class="error" id="err" hidden></div>
    <p class="nota">${primera ? 'Tu correo tiene que estar en la lista de la familia. Si no lo está, pide que te añadan.' : '<a href="#" id="olvido">¿Has olvidado la contraseña?</a>'}</p>
  </form></div>`;
  app.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => pintarEntrar(b.dataset.m)));
  $('#olvido')?.addEventListener('click', async (e) => {
    e.preventDefault();
    const email = $('#em').value.trim().toLowerCase();
    if (!email) { aviso('Escribe primero tu correo'); $('#em').focus(); return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    aviso(error ? 'No se pudo enviar el correo. Inténtalo más tarde.' : 'Te hemos enviado un correo para elegir una contraseña nueva', 6000);
  });
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    const email = $('#em').value.trim().toLowerCase();
    const password = $('#pw').value;
    const err = $('#err');
    const boton = e.target.querySelector('[type=submit]');
    err.hidden = true;
    if (!email || !password) { err.textContent = 'Escribe tu correo y tu contraseña.'; err.hidden = false; return; }
    boton.disabled = true;
    try {
      if (primera) {
        if (password.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');
        const { error } = await sb.auth.signUp({ email, password });
        if (error) {
          if (/already|registered|exists/i.test(error.message)) throw new Error('Ya tienes cuenta con este correo. Entra con tu contraseña desde «Entrar».');
          if (/database error|saving new user/i.test(error.message)) throw new Error('Este correo no está en la lista de la familia. Pide que te añadan.');
          throw new Error('No se pudo crear la cuenta: ' + error.message);
        }
      }
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(/invalid/i.test(error.message) ? 'Correo o contraseña incorrectos.' : error.message);
      location.hash = '#/';
    } catch (ex) {
      err.textContent = ex.message;
      err.hidden = false;
    } finally {
      boton.disabled = false;
    }
  };
}

async function nuevaContrasena() {
  const pw = await ventana({
    titulo: 'Elige tu nueva contraseña',
    html: '<input id="npw" class="campo" type="password" autocomplete="new-password" minlength="8" placeholder="Mínimo 8 caracteres">',
    acciones: [{ texto: 'Guardar', clase: 'primario', valor: (v) => v.querySelector('#npw').value }],
  });
  if (!pw) return;
  if (pw.length < 8) { aviso('Mínimo 8 caracteres'); return nuevaContrasena(); }
  const { error } = await sb.auth.updateUser({ password: pw });
  aviso(error ? 'No se pudo cambiar la contraseña' : 'Contraseña cambiada');
}

// ---------- Instalación como app ----------
let avisoInstalar = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); avisoInstalar = e; $('#instalar')?.removeAttribute('hidden'); });
const enModoApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function htmlInstalar() {
  if (enModoApp()) return '';
  try { if (localStorage.getItem('album-sin-aviso-instalar')) return ''; } catch {}
  if (esIOS()) {
    return `<div class="instalar" id="instalar-ios"><span>Para tenerla como una app: pulsa <b>Compartir</b> <span aria-hidden="true">⬆︎</span> y luego <b>Añadir a pantalla de inicio</b>.</span><button class="btn plano icono" id="no-instalar" aria-label="Cerrar">${I.cerrar}</button></div>`;
  }
  return `<div class="instalar" id="instalar" ${avisoInstalar ? '' : 'hidden'}><span>Puedes instalarla en este dispositivo como una app.</span><button class="btn primario" id="si-instalar">Instalar</button><button class="btn plano icono" id="no-instalar" aria-label="Cerrar">${I.cerrar}</button></div>`;
}
function activarInstalar() {
  const si = $('#si-instalar'), no = $('#no-instalar');
  if (si) si.onclick = async () => { if (!avisoInstalar) return; avisoInstalar.prompt(); await avisoInstalar.userChoice; avisoInstalar = null; $('#instalar')?.remove(); };
  if (no) no.onclick = () => { try { localStorage.setItem('album-sin-aviso-instalar', '1'); } catch {} no.closest('.instalar').remove(); };
}

// ---------- Portada: lista de álbumes ----------
let ordenAlbumes = (() => { try { return localStorage.getItem('album-orden') || 'fecha'; } catch { return 'fecha'; } })();

// La portada tiene dos pestañas: «Carpetas» (lo bajado del Mac; cada foto está en una) y
// «Mis álbumes» (los que crea la familia con fotos de cualquier carpeta, sin moverlas).
async function pintarAlbumes(mis = false) {
  const queEs = mis ? ['álbum', 'álbumes'] : ['carpeta', 'carpetas'];
  app.innerHTML = `
    <header class="cabecera">
      <h1>Álbum de la familia<span class="sub" id="totales">&nbsp;</span></h1>
      <button class="btn icono plano" id="menu" aria-label="Más opciones">${I.menu}</button>
    </header>
    <main class="contenedor">
      ${htmlInstalar()}
      <nav class="pestanas">
        <a href="#/" class="${mis ? '' : 'activa'}">${I.carpeta} Carpetas</a>
        <a href="#/mis" class="${mis ? 'activa' : ''}">${I.estrella} Mis álbumes</a>
      </nav>
      <div class="barra">
        <input class="campo crece" id="buscar" type="search" placeholder="Buscar ${queEs[0]}…" aria-label="Buscar ${queEs[0]}">
        <select class="campo" id="orden" style="width:auto" aria-label="Ordenar">
          <option value="fecha">Por fecha de las fotos</option>
          <option value="recientes">Últimos creados</option>
          <option value="nombre">Por nombre</option>
        </select>
      </div>
      <div class="barra">
        ${mis ? `<button class="btn primario" id="nuevo">${I.mas} Nuevo álbum</button>` : `
        <button class="btn primario" id="subir-carpetas">${I.carpeta} Subir carpetas</button>
        <button class="btn" id="subir-fotos">${I.subir} Subir fotos sueltas</button>
        <button class="btn" id="nuevo">${I.mas} Nueva carpeta</button>`}
        <a class="btn" href="#/caras">${I.persona} Caras</a>
        <a class="btn" href="#/libro">${I.libro} Fotolibro</a>
        <a class="btn" href="#/adviento">🎄 Adviento</a>
      </div>
      <div id="lista"><div class="cargando-pagina"><div class="spinner"></div></div></div>
    </main>`;
  activarInstalar();
  $('#orden').value = ordenAlbumes;
  $('#menu').onclick = menuPrincipal;
  $('#nuevo').onclick = async () => {
    if (mis) {
      const nuevo = await crearMiAlbum();
      if (nuevo) { abrirSelectorAlEntrar = true; location.hash = `#/m/${nuevo}`; }
      return;
    }
    const nombre = await pedirTexto('Nueva carpeta', '', 'Nombre de la carpeta', 'Crear');
    if (!nombre) return;
    const { data, error } = await sb.from('albums').insert({ nombre }).select('id').single();
    if (error) return aviso('No se pudo crear la carpeta');
    location.hash = `#/a/${data.id}`;
  };
  if (!mis) {
    $('#subir-carpetas').onclick = () => elegirArchivos({ carpetas: true });
    $('#subir-fotos').onclick = () => elegirArchivos({});
    activarSoltar(null);
  }

  const { data: albumes, error } = await sb.from(mis ? 'mis_albumes_resumen' : 'albums_resumen').select('*');
  if (error) {
    $('#lista').innerHTML = mis && faltaTabla(error)
      ? `<div class="vacio">${I.estrella}<h2>Falta un paso en Supabase</h2><p>Para usar «Mis álbumes» hay que pegar una vez el archivo <b>pegar_mis_albumes_en_supabase.sql</b> en el SQL Editor de Supabase.</p></div>`
      : `<div class="vacio"><h2>No se pudieron cargar los ${queEs[1]}</h2><p>Comprueba la conexión y vuelve a intentarlo.</p></div>`;
    return;
  }
  const total = albumes.reduce((s, a) => s + a.num_fotos, 0);
  $('#totales').textContent = `${plural(albumes.length, ...queEs)} · ${plural(total, 'foto', 'fotos')}`;

  const pintarLista = async () => {
    const q = $('#buscar').value.trim().toLowerCase();
    let lista = albumes.filter((a) => !q || a.nombre.toLowerCase().includes(q));
    const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true });
    if (ordenAlbumes === 'nombre') lista.sort(porNombre);
    else if (ordenAlbumes === 'recientes') lista.sort((a, b) => b.created_at.localeCompare(a.created_at));
    else lista.sort((a, b) => (b.hasta || '').localeCompare(a.hasta || '') || porNombre(a, b));

    if (!albumes.length && mis) {
      $('#lista').innerHTML = `<div class="vacio">${I.estrella}<h2>Todavía no tenéis álbumes</h2>
        <p>Pulsa <b>Nuevo álbum</b> y elige fotos de cualquier carpeta: las de un viaje, las de un cumpleaños, las mejores del año…<br>Las fotos no se mueven de su carpeta.</p></div>`;
      return;
    }
    if (!albumes.length) {
      $('#lista').innerHTML = `<div class="vacio">${I.carpeta}<h2>Todavía no hay carpetas</h2>
        <p>Pulsa <b>Subir carpetas</b> y elige la carpeta con los álbumes exportados del Mac:<br>cada una aparece aquí como una carpeta.</p></div>`;
      return;
    }
    if (!lista.length) { $('#lista').innerHTML = `<div class="vacio"><p>Ningún ${queEs[0]} se llama así.</p></div>`; return; }
    $('#lista').innerHTML = `<div class="albumes">${lista.map((a) => `
      <a class="album" href="#/${mis ? 'm' : 'a'}/${a.id}">
        <div class="portada" data-album="${a.id}" data-n="${a.num_fotos}">${a.portada_mini ? `<img data-ruta="${esc(a.portada_mini)}" alt="" loading="lazy"><span class="pista">Espacio: elegir de portada</span><span class="hojear"><i></i></span>` : I.foto}</div>
        <h3>${esc(a.nombre)}</h3>
        <p>${plural(a.num_fotos, 'foto', 'fotos')}${a.desde ? ' · ' + esc(rangoFechas(a.desde, a.hasta)) : ''}</p>
      </a>`).join('')}</div>`;
    const imgs = [...app.querySelectorAll('img[data-ruta]')];
    try {
      const urls = await urlsFirmadas(imgs.map((i) => i.dataset.ruta));
      imgs.forEach((i) => (i.src = urls[i.dataset.ruta]));
    } catch { /* sin portadas si falla */ }
    if (!mis) activarHojear(lista, pintarLista);
  };
  $('#buscar').oninput = pintarLista;
  $('#orden').onchange = (e) => { ordenAlbumes = e.target.value; try { localStorage.setItem('album-orden', ordenAlbumes); } catch {} pintarLista(); };
  pintarLista();
}

// Como en iPhoto: al pasar el ratón por la portada se hojean las fotos del álbum,
// y con la barra espaciadora se elige la que se ve como portada.
const muestrasAlbum = new Map(); // album_id -> [{ id, ruta_mini }]
function activarHojear(lista, repintar) {
  if (!matchMedia('(hover: hover)').matches) return;
  let encima = null; // { a, el, img, foto }
  app.querySelectorAll('.portada[data-album]').forEach((el) => {
    const img = el.querySelector('img');
    if (!img || +el.dataset.n < 2) return;
    const a = lista.find((x) => x.id === el.dataset.album);
    const original = img.src;
    el.addEventListener('mouseenter', async () => {
      encima = { a, el, img, foto: null };
      el.closest('.album').classList.add('hojeando');
      if (!muestrasAlbum.has(a.id)) {
        muestrasAlbum.set(a.id, null);
        const filas = [];
        for (let desde = 0; ; desde += 1000) {
          const { data } = await pedirEnOrden((o) => enOrden(sb.from('fotos').select('id, ruta_mini').eq('album_id', a.id), o).range(desde, desde + 999));
          if (!data) break;
          filas.push(...data);
          if (data.length < 1000) break;
        }
        const paso = Math.max(1, filas.length / 80); // como mucho 80 fotos para hojear
        const elegidas = [];
        for (let k = 0; k < filas.length && elegidas.length < 80; k += paso) elegidas.push(filas[Math.floor(k)]);
        try {
          const urls = await urlsFirmadas(elegidas.map((f) => f.ruta_mini));
          elegidas.forEach((f) => { f.url = urls[f.ruta_mini]; });
        } catch { /* sin hojear */ }
        muestrasAlbum.set(a.id, elegidas);
      }
    });
    el.addEventListener('mousemove', (e) => {
      const fotos = muestrasAlbum.get(a.id);
      const r = el.getBoundingClientRect();
      const t = Math.min(0.999, Math.max(0, (e.clientX - r.left) / r.width));
      el.querySelector('.hojear i').style.left = t * 100 + '%';
      if (!fotos?.length) return;
      const f = fotos[Math.floor(t * fotos.length)];
      if (f?.url && encima?.el === el && encima.foto !== f) { encima.foto = f; img.src = f.url; }
    });
    el.addEventListener('mouseleave', () => {
      el.closest('.album').classList.remove('hojeando');
      img.src = original;
      if (encima?.el === el) encima = null;
    });
  });
  document.onkeydown = async (e) => {
    if (e.code !== 'Space' || !encima?.foto || document.querySelector('.velo') || e.target.closest?.('input')) return;
    e.preventDefault();
    const { a, foto } = encima;
    const ok = await ventana({ titulo: '¿Poner esta foto de portada?', html: `<img class="foto-ventana" src="${foto.url}" alt=""><p style="margin-top:10px">Será la portada de «${esc(a.nombre)}».</p>`,
      acciones: [{ texto: 'Cancelar', valor: false }, { texto: 'Poner de portada', clase: 'primario', valor: true }] });
    if (!ok) return;
    const { error } = await sb.from('albums').update({ portada_id: foto.id }).eq('id', a.id);
    if (error) return aviso('No se pudo cambiar la portada');
    a.portada_id = foto.id; a.portada_mini = foto.ruta_mini;
    aviso('Portada cambiada');
    repintar();
  };
}

function menuPrincipal() {
  const acciones = [];
  if (yo.es_admin) acciones.push({ texto: 'Familia y accesos', valor: 'familia' });
  acciones.push({ texto: 'Salir', valor: 'salir' }, { texto: 'Cerrar', clase: 'primario', valor: null });
  ventana({ titulo: yo.nombre ? `Hola, ${yo.nombre}` : 'Opciones', html: `<p>${esc(yo.email)}</p>`, acciones }).then((v) => {
    if (v === 'familia') location.hash = '#/familia';
    if (v === 'salir') sb.auth.signOut();
  });
}

// ---------- Un álbum ----------
let vista = null; // estado del álbum abierto

// mio = uno de «Mis álbumes» (fotos de varias carpetas); si no, una carpeta
async function pintarAlbum(id, mio = false) {
  const { data: album, error } = await sb.from(mio ? 'mis_albumes_resumen' : 'albums_resumen').select('*').eq('id', id).maybeSingle();
  if (error || !album) { aviso(mio ? 'Ese álbum ya no existe' : 'Esa carpeta ya no existe'); location.hash = mio ? '#/mis' : '#/'; return; }
  vista = { album, mio, fotos: [], hayMas: true, cargando: false, seleccion: new Set(), seleccionando: false, mesAnterior: null };

  app.innerHTML = `
    <header class="cabecera">
      <a class="btn icono plano" href="#/${mio ? 'mis' : ''}" aria-label="Volver">${I.atras}</a>
      <h1>${esc(album.nombre)}<span class="sub" id="cuenta">${plural(album.num_fotos, 'foto', 'fotos')}${album.desde ? ' · ' + esc(rangoFechas(album.desde, album.hasta)) : ''}</span></h1>
      <button class="btn icono plano" id="menu-album" aria-label="Opciones del álbum">${I.menu}</button>
    </header>
    <main class="contenedor">
      <div class="barra">
        <button class="btn primario" id="anadir">${I.subir} Añadir fotos</button>
        <button class="btn" id="seleccionar">Seleccionar</button>
        <button class="btn" id="presentacion">▶ Presentación</button>
        ${album.num_fotos > 1 ? `<button class="btn" id="ordenar" title="Cambiar el orden de las fotos arrastrándolas">${I.ordenar} Ordenar</button>` : ''}
      </div>
      <div class="rejilla" id="rejilla"></div>
      <div id="centinela" style="height:1px"></div>
      <div id="estado"></div>
    </main>
    <div class="barra-seleccion" id="barra-sel" hidden>
      <b id="n-sel">0</b>
      <button class="btn" id="sel-pres" title="Presentación con las elegidas">▶<span class="txt"> Presentación</span></button>
      ${mio ? `<button class="btn" id="sel-quitar" title="Quitar del álbum (siguen en su carpeta)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg><span class="txt"> Quitar</span></button>` : `
      <button class="btn" id="sel-a-album" title="Añadir a uno de Mis álbumes">${I.estrella}<span class="txt"> A un álbum</span></button>
      <button class="btn" id="sel-mover" title="Mover a otra carpeta">${I.mover}<span class="txt"> Mover</span></button>
      <button class="btn peligro" id="sel-borrar" title="Borrar">${I.papelera}<span class="txt"> Borrar</span></button>`}
      <button class="btn plano icono" id="sel-cancelar" aria-label="Cancelar selección">${I.cerrar}</button>
    </div>`;

  $('#seleccionar').onclick = () => modoSeleccion(!vista.seleccionando);
  if ($('#ordenar')) $('#ordenar').onclick = modoOrdenar;
  $('#sel-cancelar').onclick = () => modoSeleccion(false);
  $('#menu-album').onclick = menuAlbum;
  $('#presentacion').onclick = () => verPresentacion();
  $('#sel-pres').onclick = () => verPresentacion(true);
  if (mio) {
    $('#anadir').onclick = () => anadirDeCarpetas();
    $('#sel-quitar').onclick = quitarDelMiAlbum;
  } else {
    $('#anadir').onclick = () => elegirArchivos({ albumId: id, albumNombre: album.nombre });
    $('#sel-borrar').onclick = borrarSeleccion;
    $('#sel-mover').onclick = moverSeleccion;
    $('#sel-a-album').onclick = async () => {
      const ids = [...vista.seleccion];
      if (!ids.length) return aviso('Toca las fotos que quieras añadir');
      if (await anadirAMiAlbum(ids)) modoSeleccion(false);
    };
    activarSoltar({ albumId: id, albumNombre: album.nombre });
  }

  $('#rejilla').addEventListener('click', (e) => {
    const m = e.target.closest('.miniatura');
    if (!m || vista.ordenando) return;
    const i = +m.dataset.i;
    if (vista.seleccionando) {
      const fid = vista.fotos[i].id;
      vista.seleccion.has(fid) ? vista.seleccion.delete(fid) : vista.seleccion.add(fid);
      m.classList.toggle('elegida', vista.seleccion.has(fid));
      $('#n-sel').textContent = vista.seleccion.size;
    } else abrirVisor(i);
  });

  if (!album.num_fotos && mio) {
    $('#estado').innerHTML = `<div class="vacio">${I.estrella}<h2>Álbum vacío</h2><p>Pulsa <b>Añadir fotos</b> y elige fotos de cualquier carpeta.</p></div>`;
    vista.hayMas = false;
    if (abrirSelectorAlEntrar) { abrirSelectorAlEntrar = false; anadirDeCarpetas(); }
    return;
  }
  if (!album.num_fotos) {
    $('#estado').innerHTML = `<div class="vacio">${I.foto}<h2>Carpeta vacía</h2><p>Pulsa <b>Añadir fotos</b>${matchMedia('(hover: hover)').matches ? ' o arrastra aquí fotos desde tu ordenador' : ''}.</p></div>`;
    vista.hayMas = false;
    return;
  }
  const obs = new IntersectionObserver((ents) => { if (ents[0].isIntersecting) cargarMasFotos(); }, { rootMargin: '1200px' });
  obs.observe($('#centinela'));
  vista.obs = obs;
  await cargarMasFotos();
}

async function cargarMasFotos() {
  const v = vista;
  if (!v || v.cargando || !v.hayMas) return;
  v.cargando = true;
  const desde = v.fotos.length;
  const { data, error } = await pedirEnOrden((o) => enOrden(sb.from(v.mio ? 'fotos_de_mis_albumes' : 'fotos')
    .select(`id, nombre_archivo, ruta_original, ruta_media, ruta_mini, tomada_en, ancho, alto, caras_analizadas${o ? ', orden' : ''}`)
    .eq(v.mio ? 'mi_album_id' : 'album_id', v.album.id), o)
    .range(desde, desde + TAM_PAGINA - 1));
  if (v !== vista) return;
  v.cargando = false;
  if (error) { aviso('No se pudieron cargar más fotos'); return; }
  v.hayMas = data.length === TAM_PAGINA;
  v.fotos.push(...data);
  const rejilla = $('#rejilla');
  if (!rejilla) return;
  const trozos = [];
  if (!desde) v.aMano = data[0]?.orden != null; // ordenado a mano: sin separadores de mes
  data.forEach((f, k) => {
    if (f.tomada_en && !v.aMano) {
      const mes = mesAnio(new Date(f.tomada_en));
      if (mes !== v.mesAnterior) { trozos.push(`<div class="separador-fecha">${mes}</div>`); v.mesAnterior = mes; }
    }
    trozos.push(`<button class="miniatura" data-i="${desde + k}" aria-label="Foto ${desde + k + 1}"><img alt="" loading="lazy" decoding="async" data-ruta="${esc(f.ruta_mini)}"><span class="marca"></span></button>`);
  });
  rejilla.insertAdjacentHTML('beforeend', trozos.join(''));
  try {
    const urls = await urlsFirmadas(data.map((f) => f.ruta_mini));
    rejilla.querySelectorAll('img[data-ruta]:not([src])').forEach((img) => {
      img.onload = () => img.classList.add('lista');
      img.src = urls[img.dataset.ruta];
    });
  } catch { aviso('No se pudieron cargar las miniaturas'); }
  // si la pantalla aún no está llena, seguir cargando
  if (v.hayMas && $('#centinela').getBoundingClientRect().top < innerHeight + 1200) cargarMasFotos();
}

function modoSeleccion(activo) {
  vista.seleccionando = activo;
  vista.seleccion.clear();
  $('#rejilla').classList.toggle('seleccionando', activo);
  app.querySelectorAll('.miniatura.elegida').forEach((m) => m.classList.remove('elegida'));
  $('#barra-sel').hidden = !activo;
  $('#n-sel').textContent = '0';
  $('#seleccionar').textContent = activo ? 'Terminar' : 'Seleccionar';
}

// ---------- Cambiar el orden arrastrando las fotos (dedo o ratón) ----------
async function modoOrdenar() {
  const v = vista;
  if (v.seleccionando) modoSeleccion(false);
  aviso('Cargando todas las fotos…', 60000);
  while (v.hayMas && v === vista) {
    if (v.cargando) await new Promise((r) => setTimeout(r, 120));
    else await cargarMasFotos();
  }
  if (v !== vista) return;
  if (!hayOrden) {
    aviso('Falta un paso en Supabase para poder guardar el orden', 6000);
    return;
  }
  const tactil = !matchMedia('(hover: hover)').matches;
  aviso(tactil ? 'Mantén el dedo sobre una foto y arrástrala' : 'Arrastra las fotos con el ratón', 4000);
  v.ordenando = true; v.cambiado = false; v.porFecha = false;
  const rejilla = $('#rejilla');
  rejilla.classList.add('ordenando');
  $('main .barra').hidden = true;
  app.insertAdjacentHTML('beforeend', `<div class="barra-seleccion barra-orden" id="barra-orden">
      <span class="txt-orden">${tactil ? 'Mantén pulsada y arrastra' : 'Arrastra las fotos'}</span>
      <button class="btn" id="ord-fecha" title="Volver a ponerlas por fecha">Por fecha</button>
      <button class="btn" id="ord-cancelar">Cancelar</button>
      <button class="btn primario" id="ord-guardar">Guardar</button>
    </div>`);
  const salir = () => pintarAlbum(v.album.id, v.mio);
  $('#ord-cancelar').onclick = salir;
  $('#ord-fecha').onclick = () => {
    const clave = (f) => `${f.tomada_en || '9'}\u0000${f.nombre_archivo}`;
    [...rejilla.querySelectorAll('.miniatura')]
      .sort((a, b) => clave(v.fotos[a.dataset.i]).localeCompare(clave(v.fotos[b.dataset.i])))
      .forEach((m) => rejilla.appendChild(m));
    v.cambiado = true; v.porFecha = true;
    aviso('Puestas por fecha. Pulsa Guardar para dejarlo así.');
  };
  $('#ord-guardar').onclick = async () => {
    if (!v.cambiado) return salir();
    const ids = [...rejilla.querySelectorAll('.miniatura')].map((m) => v.fotos[m.dataset.i].id);
    $('#ord-guardar').disabled = true;
    aviso('Guardando el orden…', 60000);
    const { error } = await sb.rpc(v.mio ? 'ordenar_mi_album' : 'ordenar_carpeta', { p_album: v.album.id, p_ids: v.porFecha ? [] : ids });
    if (error) {
      $('#ord-guardar').disabled = false;
      return aviso(faltaOrden(error) ? 'Falta un paso en Supabase para poder guardar el orden' : 'No se pudo guardar el orden. Vuelve a intentarlo.', 6000);
    }
    muestrasAlbum.delete(v.album.id);
    aviso(v.porFecha ? 'Vuelven a ir por fecha' : 'Orden guardado');
    salir();
  };
  activarArrastre(rejilla, () => { v.cambiado = true; v.porFecha = false; });
}

function activarArrastre(rejilla, alCambiar) {
  let arr = null;    // foto que se está arrastrando
  let espera = null; // dedo o ratón pulsado, aún sin arrastrar
  const coger = (m, x, y) => {
    const r = m.getBoundingClientRect();
    const f = m.cloneNode(true);
    f.classList.add('fantasma');
    f.style.width = r.width + 'px'; f.style.height = r.height + 'px';
    document.body.appendChild(f);
    m.classList.add('arrastrando');
    arr = { m, f, dx: x - r.left, dy: y - r.top, x, y, raf: 0, movida: false };
    try { navigator.vibrate?.(15); } catch {}
    mover(x, y);
    arr.raf = requestAnimationFrame(desplazar);
  };
  const mover = (x, y) => {
    arr.x = x; arr.y = y;
    arr.f.style.transform = `translate(${x - arr.dx}px, ${y - arr.dy}px) scale(1.08)`;
    const debajo = document.elementFromPoint(x, y);
    const bajo = debajo?.closest?.('.miniatura');
    let ref;
    if (bajo && rejilla.contains(bajo)) {
      if (bajo === arr.m) return;
      const r = bajo.getBoundingClientRect();
      ref = x < r.left + r.width / 2 ? bajo : bajo.nextElementSibling;
    } else {
      // en el hueco tras la última foto: al final
      const ult = rejilla.lastElementChild;
      const r = ult?.getBoundingClientRect();
      if (!r || !(y > r.bottom || (y > r.top && x > r.right)) || !rejilla.contains(debajo)) return;
      ref = null;
    }
    if (ref === arr.m || ref === arr.m.nextElementSibling) return;
    rejilla.insertBefore(arr.m, ref);
    arr.movida = true;
  };
  // si el dedo o el ratón se acercan al borde de la pantalla, la página se desplaza
  const desplazar = () => {
    if (!arr) return;
    const arriba = 90, abajo = innerHeight - 120;
    let vel = 0;
    if (arr.y < arriba) vel = -Math.min(22, (arriba - arr.y) / 3);
    else if (arr.y > abajo) vel = Math.min(22, (arr.y - abajo) / 3);
    if (vel) { scrollBy(0, vel); mover(arr.x, arr.y); }
    arr.raf = requestAnimationFrame(desplazar);
  };
  const soltar = () => {
    if (espera?.t) clearTimeout(espera.t);
    espera = null;
    if (!arr) return;
    cancelAnimationFrame(arr.raf);
    arr.f.remove();
    arr.m.classList.remove('arrastrando');
    if (arr.movida) alCambiar();
    arr = null;
  };

  // ratón (y lápiz)
  rejilla.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const m = e.target.closest('.miniatura');
    if (!m) return;
    e.preventDefault();
    espera = { m, x: e.clientX, y: e.clientY };
    const mov = (ev) => {
      if (arr) return mover(ev.clientX, ev.clientY);
      if (espera && Math.hypot(ev.clientX - espera.x, ev.clientY - espera.y) > 4) coger(espera.m, ev.clientX, ev.clientY);
    };
    const fin = () => { removeEventListener('pointermove', mov); removeEventListener('pointerup', fin); removeEventListener('pointercancel', fin); soltar(); };
    addEventListener('pointermove', mov);
    addEventListener('pointerup', fin);
    addEventListener('pointercancel', fin);
  });

  // dedo: mantener pulsado un momento y arrastrar; si se mueve enseguida, la página se desplaza
  rejilla.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) return soltar();
    const m = e.target.closest('.miniatura');
    if (!m) return;
    const t = e.touches[0];
    espera = { m, x: t.clientX, y: t.clientY };
    espera.t = setTimeout(() => { if (espera) { const { m: mm, x, y } = espera; espera = null; coger(mm, x, y); } }, 300);
  }, { passive: true });
  rejilla.addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    if (arr) { e.preventDefault(); mover(t.clientX, t.clientY); return; }
    if (espera && Math.hypot(t.clientX - espera.x, t.clientY - espera.y) > 10) { clearTimeout(espera.t); espera = null; }
  }, { passive: false });
  rejilla.addEventListener('touchend', soltar);
  rejilla.addEventListener('touchcancel', soltar);
  rejilla.addEventListener('contextmenu', (e) => e.preventDefault());
  rejilla.addEventListener('dragstart', (e) => e.preventDefault());
}

async function borrarFotos(fotos) {
  const rutas = fotos.flatMap((f) => [f.ruta_original, f.ruta_media, f.ruta_mini]).filter(Boolean);
  const idsFotos = fotos.map((f) => f.id);
  for (let i = 0; i < idsFotos.length; i += 200) {
    const { data } = await sb.from('caras').select('ruta_mini').in('foto_id', idsFotos.slice(i, i + 200));
    (data || []).forEach((c) => c.ruta_mini && rutas.push(c.ruta_mini));
  }
  for (let i = 0; i < rutas.length; i += 100) {
    const { error } = await sb.storage.from(BUCKET).remove(rutas.slice(i, i + 100));
    if (error) throw error;
  }
  const ids = fotos.map((f) => f.id);
  for (let i = 0; i < ids.length; i += 200) {
    const { error } = await sb.from('fotos').delete().in('id', ids.slice(i, i + 200));
    if (error) throw error;
  }
}

async function borrarSeleccion() {
  const fotos = vista.fotos.filter((f) => vista.seleccion.has(f.id));
  if (!fotos.length) return aviso('Toca las fotos que quieras borrar');
  if (!(await confirmar(`¿Borrar ${plural(fotos.length, 'foto', 'fotos')}?`, 'Se borrarán para toda la familia. No se puede deshacer.'))) return;
  try { await borrarFotos(fotos); aviso(`${plural(fotos.length, 'foto borrada', 'fotos borradas')}`); }
  catch { aviso('No se pudieron borrar todas las fotos'); }
  pintarAlbum(vista.album.id);
}

// Fotos sueltas (sin carpeta): se pregunta a qué álbum van, nuevo o existente
async function subirSueltas(files) {
  const fotos = files.filter((f) => !f.name.startsWith('.') && esImagen(f));
  if (!fotos.length) return aviso(files.some((f) => EXT_VIDEO.test(f.name)) ? 'Solo hay vídeos: de momento la app guarda fotos' : 'No se encontraron fotos');
  const { data: albs } = await sb.from('albums_resumen').select('id, nombre, num_fotos').order('nombre');
  const lista = albs || [];
  const n = plural(fotos.length, 'foto', 'fotos');
  const r = await ventana({
    titulo: `¿Dónde guardo ${fotos.length < 2 ? 'esta foto' : `estas ${n}`}?`,
    html: `<label class="nota" for="nuevo-alb">En un álbum nuevo</label>
      <div class="fila-nuevo"><input id="nuevo-alb" class="campo" maxlength="200" placeholder="Nombre del álbum" enterkeyhint="done"><button class="btn primario" data-crear>Crear</button></div>
      ${lista.length ? `<p class="nota">O en uno que ya existe</p>
      <ul class="lista-sel">${lista.map((x) => `<li class="clic" data-id="${x.id}"><span>${esc(x.nombre)}</span><small>${x.num_fotos}</small></li>`).join('')}</ul>` : ''}
      ${fotos.length > 1 ? '<p class="nota-fecha">¿Son de fechas distintas? <button class="enlace" data-fecha="mes">Repartir por meses</button> · <button class="enlace" data-fecha="anio">por años</button></p>' : ''}`,
    acciones: [{ texto: 'Cancelar', valor: null }],
    alAbrir: (v, cerrar) => {
      const inp = v.querySelector('#nuevo-alb');
      const crear = () => { const t = inp.value.trim(); if (!t) { inp.focus(); return aviso('Escribe el nombre del álbum'); } cerrar({ nombre: t }); };
      v.querySelector('[data-crear]').onclick = crear;
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') crear(); });
      v.querySelectorAll('li[data-id]').forEach((li) => (li.onclick = () => cerrar({ id: li.dataset.id, nombre: li.querySelector('span').textContent })));
      v.querySelectorAll('[data-fecha]').forEach((b) => (b.onclick = () => cerrar({ modo: b.dataset.fecha })));
    },
  });
  if (!r) return;
  if (!r.modo) return prepararSubida([{ nombre: r.nombre, albumId: r.id || null, archivos: fotos }], true);
  const modo = r.modo;
  {
    const grupos = new Map();
    for (let i = 0; i < fotos.length; i++) {
      if (i % 25 === 0) aviso(`Leyendo fechas… ${i.toLocaleString('es-ES')} de ${fotos.length.toLocaleString('es-ES')}`, 60000);
      const d = await leerFechaExif(fotos[i]);
      const nombre = !d ? 'Sin fecha'
        : modo === 'anio' ? String(d.getFullYear())
        : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')} ${MESES[d.getMonth()][0].toUpperCase()}${MESES[d.getMonth()].slice(1)}`;
      if (!grupos.has(nombre)) grupos.set(nombre, []);
      grupos.get(nombre).push(fotos[i]);
    }
    $('#aviso').hidden = true;
    return prepararSubida([...grupos].sort(([a], [b]) => a.localeCompare(b)).map(([nombre, archivos]) => ({ nombre, albumId: null, archivos })));
  }
}

async function elegirAlbum(titulo, excluir) {
  const { data } = await sb.from('albums_resumen').select('id, nombre, num_fotos').order('nombre');
  const lista = (data || []).filter((a) => a.id !== excluir);
  return ventana({
    titulo,
    html: `<ul class="lista-sel">${lista.map((a) => `<li class="clic" data-id="${a.id}"><span>${esc(a.nombre)}</span><small>${a.num_fotos}</small></li>`).join('') || '<li>No hay otros álbumes</li>'}</ul>`,
    acciones: [{ texto: 'Nuevo álbum…', valor: 'nuevo' }, { texto: 'Cancelar', valor: null }],
    alAbrir: (v, cerrar) => v.querySelectorAll('li[data-id]').forEach((li) => (li.onclick = () => cerrar(li.dataset.id))),
  }).then(async (r) => {
    if (r !== 'nuevo') return r;
    const nombre = await pedirTexto('Nuevo álbum', '', 'Nombre del álbum', 'Crear');
    if (!nombre) return null;
    const { data: a } = await sb.from('albums').insert({ nombre }).select('id').single();
    return a?.id || null;
  });
}

async function moverSeleccion() {
  const ids = [...vista.seleccion];
  if (!ids.length) return aviso('Toca las fotos que quieras mover');
  const destino = await elegirAlbum(`Mover ${plural(ids.length, 'foto', 'fotos')} a…`, vista.album.id);
  if (!destino) return;
  let fallos = 0;
  for (let i = 0; i < ids.length; i += 200) {
    const { error } = await sb.from('fotos').update(hayOrden ? { album_id: destino, orden: null } : { album_id: destino }).in('id', ids.slice(i, i + 200));
    if (error) fallos++;
  }
  // quitar la portada si se ha movido
  if (ids.includes(vista.album.portada_id)) await sb.from('albums').update({ portada_id: null }).eq('id', vista.album.id);
  aviso(fallos ? 'Algunas fotos no se movieron (puede que ya hubiera una con el mismo nombre)' : 'Fotos movidas');
  pintarAlbum(vista.album.id);
}

async function menuAlbum() {
  const a = vista.album;
  if (vista.mio) return menuMiAlbum();
  const r = await ventana({
    titulo: a.nombre,
    html: `<p>${plural(a.num_fotos, 'foto', 'fotos')}</p>`,
    acciones: [
      { texto: 'Borrar álbum', clase: 'peligro', valor: 'borrar' },
      { texto: 'Cambiar nombre', valor: 'nombre' },
      { texto: 'Hacer un fotolibro', valor: 'libro' },
      { texto: '▶ Presentación con música', valor: 'presentacion' },
      { texto: 'Buscar caras en el álbum', valor: 'caras' },
      { texto: 'Cerrar', clase: 'primario', valor: null },
    ],
  });
  if (r === 'libro') { location.hash = `#/libro/nuevo?a=${a.id}`; return; }
  if (r === 'presentacion') return verPresentacion();
  if (r === 'caras') return buscarEnAlbum(a.id);
  if (r === 'nombre') {
    const nombre = await pedirTexto('Cambiar nombre', a.nombre);
    if (!nombre || nombre === a.nombre) return;
    const { error } = await sb.from('albums').update({ nombre }).eq('id', a.id);
    if (error) return aviso('No se pudo cambiar el nombre');
    pintarAlbum(a.id);
  }
  if (r === 'borrar') {
    if (!(await confirmar(`¿Borrar «${a.nombre}»?`, `Se borrará el álbum y sus ${plural(a.num_fotos, 'foto', 'fotos')} para toda la familia. No se puede deshacer.`, 'Borrar álbum'))) return;
    aviso('Borrando álbum…', 60000);
    try {
      for (;;) {
        const { data, error } = await sb.from('fotos').select('id, ruta_original, ruta_media, ruta_mini').eq('album_id', a.id).limit(500);
        if (error) throw error;
        if (!data.length) break;
        await borrarFotos(data);
      }
      const { error } = await sb.from('albums').delete().eq('id', a.id);
      if (error) throw error;
      aviso('Álbum borrado');
      location.hash = '#/';
    } catch {
      aviso('No se pudo borrar todo el álbum. Vuelve a intentarlo.');
      pintarAlbum(a.id);
    }
  }
}

// ---------- Visor a pantalla completa ----------
let visor = null;
function pantallaCompleta() {
  if (!visor) return;
  const fs = document.fullscreenElement || document.webkitFullscreenElement;
  if (fs) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else (visor.el.requestFullscreen || visor.el.webkitRequestFullscreen)?.call(visor.el);
}
document.addEventListener('fullscreenchange', () => setTimeout(colocarCapa, 50));

function cerrarVisor() {
  if (!visor) return;
  if (document.fullscreenElement) document.exitFullscreen?.();
  visor.el.remove();
  document.removeEventListener('keydown', visor.tecla);
  visor = null;
}

async function abrirVisor(i) {
  cerrarVisor();
  visorConCaras = false;
  const el = document.createElement('div');
  el.className = 'visor';
  el.innerHTML = `
    <div class="arriba">
      <button class="btn icono" data-a="cerrar" aria-label="Cerrar">${I.cerrar}</button>
      <div class="info"><b id="v-titulo"></b><span id="v-fecha"></span><div id="v-personas" class="chips"></div></div>
      ${document.fullscreenEnabled || document.webkitFullscreenEnabled ? `<button class="btn icono pantalla" data-a="pantalla" aria-label="Pantalla completa" title="Pantalla completa (F)">${I.ampliar}</button>` : ''}
    </div>
    <div class="escena"><img id="v-img" alt=""><div class="capa-caras" id="v-capa"></div>
      <button class="btn icono flecha izq" data-a="ant" aria-label="Anterior">${I.izq}</button>
      <button class="btn icono flecha der" data-a="sig" aria-label="Siguiente">${I.der}</button>
    </div>
    <div class="abajo">
      <button class="btn" data-a="bajar">${I.bajar} Descargar</button>
      <button class="btn" data-a="portada">${I.estrella} Portada</button>
      <button class="btn ${visorConCaras ? 'activa-caras' : ''}" data-a="caras">${I.persona} Caras</button>
      <button class="btn" data-a="marcar" ${visorConCaras ? '' : 'hidden'}>${I.mas} Marcar cara</button>
      ${vista?.mio ? `<button class="btn" data-a="borrar">${I.cerrar} Quitar del álbum</button>` : `<button class="btn" data-a="borrar">${I.papelera} Borrar</button>`}
    </div>`;
  document.body.appendChild(el);
  const tecla = (e) => {
    if (e.key === 'Escape') cerrarVisor();
    if (e.key === 'ArrowLeft') mostrar(visor.i - 1);
    if (e.key === 'ArrowRight') mostrar(visor.i + 1);
    if ((e.key === 'f' || e.key === 'F') && !e.target.closest?.('input')) pantallaCompleta();
  };
  document.addEventListener('keydown', tecla);
  visor = { el, i, tecla };

  el.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    const f = vista.fotos[visor?.i];
    if (!a || !f) return;
    if (a === 'cerrar') cerrarVisor();
    if (a === 'marcar') modoDibujo(!visor.dibujando);
    if (a === 'pantalla') pantallaCompleta();
    if (a === 'caras') {
      visorConCaras = !visorConCaras;
      el.querySelector('[data-a=caras]').classList.toggle('activa-caras', visorConCaras);
      el.querySelector('[data-a=marcar]').hidden = !visorConCaras;
      modoDibujo(false);
      pintarCajas(f, visor.i);
    }
    if (a === 'ant') mostrar(visor.i - 1);
    if (a === 'sig') mostrar(visor.i + 1);
    if (a === 'bajar') {
      const ruta = f.ruta_original || f.ruta_media;
      const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(ruta, 600, { download: f.nombre_archivo });
      if (error) return aviso('No se pudo descargar');
      const enlace = document.createElement('a');
      enlace.href = data.signedUrl; enlace.rel = 'noopener';
      document.body.appendChild(enlace); enlace.click(); enlace.remove();
    }
    if (a === 'portada') {
      if (f.id === vista.album.portada_id) return aviso('Esta foto ya es la portada del álbum');
      const ok = await ventana({ titulo: '¿Poner esta foto de portada?', html: `<p>Será la portada de «${esc(vista.album.nombre)}» para toda la familia.</p>`,
        acciones: [{ texto: 'Cancelar', valor: false }, { texto: 'Poner de portada', clase: 'primario', valor: true }] });
      if (!ok) return;
      const { error } = await sb.from(vista.mio ? 'mis_albumes' : 'albums').update({ portada_id: f.id }).eq('id', vista.album.id);
      if (!error) { vista.album.portada_id = f.id; el.querySelector('[data-a=portada]').classList.add('activa'); }
      aviso(error ? 'No se pudo cambiar la portada' : 'Portada del álbum cambiada');
    }
    if (a === 'borrar' && vista.mio) {
      const { error } = await sb.from('mis_albumes_fotos').delete().eq('mi_album_id', vista.album.id).eq('foto_id', f.id);
      if (error) return aviso('No se pudo quitar');
      aviso('Quitada del álbum (sigue en su carpeta)');
      cerrarVisor();
      pintarAlbum(vista.album.id, true);
      return;
    }
    if (a === 'borrar') {
      if (!(await confirmar('¿Borrar esta foto?', 'Se borrará para toda la familia. No se puede deshacer.'))) return;
      try {
        await borrarFotos([f]);
        aviso('Foto borrada');
        const pos = visor.i;
        cerrarVisor();
        pintarAlbum(vista.album.id);
        void pos;
      } catch { aviso('No se pudo borrar la foto'); }
    }
  });

  // Barras que se esconden: tocar la foto las muestra/oculta; con ratón se esconden solas
  const escena = el.querySelector('.escena');
  escena.addEventListener('click', (e) => {
    if (e.target.closest('.caja, .flecha') || visor?.dibujando) return;
    if (matchMedia('(hover: none)').matches) el.classList.toggle('limpio');
  });
  let reposo = null;
  el.addEventListener('mousemove', () => {
    el.classList.remove('limpio');
    clearTimeout(reposo);
    reposo = setTimeout(() => { if (visor?.el === el && !visor.dibujando && !document.querySelector('.velo') && !el.querySelector('.arriba:hover, .abajo:hover, .flecha:hover')) el.classList.add('limpio'); }, 2500);
  });

  // Deslizar con el dedo
  let x0 = null, y0 = null;
  escena.addEventListener('touchstart', (e) => { if (e.touches.length === 1) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, { passive: true });
  escena.addEventListener('touchend', (e) => {
    if (x0 === null || visor?.dibujando) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) mostrar(visor.i + (dx < 0 ? 1 : -1));
    else if (dy > 120 && Math.abs(dy) > Math.abs(dx)) cerrarVisor();
  });

  mostrar(i);
}

let visorConCaras = false; // las caras solo se enseñan al pulsar «Caras» (y se apagan al cerrar la foto)

function colocarCapa() {
  if (!visor) return;
  const img = visor.el.querySelector('#v-img'), capa = visor.el.querySelector('#v-capa');
  const W = img.clientWidth, H = img.clientHeight, nw = img.naturalWidth || 1, nh = img.naturalHeight || 1;
  const k = Math.min(W / nw, H / nh), w = nw * k, h = nh * k;
  Object.assign(capa.style, { left: (W - w) / 2 + 'px', top: (H - h) / 2 + 'px', width: w + 'px', height: h + 'px' });
}
window.addEventListener('resize', colocarCapa);

async function pintarCajas(f, i) {
  if (!visor) return;
  const capa = visor.el.querySelector('#v-capa');
  capa.querySelectorAll('.caja').forEach((b) => b.remove());
  if (!visorConCaras) return;
  colocarCapa();
  let lista;
  try {
    lista = await (await caras()).carasDeFoto(f, (t) => aviso(t, 8000));
  } catch (e) { console.error(e); aviso(`No se pudieron cargar las caras (${e?.message || e}). Puedes marcarlas a mano con «Marcar cara».`, 8000); return; }
  if (visor?.i !== i || !visorConCaras) return;
  $('#aviso').hidden = true;
  if (!lista.length) aviso('No he encontrado caras. Pulsa «Marcar cara» y dibuja un recuadro sobre ella.', 5000);
  else if (lista.every((c) => c.descartada)) aviso('Las caras de esta foto estaban ignoradas. Tócalas para ponerles nombre.', 5000);
  capa.querySelectorAll('.caja').forEach((b) => b.remove());
  capa.insertAdjacentHTML('afterbegin', lista.map((c, k) => {
    const nombre = c.persona?.nombre;
    const etiqueta = nombre ? esc(nombre) : c.descartada ? 'Ignorada' : c.sugerida ? `¿${esc(c.sugerida.nombre)}?` : '¿Quién es?';
    return `<button class="caja ${nombre ? 'con-nombre' : c.descartada ? 'ignorada' : ''}" data-k="${k}" style="left:${c.x * 100}%;top:${c.y * 100}%;width:${c.w * 100}%;height:${c.h * 100}%"><span>${etiqueta}</span></button>`;
  }).join(''));
  colocarCapa();
  capa.onclick = async (e) => {
    const b = e.target.closest('.caja');
    if (!b || visor?.dibujando) return;
    e.stopPropagation();
    const c = lista[+b.dataset.k];
    // recorte de la cara para la ventana
    const img = visor.el.querySelector('#v-img');
    let recorte = null;
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 160;
      const lado = Math.max(c.w * img.naturalWidth, c.h * img.naturalHeight) * 1.4;
      const cx = (c.x + c.w / 2) * img.naturalWidth, cy = (c.y + c.h / 2) * img.naturalHeight;
      cv.getContext('2d').drawImage(img, cx - lado / 2, cy - lado / 2, lado, lado, 0, 0, 160, 160);
      recorte = cv.toDataURL('image/jpeg', 0.85);
    } catch { /* sin recorte */ }
    if (await (await caras()).editarCara(c, recorte)) { pintarCajas(f, i); pintarChips(f, i); caraMarcada(f); }
  };
}

// Tras poner nombre a caras en un par de fotos, ofrecer buscarlas en el resto del álbum
const fotosMarcadas = new Map(); // album_id -> Set(foto_id)
const yaOfrecido = new Set();
async function caraMarcada(f) {
  const albumId = vista.album?.id;
  if (!albumId || yaOfrecido.has(albumId) || vista.album.num_fotos < 3) return;
  if (!fotosMarcadas.has(albumId)) fotosMarcadas.set(albumId, new Set());
  const marcadas = fotosMarcadas.get(albumId);
  marcadas.add(f.id);
  if (marcadas.size < 2) return;
  yaOfrecido.add(albumId);
  const ok = await ventana({
    titulo: '¿Busco a estas personas en el resto del álbum?',
    html: `<p>Ya has puesto nombre a caras en ${marcadas.size} fotos. Puedo revisar las demás fotos de «${esc(vista.album.nombre)}» y etiquetar solas las caras que reconozca.</p>
      <p class="nota">Las que no tenga claras te las dejo en Caras para que las confirmes.</p>`,
    acciones: [{ texto: 'Ahora no', valor: false }, { texto: 'Buscar en el álbum', clase: 'primario', valor: true }],
  });
  if (ok) buscarEnAlbum(albumId);
}
async function buscarEnAlbum(albumId) {
  const m = await caras();
  await m.buscarEnAlbum(albumId, vista.album?.id === albumId ? vista.album.nombre : 'el álbum');
  if (visor && vista.fotos[visor.i]) { const f = vista.fotos[visor.i]; pintarCajas(f, visor.i); pintarChips(f, visor.i); }
}

// Dibujar a mano un recuadro sobre una cara que el detector no vio
function modoDibujo(si) {
  if (!visor) return;
  visor.dibujando = si;
  const capa = visor.el.querySelector('#v-capa');
  capa.classList.toggle('dibujando', si);
  const bm = visor.el.querySelector('[data-a=marcar]');
  if (bm) { bm.classList.toggle('activa-caras', si); bm.lastChild.textContent = si ? ' Cancelar' : ' Marcar cara'; }
  visor.el.classList.toggle('dibujo', si);
  visor.el.classList.remove('limpio');
  if (si) aviso('Arrastra sobre la cara para dibujar un recuadro', 4000);
  capa.querySelector('.caja-nueva')?.remove();
  if (!si) { capa.onpointerdown = null; return; }
  colocarCapa();
  capa.onpointerdown = (e) => {
    e.preventDefault();
    const r = capa.getBoundingClientRect();
    const x0 = (e.clientX - r.left) / r.width, y0 = (e.clientY - r.top) / r.height;
    const nueva = document.createElement('div');
    nueva.className = 'caja-nueva';
    capa.appendChild(nueva);
    let caja = null;
    const mover = (ev) => {
      const x1 = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), y1 = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
      caja = { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
      Object.assign(nueva.style, { left: caja.x * 100 + '%', top: caja.y * 100 + '%', width: caja.w * 100 + '%', height: caja.h * 100 + '%' });
    };
    const soltar = async () => {
      capa.removeEventListener('pointermove', mover);
      capa.removeEventListener('pointerup', soltar);
      if (!caja || caja.w * r.width < 15 || caja.h * r.height < 15) { nueva.remove(); return; }
      const f = vista.fotos[visor.i], i = visor.i;
      modoDibujo(false);
      capa.appendChild(nueva);
      const ok = await (await caras()).crearCaraManual(f, caja);
      nueva.remove();
      if (ok && visor?.i === i) { pintarCajas(f, i); pintarChips(f, i); }
      if (ok) caraMarcada(f);
    };
    capa.setPointerCapture?.(e.pointerId);
    capa.addEventListener('pointermove', mover);
    capa.addEventListener('pointerup', soltar);
  };
}

function pintarChips(f, i) {
  const chips = visor.el.querySelector('#v-personas');
  caras().then((m) => m.personasEnFoto(f.id)).then((ps) => {
    if (visor?.i === i) chips.innerHTML = ps.map((p) => `<a class="chip" href="#/persona/${p.id}">${esc(p.nombre)}</a>`).join('');
  }).catch(() => {});
}

async function mostrar(i) {
  if (!visor) return;
  if (i >= vista.fotos.length - 3 && vista.hayMas) await cargarMasFotos();
  if (i < 0 || i >= vista.fotos.length) return;
  visor.i = i;
  const f = vista.fotos[i];
  const img = visor.el.querySelector('#v-img');
  visor.el.querySelector('#v-titulo').textContent = `${i + 1} de ${vista.album.num_fotos.toLocaleString('es-ES')}`;
  visor.el.querySelector('#v-fecha').textContent = f.tomada_en ? fechaLarga(new Date(f.tomada_en)) : f.nombre_archivo;
  visor.el.querySelector('[data-a=ant]').hidden = i === 0;
  visor.el.querySelector('[data-a=portada]').classList.toggle('activa', f.id === vista.album.portada_id);
  visor.el.querySelector('#v-personas').innerHTML = '';
  modoDibujo(false);
  visor.el.querySelector('#v-capa').innerHTML = '';
  pintarChips(f, i);
  visor.el.querySelector('[data-a=sig]').hidden = i >= vista.fotos.length - 1 && !vista.hayMas;
  const vecinos = [i - 1, i + 1].map((k) => vista.fotos[k]).filter(Boolean);
  try {
    const urls = await urlsFirmadas([f.ruta_mini, f.ruta_media, ...vecinos.map((v) => v.ruta_media)]);
    if (visor?.i !== i) return;
    img.src = urls[f.ruta_mini]; // se ve al instante (borrosa) mientras llega la buena
    img.crossOrigin = 'anonymous';
    const buena = new Image();
    buena.crossOrigin = 'anonymous';
    buena.onload = () => { if (visor?.i === i) { img.src = buena.src; img.onload = () => { colocarCapa(); img.onload = null; }; pintarCajas(f, i); } };
    buena.src = urls[f.ruta_media];
    vecinos.forEach((v) => { new Image().src = urls[v.ruta_media]; }); // precargar
  } catch { aviso('No se pudo cargar la foto'); }
}

// ---------- Elegir o soltar archivos ----------
const EXT_IMAGEN = /\.(jpe?g|png|heic|heif|webp|gif|tiff?|bmp|avif)$/i;
const EXT_VIDEO = /\.(mov|mp4|m4v|avi|3gp|mkv|webm)$/i;
const esImagen = (f) => EXT_IMAGEN.test(f.name) || (f.type.startsWith('image/') && !EXT_VIDEO.test(f.name));

function elegirArchivos({ carpetas = false, albumId = null, albumNombre = '' }) {
  const input = document.createElement('input');
  input.type = 'file';
  input.multiple = true;
  if (carpetas) { input.webkitdirectory = true; }
  else input.accept = 'image/*,.heic,.heif';
  input.onchange = () => {
    const archivos = [...input.files].map((f) => ({ file: f, ruta: f.webkitRelativePath || f.name }));
    if (carpetas) prepararCarpetas(archivos);
    else if (!albumId) subirSueltas(archivos.map((a) => a.file));
    else prepararSubida([{ nombre: albumNombre, albumId, archivos: archivos.map((a) => a.file) }]);
  };
  input.click();
}

// Cada carpeta se convierte en un álbum. Si eliges una carpeta que contiene carpetas,
// cada subcarpeta es un álbum; las fotos sueltas van a un álbum con el nombre de la carpeta.
function agruparPorCarpeta(archivos) {
  const grupos = new Map();
  for (const { file, ruta } of archivos) {
    const partes = ruta.split('/').filter(Boolean);
    if (partes.some((p) => p.startsWith('.'))) continue; // archivos ocultos del Mac
    let nombre;
    if (partes.length <= 1) nombre = 'Fotos sueltas';
    else if (partes.length === 2) nombre = partes[0];
    else nombre = partes[1];
    if (!grupos.has(nombre)) grupos.set(nombre, []);
    grupos.get(nombre).push(file);
  }
  return [...grupos].map(([nombre, archivos]) => ({ nombre, albumId: null, archivos }));
}

function prepararCarpetas(archivos) {
  const grupos = agruparPorCarpeta(archivos);
  if (!grupos.length) return aviso('No se encontraron fotos en esa carpeta');
  prepararSubida(grupos);
}

async function leerEntrada(entrada, ruta = '') {
  if (entrada.isFile) {
    const file = await new Promise((ok, mal) => entrada.file(ok, mal));
    return [{ file, ruta: ruta + file.name }];
  }
  if (entrada.isDirectory) {
    const lector = entrada.createReader();
    const hijos = [];
    for (;;) {
      const lote = await new Promise((ok, mal) => lector.readEntries(ok, mal));
      if (!lote.length) break;
      hijos.push(...lote);
    }
    const res = [];
    for (const h of hijos) res.push(...(await leerEntrada(h, `${ruta}${entrada.name}/`)));
    return res;
  }
  return [];
}

function activarSoltar(destino) {
  document.ondragover = (e) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    if (!$('.soltar')) document.body.insertAdjacentHTML('beforeend', `<div class="soltar">${destino ? `Suelta para añadir a «${esc(destino.albumNombre)}»` : 'Suelta carpetas para crear álbumes'}</div>`);
  };
  document.ondragleave = (e) => { if (!e.relatedTarget) $('.soltar')?.remove(); };
  document.ondrop = async (e) => {
    e.preventDefault();
    $('.soltar')?.remove();
    const entradas = [...e.dataTransfer.items].map((it) => it.webkitGetAsEntry?.()).filter(Boolean);
    let archivos = [];
    if (entradas.length) for (const en of entradas) archivos.push(...(await leerEntrada(en)));
    else archivos = [...e.dataTransfer.files].map((f) => ({ file: f, ruta: f.name }));
    if (destino) prepararSubida([{ nombre: destino.albumNombre, albumId: destino.albumId, archivos: archivos.filter((a) => !a.ruta.split('/').some((p) => p.startsWith('.'))).map((a) => a.file) }]);
    else if (archivos.every((a) => !a.ruta.includes('/'))) subirSueltas(archivos.map((a) => a.file));
    else prepararCarpetas(archivos);
  };
}

async function prepararSubida(grupos, directo = false) {
  for (const g of grupos) {
    g.videos = g.archivos.filter((f) => EXT_VIDEO.test(f.name)).length;
    g.archivos = g.archivos.filter(esImagen);
  }
  grupos = grupos.filter((g) => g.archivos.length || g.videos);
  const totalFotos = grupos.reduce((s, g) => s + g.archivos.length, 0);
  const totalVideos = grupos.reduce((s, g) => s + g.videos, 0);
  if (!totalFotos) return aviso(totalVideos ? 'Solo hay vídeos: de momento la app guarda fotos' : 'No se encontraron fotos');

  // ¿qué álbumes existen ya con ese nombre?
  const { data: existentes } = await sb.from('albums').select('id, nombre');
  const porNombre = new Map((existentes || []).map((a) => [a.nombre.trim().toLowerCase(), a.id]));
  for (const g of grupos) if (!g.albumId) g.albumId = porNombre.get(g.nombre.trim().toLowerCase()) || null;

  const sencillo = grupos.length === 1 && !!grupos[0].albumId;
  if (directo && grupos.length === 1 && !totalVideos) return encolar(grupos.filter((g) => g.archivos.length));
  const ok = await ventana({
    titulo: sencillo ? `Añadir ${plural(totalFotos, 'foto', 'fotos')}` : `Subir ${plural(totalFotos, 'foto', 'fotos')}`,
    html: `${sencillo ? `<p>Se añadirán a «${esc(grupos[0].nombre)}».</p>` : `<p>Se crearán o completarán estos álbumes:</p>
      <ul class="lista-sel">${grupos.filter((g) => g.archivos.length).map((g) => `<li><span>${esc(g.nombre)}${g.albumId ? ' <small>(ya existe: se añaden las que falten)</small>' : ''}</span><small>${g.archivos.length}</small></li>`).join('')}</ul>`}
      ${totalVideos ? `<p>${plural(totalVideos, 'vídeo no se subirá', 'vídeos no se subirán')} (de momento solo fotos).</p>` : ''}
      <p>Las fotos repetidas se saltan solas, así que puedes volver a subir la misma carpeta sin miedo. Deja la app abierta mientras sube.</p>`,
    acciones: [{ texto: 'Cancelar', valor: false }, { texto: 'Subir', clase: 'primario', valor: true }],
  });
  if (!ok) return;
  encolar(grupos.filter((g) => g.archivos.length));
}

// ---------- Cola de subida ----------
const cola = { tareas: [], total: 0, hechas: 0, saltadas: 0, fallos: [], activa: false, actual: '', cancelar: false, albumesTocados: new Set() };

async function nombresExistentes(albumId) {
  const nombres = new Set();
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await sb.from('fotos').select('nombre_archivo').eq('album_id', albumId).range(desde, desde + 999);
    if (error || !data.length) break;
    data.forEach((d) => nombres.add(d.nombre_archivo));
    if (data.length < 1000) break;
  }
  return nombres;
}

async function encolar(grupos) {
  pintarCola('Preparando…');
  for (const g of grupos) {
    if (!g.albumId) {
      const { data, error } = await sb.from('albums').insert({ nombre: g.nombre }).select('id').single();
      if (error) { cola.fallos.push(`No se pudo crear el álbum «${g.nombre}»`); continue; }
      g.albumId = data.id;
    }
    const ya = await nombresExistentes(g.albumId);
    const vistos = new Map();
    for (const file of g.archivos) {
      // si en la misma carpeta hay dos archivos con el mismo nombre, se distinguen
      let nombre = file.name;
      const n = (vistos.get(nombre) || 0) + 1;
      vistos.set(file.name, n);
      if (n > 1) nombre = nombre.replace(/(\.[^.]+)?$/, ` (${n})$1`);
      if (ya.has(nombre)) { cola.saltadas++; cola.total++; cola.hechas++; continue; }
      cola.tareas.push({ file, nombre, albumId: g.albumId, albumNombre: g.nombre });
      cola.total++;
    }
    cola.albumesTocados.add(g.albumId);
  }
  arrancarCola();
}

let candado = null;
async function mantenerDespierto(si) {
  try {
    if (si && !candado && 'wakeLock' in navigator) candado = await navigator.wakeLock.request('screen');
    if (!si && candado) { await candado.release(); candado = null; }
  } catch { /* no disponible */ }
}
document.addEventListener('visibilitychange', () => { if (cola.activa && document.visibilityState === 'visible') { candado = null; mantenerDespierto(true); } });
window.addEventListener('beforeunload', (e) => { if (cola.activa) { e.preventDefault(); e.returnValue = ''; } });

async function arrancarCola() {
  if (cola.activa) return pintarCola();
  cola.activa = true;
  cola.cancelar = false;
  mantenerDespierto(true);
  pintarCola();
  const trabajador = async () => {
    while (cola.tareas.length && !cola.cancelar) {
      const t = cola.tareas.shift();
      cola.actual = t.albumNombre;
      try { const r = await subirUna(t); if (r === 'repetida') cola.saltadas++; }
      catch (e) { cola.fallos.push(`${t.albumNombre} / ${t.file.name}: ${e.message || e}`); }
      cola.hechas++;
      pintarCola();
    }
  };
  await Promise.all(Array.from({ length: SUBIDAS_A_LA_VEZ }, trabajador));
  cola.activa = false;
  mantenerDespierto(false);
  const cancelada = cola.cancelar;
  if (cancelada) { cola.total -= cola.tareas.length; cola.tareas = []; }
  pintarCola(null, true);
  // refrescar la vista si estamos en un álbum afectado o en la portada
  const h = location.hash;
  if (!h || h === '#/' || [...cola.albumesTocados].some((id) => h.includes(id))) enrutar();
  // Buscar caras en las fotos nuevas y etiquetar solas las de gente conocida
  const nuevas = cola.hechas - cola.saltadas - cola.fallos.length;
  if (!cancelada && nuevas > 0 && !cola.fallos.length) {
    const resumen = plural(nuevas, 'foto subida', 'fotos subidas');
    Object.assign(cola, { total: 0, hechas: 0, saltadas: 0, fallos: [], albumesTocados: new Set() });
    caras().then((m) => m.analizarPendientes(null, resumen)).catch(() => {});
  }
}

function pintarCola(texto, fin = false) {
  const el = $('#subidas');
  el.hidden = false;
  const pct = cola.total ? Math.round((cola.hechas / cola.total) * 100) : 0;
  const subidas = cola.hechas - cola.saltadas - cola.fallos.length;
  if (fin) {
    el.innerHTML = `<b>${cola.cancelar ? 'Subida detenida' : 'Subida terminada'}</b>
      <small>${plural(Math.max(0, subidas), 'foto subida', 'fotos subidas')}${cola.saltadas ? ` · ${plural(cola.saltadas, 'ya estaba', 'ya estaban')}` : ''}${cola.fallos.length ? ` · ${plural(cola.fallos.length, 'error', 'errores')}` : ''}</small>
      <div class="fila">${cola.fallos.length ? '<button class="btn" id="ver-fallos">Ver errores</button>' : ''}<button class="btn primario" id="cerrar-cola">Vale</button></div>`;
    $('#cerrar-cola').onclick = () => {
      el.hidden = true;
      Object.assign(cola, { total: 0, hechas: 0, saltadas: 0, fallos: [], albumesTocados: new Set() });
    };
    $('#ver-fallos')?.addEventListener('click', () => ventana({
      titulo: 'Fotos que no se subieron',
      html: `<p>Puedes volver a subir la misma carpeta: solo se intentarán las que faltan.</p><ul class="lista-sel">${cola.fallos.slice(0, 200).map((f) => `<li><small>${esc(f)}</small></li>`).join('')}</ul>`,
      acciones: [{ texto: 'Cerrar', clase: 'primario', valor: null }],
    }));
    return;
  }
  el.innerHTML = `<b>${texto || `Subiendo ${cola.hechas.toLocaleString('es-ES')} de ${cola.total.toLocaleString('es-ES')}`}</b>
    <small>${esc(cola.actual ? `Álbum: ${cola.actual}` : '')}${cola.saltadas ? ` · ${cola.saltadas} ya estaban` : ''}${cola.fallos.length ? ` · ${cola.fallos.length} errores` : ''}</small>
    <div class="progreso"><div style="width:${pct}%"></div></div>
    <div class="fila"><small style="flex:1;margin:0">Deja la app abierta</small><button class="btn" id="parar-cola">Parar</button></div>`;
  $('#parar-cola').onclick = () => { cola.cancelar = true; $('#parar-cola').disabled = true; };
}

// ---------- Preparar cada foto: copias reducidas + fecha ----------
let exifr = null;
async function leerFechaExif(file) {
  try {
    exifr ||= await import('./vendor/exifr-lite.mjs');
    const d = await exifr.parse(file);
    const f = d?.DateTimeOriginal || d?.CreateDate || d?.DateTimeDigitized;
    if (f instanceof Date && !isNaN(f) && f.getFullYear() > 1990) return f;
  } catch { /* sin EXIF */ }
  return null;
}

async function leerFecha(file) {
  try {
    exifr ||= await import('./vendor/exifr-lite.mjs');
    const d = await exifr.parse(file);
    const f = d?.DateTimeOriginal || d?.CreateDate || d?.DateTimeDigitized;
    if (f instanceof Date && !isNaN(f) && f.getFullYear() > 1990) return f;
  } catch { /* sin EXIF */ }
  return file.lastModified ? new Date(file.lastModified) : null;
}

let heic2any = null;
function cargarHeic2any() {
  if (heic2any) return heic2any;
  heic2any = new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = 'js/vendor/heic2any.min.js';
    s.onload = () => ok(window.heic2any);
    s.onerror = mal;
    document.head.appendChild(s);
  });
  return heic2any;
}

function cargarComoImg(blob) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { ok(img); setTimeout(() => URL.revokeObjectURL(url), 1000); };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('no se pudo leer la imagen')); };
    img.src = url;
  });
}

async function decodificar(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch {}
  try { return await cargarComoImg(file); } catch {}
  if (/\.(heic|heif)$/i.test(file.name) || /hei[cf]/i.test(file.type)) {
    const conv = await cargarHeic2any();
    let jpg = await conv({ blob: file, toType: 'image/jpeg', quality: 0.92 });
    if (Array.isArray(jpg)) jpg = jpg[0];
    return await cargarComoImg(jpg);
  }
  throw new Error('formato de imagen no compatible');
}

function reducir(fuente, ancho, alto, lado, calidad) {
  const escala = Math.min(1, lado / Math.max(ancho, alto));
  const w = Math.max(1, Math.round(ancho * escala)), h = Math.max(1, Math.round(alto * escala));
  const lienzo = document.createElement('canvas');
  lienzo.width = w; lienzo.height = h;
  const ctx = lienzo.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(fuente, 0, 0, w, h);
  return new Promise((ok, mal) => lienzo.toBlob((b) => (b ? ok({ blob: b, lienzo, w, h }) : mal(new Error('no se pudo reducir'))), 'image/jpeg', calidad));
}

async function prepararImagen(file) {
  const [img, fecha] = await Promise.all([decodificar(file), leerFecha(file)]);
  const ancho = img.width || img.naturalWidth, alto = img.height || img.naturalHeight;
  const media = await reducir(img, ancho, alto, CONFIG.ladoMedia, CONFIG.calidadMedia || 0.82);
  const mini = await reducir(media.lienzo, media.w, media.h, CONFIG.ladoMini, 0.78);
  img.close?.();
  media.lienzo.width = mini.lienzo.width = 0; // liberar memoria (importante en iPhone)
  return { media: media.blob, mini: mini.blob, ancho, alto, fecha };
}

async function conReintentos(fn, veces = 3) {
  for (let i = 1; ; i++) {
    try { return await fn(); }
    catch (e) { if (i >= veces) throw e; await new Promise((r) => setTimeout(r, 1500 * i)); }
  }
}

async function subir(ruta, blob, tipo) {
  await conReintentos(async () => {
    const { error } = await sb.storage.from(BUCKET).upload(ruta, blob, { contentType: tipo, cacheControl: '31536000', upsert: true });
    if (error) throw error;
  });
}

async function subirUna(t) {
  const p = await prepararImagen(t.file);
  const id = crypto.randomUUID();
  const base = `${t.albumId}/${id}`;
  const ext = (t.file.name.match(/\.([a-z0-9]+)$/i)?.[1] || 'jpg').toLowerCase();
  const fila = {
    id, album_id: t.albumId, nombre_archivo: t.nombre,
    ruta_mini: `${base}/mini.jpg`, ruta_media: `${base}/media.jpg`,
    ruta_original: CONFIG.guardarOriginales ? `${base}/original.${ext}` : null,
    tipo: t.file.type || null, ancho: p.ancho, alto: p.alto, bytes: t.file.size,
    tomada_en: p.fecha ? p.fecha.toISOString() : null,
  };
  await subir(fila.ruta_mini, p.mini, 'image/jpeg');
  await subir(fila.ruta_media, p.media, 'image/jpeg');
  if (fila.ruta_original) await subir(fila.ruta_original, t.file, t.file.type || (ext.startsWith('hei') ? 'image/heic' : 'image/jpeg'));
  const { error } = await conReintentos(async () => {
    const r = await sb.from('fotos').insert(fila);
    if (r.error && r.error.code !== '23505') throw r.error;
    return r;
  });
  if (error) {
    await sb.storage.from(BUCKET).remove([fila.ruta_mini, fila.ruta_media, fila.ruta_original].filter(Boolean));
    if (error.code === '23505') return 'repetida';
    throw error;
  }
  return 'ok';
}

// ---------- Familia y accesos (solo administrador) ----------
async function pintarFamilia() {
  app.innerHTML = `
    <header class="cabecera">
      <a class="btn icono plano" href="#/" aria-label="Volver">${I.atras}</a>
      <h1>Familia y accesos<span class="sub">Quién puede ver el álbum</span></h1>
    </header>
    <main class="contenedor" style="max-width:720px">
      <p class="nota" style="margin-top:0">Añade el correo de cada familiar. Después, esa persona abre la app, elige <b>Primera vez</b> y crea su contraseña. Nadie más puede entrar.</p>
      <form class="barra" id="nuevo">
        <input class="campo crece" id="n-nombre" placeholder="Nombre (p. ej. Abuela Carmen)" aria-label="Nombre">
        <input class="campo crece" id="n-email" type="email" placeholder="correo@ejemplo.com" aria-label="Correo" required>
        <button class="btn primario">${I.mas} Añadir</button>
      </form>
      <table class="tabla-familia" id="tabla"><tbody><tr><td><div class="spinner"></div></td></tr></tbody></table>
    </main>`;
  $('#nuevo').onsubmit = async (e) => {
    e.preventDefault();
    const email = $('#n-email').value.trim().toLowerCase();
    const nombre = $('#n-nombre').value.trim() || null;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return aviso('Ese correo no parece válido');
    const { error } = await sb.from('familia').insert({ email, nombre });
    if (error) return aviso(error.code === '23505' ? 'Ese correo ya está en la lista' : 'No se pudo añadir');
    aviso('Añadido. Ya puede entrar por «Primera vez»');
    pintarFamilia();
  };
  const { data } = await sb.from('familia').select('*').order('created_at');
  $('#tabla').innerHTML = `<tbody>${(data || []).map((p) => `<tr>
      <td><b>${esc(p.nombre || p.email)}</b>${p.es_admin ? '<span class="etiqueta">Administrador</span>' : ''}<small>${esc(p.email)}</small></td>
      <td class="acc">${p.email === yo.email ? '<small>Tú</small>' : `
        <button class="btn peligro icono" data-acc="quitar" data-email="${esc(p.email)}" aria-label="Quitar">${I.papelera}</button>`}</td>
    </tr>`).join('')}</tbody>`;
  $('#tabla').onclick = async (e) => {
    const b = e.target.closest('[data-acc]');
    if (!b) return;
    const { acc, email } = b.dataset;
    if (acc !== 'quitar') return;
    if (!(await confirmar('¿Quitar acceso?', `${esc(email)} ya no podrá ver el álbum.`, 'Quitar'))) return;
    const { error } = await sb.from('familia').delete().eq('email', email);
    if (error) return aviso('No se pudo quitar');
    aviso('Acceso quitado');
    pintarFamilia();
  };
}

// ---------- Caras (se carga solo cuando hace falta) ----------
let modCaras = null;
async function caras() {
  if (!modCaras) {
    const m = await import('./caras.js?v=35');
    modCaras = m.crearCaras({ sb, $, esc, plural, I, aviso, ventana, confirmar, pedirTexto, urlsFirmadas, BUCKET, app, mantenerDespierto, fechaLarga });
  }
  return modCaras;
}

// ---------- Fotolibro para imprimir (se carga solo cuando hace falta) ----------
let modLibro = null;
async function fotolibro() {
  if (!modLibro) {
    const m = await import('./fotolibro.js?v=35');
    modLibro = m.crearFotolibro({ sb, $, esc, plural, I, aviso, ventana, confirmar, pedirTexto, urlsFirmadas, app, mantenerDespierto });
  }
  return modLibro;
}

// ---------- Calendario de Adviento (se carga solo cuando hace falta) ----------
let modAdviento = null;
async function adviento() {
  if (!modAdviento) {
    const m = await import('./adviento.js?v=35');
    modAdviento = m.crearAdviento({ sb, $, esc, plural, I, aviso, ventana, confirmar, pedirTexto, urlsFirmadas, app, BUCKET, yo });
  }
  return modAdviento;
}

// ---------- Presentación de un álbum (se carga solo cuando hace falta) ----------
let modPresentacion = null;
async function verPresentacion(soloElegidas = false) {
  const a = vista?.album;
  if (!a) return;
  if (!a.num_fotos) return aviso('El álbum no tiene fotos');
  // con fotos seleccionadas, la presentación es solo de esas
  const elegidas = soloElegidas || vista.seleccion.size ? vista.fotos.filter((f) => vista.seleccion.has(f.id)) : null;
  if (soloElegidas && !elegidas.length) return aviso('Toca las fotos que quieras ver en la presentación');
  if (!modPresentacion) {
    const m = await import('./presentacion.js?v=35');
    modPresentacion = m.crearPresentacion({ sb, esc, I, aviso, ventana, confirmar, urlsFirmadas, mantenerDespierto, bucket: BUCKET, enOrden, pedirEnOrden });
  }
  if (elegidas?.length) {
    const orden = elegidas; // en el mismo orden que en el álbum
    const conFecha = orden.map((f) => f.tomada_en).filter(Boolean).sort();
    const fechas = conFecha.length ? rangoFechas(conFecha[0], conFecha.at(-1)) : '';
    return modPresentacion.abrir({ id: a.id, nombre: a.nombre, num_fotos: orden.length, fechas, fotos: orden, seleccion: true });
  }
  modPresentacion.abrir({ id: a.id, nombre: a.nombre, num_fotos: a.num_fotos, fechas: a.desde ? rangoFechas(a.desde, a.hasta) : '', mio: vista.mio });
}

// ---------- Mis álbumes ----------
let abrirSelectorAlEntrar = false;
const faltaTabla = (e) => /does not exist|could not find|schema cache|42P01|PGRST20/i.test(`${e?.message} ${e?.code}`);
const avisoFaltaSql = () => ventana({ titulo: 'Falta un paso en Supabase', html: '<p>Para usar «Mis álbumes» hay que pegar una vez el archivo <b>pegar_mis_albumes_en_supabase.sql</b> en el SQL Editor de Supabase.</p>' });

async function crearMiAlbum() {
  const nombre = await pedirTexto('Nuevo álbum', '', 'Nombre del álbum', 'Crear');
  if (!nombre) return null;
  const { data, error } = await sb.from('mis_albumes').insert({ nombre }).select('id').single();
  if (error) { if (faltaTabla(error)) avisoFaltaSql(); else aviso('No se pudo crear el álbum'); return null; }
  return data.id;
}

async function meterEnMiAlbum(miAlbumId, ids) {
  for (let i = 0; i < ids.length; i += 500) {
    const filas = ids.slice(i, i + 500).map((foto_id) => ({ mi_album_id: miAlbumId, foto_id }));
    const { error } = await sb.from('mis_albumes_fotos').upsert(filas, { onConflict: 'mi_album_id,foto_id', ignoreDuplicates: true });
    if (error) throw error;
  }
}

// desde una carpeta: elegir a cuál de Mis álbumes van las fotos seleccionadas
async function anadirAMiAlbum(ids) {
  const { data, error } = await sb.from('mis_albumes_resumen').select('id, nombre, num_fotos').order('nombre');
  if (error && faltaTabla(error)) { avisoFaltaSql(); return false; }
  const lista = data || [];
  let destino = await ventana({
    titulo: `Añadir ${plural(ids.length, 'foto', 'fotos')} a…`,
    html: `<p class="nota">Las fotos siguen también en esta carpeta.</p><ul class="lista-sel">${lista.map((a) => `<li class="clic" data-id="${a.id}"><span>${esc(a.nombre)}</span><small>${a.num_fotos}</small></li>`).join('') || '<li>Todavía no tenéis álbumes</li>'}</ul>`,
    acciones: [{ texto: 'Nuevo álbum…', valor: 'nuevo' }, { texto: 'Cancelar', valor: null }],
    alAbrir: (v, cerrar) => v.querySelectorAll('li[data-id]').forEach((li) => (li.onclick = () => cerrar(li.dataset.id))),
  });
  if (destino === 'nuevo') destino = await crearMiAlbum();
  if (!destino) return false;
  try {
    await meterEnMiAlbum(destino, ids);
    const nombre = lista.find((a) => a.id === destino)?.nombre;
    aviso(`${plural(ids.length, 'foto añadida', 'fotos añadidas')}${nombre ? ` a «${nombre}»` : ' al álbum nuevo'}`);
    return true;
  } catch (e) { console.error(e); aviso('No se pudieron añadir las fotos'); return false; }
}

async function quitarDelMiAlbum() {
  const ids = [...vista.seleccion];
  if (!ids.length) return aviso('Toca las fotos que quieras quitar');
  if (!(await confirmar(`¿Quitar ${plural(ids.length, 'foto', 'fotos')} del álbum?`, 'Solo se quitan de este álbum: siguen en su carpeta.', 'Quitar'))) return;
  let fallo = false;
  for (let i = 0; i < ids.length; i += 200) {
    const { error } = await sb.from('mis_albumes_fotos').delete().eq('mi_album_id', vista.album.id).in('foto_id', ids.slice(i, i + 200));
    if (error) fallo = true;
  }
  aviso(fallo ? 'Algunas fotos no se pudieron quitar' : 'Quitadas del álbum');
  pintarAlbum(vista.album.id, true);
}

async function menuMiAlbum() {
  const a = vista.album;
  const r = await ventana({
    titulo: a.nombre,
    html: `<p>${plural(a.num_fotos, 'foto', 'fotos')} de vuestras carpetas</p>`,
    acciones: [
      { texto: 'Borrar álbum', clase: 'peligro', valor: 'borrar' },
      { texto: 'Cambiar nombre', valor: 'nombre' },
      { texto: '▶ Presentación con música', valor: 'presentacion' },
      { texto: 'Cerrar', clase: 'primario', valor: null },
    ],
  });
  if (r === 'presentacion') return verPresentacion();
  if (r === 'nombre') {
    const nombre = await pedirTexto('Cambiar nombre', a.nombre);
    if (!nombre || nombre === a.nombre) return;
    const { error } = await sb.from('mis_albumes').update({ nombre }).eq('id', a.id);
    if (error) return aviso('No se pudo cambiar el nombre');
    pintarAlbum(a.id, true);
  }
  if (r === 'borrar') {
    if (!(await confirmar(`¿Borrar «${a.nombre}»?`, 'Se borra solo el álbum. Las fotos siguen en sus carpetas.', 'Borrar álbum'))) return;
    const { error } = await sb.from('mis_albumes').delete().eq('id', a.id);
    if (error) return aviso('No se pudo borrar el álbum');
    aviso('Álbum borrado');
    location.hash = '#/mis';
  }
}

// Elegir fotos de cualquier carpeta para meterlas en el álbum abierto
async function anadirDeCarpetas() {
  const destino = vista.album;
  const elegidas = new Set();
  const velo = document.createElement('div');
  velo.className = 'selector';
  velo.innerHTML = `
    <header class="cabecera">
      <button class="btn icono plano" id="s-atras" aria-label="Atrás">${I.atras}</button>
      <h1 id="s-titulo">Elige fotos<span class="sub" id="s-sub">para «${esc(destino.nombre)}»</span></h1>
      <button class="btn primario" id="s-listo" disabled>Añadir</button>
    </header>
    <main class="contenedor" id="s-cuerpo"></main>`;
  document.body.appendChild(velo);
  const cuerpo = $('#s-cuerpo', velo), listo = $('#s-listo', velo), titulo = $('#s-titulo', velo);
  const contar = () => { listo.disabled = !elegidas.size; listo.textContent = elegidas.size ? `Añadir ${elegidas.size}` : 'Añadir'; };
  let enCarpeta = null, turno = 0;
  const conImagenes = async (rutas) => {
    const imgs = [...cuerpo.querySelectorAll('img[data-ruta]:not([src])')];
    try {
      const urls = await urlsFirmadas(imgs.map((i) => i.dataset.ruta));
      imgs.forEach((i) => { i.onload = () => i.classList.add('lista'); i.src = urls[i.dataset.ruta]; });
    } catch { /* sin miniaturas */ }
    void rutas;
  };
  const carpetas = async () => {
    enCarpeta = null; const yoTurno = ++turno;
    titulo.firstChild.textContent = 'Elige una carpeta';
    cuerpo.innerHTML = '<div class="cargando-pagina"><div class="spinner"></div></div>';
    const { data } = await sb.from('albums_resumen').select('id, nombre, num_fotos, desde, hasta, portada_mini');
    if (yoTurno !== turno) return;
    const lista = (data || []).filter((a) => a.num_fotos).sort((a, b) => (b.hasta || '').localeCompare(a.hasta || ''));
    cuerpo.innerHTML = `<p class="nota" style="margin:0 0 12px">Entra en una carpeta y toca las fotos. Puedes ir a varias carpetas antes de pulsar <b>Añadir</b>.</p>
      <div class="albumes">${lista.map((a) => `<button class="album" data-id="${a.id}" style="background:none;border:0;padding:0;text-align:left;font:inherit">
        <div class="portada">${a.portada_mini ? `<img data-ruta="${esc(a.portada_mini)}" alt="" loading="lazy">` : I.foto}</div>
        <h3>${esc(a.nombre)}</h3><p>${plural(a.num_fotos, 'foto', 'fotos')}${a.desde ? ' · ' + esc(rangoFechas(a.desde, a.hasta)) : ''}</p></button>`).join('')}</div>`;
    cuerpo.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => abrirCarpeta(lista.find((a) => a.id === b.dataset.id))));
    conImagenes();
  };
  const abrirCarpeta = async (a) => {
    enCarpeta = a; const yoTurno = ++turno;
    titulo.firstChild.textContent = a.nombre;
    cuerpo.innerHTML = '<div class="cargando-pagina"><div class="spinner"></div></div>';
    const fotos = [];
    for (let desde = 0; ; desde += 1000) {
      const { data, error } = await pedirEnOrden((o) => enOrden(sb.from('fotos').select('id, ruta_mini, tomada_en').eq('album_id', a.id), o).range(desde, desde + 999));
      if (error || yoTurno !== turno) break;
      fotos.push(...data);
      if (data.length < 1000) break;
    }
    if (yoTurno !== turno) return;
    cuerpo.innerHTML = `<div class="barra"><button class="btn" id="s-todas">Elegir todas</button></div>
      <div class="rejilla seleccionando">${fotos.map((f) => `<button class="miniatura${elegidas.has(f.id) ? ' elegida' : ''}" data-f="${f.id}"><img alt="" loading="lazy" decoding="async" data-ruta="${esc(f.ruta_mini)}"><span class="marca"></span></button>`).join('')}</div>`;
    cuerpo.querySelector('.rejilla').onclick = (e) => {
      const m = e.target.closest('.miniatura'); if (!m) return;
      const id = m.dataset.f;
      elegidas.has(id) ? elegidas.delete(id) : elegidas.add(id);
      m.classList.toggle('elegida', elegidas.has(id)); contar();
    };
    $('#s-todas', cuerpo).onclick = () => {
      const todas = fotos.every((f) => elegidas.has(f.id));
      fotos.forEach((f) => (todas ? elegidas.delete(f.id) : elegidas.add(f.id)));
      cuerpo.querySelectorAll('.miniatura').forEach((m) => m.classList.toggle('elegida', elegidas.has(m.dataset.f)));
      $('#s-todas', cuerpo).textContent = todas ? 'Elegir todas' : 'Quitar todas';
      contar();
    };
    velo.scrollTop = 0;
    conImagenes();
  };
  $('#s-atras', velo).onclick = () => (enCarpeta ? carpetas() : velo.remove());
  listo.onclick = async () => {
    listo.disabled = true; listo.textContent = 'Añadiendo…';
    try {
      await meterEnMiAlbum(destino.id, [...elegidas]);
      velo.remove();
      aviso(`${plural(elegidas.size, 'foto añadida', 'fotos añadidas')}`);
      pintarAlbum(destino.id, true);
    } catch (e) {
      console.error(e); contar();
      if (faltaTabla(e)) avisoFaltaSql(); else aviso('No se pudieron añadir las fotos');
    }
  };
  carpetas();
}

// ---------- Arranque ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
iniciar();
