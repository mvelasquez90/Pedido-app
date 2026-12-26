import { useState } from "react";
import toast from "react-hot-toast";
import { guardarNombre } from "../services/personas";
import Hoja from "./Hoja";
import estilos from "./Pantalla.module.css";

// Para poner o cambiar el nombre de alguien del hogar: solo lo usa quien lo creó. `propio`: es la persona que está usando la app.
export default function NombrePersona({ correo, inicial, propio, cerrar }) {
  const [nombre, setNombre] = useState(inicial);
  const [ocupado, setOcupado] = useState(false);

  async function guardar(e) {
    e.preventDefault();
    setOcupado(true);
    try {
      await guardarNombre(correo, nombre.trim());
      toast.success("Nombre guardado");
      cerrar();
    } catch (error) {
      console.error(error);
      toast.error("No se pudo guardar el nombre. Revisá la conexión");
      setOcupado(false);
    }
  }

  return (
    <Hoja titulo={propio ? "¿Cómo te llamás?" : "Nombre"} cerrar={cerrar} ocupada={ocupado}>
      <form onSubmit={guardar}>
        <p className={estilos.nota}>
          {propio
            ? "Lo ven las personas de tu hogar, en las listas que guardes y en lo que agregues, edites o borres. El tuyo y el de los demás se cambian en Más > Mi hogar."
            : `Para ${correo}. Lo ven las personas de tu hogar.`}
        </p>
        <input className={estilos.campo} aria-label="Nombre" placeholder="Nombre" maxLength={30} value={nombre} onChange={e => setNombre(e.target.value)} />
        <div style={{ display: "flex", marginTop: 12 }}>
          <button className={estilos.lleno} disabled={!nombre.trim() || ocupado}>Guardar</button>
        </div>
      </form>
    </Hoja>
  );
}
