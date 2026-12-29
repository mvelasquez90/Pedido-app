import { sumarTenencias } from "./tenencias";

export const SUPERMERCADOS = {
  anonima: "La Anónima",
  masonline: "MasOnline",
  carrefour: "Carrefour",
  cooperativa: "Cooperativa Obrera",
  jumbo: "Jumbo"
};

// Cómo se llama cada uno en la calle: MasOnline es la tienda web de ChangoMás.
export const EN_LOCAL = { ...SUPERMERCADOS, masonline: "ChangoMás" };

// En las opciones, que valen para los dos.
export const LOCAL_Y_WEB = { ...SUPERMERCADOS, masonline: "ChangoMás (MasOnline)" };

// Compra mínima que pide cada web para aceptar el pedido. De la Coope no se conoce.
export const MINIMO_WEB = { anonima: 20000, masonline: 20000, carrefour: 20000, jumbo: 10000 };

// Los que cobran por preparar el pedido (informado por el usuario el 26/12/2026).
export const CON_ARMADO = ["masonline"];

// Los que permiten sumar el envío al total. Lo que cobra hasta el domicilio lo completa cada hogar.
export const CON_ENVIO = ["carrefour", "masonline", "jumbo"];

// Lo que cobra ese supermercado por pedido hecho por la web, además de los productos.
export function gastosWeb(opciones, cadena) {
  const { armado, conEnvio, envio } = opciones.supermercados[cadena];
  return { armado: armado || 0, envio: (CON_ENVIO.includes(cadena) && conEnvio && envio) || 0 };
}

// Si se habilitó el envío y falta el monto: el total no es el real.
export function faltaEnvio(opciones, cadena) {
  const { uso, conEnvio } = opciones.supermercados[cadena];
  return uso !== "no" && CON_ENVIO.includes(cadena) && Boolean(conEnvio) && !gastosWeb(opciones, cadena).envio;
}

export const USOS = {
  siempre: "Siempre",
  siConviene: "Solo si conviene",
  no: "No usar"
};

// `sucursales` vacío significa que se comparan todas. `armado`: lo que cobra por preparar el pedido.
// `envio`: lo que cobra por llevarlo al domicilio; cuenta solo con `conEnvio`.
// `socio`: si se tiene Mi Carrefour, que su web permite distinguir, PLUS de La Anónima (utils/plus.js) o MasClub.
// `medios`: bancos, tarjetas y billeteras que se tienen (utils/bancos.js). Con `socio` y `jubilado`, es la suma de lo de cada persona (utils/tenencias.js).
// `cuentaPatagonia`: con Banco Patagonia marcado, qué cuenta es; "" si no se sabe.
// `minimoProductos`: cuántos van, como mínimo, a cada supermercado al repartir el carrito presencial.
// `jubilado`: suma las promociones para jubilados y beneficiarios de Anses.
const OPCIONES_INICIALES = {
  ciudad: "comodoro-rivadavia",
  codigoPostal: "9000",
  ahorroMinimo: 5,
  minimoPedido: 30000,
  ahorroExtra: 10000,
  diferenciaExcepcion: 15,
  minimoProductos: 3,
  medios: [],
  cuentaPatagonia: "",
  jubilado: false,
  supermercados: {
    anonima: { uso: "siempre", sucursales: [], armado: 0, socio: false },
    masonline: { uso: "siempre", sucursales: [], armado: 1500, conEnvio: false, envio: 0, socio: false },
    carrefour: { uso: "siempre", sucursales: [], armado: 0, conEnvio: false, envio: 0, socio: false },
    cooperativa: { uso: "siConviene", sucursales: [], armado: 0 },
    jumbo: { uso: "siConviene", sucursales: [], armado: 0, conEnvio: false, envio: 0 }
  }
};

// Lo que falte en lo guardado toma el valor inicial.
export function completarOpciones(guardadas = {}) {
  const supermercados = Object.fromEntries(
    Object.entries(OPCIONES_INICIALES.supermercados).map(([cadena, inicial]) => [
      cadena,
      // ✅ en los demás no se muestra: un monto guardado antes no tiene que sumar
      { ...inicial, ...guardadas.supermercados?.[cadena], ...(!CON_ARMADO.includes(cadena) && { armado: 0 }) }
    ])
  );
  // ✅ "Carrefour Banco" era una sola opción: ahora son la tarjeta de crédito y la Cuenta Digital
  const medios = [...new Set((guardadas.medios || OPCIONES_INICIALES.medios)
    .flatMap(m => (m === "carrefour" ? ["carrefourCredito", "cuentaDigital"] : [m])))];
  return sumarTenencias({ ...OPCIONES_INICIALES, ...guardadas, medios, supermercados });
}

export function revisarCodigoPostal(codigo, ciudad) {
  if (!/^\d{4}$/.test(codigo)) return "Tiene que tener 4 números";
  if (!ciudad.codigosPostales.includes(codigo)) return `No es de ${ciudad.nombre}`;
  return null;
}

// Devuelve el primer problema para mostrar, o null si se puede guardar.
export function revisarOpciones(opciones, ciudad) {
  const { codigoPostal, ahorroMinimo, minimoPedido, ahorroExtra, diferenciaExcepcion, minimoProductos, supermercados } = opciones;
  if (revisarCodigoPostal(codigoPostal, ciudad)) return "Revisá el código postal";
  if (!(ahorroMinimo >= 1 && ahorroMinimo <= 90)) return "El ahorro tiene que estar entre 1 y 90 %";
  if (!(diferenciaExcepcion >= 1 && diferenciaExcepcion <= 90)) return "La diferencia tiene que estar entre 1 y 90 %";
  if (!(minimoProductos >= 1 && minimoProductos <= 20)) return "Los productos por supermercado tienen que ser de 1 a 20";
  const armados = Object.values(supermercados).map(s => s.armado);
  if ([minimoPedido, ahorroExtra, ...armados].some(n => typeof n !== "number" || n < 0)) return "Revisá los montos en pesos";
  if (CON_ENVIO.some(c => supermercados[c].envio < 0)) return "Revisá los montos en pesos";
  if (Object.values(supermercados).every(s => s.uso === "no")) return "Elegí al menos un supermercado";
  return null;
}
