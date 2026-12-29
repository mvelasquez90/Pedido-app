import { estimarCompra } from "./bancos";
import { totalConPlus } from "./plus";

// Los programas de socios cuyos precios se conocen. Jumbo Prime y la Coope no: falta un dato confiable.
export const PROGRAMAS_SOCIOS = { anonima: "PLUS", masonline: "MasClub", carrefour: "Mi Carrefour, que es gratis" };

const comoCompra = c => ({ total: c.total, enOferta: Boolean(c.promo), deBanco: Boolean(c.deBanco), producto: c.producto });
const pagarTodo = (promos, compras) => estimarCompra(promos, compras.map(comoCompra))?.total ?? compras.reduce((t, c) => t + c.total, 0);

// Cuánto menos se pagaría en ese supermercado si alguien del hogar tuviera su programa: { programa, ahorro }, o null si ya lo tienen o no cambia.
// `compras`: [{ total, cantidad, producto, promo, totalSocio }]. `promos`: las que se pueden usar; `deClub`: las de MasClub.
// `pagar(promos, compras)`: cuánto se paga; en Buscar, por un solo producto.
export function ahorroConPrograma(cadena, compras, { opciones, plus, hoy, promos = [], deClub = [], pagar = pagarTodo }) {
  const programa = PROGRAMAS_SOCIOS[cadena];
  if (!programa || opciones.supermercados[cadena].socio) return null;
  const conPrograma = compras.map(c => {
    if (cadena === "carrefour" && c.totalSocio) return { ...c, total: c.totalSocio, promo: c.promo || {} };
    const conPlus = cadena === "anonima" ? totalConPlus(c.producto, plus, hoy, c.cantidad) : null;
    return conPlus < c.total && conPlus !== null ? { ...c, total: conPlus, promo: {} } : c;
  });
  const ahorro = Math.round(pagar(promos, compras) - pagar(cadena === "masonline" ? [...promos, ...deClub] : promos, conPrograma));
  return ahorro > 0 ? { programa, ahorro } : null;
}
