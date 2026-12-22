import { useEffect, useMemo, useState } from "react";
import { leerPreciosWeb, pedirPreciosWeb } from "../services/web";
import { buscarPrecios, ordenarPorPrecio, sePuedeBuscar } from "../utils/buscador";
import { describirSucursal, fechaCorta, pesos, porMedida } from "../utils/formato";
import { describirOpcion } from "../utils/marcas";
import { SUPERMERCADOS } from "../utils/opciones";
import { armarPedidos, CON_WEB } from "../utils/web";
import SearchBar from "./SearchBar";

const POR_PAGINA = 8;
const SIN_WEB = {};

function Precio({ precio: p, mejor, theme }) {
  const detalle = { fontSize: 12, lineHeight: 1.4, color: theme.subText };
  return (
    <div style={{ padding: "6px 0", borderTop: `1px solid ${theme.background}`, fontSize: 14, lineHeight: 1.4 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontWeight: mejor ? 700 : 400 }}>
        <span>{mejor && "✅ "}{SUPERMERCADOS[p.cadena]}</span>
        <span>{pesos(p.total)}</span>
      </div>
      {p.promo && (
        <div style={detalle}>
          🏷️ En oferta{p.web && " en la web"}
          {p.deSocio && " con Mi Carrefour"}
          {p.promo.hasta && ` hasta el ${fechaCorta(p.promo.hasta)}`}
        </div>
      )}
      {p.totalSocio && <div style={detalle}>💡 Con Mi Carrefour, {pesos(p.totalSocio)}</div>}
      {p.conMas && (
        <div style={detalle}>💡 Llevando {p.conMas.minimo}, {pesos(p.conMas.precio)} cada uno</div>
      )}
      {p.varia && <div style={detalle}>Cambia según la sucursal. Este es el de {describirSucursal(p.sucursal)}</div>}
    </div>
  );
}

function Resultado({ resultado: { producto, precios, agotados }, theme }) {
  const detalle = { fontSize: 12, lineHeight: 1.4, color: theme.subText };
  const menor = precios[0];
  return (
    <div style={{ background: theme.card, borderRadius: 10, padding: 12, marginTop: 8 }}>
      <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.3, overflowWrap: "anywhere" }}>
        {describirOpcion(producto)}
      </div>
      <div style={{ ...detalle, marginBottom: 6 }}>
        {producto.porPeso
          ? "Se vende por peso: precio de 1 kilo"
          : menor?.precioPorMedida && `Desde ${porMedida(menor.precioPorMedida)}`}
      </div>
      {precios.map(p => (
        <Precio
          key={p.cadena}
          precio={p}
          mejor={precios.length > 1 && Math.round(p.total) === Math.round(menor.total)}
          theme={theme}
        />
      ))}
      {producto.precioDudoso && (
        <div style={detalle}>⚠️ Revisá el precio: es muy distinto entre supermercados</div>
      )}
      {agotados.length > 0 && (
        <div style={detalle}>
          No disponible en la web de {new Intl.ListFormat("es").format(agotados.map(c => SUPERMERCADOS[c]))}
        </div>
      )}
    </div>
  );
}

// Busca un producto cualquiera y muestra dónde está más barato. No cambia la lista ni
// la comparación.
export default function BuscarPrecio({ catalogo, opciones, theme }) {
  const [texto, setTexto] = useState("");
  const [visibles, setVisibles] = useState(POR_PAGINA);
  const [consulta, setConsulta] = useState({ web: SIN_WEB, listo: "", fallaron: [] });
  const texto12 = { margin: "8px 0 0", fontSize: 12, lineHeight: 1.4, color: theme.subText };

  // ✅ cuáles se muestran lo decide el precio oficial: si no, cambiarían al llegar los de la web
  const hoy = new Date().toLocaleDateString("sv");
  const encontrados = useMemo(
    () => buscarPrecios(texto, { catalogo, web: SIN_WEB, opciones, hoy }),
    [texto, catalogo, opciones, hoy]
  );
  const mostrados = useMemo(() => encontrados.slice(0, visibles), [encontrados, visibles]);

  const cp = opciones.codigoPostal;
  const cadenasWeb = CON_WEB.filter(c => opciones.supermercados[c]?.uso !== "no").join();
  const pedido = mostrados.map(r => r.producto.ean).join();
  useEffect(() => {
    if (!pedido || !cadenasWeb) return;
    let vigente = true;

    // ✅ espera a que se termine de escribir
    const espera = setTimeout(async () => {
      const cadenas = cadenasWeb.split(",");
      const renglon = { clave: "busqueda", cantidad: 1, opciones: pedido.split(",").map(ean => ({ ean })) };
      const resultados = await Promise.allSettled(cadenas.map(c =>
        Promise.all(armarPedidos(c, [renglon], catalogo).map(items => pedirPreciosWeb(c, cp, items)))
      ));
      resultados.filter(r => r.reason).forEach(r => console.error(r.reason));
      if (!vigente) return;
      setConsulta({
        web: leerPreciosWeb(cp),
        listo: pedido,
        fallaron: cadenas.filter((_, i) => resultados[i].status === "rejected")
      });
    }, 700);

    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [pedido, catalogo, cp, cadenasWeb]);

  const resultados = useMemo(() => {
    const conWeb = new Map(buscarPrecios(texto, { catalogo, web: consulta.web, opciones, hoy })
      .map(r => [r.producto.ean, r]));
    return ordenarPorPrecio(mostrados.map(r => conWeb.get(r.producto.ean) || r));
  }, [texto, mostrados, catalogo, consulta.web, opciones, hoy]);

  const listo = !cadenasWeb || consulta.listo === pedido;

  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ background: theme.card, borderRadius: 12 }}>
        <SearchBar value={texto} onChange={t => { setTexto(t); setVisibles(POR_PAGINA); }} />
      </div>

      {!sePuedeBuscar(texto) ? (
        <p style={texto12}>Escribí el producto y, si querés, la marca. Por ejemplo: papas noisette mc cain.</p>
      ) : !encontrados.length ? (
        <p style={texto12}>No encontramos ese producto en los precios oficiales. Probá con menos palabras.</p>
      ) : (
        <>
          <p style={texto12}>
            {encontrados.length === 1 ? "1 producto" : `${encontrados.length} productos`}, del más barato al más
            caro por kilo, litro o metro. Precios oficiales del {fechaCorta(catalogo.fecha)}.
            {!listo && " Buscando precios web..."}
          </p>
          {listo && consulta.fallaron.length > 0 && (
            <p style={texto12}>
              ⚠️ No se pudo consultar la web de{" "}
              {new Intl.ListFormat("es").format(consulta.fallaron.map(c => SUPERMERCADOS[c]))}: se usa el precio oficial.
            </p>
          )}
          {resultados.map(r => <Resultado key={r.producto.ean} resultado={r} theme={theme} />)}
          {encontrados.length > visibles && (
            <button
              onClick={() => setVisibles(v => v + POR_PAGINA)}
              style={{
                width: "100%",
                marginTop: 8,
                padding: 10,
                borderRadius: 8,
                border: `1px solid ${theme.subText}`,
                background: "transparent",
                color: theme.text,
                fontSize: 13,
                cursor: "pointer"
              }}
            >
              Ver más ({encontrados.length - visibles})
            </button>
          )}
        </>
      )}
    </div>
  );
}
