import { deleteDoc, getDocs, setDoc } from "firebase/firestore";
import toast from "react-hot-toast";
import { anotacion } from "../services/cambios";
import { coleccion, documento } from "../services/rutas";

// Solo en modo administrador: borra todas las listas guardadas.
export default function BorrarHistorial() {
  async function borrar() {
    try {
      const { docs } = await getDocs(coleccion("listas"));
      if (!confirm(`¿Resetear estadísticas? Se borran las ${docs.length} listas guardadas y no se pueden recuperar.`)) return;
      await Promise.all(docs.map(d => deleteDoc(documento("listas", d.id))));
      toast.success("Historial eliminado");
      await setDoc(...anotacion({ accion: "borrarListas", cuantas: docs.length })).catch(error => console.error(error));
    } catch (error) {
      console.error(error);
      toast.error("No se pudo eliminar el historial");
    }
  }

  return (
    <button
      onClick={borrar}
      style={{
        display: "block",
        margin: "20px auto",
        padding: "12px 16px",
        borderRadius: 12,
        border: "1px solid var(--rojo)",
        background: "none",
        color: "var(--rojo)",
        fontSize: 15,
        fontWeight: 600,
        cursor: "pointer"
      }}
    >
      Resetear estadísticas
    </button>
  );
}
