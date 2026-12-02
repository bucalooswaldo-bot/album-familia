// Calendario de Adviento: eliges a una persona por su cara y la app monta 24 casillas
// (1–24 de diciembre) con fotos suyas, una frase bonita y un «¿Te acuerdas?».
// Se comparte por enlace (WhatsApp) y cada casilla solo se abre en su día (adviento.html).
import { CUBO_ADVIENTO, DIAS, hoyEnEspana, claveDia, LAZO } from './adviento-comun.js?v=38';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// Frases para cada día ({n} = nombre). Sin palabras con género, para que valgan para cualquiera.
export const FRASES = [
  'Hoy es un buen día para sonreír, {n}. ¡Tú haces que todo brille! ✨',
  'Eres de esas personas que hacen la vida más bonita.',
  'Que hoy te pasen cosas tan bonitas como tú.',
  'Cada recuerdo contigo es un regalo.',
  'Ánimo con todo lo de hoy: puedes con eso y con mucho más. 💪',
  'Gracias por estar siempre. Te quiero.',
  'La Navidad empieza cuando estás cerca.',
  'Hoy toca abrazo largo. Este cuenta como el primero. 🤗',
  'Tu risa es la mejor canción de estas fiestas.',
  'Mira qué foto… ¡y qué bien sales!',
  'Que la ilusión de estos días te dure todo el año.',
  'Eres más fuerte de lo que crees, y te queremos más de lo que imaginas.',
  'Hoy, date un capricho. Te lo mereces.',
  'Los mejores momentos son los que compartimos.',
  'Pequeños momentos, grandes recuerdos.',
  'Que hoy sea un día de chocolate caliente y buenas noticias. ☕',
  'Sigue siendo tú: es lo que mejor se te da.',
  'Aunque haga frío fuera, contigo siempre se está en casa.',
  'Un día más cerca de la Navidad. 🎄',
  'Si hoy cuesta, acuérdate de este día: lo bueno siempre vuelve.',
  'Tienes un corazón enorme. Que hoy te lo devuelvan multiplicado.',
  'Hoy te mando toda la energía del mundo. ¡A por ello!',
  'Brillas más que todas las luces de Navidad juntas.',
  'Este recuerdo me saca una sonrisa. Espero que a ti también.',
  'Qué suerte tenerte cerca, {n}.',
  'Hoy es el día perfecto para hacer algo que te haga feliz.',
  'Respira hondo, sonríe y sigue: lo estás haciendo genial.',
  'Las mejores cosas de la vida no se envuelven: se viven contigo.',
  'Que nunca te falten motivos para reír como en esta foto.',
  'Hay personas que son hogar. Tú eres una de ellas.',
  'Ojalá pudiéramos volver a este día un ratito.',
  'Un poquito de magia navideña, solo para ti. ✨',
  'No olvides nunca lo especial que eres, {n}.',
  'Por muchos más días como este.',
  'Hoy, sonrisa obligatoria. Esta foto ayuda. 😄',
  'Que la paz y la alegría llenen tu casa estos días.',
  'Lo bonito de los recuerdos es que siempre podemos volver a ellos.',
  'Tu forma de ser hace mejores los días de los demás.',
  'Ya queda menos para Navidad. ¡Sigue la cuenta atrás! ⏳',
  'Gracias por cada risa, cada abrazo y cada momento.',
  'Hoy el mundo es un poco mejor porque estás tú.',
  'Que todos tus deseos se hagan realidad. 🌟',
];
const FRASE_1 = '¡Empieza la cuenta atrás, {n}! Cada día, una sorpresa. 🎁';
const FRASE_24 = '¡Feliz Nochebuena, {n}! Gracias por un año lleno de momentos como estos. Te queremos muchísimo. 🎄❤️';

const mezclar = (xs) => { for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]]; } return xs; };
const nuevoToken = () => (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, '').slice(0, 40);
const conNombre = (f, n) => f.replace(/,? \{n\}/g, (m) => (n ? m.replace('{n}', n) : '')).replace('{n}', n || '');

// ¿El nombre del álbum dice algo (un sitio, una fiesta…) o es solo una fecha?
function albumConSentido(nombre) {
  if (!nombre) return false;
  const s = nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(new RegExp(`\\b(${MESES.join('|')}|ene|feb|mar|abr|may|jun|jul|ago|sep|sept|oct|nov|dic|fotos?|sueltas?|img|dsc|pxl|sin titulo|album|varios|otras?|de|del|y)\\b`, 'g'), '')
    .replace(/[^a-zñ]+/g, '');
  return s.length >= 3;
}

const listaNombres = (ns) => (ns.length <= 1 ? ns[0] || '' : ns.length <= 3 ? `${ns.slice(0, -1).join(', ')} y ${ns.at(-1)}` : `${ns.slice(0, 2).join(', ')} y ${ns.length - 2} más`);

// «¿Te acuerdas?»: la fecha, con quién y el nombre del álbum (que suele decir dónde o qué fue)
export function recuerdoDe(foto, dia, anio, conQuien = []) {
  const con = conQuien.length ? `, con ${listaNombres(conQuien)}` : '';
  const sitio = albumConSentido(foto.album) ? ` en «${foto.album}»` : '';
  if (!foto.tomada_en) return `¿Te acuerdas de este momento${con}${sitio}?`;
  const f = new Date(foto.tomada_en);
  const hace = anio - f.getFullYear();
  if (f.getMonth() === 11 && f.getDate() === dia && hace > 0) return `Un día como hoy, hace ${hace === 1 ? 'un año' : `${hace} años`}${con}${sitio}. ¿Te acuerdas?`;
  const cuando = `el ${f.getDate()} de ${MESES[f.getMonth()]} de ${f.getFullYear()}`;
  const tiempo = hace >= 2 ? ` (hace ${hace} años)` : hace === 1 ? ' (hace un año)' : '';
  const navidad = f.getMonth() === 11 && f.getDate() >= 20 ? ' Otra Navidad juntos. 🎄' : '';
  return `¿Te acuerdas? Fue ${cuando}${tiempo}${con}${sitio}.${navidad}`;
}

// Elige 24 fotos: «un día como hoy» de otros años en su casilla, y el resto repartido por años y álbumes
export function elegirFotos(fotos, anio) {
  // una por día de calendario (la de la cara más grande), para no repetir la misma escena
  const porDia = new Map();
  for (const f of fotos) {
    const k = f.tomada_en ? f.tomada_en.slice(0, 10) : `sin-${f.id}`;
    if (!porDia.has(k) || porDia.get(k).tam < f.tam) porDia.set(k, f);
  }
  let cand = [...porDia.values()];
  // si hay muchas, mejor las que tienen la cara bien visible
  if (cand.length > 60) {
    const tams = cand.map((f) => f.tam).sort((a, b) => a - b);
    const corte = tams[Math.floor(tams.length * 0.3)];
    cand = cand.filter((f) => f.tam >= corte);
  }
  const dias = Array(DIAS + 1).fill(null);
  const usadas = new Set();
  // 1) un día como hoy
  for (let d = 1; d <= DIAS; d++) {
    const mismas = cand.filter((f) => !usadas.has(f.id) && f.tomada_en && new Date(f.tomada_en).getMonth() === 11 && new Date(f.tomada_en).getDate() === d && new Date(f.tomada_en).getFullYear() < anio);
    if (mismas.length) { const f = mismas[Math.floor(Math.random() * mismas.length)]; dias[d] = f; usadas.add(f.id); }
  }
  // 2) el resto: por turnos entre años y, dentro de cada año, álbumes distintos primero
  const porAnio = new Map();
  for (const f of mezclar(cand.filter((x) => !usadas.has(x.id)))) {
    const a = f.tomada_en ? f.tomada_en.slice(0, 4) : '?';
    if (!porAnio.has(a)) porAnio.set(a, []);
    porAnio.get(a).push(f);
  }
  for (const [a, lista] of porAnio) {
    const vistos = new Set();
    const primero = [], despues = [];
    for (const f of lista) (vistos.has(f.album_id) ? despues : (vistos.add(f.album_id), primero)).push(f);
    porAnio.set(a, [...primero, ...despues]);
  }
  const elegidas = [];
  const libres = dias.filter((x, d) => d >= 1 && !x).length;
  const colas = mezclar([...porAnio.values()]);
  while (elegidas.length < libres && colas.some((c) => c.length)) {
    for (const c of colas) if (c.length && elegidas.length < libres) elegidas.push(c.shift());
  }
  mezclar(elegidas);
  for (let d = 1; d <= DIAS; d++) if (!dias[d] && elegidas.length) dias[d] = elegidas.pop();
  return dias.slice(1);
}

export function crearAdviento({ sb, $, esc, plural, I, aviso, ventana, confirmar, pedirTexto, urlsFirmadas, app, BUCKET, yo }) {
  const cubo = () => sb.storage.from(CUBO_ADVIENTO);
  const faltaSql = (e) => /bucket not found|not found/i.test(`${e?.message} ${e?.error}`) && /bucket/i.test(`${e?.message} ${e?.error}`);
  const avisoSql = () => ventana({ titulo: 'Falta un paso en Supabase', html: '<p>Para los calendarios de Adviento hay que pegar una vez el archivo <b>pegar_adviento_en_supabase.sql</b> en el SQL Editor de Supabase. Cuando esté, vuelve a entrar aquí.</p>' });
  const enlace = (token, extra = '') => new URL(`adviento.html#${token}${extra}`, location.href.split('#')[0]).href;
  const anioPorDefecto = () => { const h = hoyEnEspana(); return +h.slice(5, 7) === 12 && +h.slice(8) > 24 ? +h.slice(0, 4) + 1 : +h.slice(0, 4); };

  async function subirJson(ruta, datos) {
    const blob = new Blob([JSON.stringify(datos)], { type: 'application/json' });
    const { error } = await cubo().upload(ruta, blob, { contentType: 'application/json', cacheControl: '60', upsert: true });
    if (error) throw error;
  }
  async function leerJson(ruta) {
    const { data, error } = await cubo().download(ruta);
    if (error) throw error;
    return JSON.parse(await data.text());
  }
  const guardar = (cal) => subirJson(`${cal.token}/borrador.json`, { ...cal, cambiado: new Date().toISOString() });

  // ---------- Lista de calendarios ----------
  async function pintarLista() {
    app.innerHTML = `
      <header class="cabecera">
        <a class="btn icono plano" href="#/" aria-label="Volver">${I.atras}</a>
        <h1>Calendarios de Adviento 🎄<span class="sub">Una sorpresa cada día hasta Nochebuena</span></h1>
      </header>
      <main class="contenedor">
        <div class="adv-intro">
          <div class="adv-intro-txt">
            <p><b>Elige a una persona</b> y la app monta un calendario con 24 fotos suyas, una frase bonita para cada día y un «¿Te acuerdas?» con la fecha del recuerdo.</p>
            <p>Se lo mandas por WhatsApp y <b>cada casilla solo se abre en su día</b>. Puedes cambiar cualquier foto o frase.</p>
          </div>
          <button class="btn primario" id="adv-nuevo">${I.mas} Nuevo calendario</button>
        </div>
        <div id="adv-lista"><div class="cargando-pagina"><div class="spinner"></div></div></div>
      </main>`;
    $('#adv-nuevo').onclick = nuevo;
    const { data, error } = await cubo().list('', { limit: 200, sortBy: { column: 'name', order: 'asc' } });
    const lista = $('#adv-lista');
    if (error) {
      if (faltaSql(error)) { lista.innerHTML = '<div class="vacio"><p>Falta pegar <b>pegar_adviento_en_supabase.sql</b> en Supabase.</p></div>'; return; }
      lista.innerHTML = '<div class="vacio"><p>No se pudieron cargar los calendarios.</p></div>'; return;
    }
    const cals = (await Promise.all((data || []).filter((x) => !x.id && /^[a-z0-9]{20,}$/i.test(x.name)).map((x) => leerJson(`${x.name}/borrador.json`).catch(() => null)))).filter(Boolean);
    cals.sort((a, b) => (b.creado || '').localeCompare(a.creado || ''));
    if (!cals.length) { lista.innerHTML = '<div class="vacio"><p>Todavía no hay calendarios. ¡Crea el primero!</p></div>'; return; }
    lista.innerHTML = `<div class="adv-cals">${cals.map((c) => {
      const primera = c.dias.find((d) => d.ruta_mini);
      return `<a class="adv-cal" href="#/adviento/${esc(c.token)}">
        <span class="adv-cal-foto">${primera ? `<img alt="" data-ruta="${esc(primera.ruta_mini)}">` : ''}<span class="adv-cal-lazo">${LAZO}</span></span>
        <span class="adv-cal-txt"><b>Para ${esc(c.para)}</b><small>Diciembre ${c.anio} · ${c.publicado ? (c.pendiente ? 'compartido, con cambios sin enviar' : 'compartido') : 'sin compartir aún'}</small></span>
      </a>`;
    }).join('')}</div>`;
    const imgs = [...lista.querySelectorAll('img[data-ruta]')];
    const urls = await urlsFirmadas(imgs.map((i) => i.dataset.ruta)).catch(() => ({}));
    imgs.forEach((i) => { i.src = urls[i.dataset.ruta] || ''; });
  }

  // ---------- Crear uno nuevo ----------
  async function nuevo() {
    const { data: personas, error } = await sb.from('personas_resumen').select('id, nombre, num_fotos, portada_mini').order('nombre');
    if (error) return aviso('No se pudieron cargar las caras');
    const conFotos = (personas || []).filter((p) => p.num_fotos > 0);
    if (!conFotos.length) {
      return ventana({ titulo: 'Primero, las caras', html: '<p>Para montar el calendario hace falta que la app sepa quién sale en las fotos. Ve a <b>Caras</b>, deja que las busque y ponles nombre.</p>', acciones: [{ texto: 'Ir a Caras', clase: 'primario', valor: true }] })
        .then((r) => { if (r) location.hash = '#/caras'; });
    }
    const persona = await ventana({
      titulo: '¿Para quién es el calendario?',
      html: `<p>Toca su cara. Usaremos fotos en las que sale (sola o con más gente).</p>
        <div class="personas adv-personas">${conFotos.map((p, i) => `<button class="persona" data-i="${i}">
          <span class="circulo"><img alt="" data-ruta="${esc(p.portada_mini || '')}"></span>
          <b>${esc(p.nombre)}</b><small>${plural(p.num_fotos, 'foto', 'fotos')}</small></button>`).join('')}</div>`,
      acciones: [{ texto: 'Cancelar', valor: null }],
      alAbrir: async (v, cerrar) => {
        v.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => cerrar(conFotos[+b.dataset.i])));
        const imgs = [...v.querySelectorAll('img[data-ruta]')].filter((i) => i.dataset.ruta);
        const urls = await urlsFirmadas(imgs.map((i) => i.dataset.ruta)).catch(() => ({}));
        imgs.forEach((i) => { i.src = urls[i.dataset.ruta] || ''; });
      },
    });
    if (!persona) return;
    const anio = anioPorDefecto();
    const datos = await ventana({
      titulo: `Calendario para ${persona.nombre}`,
      html: `<label class="nota" for="adv-para">Nombre que verá en el calendario</label>
        <input id="adv-para" class="campo" maxlength="60" value="${esc(persona.nombre)}">
        <label class="nota" for="adv-de">De parte de</label>
        <input id="adv-de" class="campo" maxlength="80" value="${esc(yo?.nombre || '')}" placeholder="Por ejemplo: Papá y mamá">
        <p class="nota">Diciembre de ${anio}. Después podrás cambiar cualquier foto o frase.</p>`,
      acciones: [{ texto: 'Cancelar', valor: null }, { texto: '🎄 Montar el calendario', clase: 'primario', valor: (v) => ({ para: v.querySelector('#adv-para').value.trim() || persona.nombre, de: v.querySelector('#adv-de').value.trim() }) }],
    });
    if (!datos) return;
    aviso('Montando el calendario…', 4000);
    try {
      const fotos = await fotosDe(persona.id);
      if (!fotos.length) return aviso(`No hay fotos confirmadas de ${persona.nombre}`);
      const cal = { v: 1, token: nuevoToken(), anio, persona_id: persona.id, persona: persona.nombre, para: datos.para, de: datos.de, musica: 'navidad-campanas', creado: new Date().toISOString(), publicado: false, dias: [] };
      await montar(cal, fotos);
      await guardar(cal);
      location.hash = `#/adviento/${cal.token}`;
      if (fotos.length < DIAS) setTimeout(() => aviso(`Solo hay ${fotos.length} fotos de ${persona.nombre}: algunos días llevan solo la frase.`, 6000), 800);
    } catch (e) {
      console.error(e);
      if (faltaSql(e)) return avisoSql();
      aviso(`No se pudo crear el calendario. ${e?.message || 'Comprueba la conexión.'}`, 7000);
    }
  }

  // Todas las fotos (sin repetir) en las que sale la persona
  async function fotosDe(personaId) {
    const filas = [];
    for (let desde = 0; ; desde += 1000) {
      const { data, error } = await sb.from('caras')
        .select('w, h, foto:fotos(id, ruta_mini, ruta_media, tomada_en, album_id)')
        .eq('persona_id', personaId).eq('confirmada', true).range(desde, desde + 999);
      if (error) throw error;
      filas.push(...data);
      if (data.length < 1000) break;
    }
    // nombres de los álbumes aparte (fotos y albums se enlazan de dos maneras y no se pueden anidar)
    const ids = [...new Set(filas.map((c) => c.foto?.album_id).filter(Boolean))];
    const nombres = new Map();
    for (let i = 0; i < ids.length; i += 100) {
      const { data } = await sb.from('albums').select('id, nombre').in('id', ids.slice(i, i + 100));
      (data || []).forEach((a) => nombres.set(a.id, a.nombre));
    }
    const porId = new Map();
    for (const c of filas) {
      if (!c.foto) continue;
      const tam = (c.w || 0) * (c.h || 0);
      const ya = porId.get(c.foto.id);
      if (!ya || ya.tam < tam) porId.set(c.foto.id, { ...c.foto, album: nombres.get(c.foto.album_id) || '', tam });
    }
    return [...porId.values()].sort((a, b) => (a.tomada_en || '').localeCompare(b.tomada_en || ''));
  }

  // Quién más sale en cada foto (para «con Lucía y Pablo»)
  async function acompanantes(fotoIds, personaId) {
    // personas y caras se enlazan de dos maneras, así que los nombres se piden aparte
    const res = new Map();
    const { data: personas } = await sb.from('personas').select('id, nombre');
    const nombre = new Map((personas || []).map((p) => [p.id, p.nombre]));
    for (let i = 0; i < fotoIds.length; i += 100) {
      const { data } = await sb.from('caras').select('foto_id, persona_id')
        .in('foto_id', fotoIds.slice(i, i + 100)).eq('confirmada', true).not('persona_id', 'is', null);
      for (const c of data || []) {
        const n = nombre.get(c.persona_id);
        if (c.persona_id === personaId || !n) continue;
        if (!res.has(c.foto_id)) res.set(c.foto_id, []);
        if (!res.get(c.foto_id).includes(n)) res.get(c.foto_id).push(n);
      }
    }
    return res;
  }

  const diaDeFoto = (f, d, anio, con) => ({
    dia: d, foto_id: f?.id || null, ruta_mini: f?.ruta_mini || null, ruta_media: f?.ruta_media || null,
    tomada_en: f?.tomada_en || null, album: f?.album || '', con: con || [],
    recuerdo: f ? recuerdoDe(f, d, anio, con) : '',
  });

  async function montar(cal, fotos) {
    const elegidas = elegirFotos(fotos, cal.anio);
    const con = await acompanantes(elegidas.filter(Boolean).map((f) => f.id), cal.persona_id);
    const frases = mezclar([...FRASES]);
    cal.dias = elegidas.map((f, i) => {
      const d = i + 1;
      const frase = d === 1 ? FRASE_1 : d === DIAS ? FRASE_24 : frases[i % frases.length];
      return { ...diaDeFoto(f, d, cal.anio, con.get(f?.id)), frase: conNombre(frase, cal.para) };
    });
    while (cal.dias.length < DIAS) cal.dias.push({ ...diaDeFoto(null, cal.dias.length + 1, cal.anio), frase: conNombre(frases[cal.dias.length % frases.length], cal.para) });
  }

  // ---------- Editor ----------
  let actual = null;
  async function pintarEditor(token) {
    app.innerHTML = '<div class="cargando-pagina"><div class="spinner"></div></div>';
    let cal;
    try { cal = await leerJson(`${token}/borrador.json`); } catch (e) {
      if (faltaSql(e)) { avisoSql(); location.hash = '#/adviento'; return; }
      aviso('Ese calendario ya no existe'); location.hash = '#/adviento'; return;
    }
    actual = cal;
    const hoy = hoyEnEspana();
    app.innerHTML = `
      <header class="cabecera">
        <a class="btn icono plano" href="#/adviento" aria-label="Volver">${I.atras}</a>
        <h1>🎄 Para ${esc(cal.para)}<span class="sub">Calendario de Adviento · diciembre ${cal.anio}${cal.de ? ` · de ${esc(cal.de)}` : ''}</span></h1>
        <button class="btn icono plano" id="adv-menu" aria-label="Más opciones">${I.menu}</button>
      </header>
      <main class="contenedor">
        <div class="barra">
          <button class="btn primario" id="adv-compartir">💬 ${cal.publicado ? 'Mandar o actualizar' : 'Compartir por WhatsApp'}</button>
          <button class="btn" id="adv-probar">👀 Ver cómo queda</button>
          <button class="btn" id="adv-remontar">🔀 Otras fotos al azar</button>
        </div>
        <p class="nota" id="adv-estado" style="margin-top:-6px">${estadoTexto(cal)}</p>
        <div class="adv-dias" id="adv-dias">${cal.dias.map((d) => tarjetaDia(d, cal, hoy)).join('')}</div>
      </main>`;
    ponerMinis($('#adv-dias'));
    $('#adv-dias').onclick = (e) => { const t = e.target.closest('[data-d]'); if (t) editarDia(cal, +t.dataset.d); };
    $('#adv-compartir').onclick = () => compartir(cal);
    $('#adv-probar').onclick = () => probar(cal);
    $('#adv-remontar').onclick = async () => {
      if (!(await confirmar('¿Elegir otras fotos?', 'Se cambian todas las fotos, frases y recuerdos por otros al azar. Los cambios que hayas hecho a mano se pierden.', 'Cambiarlas'))) return;
      aviso('Eligiendo otras fotos…');
      try { await montar(cal, await fotosDe(cal.persona_id)); await cambiado(cal); pintarEditor(cal.token); } catch (e) { console.error(e); aviso('No se pudo. Comprueba la conexión.'); }
    };
    $('#adv-menu').onclick = () => menu(cal);
  }

  const estadoTexto = (cal) => (cal.publicado
    ? (cal.pendiente ? '⚠️ Hay cambios que aún no ha recibido: pulsa «Mandar o actualizar» → Actualizar.' : '✅ Compartido. Toca un día para cambiar su foto o su frase.')
    : 'Toca un día para cambiar su foto o su frase. Cuando te guste, compártelo.');

  function tarjetaDia(d, cal) {
    return `<button class="adv-dia" data-d="${d.dia}">
      <span class="adv-dia-foto">${d.ruta_mini ? `<img alt="" data-ruta="${esc(d.ruta_mini)}">` : '<span class="adv-sin">🎄</span>'}<span class="adv-dia-num">${d.dia}</span></span>
      <span class="adv-dia-txt"><span class="adv-dia-frase">${esc(d.frase || '')}</span><small>${esc(d.recuerdo || '')}</small></span>
    </button>`;
  }

  async function ponerMinis(raiz) {
    const imgs = [...raiz.querySelectorAll('img[data-ruta]:not([src])')];
    if (!imgs.length) return;
    const urls = await urlsFirmadas(imgs.map((i) => i.dataset.ruta)).catch(() => ({}));
    imgs.forEach((i) => { i.src = urls[i.dataset.ruta] || ''; });
  }

  async function cambiado(cal) {
    if (cal.publicado) cal.pendiente = true;
    await guardar(cal);
    const e = $('#adv-estado'); if (e) e.textContent = estadoTexto(cal);
  }

  async function editarDia(cal, n) {
    const d = cal.dias[n - 1];
    let nueva = null; // foto elegida en esta ventana
    const urls = d.ruta_media ? await urlsFirmadas([d.ruta_media]).catch(() => ({})) : {};
    const r = await ventana({
      titulo: `${n} de diciembre`,
      html: `<div class="adv-edit-foto">${d.ruta_media ? `<img class="foto-ventana" id="ed-img" src="${urls[d.ruta_media] || ''}" alt="">` : '<div class="adv-sin grande" id="ed-img">🎄</div>'}</div>
        <div class="fila-botones" style="margin:8px 0 4px"><button class="btn" id="ed-foto">🖼️ Cambiar la foto</button>${d.ruta_media ? '<button class="btn" id="ed-quitar">Sin foto</button>' : ''}</div>
        <label class="nota" for="ed-frase">Frase del día</label>
        <textarea id="ed-frase" class="campo adv-area" rows="3" maxlength="300">${esc(d.frase || '')}</textarea>
        <div class="fila-botones"><button class="btn" id="ed-otra">🎲 Otra frase</button></div>
        <label class="nota" for="ed-rec">Recuerdo («¿Te acuerdas?…»)</label>
        <textarea id="ed-rec" class="campo adv-area" rows="2" maxlength="300">${esc(d.recuerdo || '')}</textarea>
        <p class="nota" style="margin-top:4px">Puedes escribir lo que estaba haciendo: «¿Te acuerdas de tu primer día en la nieve?».</p>`,
      acciones: [{ texto: 'Cancelar', valor: null }, { texto: 'Guardar', clase: 'primario', valor: (v) => ({ frase: v.querySelector('#ed-frase').value.trim(), recuerdo: v.querySelector('#ed-rec').value.trim() }) }],
      alAbrir: (v) => {
        v.querySelector('#ed-otra').onclick = () => {
          const ya = new Set(cal.dias.map((x) => x.frase));
          const libres = FRASES.map((f) => conNombre(f, cal.para)).filter((f) => !ya.has(f) && f !== v.querySelector('#ed-frase').value);
          const lista = libres.length ? libres : FRASES.map((f) => conNombre(f, cal.para));
          v.querySelector('#ed-frase').value = lista[Math.floor(Math.random() * lista.length)];
        };
        v.querySelector('#ed-quitar')?.addEventListener('click', () => {
          nueva = { quitar: true };
          v.querySelector('#ed-img').outerHTML = '<div class="adv-sin grande" id="ed-img">🎄</div>';
          v.querySelector('#ed-rec').value = '';
        });
        v.querySelector('#ed-foto').onclick = async () => {
          const f = await elegirFoto(cal);
          if (!f) return;
          nueva = f;
          const u = await urlsFirmadas([f.ruta_media]).catch(() => ({}));
          v.querySelector('#ed-img').outerHTML = `<img class="foto-ventana" id="ed-img" src="${u[f.ruta_media] || ''}" alt="">`;
          const con = (await acompanantes([f.id], cal.persona_id)).get(f.id) || [];
          nueva.con = con;
          v.querySelector('#ed-rec').value = recuerdoDe(f, n, cal.anio, con);
        };
      },
    });
    if (!r) return;
    if (nueva?.quitar) Object.assign(d, diaDeFoto(null, n, cal.anio));
    else if (nueva) Object.assign(d, diaDeFoto(nueva, n, cal.anio, nueva.con));
    d.frase = r.frase; d.recuerdo = r.recuerdo;
    try { await cambiado(cal); } catch (e) { console.error(e); return aviso('No se pudo guardar. Comprueba la conexión.'); }
    const viejo = $(`#adv-dias [data-d="${n}"]`);
    if (viejo) { viejo.outerHTML = tarjetaDia(d, cal); ponerMinis($('#adv-dias')); }
    aviso('Guardado');
  }

  // Elegir otra foto de la persona (por fechas)
  async function elegirFoto(cal) {
    aviso('Cargando sus fotos…', 1500);
    let fotos;
    try { fotos = await fotosDe(cal.persona_id); } catch { aviso('No se pudieron cargar las fotos'); return null; }
    const usadas = new Set(cal.dias.map((d) => d.foto_id));
    return new Promise((resolver) => {
      const capa = document.createElement('div');
      capa.className = 'selector adv-selector';
      capa.innerHTML = `<header class="cabecera"><button class="btn icono plano" id="sel-volver" aria-label="Volver">${I.atras}</button>
        <h1>Elige una foto<span class="sub">${plural(fotos.length, 'foto', 'fotos')} de ${esc(cal.persona)} · las marcadas ya están en otro día</span></h1></header>
        <main class="contenedor"><div class="rejilla">${fotos.map((f, i) => `<button class="miniatura${usadas.has(f.id) ? ' adv-usada' : ''}" data-i="${i}"><img alt="" loading="lazy" data-ruta="${esc(f.ruta_mini)}"></button>`).join('')}</div></main>`;
      document.body.appendChild(capa);
      const fin = (v) => { capa.remove(); resolver(v); };
      capa.querySelector('#sel-volver').onclick = () => fin(null);
      capa.querySelector('.rejilla').onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) fin(fotos[+b.dataset.i]); };
      ponerMinis(capa);
    });
  }

  async function menu(cal) {
    const r = await ventana({
      titulo: `Calendario de ${cal.para}`,
      html: `<ul class="lista-sel">
        <li class="clic" data-op="nombres"><span><b>Cambiar los nombres</b><br><small>Para quién es y de parte de quién.</small></span></li>
        <li class="clic" data-op="prueba"><span><b>Probar abriendo todas las casillas</b><br><small>Solo tú: quien lo reciba tendrá que esperar a cada día.</small></span></li>
        <li class="clic" data-op="borrar"><span><b style="color:var(--peligro)">Borrar el calendario</b><br><small>El enlace dejará de funcionar.</small></span></li></ul>`,
      acciones: [{ texto: 'Cerrar', valor: null }],
      alAbrir: (v, cerrar) => v.querySelectorAll('[data-op]').forEach((li) => (li.onclick = () => cerrar(li.dataset.op))),
    });
    if (r === 'nombres') {
      const para = await pedirTexto('¿Para quién es?', cal.para, 'Nombre que verá en el calendario');
      if (!para) return;
      const de = await pedirTexto('¿De parte de quién?', cal.de || '', 'De parte de (puede quedar vacío)');
      const antes = cal.para;
      cal.para = para; if (de !== null) cal.de = de;
      if (antes !== para) cal.dias.forEach((d) => { d.frase = (d.frase || '').split(antes).join(para); });
      await cambiado(cal); pintarEditor(cal.token);
    }
    if (r === 'prueba') {
      if (!cal.publicado || cal.pendiente) { aviso('Preparando la prueba…'); if (!(await publicar(cal))) return; }
      window.open(enlace(cal.token, '~prueba'), '_blank', 'noopener');
    }
    if (r === 'borrar') {
      if (!(await confirmar('¿Borrar el calendario?', `Se borra el calendario de ${esc(cal.para)} y el enlace deja de funcionar. Las fotos de la app no se tocan.`, 'Borrar'))) return;
      try {
        const { data } = await cubo().list(cal.token, { limit: 200 });
        const rutas = (data || []).map((x) => `${cal.token}/${x.name}`);
        if (rutas.length) { const { error } = await cubo().remove(rutas); if (error) throw error; }
        aviso('Calendario borrado'); location.hash = '#/adviento';
      } catch (e) { console.error(e); aviso('No se pudo borrar. Comprueba la conexión.'); }
    }
  }

  // ---------- Compartir ----------
  // Copia cada foto (la copia mediana) al almacén del calendario con el nombre de su día.
  async function publicar(cal) {
    const pendientes = cal.dias.filter((d) => d.ruta_media && d.subida !== d.foto_id);
    try {
      let hechas = 0;
      const una = async (d) => {
        const { data, error } = await sb.storage.from(BUCKET).download(d.ruta_media);
        if (error) throw error;
        const blob = data.type === 'image/jpeg' ? data : new Blob([data], { type: 'image/jpeg' });
        const r = await cubo().upload(`${cal.token}/${claveDia(cal.anio, d.dia)}.jpg`, blob, { contentType: 'image/jpeg', cacheControl: '60', upsert: true });
        if (r.error) throw r.error;
        d.subida = d.foto_id;
        aviso(`Preparando el calendario… ${++hechas} de ${pendientes.length} fotos`, 4000);
      };
      for (let i = 0; i < pendientes.length; i += 4) await Promise.all(pendientes.slice(i, i + 4).map(una));
      await Promise.all(cal.dias.map((d) => subirJson(`${cal.token}/${claveDia(cal.anio, d.dia)}.json`, { frase: d.frase || '', recuerdo: d.recuerdo || '', sinFoto: !d.ruta_media })));
      await subirJson(`${cal.token}/calendario.json`, { para: cal.para, de: cal.de || '', anio: cal.anio, musica: cal.musica || 'navidad-campanas', version: Date.now() });
      cal.publicado = true; cal.pendiente = false;
      await guardar(cal);
      const e = $('#adv-estado'); if (e) e.textContent = estadoTexto(cal);
      const b = $('#adv-compartir'); if (b) b.textContent = '💬 Mandar o actualizar';
      aviso('¡Calendario listo! 🎄', 1500);
      return true;
    } catch (e) {
      console.error(e);
      if (faltaSql(e)) { avisoSql(); return false; }
      aviso('No se pudo preparar el calendario. Comprueba la conexión y vuelve a intentarlo.', 5000);
      await guardar(cal).catch(() => {});
      return false;
    }
  }

  async function probar(cal) {
    if (!cal.publicado || cal.pendiente) {
      const ok = await ventana({
        titulo: 'Ver cómo queda',
        html: `<p>Para verlo hay que preparar el calendario (subir sus 24 fotos). Nadie lo verá hasta que le mandes el enlace.</p>
          <ul class="lista-sel">
            <li class="clic" data-op="normal"><span><b>Verlo como ${esc(cal.para)}</b><br><small>Solo se abren las casillas de hoy y de días pasados.</small></span></li>
            <li class="clic" data-op="prueba"><span><b>Probar abriendo todas</b><br><small>Para ver todas las sorpresas antes.</small></span></li></ul>`,
        acciones: [{ texto: 'Cancelar', valor: null }],
        alAbrir: (v, cerrar) => v.querySelectorAll('[data-op]').forEach((li) => (li.onclick = () => cerrar(li.dataset.op))),
      });
      if (!ok) return;
      const w = window.open('about:blank', '_blank');
      aviso('Preparando el calendario…');
      if (!(await publicar(cal))) { w?.close(); return; }
      const url = enlace(cal.token, ok === 'prueba' ? '~prueba' : '');
      if (w) w.location = url; else location.href = url;
      return;
    }
    window.open(enlace(cal.token), '_blank', 'noopener');
  }

  async function compartir(cal) {
    if (cal.publicado) {
      const r = await ventana({
        titulo: 'Compartir el calendario',
        html: `${cal.pendiente ? '<p><b>Hay cambios sin enviar.</b> Actualízalo para que le lleguen (el enlace sigue siendo el mismo).</p>' : '<p>Ya está compartido. Puedes volver a mandar el enlace o actualizarlo si cambias algo.</p>'}
          <ul class="lista-sel">
            <li class="clic" data-op="enviar"><span><b>Mandar el enlace</b><br><small>Por WhatsApp o como quieras.</small></span></li>
            <li class="clic" data-op="subir"><span><b>Actualizar</b><br><small>Le llegan los cambios de fotos y frases.</small></span></li></ul>`,
        acciones: [{ texto: 'Cerrar', valor: null }],
        alAbrir: (v, cerrar) => v.querySelectorAll('[data-op]').forEach((li) => (li.onclick = () => cerrar(li.dataset.op))),
      });
      if (r === 'subir') { aviso('Actualizando…'); if (await publicar(cal)) aviso('¡Actualizado! Le llegarán los cambios.'); }
      if (r === 'enviar') mandar(cal);
      return;
    }
    const ok = await ventana({
      titulo: 'Compartir el calendario',
      html: `<p>Se crea un enlace para que <b>${esc(cal.para)}</b> abra su calendario en el móvil, sin cuenta ni contraseña.</p>
        <p>Cada casilla <b>solo se abre en su día</b> (hora de España): aunque cambie la fecha del móvil, el servidor no da la sorpresa antes de tiempo.</p>`,
      acciones: [{ texto: 'Cancelar', valor: null }, { texto: 'Crear el enlace', clase: 'primario', valor: true }],
    });
    if (!ok) return;
    aviso('Preparando el calendario…');
    if (await publicar(cal)) mandar(cal);
  }

  function mandar(cal) {
    const url = enlace(cal.token);
    const texto = `🎄 ¡Hola, ${cal.para}! Te he preparado un calendario de Adviento: cada día, hasta Nochebuena, se abre una casilla con una sorpresa. ¡Nada de abrir antes de tiempo! 😉${cal.de ? `\n${cal.de}` : ''}`;
    return ventana({
      titulo: '¡Listo para mandar! 🎁',
      html: `<label class="nota" for="adv-msg">Mensaje (puedes cambiarlo)</label>
        <textarea id="adv-msg" class="campo adv-area" rows="5">${esc(texto)}</textarea>
        <input class="campo" id="adv-url" readonly value="${esc(url)}" style="margin-top:8px">
        <div class="fila-botones" style="margin-top:12px">
          <a class="btn primario" id="adv-wa" href="#" target="_blank" rel="noopener">💬 WhatsApp</a>
          ${navigator.share ? '<button class="btn" id="adv-otras">Otras apps…</button>' : ''}
          <button class="btn" id="adv-copiar">Copiar</button>
          <a class="btn" href="${esc(url)}" target="_blank" rel="noopener">Verlo</a>
        </div>`,
      acciones: [{ texto: 'Cerrar', valor: null }],
      alAbrir: (v) => {
        const msg = () => `${v.querySelector('#adv-msg').value.trim()}\n${url}`;
        const wa = v.querySelector('#adv-wa');
        const ponerWa = () => { wa.href = `https://wa.me/?text=${encodeURIComponent(msg())}`; };
        ponerWa(); v.querySelector('#adv-msg').oninput = ponerWa;
        v.querySelector('#adv-url').onclick = (e) => e.target.select();
        v.querySelector('#adv-copiar').onclick = async () => {
          try { await navigator.clipboard.writeText(msg()); aviso('Mensaje y enlace copiados'); } catch { v.querySelector('#adv-url').select(); document.execCommand?.('copy'); aviso('Enlace copiado'); }
        };
        v.querySelector('#adv-otras')?.addEventListener('click', () => navigator.share({ title: `Calendario de Adviento de ${cal.para}`, text: v.querySelector('#adv-msg').value.trim(), url }).catch(() => {}));
      },
    });
  }

  return { pintarLista, pintarEditor };
}
