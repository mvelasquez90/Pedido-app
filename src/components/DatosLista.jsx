import { useState } from "react";
import toast from "react-hot-toast";
import { guardarDatosLista } from "../services/db";
import { MODOS_COMPRA } from "../utils/carrito";
import Hoja from "./Hoja";
import detalle from "./Detalle.module.css";
import estilos from "./Pantalla.module.css";

function Elegir({ titulo, opciones, valor, elegir }) {
  return (
    <div role="group" aria-label={titulo} style={{ marginBottom: 12 }}>
      <b>{titulo}</b>
      <div className={detalle.filtros} style={{ flexWrap: "wrap" }}>
        {opciones.map(([id, nombre]) => (
          <button key={id} type="button" className={detalle.boton} aria-pressed={valor === id} onClick={() => elegir(id)}>{nombre}</button>
        ))}
      </div>
    </div>
  );
}

// Quién hizo una o varias listas ya guardadas, y si fueron compra web o presencial.
// Solo lo usa quien creó el hogar. Los carritos ya saben qué compra son.
export default function DatosLista({ listas, nombres, cerrar }) {
  const unica = listas.length === 1 ? listas[0] : {};
  const [por, setPor] = useState(unica.por || null);
  const [compra, setCompra] = useState(unica.compra || null);
  const [guardando, setGuardando] = useState(false);
  const personas = Object.entries(nombres).sort((a, b) => a[1].localeCompare(b[1], "es"));

  async function guardar() {
    setGuardando(true);
    try {
      await guardarDatosLista(listas.map(l => l.id), { ...(por && { por }), ...(compra && { compra }) });
      toast.success(listas.length === 1 ? "Lista actualizada" : `${listas.length} listas actualizadas`);
      cerrar();
    } catch (error) {
      console.error(error);
      toast.error("No se pudo guardar. Revisá la conexión");
      setGuardando(false);
    }
  }

  return (
    <Hoja titulo={listas.length === 1 ? "Sobre esta lista" : `Sobre estas ${listas.length} listas`} cerrar={cerrar} ocupada={guardando}>
      <p className={estilos.nota} style={{ marginBottom: 12 }}>Los productos y las cantidades no cambian. Después lo podés corregir en cada lista.</p>
      {personas.length
        ? <Elegir titulo="Quién la hizo" opciones={personas} valor={por} elegir={setPor} />
        : <p className={estilos.nota}>Para elegir quién la hizo, poné los nombres en Más &gt; Mi hogar.</p>}
      {!unica.modo && <Elegir titulo="Cómo se compró" opciones={Object.entries(MODOS_COMPRA)} valor={compra} elegir={setCompra} />}
      <div style={{ display: "flex" }}>
        <button className={estilos.lleno} disabled={guardando || !(por || compra)} onClick={guardar}>Guardar</button>
      </div>
    </Hoja>
  );
}
