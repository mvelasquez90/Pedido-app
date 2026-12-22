import { useState } from "react";
import toast from "react-hot-toast";
import ciudades from "../data/ciudades.json";
import { guardarOpciones } from "../services/hogar";
import { MEDIOS } from "../utils/bancos";
import { SUPERMERCADOS, USOS, revisarCodigoPostal, revisarOpciones } from "../utils/opciones";

function Seccion({ titulo, ayuda, theme, children }) {
  return (
    <section style={{ background: theme.card, borderRadius: 10, padding: 12, marginBottom: 10 }}>
      <h3 style={{ margin: 0, fontSize: 15, color: "inherit" }}>{titulo}</h3>
      {ayuda && (
        <p style={{ margin: "4px 0 0", fontSize: 12, lineHeight: 1.4, color: theme.subText }}>
          {ayuda}
        </p>
      )}
      {children}
    </section>
  );
}

function Sucursales({ sucursales, elegidas, cambiar, theme }) {
  return (
    <div style={{ marginTop: 8 }}>
      {sucursales.map(s => (
        <label
          key={s.id}
          style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0", fontSize: 14, lineHeight: 1.3 }}
        >
          <input
            type="checkbox"
            checked={elegidas.includes(s.id)}
            onChange={e => cambiar(e.target.checked
              ? [...elegidas, s.id]
              : elegidas.filter(id => id !== s.id)
            )}
            style={{ width: 18, height: 18, flexShrink: 0 }}
          />
          <span>
            {s.direccion}
            {s.nombre && <span style={{ color: theme.subText }}> · {s.nombre}</span>}
          </span>
        </label>
      ))}
      <div style={{ marginTop: 4, fontSize: 12, color: theme.subText }}>
        {elegidas.length
          ? `Se ${elegidas.length === 1 ? "compara solo la sucursal marcada" : `comparan solo las ${elegidas.length} marcadas`}.`
          : "Ninguna marcada: se comparan todas."}
      </div>
    </div>
  );
}

function Numero({ texto, signo, valor, cambiar, campo }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, fontSize: 14, lineHeight: 1.4 }}>
      <span style={{ flex: 1 }}>{texto}</span>
      {signo === "$" && "$"}
      <input
        type="number"
        min={0}
        value={valor}
        onChange={e => cambiar(e.target.value === "" ? "" : Number(e.target.value))}
        style={{ ...campo, width: signo === "$" ? 92 : 64, marginTop: 0 }}
      />
      {signo === "%" && "%"}
    </label>
  );
}

// `borrador` guarda los cambios sin guardar, para no perderlos al cambiar de pestaña.
export default function Opciones({ opciones, borrador, setBorrador, volver, theme }) {
  const [guardando, setGuardando] = useState(false);

  if (!opciones) {
    return <div style={{ padding: 20, textAlign: "center", color: theme.subText }}>Cargando opciones...</div>;
  }

  const actual = borrador || opciones;
  const ciudad = ciudades.find(c => c.id === actual.ciudad) || ciudades[0];
  const errorPostal = revisarCodigoPostal(actual.codigoPostal, ciudad);

  const campo = {
    display: "block",
    width: "100%",
    marginTop: 4,
    padding: "8px 10px",
    borderRadius: 8,
    border: `1px solid ${theme.subText}`,
    background: theme.background,
    color: theme.text,
    fontSize: 14,
    boxSizing: "border-box"
  };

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
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <h2 style={{ margin: 0, fontSize: 18, color: "inherit" }}>OPCIONES</h2>
        <button
          onClick={volver}
          style={{
            padding: "8px 12px",
            borderRadius: 8,
            border: `1px solid ${theme.subText}`,
            background: "transparent",
            color: theme.text,
            fontSize: 13,
            cursor: "pointer"
          }}
        >
          Volver
        </button>
      </div>

      <p style={{ margin: "0 0 10px", fontSize: 13, lineHeight: 1.4, color: theme.subText }}>
        Las usa el comparador de precios.
      </p>

      <Seccion titulo="📍 Ubicación" ayuda="Por ahora hay precios solo de Comodoro Rivadavia." theme={theme}>
        <div style={{ display: "flex", gap: 8, marginTop: 8, fontSize: 12 }}>
          <label style={{ flex: 2, minWidth: 0 }}>
            Ciudad
            <select value={ciudad.id} onChange={e => cambiarCiudad(e.target.value)} style={campo}>
              {ciudades.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
          <label style={{ flex: 1, minWidth: 0 }}>
            Código postal
            <input
              inputMode="numeric"
              maxLength={4}
              value={actual.codigoPostal}
              onChange={e => cambiar({ codigoPostal: e.target.value.replace(/\D/g, "") })}
              aria-invalid={Boolean(errorPostal)}
              style={{ ...campo, ...(errorPostal && { border: "2px solid #f44336" }) }}
            />
          </label>
        </div>
        {errorPostal && (
          <div role="alert" style={{ marginTop: 6, fontSize: 13, color: "#f44336" }}>
            ⚠️ Código postal: {errorPostal.charAt(0).toLowerCase() + errorPostal.slice(1)}.
            {" "}Los de {ciudad.nombre} son {ciudad.codigosPostales.join(", ")}.
          </div>
        )}
      </Seccion>

      <Seccion
        titulo="🛒 Supermercados y sucursales"
        ayuda={"\"Solo si conviene\": se suma cuando ahorra lo que indiques más abajo."}
        theme={theme}
      >
        {Object.entries(SUPERMERCADOS).map(([cadena, nombre]) => {
          const { uso, sucursales, armado, socio } = actual.supermercados[cadena];
          const disponibles = ciudad.sucursales.filter(s => s.cadena === cadena);
          if (!disponibles.length) return null;

          return (
            <div key={cadena} style={{ background: theme.background, borderRadius: 10, padding: 10, marginTop: 8 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <b style={{ fontSize: 14 }}>{nombre}</b>
                <select
                  value={uso}
                  onChange={e => cambiarSupermercado(cadena, { uso: e.target.value })}
                  aria-label={`Cuándo usar ${nombre}`}
                  style={{ ...campo, width: "auto", marginTop: 0, padding: "6px 8px", fontSize: 13 }}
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
                  theme={theme}
                />
              ) : (
                <div style={{ marginTop: 6, fontSize: 12, color: theme.subText }}>
                  Única sucursal: {disponibles[0].direccion}
                </div>
              ))}
              {uso !== "no" && cadena === "carrefour" && (
                <label style={{ display: "flex", alignItems: "flex-start", gap: 10, marginTop: 10, fontSize: 14, lineHeight: 1.4 }}>
                  <input
                    type="checkbox"
                    checked={socio}
                    onChange={e => cambiarSupermercado(cadena, { socio: e.target.checked })}
                    style={{ width: 18, height: 18, flexShrink: 0 }}
                  />
                  <span>
                    Tengo Mi Carrefour
                    <span style={{ display: "block", fontSize: 12, color: theme.subText }}>
                      Se aplican sus descuentos.
                    </span>
                  </span>
                </label>
              )}
              {uso !== "no" && (
                <Numero
                  texto="Costo de armado del pedido"
                  signo="$"
                  valor={armado}
                  cambiar={valor => cambiarSupermercado(cadena, { armado: valor })}
                  campo={campo}
                />
              )}
            </div>
          );
        })}
      </Seccion>

      <Seccion
        titulo="💳 Bancos, tarjetas y billeteras"
        ayuda="Marcá lo que tenés, para ver qué promociones podés usar al comparar. No se guarda ningún número de tarjeta."
        theme={theme}
      >
        {Object.values(MEDIOS).map(({ titulo, medios }) => (
          <div key={titulo} style={{ marginTop: 10 }}>
            <b style={{ fontSize: 13 }}>{titulo}</b>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 10 }}>
              {medios.map(m => (
                <label key={m.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 0", fontSize: 14, lineHeight: 1.3 }}>
                  <input
                    type="checkbox"
                    checked={actual.medios.includes(m.id)}
                    onChange={e => cambiar({
                      medios: e.target.checked
                        ? [...actual.medios, m.id]
                        : actual.medios.filter(id => id !== m.id)
                    })}
                    style={{ width: 18, height: 18, flexShrink: 0 }}
                  />
                  {m.nombre}
                </label>
              ))}
            </div>
          </div>
        ))}
      </Seccion>

      <Seccion titulo="💰 Cuándo conviene" theme={theme}>
        <Numero
          texto="Compra mínima para ir a un supermercado"
          signo="$"
          valor={actual.minimoPedido}
          cambiar={minimoPedido => cambiar({ minimoPedido })}
          campo={campo}
        />
        <Numero
          texto="Ahorro para sumar uno de &quot;Solo si conviene&quot;"
          signo="$"
          valor={actual.ahorroExtra}
          cambiar={ahorroExtra => cambiar({ ahorroExtra })}
          campo={campo}
        />
        <Numero
          texto="Diferencia para ir solo por un producto marcado como &quot;vale la pena&quot;, si no está en oferta"
          signo="%"
          valor={actual.diferenciaExcepcion}
          cambiar={diferenciaExcepcion => cambiar({ diferenciaExcepcion })}
          campo={campo}
        />
        <Numero
          texto="Ahorro por kilo o litro para preferir y avisar otro tamaño"
          signo="%"
          valor={actual.ahorroMinimo}
          cambiar={ahorroMinimo => cambiar({ ahorroMinimo })}
          campo={campo}
        />
      </Seccion>

      <div style={{ display: "flex", gap: 8 }}>
        <button
          onClick={guardar}
          disabled={guardando || !borrador}
          style={{
            flex: 1,
            padding: 12,
            borderRadius: 8,
            border: "none",
            background: "#4CAF50",
            color: "white",
            fontWeight: 600,
            opacity: guardando || !borrador ? 0.5 : 1,
            cursor: "pointer"
          }}
        >
          {guardando ? "Guardando..." : "Guardar opciones"}
        </button>
        {borrador && (
          <button
            onClick={() => setBorrador(null)}
            style={{
              padding: "8px 12px",
              borderRadius: 8,
              border: `1px solid ${theme.subText}`,
              background: "transparent",
              color: theme.text,
              cursor: "pointer"
            }}
          >
            Deshacer
          </button>
        )}
      </div>
    </div>
  );
}
