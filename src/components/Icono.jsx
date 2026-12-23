const TRAZOS = {
  buscar: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM21 21l-5-5",
  tilde: "M5 13l4 4L19 7",
  menos: "M6 12h12",
  mas: "M12 6v12M6 12h12",
  cruz: "M7 7l10 10M17 7 7 17",
  lapiz: "M4 20l1-5L16 4l4 4L9 19ZM13 7l4 4"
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
