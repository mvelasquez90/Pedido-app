# Pedido App

App de compras del hogar, pensada para el celular: se eligen productos, se guarda la lista del mes y se comparte por WhatsApp o PDF. React 19 + Vite 8 (JavaScript, sin TypeScript), Firebase Firestore, deploy en Vercel.

## Reglas de seguridad

- **Firestore puede ser el de producción.** `.env.local` puede apuntar a la base real: no crear, editar ni borrar documentos para probar sin autorización del usuario.
- **No ejecutar `upload.js`.** Escribe en la base real y cada ejecución duplica los productos de `productos.json`.
- **No mostrar ni commitear credenciales.** No imprimir el contenido de `.env.local`. Las variables nuevas van sin valor en `.env.example`.
- **Pedir autorización** antes de hacer commit, push o instalar dependencias. No usar `git reset`, `git clean` ni otros comandos destructivos.
- **Ejecutar Git siempre desde la raíz.** Existe un segundo repositorio en `src/.git`: desde `src/`, los commits van al repositorio equivocado.
- Un push a `main` puede publicar en producción. Trabajar en una rama.

## Comandos

```
npm run dev       # desarrollo local; no ejecuta /api
npm run build     # build de producción en dist/
npm run preview   # sirve el build
npm run lint      # ESLint; ya tiene errores previos: no agregar nuevos
```

No hay tests automáticos. Para validar un cambio: build, lint sin errores nuevos y revisión en el navegador.

## Arquitectura

Una sola pantalla, sin router, detrás del inicio de sesión con Google. El estado vive en `src/App.jsx` y baja por props.

| Archivo | Responsabilidad |
|---|---|
| `src/App.jsx` | Estado, suscripciones, autoselección, guardar, historial, WhatsApp, PDF, tema y modo administrador |
| `src/components/Acceso.jsx` | Inicio de sesión con Google; muestra la app solo con sesión iniciada |
| `src/components/CategoryView.jsx` | Productos de una categoría, con búsqueda |
| `src/components/ProductItem.jsx` | Fila de producto; en modo administrador, editar y borrar |
| `src/components/Otros.jsx` | Productos escritos a mano; en modo administrador, borrar todo el historial |
| `src/components/Estadisticas.jsx`, `GraficoEstadisticas.jsx` | Más y menos comprados; gráficos con Recharts |
| `src/components/SearchBar.jsx` | Campo de búsqueda |
| `src/services/firebase.js` | Inicializa Firebase y exporta `db` y `auth`; si falta una variable, muestra cuál y corta |
| `src/services/db.js` | Accesos a Firestore; la app solo usa `guardarProducto` |
| `src/utils/fecha.js` | Mes y año de la lista |
| `src/utils/items.js` | Normaliza, ordena y formatea los ítems de las listas |
| `src/utils/pdf.js` | Escribe los PDF, con salto de página |
| `src/utils/similares.js` | Detecta productos iguales o parecidos |
| `src/utils/search.js` | Filtro por nombre |

### Datos en Firestore

- `productos`: `{ nombre, categoria }`, con `categoria` = `alimentos`, `limpieza` u `otros`. La carga inicial incluye `activo`, que la app no usa.
- `listas`: `{ mes, anio, fecha, items: [{ producto, cantidad, comentario }] }`. `mes` va de 1 a 12. Los ítems de "Otros" también pueden tener `categoria`.

`productos` y `listas` se leen en tiempo real con `onSnapshot`.

En `localStorage` se guardan `darkMode` y `autoSel`.

### Estado principal

- `datos`: selección del catálogo, indexada por ID de producto: `{ producto, checked, cantidad, comentario }`.
- `otros`: array de productos escritos a mano: `{ nombre, cantidad, comentario, categoria }`.

## Reglas de negocio

- **Período:** la lista es del mes actual; en los últimos 3 días del mes, del siguiente. Usar `obtenerPeriodoLista()`.
- **Autoselección:** marca los productos comprados en 2 o más meses consecutivos, si todavía no hay nada seleccionado.
- **Orden:** alfabético en español dentro de cada categoría, en pantalla, WhatsApp y PDF.
- **`nombre` y `producto`:** el catálogo y "Otros" usan `nombre`; los ítems de una lista usan `producto`. Hay listas viejas guardadas con `nombre`, así que todo ítem leído o guardado pasa por `normalizarItem()`.
- **Repetidos:** `buscarIgual()` ignora mayúsculas y tildes; `buscarSimilar()` tolera plurales y errores de tipeo. "Pan" y "Pan rallado" son distintos. Lo escrito en "Otros" no cambia la selección hasta tocar "Usar ese" o "Guardar productos".
- La autoselección solo borra la selección al apagarla.
- Las listas se relacionan con el catálogo por nombre, no por ID: renombrar un producto lo separa de su historial.

## Convenciones

- Interfaz, nombres de funciones y comentarios en español (rioplatense en la interfaz).
- Componentes funcionales con hooks y estilos en línea. Los colores del tema salen de `theme`, en `App.jsx`. `src/index.css` tiene los estilos globales; `src/App.css` no se importa.
- Avisos con `react-hot-toast`.
- La lógica nueva sin interfaz va en `src/utils/`, para no agrandar `App.jsx`.
- Cambios chicos y puntuales: no reformatear `App.jsx` al corregir otra cosa.

## Acceso

- `main.jsx` envuelve `App` con `Acceso`, que le pasa el `usuario` de Firebase Authentication.
- Quién puede leer o escribir lo deciden las reglas de Firestore, que se editan en la consola de Firebase y no están en el repo. Los correos autorizados van solo ahí: no escribirlos en el código.
- Si las reglas rechazan la cuenta (`permission-denied`), la app muestra "Cuenta sin acceso".
- Publicar una versión compatible **antes** de endurecer las reglas: si no, la app en producción deja de cargar datos.
- Cada dominio desde el que se ingresa, incluidos los de Preview, tiene que estar en Authentication > Dominios autorizados.
- Hoy todos los usuarios autorizados comparten los mismos datos. Antes de abrir la app a otras personas hay que separarlos por hogar.

## Entorno y Vercel

Las seis variables `VITE_FIREBASE_*` de `.env.example` van en `.env.local` y en Vercel (Production y Preview). Vite las incorpora al compilar: cambiarlas exige un nuevo deploy y sus valores quedan visibles en el navegador. No usar el prefijo `VITE_` para secretos.

`api/search.js` es una función de Vercel que lee `carrefour_full.json` desde la raíz. Para probarla hace falta `vercel dev` o un deploy de Preview.

## Sin integrar

- **Precios de Carrefour:** la app no llama a `/api/search`. `src/data/prices.json` es una copia sin uso de `carrefour_full.json`.
- **PWA:** `vite-plugin-pwa` está instalado, pero no configurado en `vite.config.js`.

## Problemas conocidos

- El modo administrador usa un código visible en el navegador: es comodidad, no seguridad.
