export const SUPERMERCADOS = {
  anonima: "La Anónima",
  masonline: "MasOnline",
  carrefour: "Carrefour",
  cooperativa: "Cooperativa Obrera",
  jumbo: "Jumbo"
};

export const USOS = {
  siempre: "Siempre",
  siConviene: "Solo si conviene",
  no: "No usar"
};

// `sucursales` vacío significa que se comparan todas. `armado`: lo que cobra por preparar el pedido.
// `socio`: si se tiene Mi Carrefour, que su web permite distinguir, PLUS de La Anónima (utils/plus.js) o MasClub.
// `medios`: bancos, tarjetas y billeteras que se tienen (utils/bancos.js).
// `jubilado`: suma las promociones para jubilados y beneficiarios de Anses.
const OPCIONES_INICIALES = {
  ciudad: "comodoro-rivadavia",
  codigoPostal: "9000",
  ahorroMinimo: 5,
  minimoPedido: 30000,
  ahorroExtra: 10000,
  diferenciaExcepcion: 15,
  medios: [],
  jubilado: false,
  supermercados: {
    anonima: { uso: "siempre", sucursales: [], armado: 0, socio: false },
    masonline: { uso: "siempre", sucursales: [], armado: 1500, socio: false },
    carrefour: { uso: "siempre", sucursales: [], armado: 0, socio: false },
    cooperativa: { uso: "siConviene", sucursales: [], armado: 0 },
    jumbo: { uso: "siConviene", sucursales: [], armado: 0 }
  }
};

// Lo que falte en lo guardado toma el valor inicial.
export function completarOpciones(guardadas = {}) {
  const supermercados = Object.fromEntries(
    Object.entries(OPCIONES_INICIALES.supermercados).map(([cadena, inicial]) => [
      cadena,
      { ...inicial, ...guardadas.supermercados?.[cadena] }
    ])
  );
  return { ...OPCIONES_INICIALES, ...guardadas, supermercados };
}

export function revisarCodigoPostal(codigo, ciudad) {
  if (!/^\d{4}$/.test(codigo)) return "Tiene que tener 4 números";
  if (!ciudad.codigosPostales.includes(codigo)) return `No es de ${ciudad.nombre}`;
  return null;
}

// Devuelve el primer problema para mostrar, o null si se puede guardar.
export function revisarOpciones(opciones, ciudad) {
  const { codigoPostal, ahorroMinimo, minimoPedido, ahorroExtra, diferenciaExcepcion, supermercados } = opciones;
  if (revisarCodigoPostal(codigoPostal, ciudad)) return "Revisá el código postal";
  if (!(ahorroMinimo >= 1 && ahorroMinimo <= 90)) return "El ahorro tiene que estar entre 1 y 90 %";
  if (!(diferenciaExcepcion >= 1 && diferenciaExcepcion <= 90)) return "La diferencia tiene que estar entre 1 y 90 %";
  const armados = Object.values(supermercados).map(s => s.armado);
  if ([minimoPedido, ahorroExtra, ...armados].some(n => typeof n !== "number" || n < 0)) return "Revisá los montos en pesos";
  if (Object.values(supermercados).every(s => s.uso === "no")) return "Elegí al menos un supermercado";
  return null;
}
