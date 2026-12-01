// Piezas comunes del calendario de Adviento (la app y la página compartida adviento.html)
export const CUBO_ADVIENTO = 'adviento';
export const DIAS = 24;

// Fecha de hoy en España (AAAA-MM-DD): es la que manda, igual que en el servidor
export const hoyEnEspana = (ahora = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ahora);

export const claveDia = (anio, d) => `${anio}-12-${String(d).padStart(2, '0')}`;

// Días que faltan de hoy (AAAA-MM-DD) a otra fecha (AAAA-MM-DD)
export const diasEntre = (a, b) => Math.round((Date.UTC(...b.split('-').map((x, i) => +x - (i === 1 ? 1 : 0))) - Date.UTC(...a.split('-').map((x, i) => +x - (i === 1 ? 1 : 0)))) / 86400000);

export const LAZO = '<svg viewBox="0 0 40 24" fill="currentColor" aria-hidden="true"><path d="M20 12C13 1 3 2 5 11c1 6 9 5 15 1z"/><path d="M20 12C27 1 37 2 35 11c-1 6-9 5-15 1z"/><path d="M18 13l-6 11 4-1 3 1 1-11zM22 13l6 11-4-1-3 1-1-11z" opacity=".85"/><circle cx="20" cy="12" r="3.6"/></svg>';

// Colocación de las casillas: desordenadas (como los calendarios de verdad) pero siempre igual para el mismo enlace
export function ordenCasillas(semilla) {
  let h = 2166136261;
  for (const c of semilla) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const azar = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const resto = [];
  for (let d = 1; d <= DIAS; d++) if (d !== 24 && d !== 6) resto.push(d);
  for (let i = resto.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [resto[i], resto[j]] = [resto[j], resto[i]]; }
  // las dos casillas más grandes van al principio para que la cuadrícula quede llena
  return [resto[0], 24, ...resto.slice(1, 3), 6, ...resto.slice(3)];
}
