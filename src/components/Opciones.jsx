import { useState } from "react";
import toast from "react-hot-toast";
import ciudades from "../data/ciudades.json";
import { guardarOpciones } from "../services/hogar";
import { quienCreo } from "../services/rutas";
import { nombrePersona } from "../utils/cambios";
import { CON_ARMADO, CON_ENVIO, EN_LOCAL, LOCAL_Y_WEB, SUPERMERCADOS, USOS, faltaEnvio, revisarCodigoPostal, revisarOpciones } from "../utils/opciones";
import { ponerTenencia, tenenciaDe, VACIA } from "../utils/tenencias";
import ancho from "./Ancho.module.css";
import { ConAyuda, Medios, Programa, Seccion, Sucursales } from "./CamposOpciones";
import estilos from "./Detalle.module.css";
import Fila from "./Fila";
import pantalla from "./Pantalla.module.css";

function Numero({ texto, signo, valor, cambiar, ayuda }) {
  return (
    <ConAyuda de={texto} texto={ayuda}>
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
    </ConAyuda>
  );
}

// `borrador` guarda los cambios sin guardar, para no perderlos al cambiar de pestaña.
// `correo` y `nombres`: quién la usa y cómo se llaman los del hogar. Cada uno marca solo sus tarjetas y programas.
// `facil`: solo compra presencial, sin costos de pedidos web. `guia`: hooks/useGuia.js.
export default function Opciones({ correo, nombres, guia, verModo, facil, opciones, borrador, setBorrador }) {
  const [guardando, setGuardando] = useState(false);

  if (!opciones) {
    return <div className={`${estilos.texto} ${estilos.centrado}`}>Cargando opciones...</div>;
  }

  const actual = borrador || opciones;
  const ciudad = ciudades.find(c => c.id === actual.ciudad) || ciudades[0];
  // Lo de quien está usando la app. Si todavía no se anotó de quién es cada una, lo que hay en el hogar.
  const { tenencias } = actual;
  const propia = tenencias?.[correo] || (tenencias ? VACIA : tenenciaDe(actual));
  const deOtros = Object.entries(tenencias || {}).filter(([quien]) => quien !== correo)
    .map(([quien, t]) => ({ ...t, nombre: nombrePersona(nombres, quien) }));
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

  function cambiarPropia(cambios) {
    setBorrador(ponerTenencia(actual, correo, { ...propia, ...cambios, supuesta: false }, quienCreo() || correo));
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
      // ✅ lo de los demás, como está ahora: pudieron cambiarlo mientras tanto
      const mia = actual.tenencias?.[correo];
      const alDia = opciones.tenencias ? { ...actual, tenencias: opciones.tenencias } : actual;
      await guardarOpciones(mia ? ponerTenencia(alDia, correo, mia, correo) : alDia);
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

      <div className={ancho.mitades}>
      <div>
      <Seccion
        titulo="Ubicación"
        ayuda="Por ahora hay precios solo de Comodoro Rivadavia."
        masAyuda="Define qué sucursales se comparan. El código postal se usa para pedir los precios de las webs, que cambian según la zona: poné el tuyo."
      >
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
        masAyuda={`"Siempre": se tiene en cuenta en cada compra. "Solo si conviene": se suma si ahorra lo suficiente; sirve para el que te queda lejos. "No usar": no aparece en ningún lado. Si marcás sucursales, se comparan solo esas; por ejemplo, la que te queda cerca.`}
        guia="supermercados"
      >
        {Object.entries(facil ? EN_LOCAL : LOCAL_Y_WEB).map(([cadena, nombre]) => {
          const { uso, sucursales, armado, conEnvio, envio } = actual.supermercados[cadena];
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
                <Programa
                  cadena={cadena}
                  socio={propia.socios.includes(cadena)}
                  cambiar={valor => cambiarPropia({ socios: valor ? [...propia.socios, cadena] : propia.socios.filter(c => c !== cadena) })}
                  deOtros={deOtros}
                />
              )}
              {uso !== "no" && !facil && CON_ARMADO.includes(cadena) && (
                <Numero
                  texto="Costo de armado del pedido"
                  ayuda={`Es lo que cobra ${SUPERMERCADOS[cadena]} por preparar cada pedido web. Se suma al total y se tiene en cuenta para ver si conviene. Si lo cambian, actualizalo acá; si no te lo cobran, poné 0.`}
                  signo="$"
                  valor={armado}
                  cambiar={valor => cambiarSupermercado(cadena, { armado: valor })}
                />
              )}
              {uso !== "no" && !facil && CON_ENVIO.includes(cadena) && (
                <>
                  <ConAyuda
                    de={`Habilitar costo de envío de ${SUPERMERCADOS[cadena]}`}
                    texto="Marcalo si pedís que te lo lleven a tu casa: lo que cobran se suma al total de cada compra web. Si lo retirás en la sucursal, dejalo sin marcar."
                  >
                    <label className={estilos.casilla}>
                      <input type="checkbox" checked={conEnvio} onChange={e => cambiarSupermercado(cadena, { conEnvio: e.target.checked })} />
                      Habilitar costo de envío
                    </label>
                  </ConAyuda>
                  {conEnvio && (
                    <>
                      <Numero
                        texto="Costo de envío a tu domicilio"
                        ayuda={`Fijate cuánto te cobra ${SUPERMERCADOS[cadena]} al terminar un pedido en su web, porque cambia según la zona. Se suma una vez por pedido, no por producto.`}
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

      </div>
      <div>
      <Seccion
        titulo="Bancos, tarjetas y billeteras"
        ayuda="Marcá lo que tenés vos: si compartís el hogar, cada persona marca lo suyo y te decimos quién tiene la que conviene. No se guarda ningún número de tarjeta."
        masAyuda={`Con lo que marques, en Buscar ves el precio final con cada promo y en Comparar cuánto pagarías ese día. Por ejemplo: si marcás un banco que los miércoles tiene 20% en Carrefour, ese día puede convenir Carrefour. Si la promo pide un banco y una billetera, marcá los dos.`}
        guia="bancos"
      >
        <Medios opciones={propia} cambiar={cambiarPropia} deOtros={deOtros} />
      </Seccion>

      <Seccion titulo="Cuándo conviene" guia="conviene">
        <Numero
          texto="Compra mínima para ir a un supermercado"
          ayuda="Se usa al repartir una lista en Comparar, en compra web. Por ejemplo, con $30.000: si en Jumbo te conviene comprar solo $8.000, no te mandamos ahí y eso se reparte en los demás."
          signo="$"
          valor={actual.minimoPedido}
          cambiar={minimoPedido => cambiar({ minimoPedido })}
        />
        <Numero
          texto="Productos, como mínimo, en cada supermercado al repartir el carrito presencial"
          ayuda="Evita que vayas a otro lugar por muy poco. Por ejemplo, con 3: no te proponemos una parada más si ahí comprarías solo 2 productos, salvo que marques que vale la pena ir por uno."
          signo="N°"
          valor={actual.minimoProductos}
          cambiar={minimoProductos => cambiar({ minimoProductos })}
        />
        <Numero
          texto="Ahorro para sumar uno de &quot;Solo si conviene&quot;"
          ayuda={`Es para los supermercados que marcaste arriba como "Solo si conviene", al comparar en compra web. Por ejemplo, con $10.000: se suman a la compra solo si el total baja al menos eso.`}
          signo="$"
          valor={actual.ahorroExtra}
          cambiar={ahorroExtra => cambiar({ ahorroExtra })}
        />
        <Numero
          texto="Diferencia para ir solo por un producto marcado como &quot;vale la pena&quot;, si no está en oferta"
          signo="%"
          ayuda={`En Marcas podés marcar un producto como "vale la pena": por ejemplo, un vino caro. Con 15%, vas a otro supermercado solo por ese producto si ahí está en oferta o cuesta 15% menos.`}
          valor={actual.diferenciaExcepcion}
          cambiar={diferenciaExcepcion => cambiar({ diferenciaExcepcion })}
        />
        <Numero
          texto="Ahorro por kilo o litro para preferir y avisar otro tamaño"
          signo="%"
          ayuda="Por ejemplo, con 5%: te recomendamos el paquete grande si el kilo sale más de 5% menos que en el chico; si no, el que cuesta menos. También decide cuándo avisarte de una oferta de otra marca o por llevar más unidades."
          valor={actual.ahorroMinimo}
          cambiar={ahorroMinimo => cambiar({ ahorroMinimo })}
        />
      </Seccion>

      <div className={estilos.grupo}>
        <button
          data-guia="guardar"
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
      </div>

      {/* ✅ lo de abajo no es del hogar: es de cada persona, y se guarda al tocarlo */}
      <Fila
        icono="local"
        texto="Modo de uso"
        detalle={`${facil ? "Fácil: solo compra presencial" : "Completo: compra web y presencial"}. Vale solo para vos`}
        alTocar={verModo}
      />
      <Fila
        icono="info"
        texto="Mensajes de ayuda"
        detalle={`${guia.apagada ? "No se muestran" : "Te explican cada pantalla la primera vez"}. Vale solo para vos y en este equipo`}
        activo={!guia.apagada}
        alTocar={() => guia.apagar(!guia.apagada)}
      />
    </div>
  );
}
