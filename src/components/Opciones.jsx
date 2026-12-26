import { useState } from "react";
import toast from "react-hot-toast";
import ciudades from "../data/ciudades.json";
import { guardarOpciones } from "../services/hogar";
import { CON_ARMADO, CON_ENVIO, EN_LOCAL, LOCAL_Y_WEB, SUPERMERCADOS, USOS, faltaEnvio, revisarCodigoPostal, revisarOpciones } from "../utils/opciones";
import { Medios, Programa, Seccion, Sucursales } from "./CamposOpciones";
import estilos from "./Detalle.module.css";
import pantalla from "./Pantalla.module.css";

function Numero({ texto, signo, valor, cambiar }) {
  return (
    <label className={estilos.renglon}>
      <span className={estilos.crece}>{texto}</span>
      {signo === "$" && "$"}
      <input
        type="number"
        min={0}
        value={valor}
        onChange={e => cambiar(e.target.value === "" ? "" : Number(e.target.value))}
        className={`${estilos.campo} ${estilos.corto}`}
      />
      {signo === "%" && "%"}
    </label>
  );
}

// `borrador` guarda los cambios sin guardar, para no perderlos al cambiar de pestaña.
// `facil`: solo compra presencial, sin costos de pedidos web.
export default function Opciones({ facil, opciones, borrador, setBorrador }) {
  const [guardando, setGuardando] = useState(false);

  if (!opciones) {
    return <div className={`${estilos.texto} ${estilos.centrado}`}>Cargando opciones...</div>;
  }

  const actual = borrador || opciones;
  const ciudad = ciudades.find(c => c.id === actual.ciudad) || ciudades[0];
  const errorPostal = revisarCodigoPostal(actual.codigoPostal, ciudad);

  function cambiar(cambios) {
    setBorrador({ ...actual, ...cambios });
  }

  function cambiarSupermercado(cadena, cambios) {
    cambiar({
      supermercados: {
        ...actual.supermercados,
        [cadena]: { ...actual.supermercados[cadena], ...cambios }
      }
    });
  }

  function cambiarCiudad(id) {
    const nueva = ciudades.find(c => c.id === id);
    // ✅ las sucursales elegidas eran de la otra ciudad
    const supermercados = Object.fromEntries(
      Object.entries(actual.supermercados).map(([cadena, s]) => [cadena, { ...s, sucursales: [] }])
    );
    cambiar({ ciudad: id, codigoPostal: nueva.codigosPostales[0], supermercados });
  }

  async function guardar() {
    const problema = revisarOpciones(actual, ciudad);
    if (problema) {
      toast.error(problema);
      return;
    }

    setGuardando(true);
    try {
      await guardarOpciones(actual);
      setBorrador(null);
      const sinMonto = CON_ENVIO.filter(c => faltaEnvio(actual, c)).map(c => SUPERMERCADOS[c]);
      if (sinMonto.length) toast(`Opciones guardadas. Falta el costo de envío de ${new Intl.ListFormat("es").format(sinMonto)}: sin eso, el total no es el real.`, { duration: 7000 });
      else toast.success("Opciones guardadas");
    } catch (error) {
      console.error(error);
      toast.error(error.code === "permission-denied"
        ? "Falta agregar el permiso de \"hogar\" en las reglas de Firebase"
        : "No se pudieron guardar las opciones");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className={estilos.pantalla}>
      <h1 className={pantalla.titulo}>Opciones</h1>

      <p className={estilos.texto}>
        Las usa el comparador de precios.
      </p>

      <Seccion titulo="Ubicación" ayuda="Por ahora hay precios solo de Comodoro Rivadavia.">
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <label className={estilos.texto} style={{ flex: 2 }}>
            Ciudad
            <select value={ciudad.id} onChange={e => cambiarCiudad(e.target.value)} className={estilos.campo}>
              {ciudades.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
          <label className={estilos.texto} style={{ flex: 1 }}>
            Código postal
            <input
              inputMode="numeric"
              maxLength={4}
              value={actual.codigoPostal}
              onChange={e => cambiar({ codigoPostal: e.target.value.replace(/\D/g, "") })}
              aria-invalid={Boolean(errorPostal)}
              className={estilos.campo}
            />
          </label>
        </div>
        {errorPostal && (
          <div role="alert" className={estilos.error}>
            Código postal: {errorPostal.charAt(0).toLowerCase() + errorPostal.slice(1)}.
            {" "}Los de {ciudad.nombre} son {ciudad.codigosPostales.join(", ")}.
          </div>
        )}
      </Seccion>

      <Seccion
        titulo="Supermercados y sucursales"
        ayuda={"\"Solo si conviene\": se suma cuando ahorra lo que indiques más abajo."}
      >
        {Object.entries(facil ? EN_LOCAL : LOCAL_Y_WEB).map(([cadena, nombre]) => {
          const { uso, sucursales, armado, conEnvio, envio, socio } = actual.supermercados[cadena];
          const disponibles = ciudad.sucursales.filter(s => s.cadena === cadena);
          if (!disponibles.length) return null;

          return (
            <div key={cadena} className={`${estilos.linea} ${estilos.separado}`}>
              <div className={estilos.renglon}>
                <b className={estilos.crece}>{nombre}</b>
                <select
                  value={uso}
                  onChange={e => cambiarSupermercado(cadena, { uso: e.target.value })}
                  aria-label={`Cuándo usar ${nombre}`}
                  className={`${estilos.campo} ${estilos.automatico}`}
                >
                  {Object.entries(USOS).map(([clave, texto]) => (
                    <option key={clave} value={clave}>{texto}</option>
                  ))}
                </select>
              </div>

              {uso !== "no" && (disponibles.length > 1 ? (
                <Sucursales
                  sucursales={disponibles}
                  elegidas={sucursales}
                  cambiar={elegidas => cambiarSupermercado(cadena, { sucursales: elegidas })}
                />
              ) : (
                <div className={estilos.texto}>
                  Única sucursal: {disponibles[0].direccion}
                </div>
              ))}
              {uso !== "no" && (
                <Programa cadena={cadena} socio={socio} cambiar={valor => cambiarSupermercado(cadena, { socio: valor })} />
              )}
              {uso !== "no" && !facil && CON_ARMADO.includes(cadena) && (
                <Numero
                  texto="Costo de armado del pedido"
                  signo="$"
                  valor={armado}
                  cambiar={valor => cambiarSupermercado(cadena, { armado: valor })}
                />
              )}
              {uso !== "no" && !facil && CON_ENVIO.includes(cadena) && (
                <>
                  <label className={`${estilos.casilla} ${estilos.renglon}`}>
                    <input type="checkbox" checked={conEnvio} onChange={e => cambiarSupermercado(cadena, { conEnvio: e.target.checked })} />
                    Habilitar costo de envío
                  </label>
                  {conEnvio && (
                    <>
                      <Numero
                        texto="Costo de envío a tu domicilio"
                        signo="$"
                        valor={envio || ""}
                        cambiar={valor => cambiarSupermercado(cadena, { envio: valor })}
                      />
                      <div className={envio > 0 ? estilos.texto : estilos.error}>
                        {envio > 0
                          ? `Se suma al total de cada compra web. Si ${SUPERMERCADOS[cadena]} lo cambia, actualizalo acá para ver el precio real.`
                          : `Completá y mantené actualizado lo que te cobra ${SUPERMERCADOS[cadena]} hasta tu domicilio: si no, el total no va a ser el real.`}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          );
        })}
      </Seccion>

      <Seccion
        titulo="Bancos, tarjetas y billeteras"
        ayuda="Marcá lo que tenés, para ver qué promociones podés usar al comparar. No se guarda ningún número de tarjeta."
      >
        <Medios opciones={actual} cambiar={cambiar} />
      </Seccion>

      <Seccion titulo="Cuándo conviene">
        <Numero
          texto="Compra mínima para ir a un supermercado"
          signo="$"
          valor={actual.minimoPedido}
          cambiar={minimoPedido => cambiar({ minimoPedido })}
        />
        <Numero
          texto="Productos, como mínimo, en cada supermercado al repartir el carrito presencial"
          signo="N°"
          valor={actual.minimoProductos}
          cambiar={minimoProductos => cambiar({ minimoProductos })}
        />
        <Numero
          texto="Ahorro para sumar uno de &quot;Solo si conviene&quot;"
          signo="$"
          valor={actual.ahorroExtra}
          cambiar={ahorroExtra => cambiar({ ahorroExtra })}
        />
        <Numero
          texto="Diferencia para ir solo por un producto marcado como &quot;vale la pena&quot;, si no está en oferta"
          signo="%"
          valor={actual.diferenciaExcepcion}
          cambiar={diferenciaExcepcion => cambiar({ diferenciaExcepcion })}
        />
        <Numero
          texto="Ahorro por kilo o litro para preferir y avisar otro tamaño"
          signo="%"
          valor={actual.ahorroMinimo}
          cambiar={ahorroMinimo => cambiar({ ahorroMinimo })}
        />
      </Seccion>

      <div className={estilos.grupo}>
        <button
          onClick={guardar}
          disabled={guardando || !borrador}
          className={estilos.principal}
        >
          {guardando ? "Guardando..." : "Guardar opciones"}
        </button>
        {borrador && (
          <button className={estilos.boton} onClick={() => setBorrador(null)}>
            Deshacer
          </button>
        )}
      </div>
    </div>
  );
}
