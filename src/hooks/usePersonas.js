import { useEffect, useState } from "react";
import { escucharPersonas, guardarNombre, nombrePorCodigo } from "../services/personas";
import { hogarActual } from "../services/rutas";

// ✅ siempre el mismo objeto: si no, se recalcularía todo en cada cambio de pantalla
const SIN_NOMBRES = {};

// Los nombres de quienes comparten el hogar; null mientras no se sabe. `codigo`: con el que se sumó esta cuenta, si usó uno.
export default function usePersonas(correo, codigo) {
  const [personas, setPersonas] = useState(null);
  const propio = correo.toLowerCase();

  useEffect(() => (hogarActual() ? escucharPersonas(setPersonas) : undefined), []);

  // ✅ el nombre que le pusieron al invitarla, la primera vez que entra
  const puesto = personas && !personas.nombres[propio] && nombrePorCodigo(personas, codigo);
  useEffect(() => {
    if (puesto) guardarNombre(propio, puesto).catch(error => console.error(error));
  }, [propio, puesto]);

  return { nombres: personas?.nombres || SIN_NOMBRES, falta: Boolean(personas) && !personas.nombres[propio] && !puesto };
}
