import Hoja from "./Hoja";
import estilos from "./Pantalla.module.css";

// Sin número de teléfono: el repo es público. WhatsApp deja elegir el contacto.
function escribir() {
  window.open(`https://wa.me/?text=${encodeURIComponent("¡Hola Martin! Te escribo por la Pedido App: ")}`);
}

export default function AcercaDe({ cerrar }) {
  return (
    <Hoja titulo="Acerca de Pedido App" cerrar={cerrar}>
      <div style={{ display: "grid", gap: 10, marginBottom: 16 }}>
        <img src="/favicon.svg" alt="" width={64} height={64} />
        <p className={estilos.nota}>App creada por <b>Martin Velasquez</b>.</p>
        <p className={estilos.nota}>Está en modo <b>BETA</b> y, por ahora, es solo para amigos y familiares.</p>
        <p className={estilos.nota}>Sirve solo para compras en <b>Comodoro Rivadavia</b>.</p>
        <p className={estilos.nota}>Si encontrás algún bug o tenés una duda o sugerencia, mandame un WhatsApp y contame, así lo veo 😄</p>
      </div>
      <div style={{ display: "flex" }}>
        <button className={estilos.lleno} onClick={escribir}>Escribirme por WhatsApp</button>
      </div>
    </Hoja>
  );
}
