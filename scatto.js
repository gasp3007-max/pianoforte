// Come si legge la fotografia di un paese. La foto e' intera, proiettata sul posto dallo stesso punto da cui e' stata scattata: ogni cosa ha il colore che la foto ha in quella direzione.
// Fuori dai bordi la foto continua allo specchio; sotto il bordo basso continua il terreno, specchiato a terra, cosi' le pietre restano della loro misura.
export const LARGA = 1400, ALTA = 787.5;                                       // l'immagine in punti (il file ne ha quasi il doppio)
export const SCATTO = `
  uniform sampler2D scena; uniform vec3 occhio, lente; uniform vec2 avanti; uniform float cimaFerma;       // lente: colonna davanti alla camera, riga dell'orizzonte, quanto ingrandisce
  vec2 riquadro(vec3 d) {                                                     // da una direzione al punto della foto, anche fuori dai bordi
    float a = dot(d.xz, avanti), b = dot(d.xz, vec2(-avanti.y, avanti.x)), az = atan(b, a), g = min(abs(az), 1.047), s = sign(az) * (tan(g) + (abs(az) - g) * 2.), t = -d.y / max(length(d.xz) * cos(g), 1e-4), fondo = (${ALTA.toFixed(1)} - lente.y) / lente.z;
    if (t > fondo) { float z = occhio.y / t, m = 2. * occhio.y / fondo - z; s *= z / m; t = occhio.y / m; }
    return vec2(lente.x + lente.z * s, lente.y + lente.z * t);
  }
  vec2 piega(vec2 p) { p.x = mod(p.x, ${LARGA * 2}.); p.x = ${LARGA}. - abs(p.x - ${LARGA}.); p.y = p.y < 1. ? (cimaFerma > .5 ? 1. : 2. - p.y) : p.y; return vec2(clamp(p.x / ${LARGA}., .0006, .9994), 1. - clamp(p.y / ${ALTA.toFixed(1)}, .001, .999)); }
  vec3 leggi(vec2 p, vec2 dx, vec2 dy) { vec2 m = vec2(${(1 / LARGA).toFixed(7)}, ${(-1 / ALTA).toFixed(7)}); return textureGrad(scena, piega(p), clamp(dx, -9., 9.) * m, clamp(dy, -9., 9.) * m).rgb; }
  // la pellicola cambia i colori: qui si fa il conto al contrario, cosi' sullo schermo restano quelli della foto
  vec3 foto(vec3 c) { float p = max(c.r, max(c.g, c.b)); if (p > .76) { float q = min(p, .975); c *= (.0576 / (1. - q) - .24 + .76) / p; } float m = min(c.r, min(c.g, c.b)); return c + (m > .04 ? .04 : sqrt(max(m, 0.) / 6.25) - m); }
`;
