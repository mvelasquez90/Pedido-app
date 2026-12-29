import { useState } from "react";
import { CUENTAS_PATAGONIA, MEDIOS } from "../utils/bancos";
import { LOCAL_Y_WEB } from "../utils/opciones";
import { nombrarPersonas } from "../utils/tenencias";
import estilos from "./Detalle.module.css";

// Campos que comparten Opciones y la bienvenida.

// Programas de socios que se pueden tener en cuenta.
const PROGRAMAS = {
  anonima: { texto: "Tengo PLUS", ayuda: "Suma los precios PLUS en Buscar y en Comparar.", masAyuda: "Es el programa de precios más bajos para socios de La Anónima. Marcado, cuenta esos precios para decirte dónde conviene. Marcalo solo si sos socio: si no, en la caja vas a pagar más de lo que dice la app." },
  masonline: { texto: "Tengo MasClub", ayuda: "Suma sus descuentos de cada día. En Comparar se muestran aparte del total.", masAyuda: "Es el programa de socios de ChangoMás. Por ejemplo, un día puede haber 15% en lácteos. En Buscar te mostramos el precio con ese descuento. En Comparar va junto a las promos de los bancos, sin restarlo del total, porque depende de qué día compres y hay productos que no entran." },
  carrefour: { texto: "Tengo Mi Carrefour", ayuda: "Se aplican sus descuentos.", masAyuda: "Es el programa gratuito de Carrefour. Si lo marcás, los precios incluyen los descuentos que son solo para socios. Sin marcarlo, igual te avisamos cuánto saldría con él." }
};

// Un "?" al lado de una opción, que muestra debajo qué cambia. `de`: a qué opción explica.
export function ConAyuda({ de, texto, children }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <div className={estilos.conAyuda}>
      <div>
        {children}
        <button type="button" data-guia="ayuda" aria-label={`Qué es: ${de}`} aria-expanded={abierta} onClick={() => setAbierta(!abierta)}>
          <span aria-hidden="true">?</span>
        </button>
      </div>
      {abierta && <p role="status">{texto}</p>}
    </div>
  );
}

// `guia`: con qué nombre la busca el paseo (data/guia.js). `masAyuda`: lo que explica su "?".
export function Seccion({ titulo, ayuda, masAyuda, guia, children }) {
  return (
    <section data-guia={guia} className={estilos.tarjeta}>
      {masAyuda ? <ConAyuda de={titulo} texto={masAyuda}><h2>{titulo}</h2></ConAyuda> : <h2>{titulo}</h2>}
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

// Quiénes más lo tienen, según lo que marcó cada uno.
function DeOtros({ personas }) {
  return personas.length > 0 && <small>{personas.length > 1 ? "Lo tienen" : "Lo tiene"} {nombrarPersonas(personas).replace(" o ", " y ")}</small>;
}

// `deOtros`: las demás personas del hogar, con lo que tiene cada una (utils/tenencias.js).
export function Programa({ cadena, socio, cambiar, deOtros = [] }) {
  if (!PROGRAMAS[cadena]) return null;
  return (
    <ConAyuda de={PROGRAMAS[cadena].texto} texto={PROGRAMAS[cadena].masAyuda}>
      <label className={estilos.casilla}>
        <input type="checkbox" checked={socio} onChange={e => cambiar(e.target.checked)} />
        <span>
          {PROGRAMAS[cadena].texto}
          <small>{PROGRAMAS[cadena].ayuda}</small>
          <DeOtros personas={deOtros.filter(p => p.socios.includes(cadena))} />
        </span>
      </label>
    </ConAyuda>
  );
}

// Los programas de todos los supermercados que se usan.
export function Programas({ opciones: { supermercados }, cambiarSupermercado, deOtros }) {
  return Object.keys(PROGRAMAS).filter(c => supermercados[c].uso !== "no").map(cadena => (
    <div key={cadena} className={estilos.separado}>
      <h3>{LOCAL_Y_WEB[cadena]}</h3>
      <Programa cadena={cadena} socio={supermercados[cadena].socio} cambiar={socio => cambiarSupermercado(cadena, { socio })} deOtros={deOtros} />
    </div>
  ));
}

// Bancos, tarjetas, billeteras y si se es jubilado: `opciones`, { medios, jubilado }.
export function Medios({ opciones: { medios: elegidos, jubilado, cuentaPatagonia }, cambiar, deOtros = [] }) {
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
                <span>{m.nombre}<DeOtros personas={deOtros.filter(p => p.medios.includes(m.id))} /></span>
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
            {deOtros.some(p => p.jubilado) && <small>También: {nombrarPersonas(deOtros.filter(p => p.jubilado))}</small>}
          </span>
        </label>
      </div>
    </>
  );
}
