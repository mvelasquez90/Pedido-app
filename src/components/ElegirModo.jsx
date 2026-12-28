import { useState } from "react";
import Hoja from "./Hoja";
import Icono from "./Icono";
import estilos from "./Detalle.module.css";

const MODOS = {
  facil: {
    nombre: "Modo fácil",
    texto: "Solo compra presencial.",
    incluye: ["Buscar dónde está más barato en el local", "Carrito presencial, con el supermercado que conviene", "Historial de tus carritos presenciales", "Opciones"]
  },
  completo: {
    nombre: "Modo completo",
    texto: "Compra web y presencial.",
    incluye: ["Todo lo del modo fácil", "Carrito web, y los dos a la vez", "Lista del mes y comparación entre supermercados", "Marcas, estadísticas e historial de todas las compras"]
  }
};

// Cómo usa la app cada persona. `actual`: el que tiene, si ya eligió.
export default function ElegirModo({ actual, elegir }) {
  const [avisar, setAvisar] = useState(false);
  return (
    <div className={estilos.pantalla}>
      <p className={estilos.texto}>
        {!actual && <><b>Después lo podés cambiar</b> cuando quieras, desde Más &gt; Modo de uso, sin perder nada. </>}
        Es solo para vos: cada persona del hogar elige el suyo, y no cambia lo que ven los demás.
      </p>
      {Object.entries(MODOS).map(([id, { nombre, texto, incluye }]) => (
        <section key={id} className={estilos.tarjeta}>
          <h2>{nombre}{actual === id && " · el que usás"}</h2>
          <p className={estilos.texto}><b>{texto}</b></p>
          <ul className={`${estilos.texto} ${estilos.lista}`} style={{ listStyle: "none", padding: 0 }}>
            {incluye.map(i => (
              <li key={i} style={{ display: "flex", gap: 8, padding: "3px 0" }}><span style={{ flex: "none", width: 20 }}><Icono nombre="tilde" /></span>{i}</li>
            ))}
          </ul>
          {actual !== id && (
            <button className={estilos.principal} onClick={() => (id === "completo" ? setAvisar(true) : elegir(id))}>
              Usar {nombre.toLowerCase()}
            </button>
          )}
        </section>
      ))}
      {avisar && (
        <Hoja titulo="Antes de comprar por la web" cerrar={() => setAvisar(false)}>
          <p>
            Recordá <b>iniciar sesión con tu cuenta en la página del supermercado</b> y elegir la opción correcta:
            tu sucursal y si retirás o te lo envían. Si no, los precios y las ofertas pueden ser otros.
          </p>
          <button className={estilos.principal} onClick={() => { setAvisar(false); elegir("completo"); }}>Entendido, usar modo completo</button>
        </Hoja>
      )}
    </div>
  );
}
