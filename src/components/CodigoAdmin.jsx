import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { guardarCodigoAdmin, leerCodigoAdmin } from "../services/hogar";
import { esCreador } from "../services/rutas";
import Hoja from "./Hoja";
import estilos from "./Pantalla.module.css";

const VALIDO = /^\d{4,8}$/;

// Pide el código del hogar para entrar al modo administrador. Lo define quien creó el hogar, con
// `cambiar` o la primera vez; si lo olvida, elige otro sin tener que saber el anterior. Evita borrar cosas sin querer: no protege los datos, eso lo hacen las reglas.
export default function CodigoAdmin({ cambiar = false, entrar, cerrar }) {
  const [guardado, setGuardado] = useState(cambiar ? null : undefined); // undefined = buscando; null = no hay
  const [codigo, setCodigo] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (cambiar) return;
    leerCodigoAdmin().then(setGuardado).catch(error => {
      console.error(error);
      toast.error("No se pudo comprobar el código. Revisá la conexión");
      cerrar();
    });
    // ✅ una sola vez, al abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const elige = guardado === null;

  async function confirmar(e) {
    e.preventDefault();
    if (!elige) {
      if (codigo === guardado) {
        entrar();
        return;
      }
      setCodigo("");
      toast.error("Código incorrecto");
      return;
    }

    setOcupado(true);
    try {
      await guardarCodigoAdmin(codigo);
      toast.success("Código guardado");
      entrar();
    } catch (error) {
      console.error(error);
      toast.error("No se pudo guardar el código");
      setOcupado(false);
    }
  }

  return (
    <Hoja titulo={cambiar ? "Código de administrador" : elige && esCreador() ? "Elegí un código" : "Modo administrador"} cerrar={cerrar} ocupada={ocupado}>
      {guardado === undefined ? <p className={estilos.nota}>Cargando...</p> : elige && !esCreador() ? (
        <p className={estilos.nota}>Todavía no hay un código. Lo define quien creó el hogar: pedíselo.</p>
      ) : (
        <form onSubmit={confirmar}>
          {elige && (
            <p className={estilos.nota}>
              De 4 a 8 números. Lo van a pedir para editar o borrar productos, y es el mismo para todo el hogar.
              No uses la clave del banco ni de otra cuenta.
            </p>
          )}
          <input
            className={estilos.campo}
            // ✅ al elegirlo se ve, para no guardar uno mal escrito
            type={elige ? "text" : "password"}
            inputMode="numeric"
            autoComplete="off"
            maxLength={8}
            placeholder={elige ? "Código nuevo" : "Código"}
            aria-label={elige ? "Código nuevo" : "Código"}
            value={codigo}
            onChange={e => setCodigo(e.target.value.replace(/\D/g, ""))}
          />
          <div style={{ display: "flex" }}>
            <button className={estilos.lleno} disabled={ocupado || (elige ? !VALIDO.test(codigo) : !codigo)}>
              {elige ? "Guardar código" : "Ingresar"}
            </button>
          </div>
        </form>
      )}
    </Hoja>
  );
}
