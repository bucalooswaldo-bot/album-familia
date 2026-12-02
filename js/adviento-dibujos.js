// Imágenes 3D de las 24 casillas (Fluent Emoji de Microsoft, MIT: icons/adviento/CREDITOS.md)
// y los adornos de «brillo navideño» que llevan las casillas cerradas.

// Color del papel de cada casilla: r = rojo, v = verde, c = crema
export const PAPEL = 'vrcvrcvcvvrcvcrcvrrcrvcv'.split('');

export const imagen = (d) => `icons/adviento/${String(d).padStart(2, '0')}.webp`;
export const DIBUJOS = Array.from({ length: 24 }, (_, i) => `<img src="${imagen(i + 1)}" alt="" draggable="false" decoding="async">`);

const CHISPA = '<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M10 0c.6 5.2 2.4 7.6 10 10-7.6 2.4-9.4 4.8-10 10-.6-5.2-2.4-7.6-10-10 7.6-2.4 9.4-4.8 10-10z"/></svg>';
const ACEBO = '<svg viewBox="0 0 60 44" aria-hidden="true"><path fill="#2f6b34" d="M30 30C24 26 20 18 9 17c3 3 0 6 3 8-3 1-4 4-1 6 1 3-2 5 1 7 7-4 13-5 18-8z"/><path fill="#3f8743" d="M30 30c6-4 10-12 21-13-3 3 0 6-3 8 3 1 4 4 1 6-1 3 2 5-1 7-7-4-13-5-18-8z"/><path stroke="#24502a" stroke-width="1.2" fill="none" d="M30 30 13 22M30 30l17-8"/><circle cx="26" cy="31" r="5" fill="#c8312b"/><circle cx="34" cy="31" r="5" fill="#d63b33"/><circle cx="30" cy="25" r="5" fill="#b92a25"/><circle cx="24.5" cy="29.5" r="1.4" fill="#fff" opacity=".7"/><circle cx="32.5" cy="29.5" r="1.4" fill="#fff" opacity=".7"/><circle cx="28.5" cy="23.5" r="1.4" fill="#fff" opacity=".7"/></svg>';
const COLORES = ['#ff5a4f', '#ffd25a', '#59d67a', '#5ab8ff', '#ff8be0'];

function luces(d) {
  let s = '<svg viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true"><path d="M0 2 Q25 12 50 4 T100 3" stroke="#203a26" stroke-width="1.2" fill="none"/></svg>';
  for (let i = 0; i < 6; i++) {
    const c = COLORES[(i + d) % 5];
    s += `<i style="left:${6 + i * 16}%;background:${c};box-shadow:0 0 6px 2px ${c};animation-delay:${(i * 0.27).toFixed(2)}s"></i>`;
  }
  return `<span class="ad-luces">${s}</span>`;
}

// Adornos de una casilla cerrada: marco dorado, nieve, halo, destellos y acebo/lazo/lucecitas.
// La 24 lleva además rayos de luz y la cinta «¡Feliz Navidad!».
export function adornos(d) {
  const papel = PAPEL[d - 1];
  const r = (n) => ((d * 37 + n * 53) % 97) / 97;
  let s = '<span class="ad-marco"></span><span class="ad-nieve"></span>';
  if (d === 24) s += '<span class="ad-rayos"></span>';
  s += '<span class="ad-halo"></span>';
  const pos = [[10, 30], [76, 26], [80, 74], [16, 70], [48, 12]];
  for (let i = 0; i < (d === 24 ? 5 : 3); i++) {
    const [x, y] = pos[(i + d) % 5];
    s += `<span class="ad-chispa" style="left:${(x + r(i) * 6).toFixed(1)}%;top:${(y + r(i + 3) * 6).toFixed(1)}%;animation-delay:${(r(i + 7) * 2.4).toFixed(2)}s">${CHISPA}</span>`;
  }
  if (d === 24) {
    s += `<span class="ad-acebo ad-acebo-24">${ACEBO}</span>`;
    s += '<span class="ad-cinta"><span class="ad-feliz">¡Feliz Navidad!</span></span>';
  } else if (papel === 'c' && d !== 8) s += `<img class="ad-lazo" src="${imagen(8)}" alt="" draggable="false">`;
  else if (d % 3 === 0) s += luces(d);
  else s += `<span class="ad-acebo">${ACEBO}</span>`;
  return `<span class="adornos" aria-hidden="true">${s}</span>`;
}
