// Los rollos se comparan por metro o por paño; las bolsas, por unidad.
export function medidaComparable({ nombre, medida, medidaDudosa }) {
  if (medida) return medidaDudosa ? null : medida;

  const partes = nombre.match(/(\d+)\s*m(?:ts?)?\s*x\s*(\d+)/i)
    || nombre.match(/(\d+)\s*x\s*(\d+)\s*m(?:ts?)?\b/i)
    || nombre.match(/(\d+)\s*m\s+(\d+)\s*u/i)
    || (/hig/i.test(nombre) && nombre.match(/(\d+)\s*x\s*(\d+)/i));
  if (partes) return [partes[1] * partes[2], "m"];

  const panos = nombre.match(/(\d+)\s*x\s*(\d+)\s*(?:p\b|pa[ñn]os)/i);
  if (panos) return [panos[1] * panos[2], "paños"];

  const unidades = nombre.match(/(\d+)\s*cu\b/i);
  return unidades ? [Number(unidades[1]), "u"] : null;
}
