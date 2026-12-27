import { useEffect, useMemo, useState } from "react";
import { escucharPagados } from "../services/registro";
import { contarCompras } from "../utils/estadisticas";
import ancho from "./Ancho.module.css";
import GraficoEstadisticas from "./GraficoEstadisticas";
import estilos from "./Pantalla.module.css";

export default function Estadisticas({ listas, productos }) {
  const [pagados, setPagados] = useState(null);

  // ✅ si no se pueden leer las compras de los correos, quedan las listas
  useEffect(() => escucharPagados(setPagados, () => setPagados([])), []);

  const stats = useMemo(() => {
    const total = contarCompras(listas, pagados || [], productos);
    return { total, masComprados: total.slice(0, 5), menosComprados: total.slice(-5).reverse() };
  }, [listas, pagados, productos]);

  if (!pagados) return <div>Cargando...</div>;
  if (stats.total.length === 0) {
    return <div>No hay datos aún</div>;
  }

  return (
    
<div style={{
  background: "transparent",
  color: "inherit"
}}>
      
<h1 className={estilos.titulo}>Estadísticas</h1>


      <div style={{ marginBottom: 15 }}>
        <strong>Total productos registrados: </strong>
        {stats.total.length}
        {pagados.length > 0 && (
          <div style={{ marginTop: 6, fontSize: 14, color: "var(--gris)" }}>
            Suma tus listas y las compras de los correos de los supermercados, sin contar dos veces la misma compra.
          </div>
        )}
      </div>

      <div className={ancho.mitades}>
      <div data-guia="mas-comprados">
      <h3>🔥 Más comprados</h3>
      {stats.masComprados.map(([nombre, cantidad], i) => (
        <div key={i}>
          {i + 1}. {nombre} → {cantidad}
        </div>
      ))}

      <br />

      <h3>❄️ Menos comprados</h3>
      {stats.menosComprados.map(([nombre, cantidad], i) => (
        <div key={i}>
          {i + 1}. {nombre} → {cantidad}
        </div>
      ))}

      </div>

      {/* ✅ GRÁFICO MEJORADO */}
      <GraficoEstadisticas stats={stats} productos={productos} />
      </div>

    </div>
  );
}
``