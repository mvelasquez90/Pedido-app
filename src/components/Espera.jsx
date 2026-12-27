import estilos from "./Detalle.module.css";

// Círculo que se completa mientras se busca. `avance`: de 0 a 1.
export default function Espera({ texto, avance }) {
  const porcentaje = Math.round(avance * 100);
  return (
    <div className={estilos.espera} role="status">
      <div className={estilos.circulo} style={{ "--avance": `${porcentaje}%` }}><span className={estilos.porcentaje}>{porcentaje}%</span></div>
      <b>{texto}</b>
      <span className={estilos.texto}>Consultamos los precios de hoy de cada supermercado. Puede tardar unos segundos.</span>
    </div>
  );
}
