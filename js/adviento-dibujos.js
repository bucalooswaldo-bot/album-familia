// 24 dibujos navideños propios (SVG), uno para cada casilla del calendario de Adviento.
// Colores comunes
const R = '#c8312f', RO = '#8f2320', V = '#2f6b3f', VC = '#4f8a4a', B = '#ffffff', C = '#f6ead2', O = '#e9b949', P = '#f4c7a1', M = '#7a4a2a', N = '#2b2b2b', A = '#9ec9e8';
const s = (cuerpo) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${cuerpo}</svg>`;
const ojos = (x1, x2, y, r = 2.4) => `<circle cx="${x1}" cy="${y}" r="${r}" fill="${N}"/><circle cx="${x2}" cy="${y}" r="${r}" fill="${N}"/>`;
const caraNoel = (dx = 0, dy = 0, k = 1) => `<g transform="translate(${dx} ${dy}) scale(${k})">
  <path d="M24 46Q48 4 80 36L86 46Q52 38 20 50Z" fill="${R}"/><circle cx="86" cy="44" r="7" fill="${B}"/>
  <rect x="17" y="43" width="66" height="11" rx="5.5" fill="${B}"/>
  <ellipse cx="50" cy="63" rx="21" ry="14" fill="${P}"/>
  <path d="M25 62Q28 97 50 97Q72 97 75 62Q67 75 50 75Q33 75 25 62Z" fill="${B}"/>
  ${ojos(42, 58, 60)}<circle cx="50" cy="66" r="4.2" fill="#e57c72"/>
  <path d="M38 72Q44 66 50 71Q56 66 62 72Q56 78 50 74Q44 78 38 72Z" fill="#eee"/>
  <circle cx="36" cy="66" r="3.5" fill="#f2a08f" opacity=".6"/><circle cx="64" cy="66" r="3.5" fill="#f2a08f" opacity=".6"/></g>`;

// papel de cada casilla (r rojo, v verde, c crema), elegido para que el dibujo resalte
export const PAPEL = 'vrcvrcvcvvrcvcrcvrrcrvcv'.split('');

export const DIBUJOS = [
  // 1 Papá Noel saludando
  s(caraNoel(0, 2, 1)),
  // 2 Muñeco de nieve
  s(`<circle cx="50" cy="72" r="22" fill="${B}"/><circle cx="50" cy="40" r="15" fill="${B}"/>
    <rect x="37" y="14" width="26" height="16" rx="2" fill="${N}"/><rect x="31" y="28" width="38" height="5" rx="2" fill="${N}"/><rect x="37" y="23" width="26" height="4" fill="${R}"/>
    ${ojos(45, 55, 38, 2)}<path d="M50 42L63 45L50 46Z" fill="#f08a24"/>
    <path d="M36 52Q50 58 64 52L64 57Q50 63 36 57Z" fill="${R}"/><path d="M58 56l4 14-7 1-2-13Z" fill="${R}"/>
    <circle cx="50" cy="66" r="2" fill="${N}"/><circle cx="50" cy="75" r="2" fill="${N}"/><circle cx="50" cy="84" r="2" fill="${N}"/>
    <path d="M30 66L14 56M70 66L86 56" stroke="${M}" stroke-width="2.5" stroke-linecap="round"/>`),
  // 3 Calcetín
  s(`<path d="M38 22H66V60Q66 70 58 76L42 88Q30 96 22 86Q16 76 28 68L38 61Z" fill="${R}"/>
    <rect x="34" y="12" width="36" height="14" rx="4" fill="${B}"/>
    <path d="M38 40H66M38 50H66" stroke="${B}" stroke-width="4" stroke-dasharray="4 4"/>
    <path d="M22 86Q30 96 42 88L36 80Q28 86 22 80Z" fill="${B}"/><path d="M66 60Q66 70 58 76L52 68Q60 64 60 56Z" fill="${B}" opacity=".9"/>
    <path d="M70 12Q80 6 82 16" stroke="${O}" stroke-width="2" fill="none"/><path d="M72 4l6 2-2 6Z" fill="${V}"/>`),
  // 4 Campanas
  s(`<path d="M30 36Q30 22 40 20Q50 22 50 36L52 58H28Z" fill="${O}" transform="rotate(-14 40 40)"/>
    <path d="M50 36Q50 22 60 20Q70 22 70 36L72 58H48Z" fill="${O}" transform="rotate(14 60 40)"/>
    <circle cx="34" cy="63" r="4" fill="${M}"/><circle cx="66" cy="63" r="4" fill="${M}"/>
    <path d="M50 18L36 10Q32 20 50 20Q68 20 64 10Z" fill="${R}"/><circle cx="50" cy="18" r="4" fill="${RO}"/>
    <path d="M48 20L40 34M52 20L60 34" stroke="${R}" stroke-width="3"/>
    <path d="M44 80L50 70L56 80Z" fill="${V}"/><circle cx="50" cy="82" r="3" fill="${R}"/>`),
  // 5 Árbol de Navidad con nieve
  s(`<path d="M50 14L70 44H60L76 66H64L84 88H16L36 66H24L40 44H30Z" fill="${V}"/>
    <path d="M38 44Q50 50 62 44M30 66Q50 72 70 66" stroke="${B}" stroke-width="3" fill="none" stroke-linecap="round"/>
    <rect x="44" y="88" width="12" height="9" fill="${M}"/>
    <path d="M50 4l3 7 7 .5-5.5 4.5 2 7-6.5-4-6.5 4 2-7L40 11.5l7-.5Z" fill="${O}"/>
    <circle cx="44" cy="36" r="3" fill="${R}"/><circle cx="58" cy="56" r="3" fill="${O}"/><circle cx="40" cy="60" r="3" fill="${R}"/><circle cx="62" cy="78" r="3" fill="${R}"/><circle cx="36" cy="80" r="3" fill="${O}"/><circle cx="52" cy="72" r="3" fill="${A}"/>`),
  // 6 Saco de regalos
  s(`<path d="M22 50Q16 92 50 94Q84 92 78 50Q66 40 50 42Q34 40 22 50Z" fill="${RO}"/>
    <path d="M30 56Q36 80 52 86" stroke="${O}" stroke-width="2" fill="none" opacity=".7"/>
    <rect x="30" y="22" width="20" height="20" fill="${V}"/><rect x="38" y="22" width="4" height="20" fill="${O}"/>
    <rect x="50" y="16" width="20" height="26" fill="${O}" transform="rotate(10 60 30)"/><rect x="58" y="16" width="4" height="26" fill="${R}" transform="rotate(10 60 30)"/>
    <path d="M40 48Q50 54 60 48" stroke="${O}" stroke-width="4" fill="none"/><circle cx="50" cy="52" r="4" fill="${O}"/>
    <path d="M24 30l4-8 4 8" stroke="${R}" stroke-width="3" fill="none"/>`),
  // 7 Casita nevada
  s(`<rect x="24" y="46" width="52" height="42" fill="#f0c9a0"/>
    <path d="M16 50L50 18L84 50Z" fill="${R}"/><path d="M16 50L50 18L84 50L80 54L50 26L20 54Z" fill="${B}"/>
    <rect x="42" y="62" width="16" height="26" rx="2" fill="${RO}"/><circle cx="50" cy="70" r="5" fill="none" stroke="${V}" stroke-width="2.5"/>
    <rect x="28" y="56" width="11" height="11" fill="${O}"/><rect x="61" y="56" width="11" height="11" fill="${O}"/>
    <path d="M33.5 56v11M28 61.5h11M66.5 56v11M61 61.5h11" stroke="${M}" stroke-width="1.2"/>
    <rect x="62" y="22" width="8" height="16" fill="${M}"/>
    <path d="M10 92H90" stroke="${B}" stroke-width="6" stroke-linecap="round"/>`),
  // 8 Regalo con lazo
  s(`<rect x="20" y="42" width="60" height="48" rx="3" fill="${V}"/><rect x="16" y="32" width="68" height="14" rx="3" fill="${VC}"/>
    <rect x="45" y="32" width="10" height="58" fill="${R}"/>
    <path d="M50 32Q30 10 24 22Q22 32 50 32Q78 32 76 22Q70 10 50 32Z" fill="${R}"/><circle cx="50" cy="31" r="5" fill="${RO}"/>
    <circle cx="30" cy="62" r="3" fill="${B}" opacity=".5"/><circle cx="70" cy="74" r="3" fill="${B}" opacity=".5"/><circle cx="34" cy="80" r="2" fill="${B}" opacity=".5"/>`),
  // 9 Bastón de caramelo
  s(`<path d="M62 92V36Q62 14 46 14Q30 14 30 30" stroke="${B}" stroke-width="13" fill="none" stroke-linecap="round"/>
    <path d="M62 92V36Q62 14 46 14Q30 14 30 30" stroke="${R}" stroke-width="13" fill="none" stroke-linecap="round" stroke-dasharray="7 7"/>
    <path d="M60 50Q50 40 44 48Q52 52 60 50Z" fill="${V}"/><path d="M62 50Q72 40 78 48Q70 52 62 50Z" fill="${V}"/>`),
  // 10 Trineo bajo la luna
  s(`<circle cx="62" cy="38" r="26" fill="${O}" opacity=".9"/><circle cx="72" cy="30" r="22" fill="#1f3d2a" opacity=".001"/>
    <path d="M14 76H70Q80 76 82 66" stroke="${RO}" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M20 54H62Q66 54 64 62L60 72H26Q20 72 20 64Z" fill="${R}"/><path d="M22 58H60" stroke="${O}" stroke-width="2"/>
    <rect x="28" y="40" width="14" height="14" fill="${V}"/><rect x="44" y="44" width="12" height="10" fill="${O}"/>
    <path d="M24 76V72M56 76V72" stroke="${RO}" stroke-width="3"/>
    <circle cx="20" cy="20" r="1.6" fill="${B}"/><circle cx="34" cy="12" r="1.2" fill="${B}"/><circle cx="88" cy="70" r="1.4" fill="${B}"/><circle cx="12" cy="40" r="1.2" fill="${B}"/>`),
  // 11 Estrella brillante
  s(`<path d="M50 10l10 24 26 2-20 17 6 25-22-13-22 13 6-25-20-17 26-2Z" fill="${O}"/>
    <path d="M50 22l6 15 16 1-12 10 4 16-14-8z" fill="#f6d77a"/>
    <path d="M18 18l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="${B}"/><path d="M82 72l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5Z" fill="${B}"/>
    <path d="M22 84l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5Z" fill="${B}"/>`),
  // 12 Reno
  s(`<path d="M34 34Q20 20 22 6M28 20L16 16M30 26L20 30M66 34Q80 20 78 6M72 20L84 16M70 26L80 30" stroke="${M}" stroke-width="4" fill="none" stroke-linecap="round"/>
    <ellipse cx="28" cy="44" rx="9" ry="5" fill="#b0784a" transform="rotate(-25 28 44)"/><ellipse cx="72" cy="44" rx="9" ry="5" fill="#b0784a" transform="rotate(25 72 44)"/>
    <path d="M32 44Q32 30 50 30Q68 30 68 44L62 80Q50 92 38 80Z" fill="#b0784a"/>
    <ellipse cx="50" cy="76" rx="13" ry="10" fill="#e3c19c"/>
    ${ojos(42, 58, 52, 3)}<circle cx="43" cy="51" r="1" fill="${B}"/><circle cx="59" cy="51" r="1" fill="${B}"/>
    <circle cx="50" cy="72" r="7" fill="${R}"/><circle cx="48" cy="70" r="2" fill="${B}" opacity=".6"/>`),
  // 13 Galleta de jengibre
  s(`<path d="M50 12a12 12 0 0 1 12 12a12 12 0 0 1-4 9h18a7 7 0 0 1 0 14H66l4 34a7 7 0 0 1-13 3L50 70l-7 14a7 7 0 0 1-13-3l4-34H24a7 7 0 0 1 0-14h18a12 12 0 0 1-4-9a12 12 0 0 1 12-12Z" fill="#c47a3d"/>
    ${ojos(45, 55, 22, 2)}<path d="M45 28Q50 32 55 28" stroke="${B}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M22 40q3-3 6 0M72 40q3-3 6 0M34 78q3-3 6 0M60 78q3-3 6 0" stroke="${B}" stroke-width="1.8" fill="none"/>
    <circle cx="50" cy="44" r="2.6" fill="${R}"/><circle cx="50" cy="54" r="2.6" fill="${V}"/><path d="M44 36l6 4 6-4-6-3Z" fill="${R}"/>`),
  // 14 Gorro de Papá Noel
  s(`<path d="M20 70Q26 24 60 22Q84 24 84 52L76 54Q74 36 62 36Q40 40 38 70Z" fill="${R}"/>
    <circle cx="80" cy="58" r="9" fill="${B}"/><rect x="14" y="64" width="64" height="18" rx="9" fill="${B}"/>
    <path d="M44 30Q54 26 64 30" stroke="${RO}" stroke-width="2" fill="none" opacity=".5"/>`),
  // 15 Bosque nevado
  s(`<path d="M30 20L46 52H38L50 76H10L22 52H14Z" fill="${V}"/><path d="M68 10L86 46H77L90 76H46L59 46H50Z" fill="${VC}"/>
    <path d="M30 20L36 32Q30 30 24 32ZM68 10L75 24Q68 22 61 24Z" fill="${B}"/>
    <rect x="27" y="76" width="6" height="6" fill="${M}"/><rect x="65" y="76" width="6" height="6" fill="${M}"/>
    <path d="M4 86Q50 74 96 86V96H4Z" fill="${B}"/>
    <circle cx="14" cy="14" r="1.6" fill="${B}"/><circle cx="48" cy="22" r="1.4" fill="${B}"/><circle cx="90" cy="20" r="1.4" fill="${B}"/><circle cx="40" cy="40" r="1.2" fill="${B}"/>`),
  // 16 Montón de regalos
  s(`<rect x="12" y="56" width="34" height="34" fill="${R}"/><rect x="26" y="56" width="6" height="34" fill="${O}"/>
    <rect x="46" y="48" width="40" height="42" fill="${V}"/><rect x="63" y="48" width="6" height="42" fill="${R}"/><rect x="46" y="64" width="40" height="6" fill="${R}"/>
    <rect x="28" y="28" width="28" height="28" fill="${O}" transform="rotate(-8 42 42)"/><rect x="40" y="28" width="5" height="28" fill="${V}" transform="rotate(-8 42 42)"/>
    <path d="M66 48Q56 34 58 42Q60 48 66 48Q72 34 74 42Q72 48 66 48Z" fill="${R}"/>
    <path d="M29 56Q20 46 22 52Q24 56 29 56Q38 46 36 52Q34 56 29 56Z" fill="${O}"/>`),
  // 17 Bola del árbol
  s(`<path d="M50 4V18" stroke="${O}" stroke-width="2"/><rect x="42" y="16" width="16" height="9" rx="2" fill="${O}"/>
    <circle cx="50" cy="58" r="34" fill="${R}"/>
    <path d="M18 50Q50 40 82 50M17 66Q50 76 83 66" stroke="${O}" stroke-width="4" fill="none"/>
    <path d="M50 52l2.5 5 5.5.5-4 3.5 1.2 5.5-5.2-3-5.2 3 1.2-5.5-4-3.5 5.5-.5Z" fill="${B}"/>
    <ellipse cx="36" cy="40" rx="6" ry="10" fill="${B}" opacity=".35" transform="rotate(30 36 40)"/>`),
  // 18 Acebo
  s(`<path d="M50 50Q34 26 14 30Q22 38 18 44Q28 44 30 52Q38 48 50 50Z" fill="${V}"/>
    <path d="M50 50Q66 26 86 30Q78 38 82 44Q72 44 70 52Q62 48 50 50Z" fill="${VC}"/>
    <path d="M50 52Q40 72 46 92Q52 84 58 88Q58 74 64 68Q54 66 50 52Z" fill="${V}"/>
    <circle cx="44" cy="52" r="8" fill="${R}"/><circle cx="58" cy="50" r="8" fill="${R}"/><circle cx="51" cy="62" r="8" fill="${RO}"/>
    <circle cx="42" cy="49" r="2.4" fill="${B}" opacity=".6"/><circle cx="56" cy="47" r="2.4" fill="${B}" opacity=".6"/>`),
  // 19 Árbol con luces
  s(`<path d="M50 8L80 88H20Z" fill="${VC}"/>
    <path d="M38 36Q52 42 62 34M30 58Q50 66 70 56M24 80Q50 88 76 78" stroke="${O}" stroke-width="1.5" fill="none"/>
    <circle cx="40" cy="38" r="3" fill="${O}"/><circle cx="52" cy="40" r="3" fill="#ff6b6b"/><circle cx="60" cy="35" r="3" fill="${A}"/>
    <circle cx="34" cy="61" r="3" fill="#ff6b6b"/><circle cx="46" cy="63" r="3" fill="${O}"/><circle cx="58" cy="62" r="3" fill="${A}"/><circle cx="68" cy="57" r="3" fill="#ff6b6b"/>
    <circle cx="28" cy="82" r="3" fill="${A}"/><circle cx="42" cy="85" r="3" fill="#ff6b6b"/><circle cx="56" cy="85" r="3" fill="${O}"/><circle cx="70" cy="81" r="3" fill="${A}"/>
    <rect x="44" y="88" width="12" height="8" fill="${M}"/><path d="M50 2l2.6 5.4 6 .8-4.4 4 1 6-5.2-2.8-5.2 2.8 1-6-4.4-4 6-.8Z" fill="${O}"/>`),
  // 20 Corona de Adviento
  s(`<circle cx="50" cy="52" r="30" fill="none" stroke="${V}" stroke-width="16"/>
    <circle cx="50" cy="52" r="30" fill="none" stroke="${VC}" stroke-width="5" stroke-dasharray="3 9"/>
    <circle cx="26" cy="38" r="4" fill="${R}"/><circle cx="76" cy="44" r="4" fill="${R}"/><circle cx="34" cy="78" r="4" fill="${R}"/><circle cx="70" cy="76" r="4" fill="${R}"/><circle cx="50" cy="84" r="4" fill="${O}"/>
    <path d="M50 22Q34 6 30 16Q32 24 50 22Q68 24 70 16Q66 6 50 22Z" fill="${R}"/><path d="M48 22L40 38M52 22L60 38" stroke="${R}" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="22" r="4" fill="${RO}"/>`),
  // 21 Bola de nieve
  s(`<circle cx="50" cy="46" r="34" fill="${A}"/><path d="M18 56Q50 46 82 56Q80 72 66 78H34Q20 72 18 56Z" fill="${B}"/>
    <rect x="40" y="38" width="20" height="16" fill="#f0c9a0"/><path d="M36 40L50 28L64 40Z" fill="${R}"/><rect x="47" y="44" width="6" height="10" fill="${RO}"/>
    <path d="M28 54L33 40L38 54Z" fill="${V}"/><path d="M64 54L69 42L74 54Z" fill="${V}"/>
    <path d="M24 78H76L82 94H18Z" fill="${M}"/><rect x="18" y="88" width="64" height="6" fill="${RO}"/>
    <circle cx="34" cy="26" r="1.6" fill="${B}"/><circle cx="62" cy="22" r="1.6" fill="${B}"/><circle cx="72" cy="36" r="1.4" fill="${B}"/><circle cx="28" cy="40" r="1.2" fill="${B}"/>
    <ellipse cx="34" cy="26" rx="5" ry="10" fill="${B}" opacity=".3" transform="rotate(35 34 26)"/>`),
  // 22 Vela
  s(`<rect x="38" y="36" width="24" height="52" rx="3" fill="${C}"/><path d="M38 44q6 6 12 0q6 6 12 0" fill="none" stroke="#e6d4b0" stroke-width="2"/>
    <path d="M50 8Q60 22 50 32Q40 22 50 8Z" fill="${O}"/><path d="M50 16Q55 24 50 30Q45 24 50 16Z" fill="#fff3c4"/><path d="M50 32V36" stroke="${N}" stroke-width="2"/>
    <ellipse cx="50" cy="90" rx="26" ry="6" fill="${O}"/>
    <path d="M30 86Q20 76 14 84Q20 90 30 86Z" fill="${V}"/><path d="M70 86Q80 76 86 84Q80 90 70 86Z" fill="${V}"/>
    <circle cx="28" cy="88" r="3.5" fill="${R}"/><circle cx="72" cy="88" r="3.5" fill="${R}"/>`),
  // 23 Manopla
  s(`<path d="M32 30Q32 12 50 12Q68 12 68 30V66H32Z" fill="${R}"/><path d="M32 40Q20 36 18 46Q18 56 32 58Z" fill="${R}"/>
    <rect x="28" y="64" width="44" height="20" rx="6" fill="${B}"/>
    <path d="M38 30l12 8 12-8M38 46l12 8 12-8" stroke="${B}" stroke-width="3" fill="none" stroke-linejoin="round"/>
    <circle cx="36" cy="74" r="2" fill="${R}" opacity=".5"/><circle cx="50" cy="74" r="2" fill="${R}" opacity=".5"/><circle cx="64" cy="74" r="2" fill="${R}" opacity=".5"/>`),
  // 24 Papá Noel con «¡Feliz Navidad!»
  s(`${caraNoel(12, 18, 0.76)}
    <path d="M6 12H94L88 20L94 28H6L12 20Z" fill="${V}"/>
    <text x="50" y="24.5" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-weight="700" font-size="11" fill="${B}">¡Feliz Navidad!</text>`),
];
