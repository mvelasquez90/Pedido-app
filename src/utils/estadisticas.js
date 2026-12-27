import { normalizarNombre } from "./similares";

const DIA = 86400000;
// Una lista se compra en los días siguientes: hasta acá, es la misma compra.
const DIAS_DE_UNA_LISTA = 7;

const numeroDeDia = texto => Math.round(Date.parse(`${texto}T00:00:00Z`) / DIA);

function diaDeLista({ fecha }) {
  if (!fecha) return null;
  const dia = fecha.toDate ? fecha.toDate() : new Date(fecha);
  return isNaN(dia) ? null : numeroDeDia(dia.toLocaleDateString("sv"));
}

// Cuántas veces se compró cada producto: una por lista guardada y una por día de compra de los correos
// (`pagados`, services/registro.js), sin repetir lo que ya estaba en una lista. Del más al menos comprado.
export function contarCompras(listas, pagados, productos) {
  const veces = {};
  const sumar = nombre => { veces[nombre] = (veces[nombre] || 0) + 1; };

  // ✅ el carrito que salió de una lista repite lo mismo: no se cuenta dos veces
  const ids = new Set(listas.map(l => l.id));
  listas.filter(l => !ids.has(l.deLista)).forEach(l => l.items?.forEach(i => sumar(i.producto)));

  const enListas = listas.map(l => ({ dia: diaDeLista(l), nombres: new Set(l.items?.map(i => normalizarNombre(i.producto))) }));
  const catalogo = new Map(productos.map(p => [normalizarNombre(p.nombre), p.nombre]));
  const porDia = new Map();
  pagados.flatMap(p => p.compras).forEach(([fecha, nombres]) => {
    const dia = porDia.get(fecha) || new Set();
    nombres.forEach(n => dia.add(normalizarNombre(n)));
    porDia.set(fecha, dia);
  });
  porDia.forEach((nombres, fecha) => {
    const dia = numeroDeDia(fecha);
    const cercanas = enListas.filter(l => l.dia !== null && dia >= l.dia && dia - l.dia <= DIAS_DE_UNA_LISTA);
    nombres.forEach(n => {
      if (catalogo.has(n) && !cercanas.some(l => l.nombres.has(n))) sumar(catalogo.get(n));
    });
  });

  return Object.entries(veces).sort((a, b) => b[1] - a[1]);
}
