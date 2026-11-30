// Música para hojear el fotolibro, tocada por el propio navegador (sin archivos ni derechos de autor).
// "Noche de paz" (Gruber, 1818) es de dominio público; las otras dos melodías son propias.
// También puede sonar una canción del propio móvil (un archivo de audio).

// Canciones de Pixabay (licencia de Pixabay: se pueden usar dentro de la app y en vídeos), en musica/
export const CANCIONES_PIXABAY = {
  pop: { nombre: 'Pop para bailar', autor: 'audiocopper' },
  divertida: { nombre: 'Divertida', autor: 'danyvin' },
  latina: { nombre: 'Latina', autor: '99instrumentals' },
  paseo: { nombre: 'Paseo tranquilo', autor: '9jackjack8' },
  ligera: { nombre: 'Ligera', autor: 'starostin' },
  'de-la-mano': { nombre: 'De la mano', autor: 'luminewave' },
  clasica: { nombre: 'Clásica', autor: 'starostin' },
  epica: { nombre: 'Épica', autor: 'viacheslavstarostin' },
  rock: { nombre: 'Rock', autor: 'viacheslavstarostin' },
  dubstep: { nombre: 'Dubstep', autor: 'miromaxmusic' },
  maquinas: { nombre: 'Electrónica', autor: 'luminewave' },
  suspense: { nombre: 'Suspense', autor: 'cloudsystem' },
  'navidad-campanas': { nombre: 'Campanas de Navidad', autor: 'mickeyscat' },
};
export const MUSICAS_APP = { alegre: 'Alegre', emotiva: 'Emotiva', navidad: 'Noche de paz' };
export const MUSICAS = {
  ...MUSICAS_APP,
  ...Object.fromEntries(Object.entries(CANCIONES_PIXABAY).map(([k, v]) => [k, v.nombre])),
  ninguna: 'Sin música',
};
const urlCancion = (k) => new URL(`../musica/${k}.mp3`, import.meta.url).href;
const POR_TEMA = { cumple: 'alegre', aniversario: 'emotiva', felicitacion: 'navidad', anio: 'alegre', historia: 'emotiva', clasico: 'emotiva' };
export const musicaDelTema = (tema) => POR_TEMA[tema] || 'emotiva';

const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const ACORDE = {
  C: [36, 48, 55, 60, 64], G: [43, 43, 50, 55, 59], F: [41, 41, 48, 53, 57],
  Am: [45, 45, 52, 57, 60], Dm: [38, 50, 57, 62, 65], Em: [40, 52, 59, 64, 67],
};

// cada canción: duración de la corchea, compases (acorde y corcheas) y melodía [nota, corcheas]
const CANCIONES = {
  navidad: {
    corchea: 0.34, inst: 'campana', acomp: 'mece',
    acordes: ['C', 'C', 'C', 'C', 'G', 'G', 'C', 'C', 'F', 'F', 'C', 'C', 'F', 'F', 'C', 'C', 'G', 'G', 'C', 'C', 'C', 'G', 'C', 'C'], compas: 6,
    melodia: [
      [67, 3], [69, 1], [67, 2], [64, 6], [67, 3], [69, 1], [67, 2], [64, 6],
      [74, 4], [74, 2], [71, 6], [72, 4], [72, 2], [67, 6],
      [69, 4], [69, 2], [72, 3], [71, 1], [69, 2], [67, 3], [69, 1], [67, 2], [64, 6],
      [69, 4], [69, 2], [72, 3], [71, 1], [69, 2], [67, 3], [69, 1], [67, 2], [64, 6],
      [74, 4], [74, 2], [77, 3], [74, 1], [71, 2], [72, 6], [76, 6],
      [72, 3], [67, 1], [64, 2], [67, 3], [65, 1], [62, 2], [60, 12],
    ],
  },
  alegre: {
    corchea: 0.26, inst: 'piano', acomp: 'arpegio',
    acordes: ['C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F'], compas: 8,
    melodia: [
      [76, 2], [79, 2], [81, 1], [79, 1], [76, 2], [74, 2], [79, 2], [74, 1], [71, 1], [74, 2],
      [72, 2], [76, 2], [79, 1], [76, 1], [72, 2], [69, 2], [72, 2], [74, 2], [72, 2],
      [76, 2], [79, 2], [81, 1], [79, 1], [84, 2], [83, 2], [79, 2], [74, 1], [76, 1], [74, 2],
      [72, 2], [76, 2], [79, 1], [76, 1], [72, 2], [69, 2], [72, 2], [71, 2], [67, 2],
    ],
  },
  emotiva: {
    corchea: 0.4, inst: 'piano', acomp: 'arpegio', colchon: true,
    acordes: ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G'], compas: 8,
    melodia: [
      [76, 4], [74, 2], [72, 2], [72, 6], [69, 2], [67, 4], [72, 2], [76, 2], [74, 8],
      [76, 4], [79, 2], [76, 2], [77, 4], [76, 2], [74, 2], [72, 4], [74, 2], [76, 2], [74, 4], [71, 4],
    ],
  },
};

function eco(ac) {
  const largo = Math.round(ac.sampleRate * 2.4);
  const b = ac.createBuffer(2, largo, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < largo; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / largo) ** 3;
  }
  const r = ac.createConvolver();
  r.buffer = b;
  return r;
}

function tocar(ac, salida, inst, t, nota, dur, vol) {
  const f = hz(nota);
  const g = ac.createGain();
  g.connect(salida);
  if (inst === 'campana') {
    // caja de música: parciales inarmónicos que se apagan rápido
    [[1, 1, 2.6], [2.76, 0.45, 1.4], [5.4, 0.22, 0.7], [8.9, 0.1, 0.35]].forEach(([m, a, d]) => {
      const o = ac.createOscillator(), e = ac.createGain();
      o.frequency.value = f * m; o.type = 'sine';
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(vol * a, t + 0.005); e.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(e).connect(g); o.start(t); o.stop(t + d + 0.05);
    });
    return;
  }
  if (inst === 'colchon') {
    [0, 7].forEach((det) => {
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.detune.value = det - 3;
      o.connect(g); o.start(t); o.stop(t + dur + 1.5);
    });
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(1, dur / 2)); g.gain.setValueAtTime(vol, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 1.4);
    return;
  }
  // piano suave
  const filtro = ac.createBiquadFilter();
  filtro.type = 'lowpass'; filtro.frequency.setValueAtTime(Math.min(6000, f * 6), t); filtro.frequency.exponentialRampToValueAtTime(Math.max(400, f * 1.5), t + dur + 0.8);
  filtro.connect(g);
  [['triangle', 1, 1], ['sine', 2, 0.25], ['sine', 3, 0.08]].forEach(([tipo, m, a]) => {
    const o = ac.createOscillator(), e = ac.createGain();
    o.type = tipo; o.frequency.value = f * m; e.gain.value = a;
    o.connect(e).connect(filtro); o.start(t); o.stop(t + dur + 1.6);
  });
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(vol * 0.35, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 1.5);
}

/** Lista de notas de una vuelta a la canción: [segundo, nota, duración, instrumento, volumen] */
function partitura(c) {
  const notas = [], q = c.corchea;
  let t = 0;
  for (const [n, k] of c.melodia) { notas.push([t, n, k * q, c.inst, c.inst === 'campana' ? 0.32 : 0.24]); t += k * q; }
  c.acordes.forEach((nombre, i) => {
    const t0 = i * c.compas * q, [bajo, ...resto] = ACORDE[nombre];
    notas.push([t0, bajo, c.compas * q, 'piano', 0.16]);
    if (c.colchon) resto.slice(1).forEach((n) => notas.push([t0, n, c.compas * q, 'colchon', 0.025]));
    if (c.acomp === 'arpegio') {
      const orden = [0, 1, 2, 3, 2, 1, 2, 3];
      for (let k = 0; k < c.compas; k++) notas.push([t0 + k * q, resto[orden[k % 8]], q * 1.5, 'piano', 0.07]);
    } else {
      // mecedora en 6/8: graves en 1 y 4, el resto suave
      [0, 3].forEach((k) => notas.push([t0 + k * q, resto[1], q * 2.5, 'piano', 0.06]));
      [1, 2, 4, 5].forEach((k) => notas.push([t0 + k * q, resto[2 + (k % 2)], q, 'piano', 0.035]));
    }
  });
  return { notas, largo: Math.max(t, c.acordes.length * c.compas * q) };
}

/**
 * @param {string} estilo  alegre | emotiva | navidad | ninguna
 * @param {object} [o]
 * @param {AudioContext} [o.ac]
 * @param {AudioNode[]} [o.salidas]  por defecto, los altavoces
 * @param {File|Blob} [o.cancion]  si se da, suena esta canción en lugar de la melodía
 */
export function crearMusica(estilo, { ac, salidas, cancion } = {}) {
  const propio = !ac;
  ac = ac || new (window.AudioContext || window.webkitAudioContext)();
  const general = ac.createGain();
  general.gain.value = 0;
  (salidas || [ac.destination]).forEach((s) => general.connect(s));
  let audio = null, reloj = null, url = null;
  // canción en archivo (la del dispositivo o una de las de Pixabay): se prepara ya
  const fuente = cancion ? (url = URL.createObjectURL(cancion)) : CANCIONES_PIXABAY[estilo] ? urlCancion(estilo) : null;
  let listo = Promise.resolve();
  if (fuente) {
    audio = new Audio();
    audio.preload = 'auto'; audio.loop = true; audio.src = fuente;
    ac.createMediaElementSource(audio).connect(general);
    listo = new Promise((ok) => { audio.addEventListener('canplaythrough', ok, { once: true }); audio.addEventListener('error', ok, { once: true }); setTimeout(ok, 6000); });
    audio.load();
  }

  function empezar() {
    ac.resume?.();
    const t = ac.currentTime;
    general.gain.cancelScheduledValues(t);
    general.gain.setValueAtTime(0, t);
    general.gain.linearRampToValueAtTime(0.9, t + 0.6);
    if (audio) { audio.currentTime = 0; audio.play().catch(() => {}); return; }
    const c = CANCIONES[estilo];
    if (!c) return;
    const { notas, largo } = partitura(c);
    const sala = eco(ac), mojado = ac.createGain(), seco = ac.createGain();
    mojado.gain.value = 0.35; seco.gain.value = 0.85;
    seco.connect(general); sala.connect(mojado).connect(general);
    const entrada = ac.createGain(); entrada.connect(seco); entrada.connect(sala);
    // se programa un poco por delante, vuelta tras vuelta
    const inicio = t + 0.1;
    let vuelta = 0, i = 0;
    const programar = () => {
      const hasta = ac.currentTime + 1.2;
      for (;;) {
        const [s, n, d, inst, v] = notas[i];
        const cuando = inicio + vuelta * largo + s;
        if (cuando > hasta) break;
        if (cuando >= ac.currentTime - 0.05) tocar(ac, entrada, inst, cuando, n, d, v);
        if (++i >= notas.length) { i = 0; vuelta++; }
      }
    };
    notas.sort((a, b) => a[0] - b[0]);
    programar();
    reloj = setInterval(programar, 250);
  }

  function parar(fundido = 1.2) {
    const t = ac.currentTime;
    general.gain.cancelScheduledValues(t);
    general.gain.setValueAtTime(general.gain.value, t);
    general.gain.linearRampToValueAtTime(0, t + fundido);
    setTimeout(() => {
      clearInterval(reloj);
      if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
      if (url) URL.revokeObjectURL(url);
      general.disconnect();
      if (propio) ac.close?.();
    }, fundido * 1000 + 100);
  }

  return { empezar, parar, ac, listo };
}
