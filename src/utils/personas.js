// Junta a quienes tienen acceso según el hogar que comparten: primero el propio, después los demás y al
// final quienes todavía no armaron el suyo. `personas`: [{ correo, hogar, admin, codigo }].
// En cada hogar va primero quien lo armó: el único que no entró con un código ni fue sumado por el administrador.
export function agruparPorHogar(personas, esMiHogar) {
  const hogares = new Map();
  personas.forEach(p => {
    const clave = p.hogar || "";
    hogares.set(clave, [...(hogares.get(clave) || []), p]);
  });
  return [...hogares].map(([hogar, miembros]) => {
    const tipo = !hogar ? "pendiente" : esMiHogar(hogar) ? "mio" : "otro";
    const orden = tipo === "mio" ? p => (p.admin ? 0 : 1) : p => (p.codigo ? 1 : 0);
    const ordenados = [...miembros].sort((a, b) => orden(a) - orden(b) || a.correo.localeCompare(b.correo));
    return { hogar, tipo, creador: tipo === "otro" && !ordenados[0].codigo ? ordenados[0].correo : null, personas: ordenados };
  }).sort((a, b) => ORDEN[a.tipo] - ORDEN[b.tipo] || a.personas[0].correo.localeCompare(b.personas[0].correo));
}

const ORDEN = { mio: 0, otro: 1, pendiente: 2 };
