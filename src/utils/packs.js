// Packs de bebidas: cuántas unidades traen, para comparar 6 latas sueltas con un pack de 6.
// ✅ solo bebidas: en otros productos el número suele ser lo que trae un paquete (pañales x 40)
const BEBIDA = /\b(cervezas?|gaseosas?|aguas?|soda|t[oó]nica|energizante|isot[oó]nica|jugos?|sidras?|vinos?|espumante|champagne|fernet|aperitivo|coca|pepsi|sprite|fanta|ades|cepita|leche chocolatada)\b/i;
const NO_BEBIDA = /\b(vasos?|copas?|jarras?|envases?|esqueleto|botellas? (t[eé]rmica|vac[ií]a)|abridor|sin agua)\b/i;
const MAXIMO = 24;
// Latas y porrones más comunes, para los que solo dicen "PACK" y el total.
const TAMANOS = [473, 330, 354, 710, 269];
const POR_NOMBRE = [
  /\bpck-(\d{1,2})\b/i,
  /\b(\d{1,2}) ?(?:x|u|un|uni|unid|unidades|latas|botellas)\b(?! ?\d)/i,
  /\bx ?(\d{1,2}) ?(?:u|un|uni|unid|unidades|latas|botellas)\b/i,
  // ✅ "x 6", pero no "x 2 lt" ni "x 2.25"
  /\bx ?(\d{1,2})\b(?![.,]\d| ?(?:c|m|l|g|k))/i
];

export function unidadesPorPack({ nombre, nombreWeb = "", medida }) {
  const texto = `${nombre} | ${nombreWeb}`;
  // ✅ sin medida puede ser cualquier cosa ("apósitos resistentes al agua"): solo si dice cerveza
  if ((medida ? medida[1] !== "ml" : !/cerveza/i.test(nombre)) || !BEBIDA.test(texto) || NO_BEBIDA.test(texto)) return 1;
  if (/six ?pack/i.test(texto)) return 6;
  if (/four ?pack/i.test(texto)) return 4;

  const escrita = POR_NOMBRE.map(r => Number(texto.match(r)?.[1])).find(n => n > 1 && n <= MAXIMO);
  if (escrita) return escrita;
  if (!medida || !/\bpack\b/i.test(texto) || /\b(doy|pet) ?pack/i.test(texto)) return 1;
  return [6, 4, 12, 24].find(n => TAMANOS.includes(medida[0] / n)) || 1;
}

// Algunos informan lo que trae una sola lata, y por litro parecerían mucho más caros.
export function medidaDelPack({ medida }, pack) {
  return pack > 1 && medida && medida[0] >= 200 && medida[0] < 1000 ? [medida[0] * pack, medida[1]] : medida;
}

// Cuántos hay que llevar para tener esas unidades: 6 latas son un pack de 6, o 6 sueltas.
export function paraUnidades(unidades, { pack = 1 }) {
  return Math.ceil(unidades / pack);
}
