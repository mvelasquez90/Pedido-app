import { CUENTAS_PATAGONIA, MEDIOS } from "../utils/bancos";
import estilos from "./Detalle.module.css";

// Campos que comparten Opciones y la pantalla de la primera vez.

// Programas de socios que se pueden tener en cuenta.
const PROGRAMAS = {
  anonima: { texto: "Tengo PLUS", ayuda: "Se usa en Buscar y Comparar, con los precios de la sucursal 13 de Diciembre 150." },
  masonline: { texto: "Tengo MasClub", ayuda: "Suma sus descuentos por día a las promociones. No se restan del total de Comparar." },
  carrefour: { texto: "Tengo Mi Carrefour", ayuda: "Se aplican sus descuentos." }
};

export function Seccion({ titulo, ayuda, children }) {
  return (
    <section className={estilos.tarjeta}>
      <h2>{titulo}</h2>
      {ayuda && <p className={estilos.texto}>{ayuda}</p>}
      {children}
    </section>
  );
}

export function Sucursales({ sucursales, elegidas, cambiar }) {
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

export function Programa({ cadena, socio, cambiar }) {
  if (!PROGRAMAS[cadena]) return null;
  return (
    <label className={estilos.casilla}>
      <input type="checkbox" checked={socio} onChange={e => cambiar(e.target.checked)} />
      <span>
        {PROGRAMAS[cadena].texto}
        <small>{PROGRAMAS[cadena].ayuda}</small>
      </span>
    </label>
  );
}

// Bancos, tarjetas, billeteras y si se es jubilado: `opciones`, { medios, jubilado }.
export function Medios({ opciones: { medios: elegidos, jubilado, cuentaPatagonia }, cambiar }) {
  return (
    <>
      {Object.values(MEDIOS).map(({ titulo, medios }) => (
        <div key={titulo} className={estilos.separado}>
          <h3>{titulo}</h3>
          <div className={estilos.columnas}>
            {medios.map(m => (
              <label key={m.id} className={estilos.casilla}>
                <input
                  type="checkbox"
                  checked={elegidos.includes(m.id)}
                  onChange={e => cambiar({
                    medios: e.target.checked ? [...elegidos, m.id] : elegidos.filter(id => id !== m.id)
                  })}
                />
                <span>{m.nombre}</span>
              </label>
            ))}
          </div>
          {medios.some(m => m.id === "patagonia") && elegidos.includes("patagonia") && (
            <label className={`${estilos.texto} ${estilos.separado}`} style={{ display: "block" }}>
              Tu cuenta de Banco Patagonia
              <select value={cuentaPatagonia} onChange={e => cambiar({ cuentaPatagonia: e.target.value })} className={estilos.campo}>
                {Object.entries(CUENTAS_PATAGONIA).map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
              </select>
              {cuentaPatagonia
                ? "Se muestran solo las promos de esa cuenta."
                : "El descuento cambia según la cuenta: te mostramos todos, y tenés que confirmar cuál aplica para la tuya."}
            </label>
          )}
        </div>
      ))}
      <div className={estilos.separado}>
        <h3>Otros beneficios</h3>
        <label className={estilos.casilla}>
          <input type="checkbox" checked={jubilado} onChange={e => cambiar({ jubilado: e.target.checked })} />
          <span>
            Soy jubilado/a
            <small>Suma las promos para jubilados y beneficiarios de Anses.</small>
          </span>
        </label>
      </div>
    </>
  );
}
