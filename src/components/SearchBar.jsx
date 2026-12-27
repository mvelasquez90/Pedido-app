import Icono from "./Icono";
import estilos from "./SearchBar.module.css";

export default function SearchBar({ value, onChange }) {
  return (
    <div data-guia="buscador" className={estilos.buscador}>
      <Icono nombre="buscar" />
      <input
        value={value}
        placeholder="Buscar producto..."
        aria-label="Buscar producto"
        onChange={e => onChange(e.target.value)}
        onFocus={({ target }) => {
          // ✅ que el teclado del celular no lo tape
          setTimeout(() => target.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
        }}
      />
      {value && (
        <button onClick={() => onChange("")} aria-label="Borrar búsqueda">
          <Icono nombre="cruz" medida={20} />
        </button>
      )}
    </div>
  );
}
