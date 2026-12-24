import { useState } from "react";
import toast from "react-hot-toast";
import ciudades from "../data/ciudades.json";
import { guardarOpciones } from "../services/hogar";
import { MEDIOS } from "../utils/bancos";
import { SUPERMERCADOS, USOS, revisarCodigoPostal, revisarOpciones } from "../utils/opciones";
import estilos from "./Detalle.module.css";
import pantalla from "./Pantalla.module.css";

// Programas de socios que se pueden tener en cuenta.
const PROGRAMAS = {
  anonima: { texto: "Tengo PLUS", ayuda: "Se usa en Buscar y Comparar, con los precios de la sucursal 13 de Diciembre 150." },
  masonline: { texto: "Tengo MasClub", ayuda: "Suma sus descuentos por día a las promociones. No se restan del total de Comparar." },
  carrefour: { texto: "Tengo Mi Carrefour", ayuda: "Se aplican sus descuentos." }
};

function Seccion({ titulo, ayuda, children }) {
  return (
    <section className={estilos.tarjeta}>
      <h2>{titulo}</h2>
      {ayuda && <p className={estilos.texto}>{ayuda}</p>}
      {children}
    </section>
  );
}

function Sucursales({ sucursales, elegidas, cambiar }) {
  return (
    <div>
      {sucursales.map(s => (
        <label key={s.id} className={estilos.casilla}>
          <input
            type="checkbox"
            checked={elegidas.includes(s.id)}
            onChange={e => cambiar(e.target.checked
              ? [...elegidas, s.id]
              : elegidas.filter(id => id !== s.id)
            )}
          />
          <span>
            {s.direccion}
            {s.nombre && <small>{s.nombre}</small>}
          </span>
        </label>
      ))}
      <div className={estilos.texto}>
        {elegidas.length
          ? `Se ${elegidas.length === 1 ? "compara solo la sucursal marcada" : `comparan solo las ${elegidas.length} marcadas`}.`
          : "Ninguna marcada: se comparan todas."}
      </div>
    </div>
  );
}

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
export default function Opciones({ opciones, borrador, setBorrador }) {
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
      toast.success("Opciones guardadas");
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
        {Object.entries(SUPERMERCADOS).map(([cadena, nombre]) => {
          const { uso, sucursales, armado, socio } = actual.supermercados[cadena];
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
              {uso !== "no" && PROGRAMAS[cadena] && (
                <label className={estilos.casilla}>
                  <input
                    type="checkbox"
                    checked={socio}
                    onChange={e => cambiarSupermercado(cadena, { socio: e.target.checked })}
                  />
                  <span>
                    {PROGRAMAS[cadena].texto}
                    <small>{PROGRAMAS[cadena].ayuda}</small>
                  </span>
                </label>
              )}
              {uso !== "no" && (
                <Numero
                  texto="Costo de armado del pedido"
                  signo="$"
                  valor={armado}
                  cambiar={valor => cambiarSupermercado(cadena, { armado: valor })}
                />
              )}
            </div>
          );
        })}
      </Seccion>

      <Seccion
        titulo="Bancos, tarjetas y billeteras"
        ayuda="Marcá lo que tenés, para ver qué promociones podés usar al comparar. No se guarda ningún número de tarjeta."
      >
        {Object.values(MEDIOS).map(({ titulo, medios }) => (
          <div key={titulo} className={estilos.separado}>
            <h3>{titulo}</h3>
            <div className={estilos.columnas}>
              {medios.map(m => (
                <label key={m.id} className={estilos.casilla}>
                  <input
                    type="checkbox"
                    checked={actual.medios.includes(m.id)}
                    onChange={e => cambiar({
                      medios: e.target.checked
                        ? [...actual.medios, m.id]
                        : actual.medios.filter(id => id !== m.id)
                    })}
                  />
                  <span>{m.nombre}</span>
                </label>
              ))}
            </div>
          </div>
        ))}
        <div className={estilos.separado}>
          <h3>Otros beneficios</h3>
          <label className={estilos.casilla}>
            <input
              type="checkbox"
              checked={actual.jubilado}
              onChange={e => cambiar({ jubilado: e.target.checked })}
            />
            <span>
              Soy jubilado/a
              <small>Suma las promos para jubilados y beneficiarios de Anses.</small>
            </span>
          </label>
        </div>
      </Seccion>

      <Seccion titulo="Cuándo conviene">
        <Numero
          texto="Compra mínima para ir a un supermercado"
          signo="$"
          valor={actual.minimoPedido}
          cambiar={minimoPedido => cambiar({ minimoPedido })}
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
