const BOTON = "https://cdn.cafecito.app/imgs/buttons/button_5";

// Botón de Cafecito, en Más y en el menú del costado. `children`: lo que se ve en lugar de la imagen, si no entra.
export default function Cafecito({ className, children }) {
  return (
    <a href="https://cafecito.app/tinchorp" rel="noopener" target="_blank" className={className}>
      <img
        loading="lazy"
        srcSet={`${BOTON}.png 1x, ${BOTON}_2x.png 2x, ${BOTON}_3.75x.png 3.75x`}
        src={`${BOTON}.png`}
        alt="Invitame un café en cafecito.app"
      />
      {children}
    </a>
  );
}
