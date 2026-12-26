const TRAZOS = {
  buscar: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM21 21l-5-5",
  tilde: "M5 13l4 4L19 7",
  menos: "M6 12h12",
  mas: "M12 6v12M6 12h12",
  cruz: "M7 7l10 10M17 7 7 17",
  lapiz: "M4 20l1-5L16 4l4 4L9 19ZM13 7l4 4",
  puntos: "M5 12h.01M12 12h.01M19 12h.01",
  volver: "M15 5l-7 7 7 7",
  lista: "M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01",
  comparar: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  historial: "M12 7v5l3 2M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5",
  menu: "M4 7h16M4 12h16M4 17h16",
  enviar: "M21 4 3 11l7 3 3 7 8-17ZM10 14l5-5",
  pdf: "M7 3h7l5 5v13H7ZM14 3v5h5M10 13h6M10 17h6",
  borrar: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14",
  marcas: "M3 12V4h8l10 10-8 8ZM7.5 8.5h.01",
  opciones: "M4 8h10M18 8h2M4 16h2M10 16h10M16 6v4M8 14v4",
  luna: "M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10Z",
  llave: "M14 10a4 4 0 1 0-4 4l1-1 9 9M17 19l2-2",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8h.01",
  carrito: "M3 4h2l2.5 11h10L20 7H6M9 20h.01M16 20h.01",
  local: "M4 10v10h16V10M3 10l2-6h14l2 6ZM10 20v-5h4v5",
  web: "M4 5h16v11H4ZM9 20h6M12 16v4",
  precios: "M4 17l5-5 4 3 7-8M15 7h5v5",
  salir: "M14 4H5v16h9M10 12h11M17 8l4 4-4 4"
};

export default function Icono({ nombre, medida = 24, grosor = 2 }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={medida}
      height={medida}
      fill="none"
      stroke="currentColor"
      strokeWidth={grosor}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}
