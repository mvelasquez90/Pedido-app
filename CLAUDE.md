# Pedido App

App de compras del hogar, pensada para el celular: se eligen productos, se guarda la lista del mes y se comparte por WhatsApp o PDF. React 19 + Vite 8 (JavaScript, sin TypeScript), Firebase Firestore, deploy en Vercel.

## Reglas de seguridad

- **Firestore puede ser el de producción.** `.env.local` puede apuntar a la base real: no crear, editar ni borrar documentos para probar sin autorización del usuario.
- **No mostrar ni commitear credenciales.** No imprimir el contenido de `.env.local`. Las variables nuevas van sin valor en `.env.example`.
- **Pedir autorización** antes de hacer commit, push o instalar dependencias. No usar `git reset`, `git clean` ni otros comandos destructivos.
- Un push a `main` puede publicar en producción. Trabajar en una rama.

## Comandos

```
npm run dev       # desarrollo local; de /api atiende precios-web y promos-bancarias (vite.config.js)
npm run build     # build de producción en dist/
npm run preview   # sirve el build
npm run lint      # ESLint; ya tiene errores previos: no agregar nuevos
```

La app no tiene tests automáticos; solo los tiene `scripts/precios`. Para validar un cambio: build, lint sin errores nuevos y revisión en el navegador.

## Arquitectura

Una sola pantalla, sin router, detrás del inicio de sesión con Google. El estado vive en `src/App.jsx` y baja por props.

| Archivo | Responsabilidad |
|---|---|
| `src/App.jsx` | Estado, suscripciones, autoselección, guardar, historial, WhatsApp, PDF, tema y modo administrador |
| `src/components/Acceso.jsx` | Inicio de sesión con Google; muestra la app solo con sesión iniciada |
| `src/components/ElegirHogar.jsx` | Antes de mostrar la app, averigua qué hogar usa la cuenta; la primera vez muestra la bienvenida. El administrador copia ahí sus datos |
| `src/components/Bienvenida.jsx`, `src/utils/bienvenida.js` | La primera vez: para qué sirve la app, crear el hogar, sumar a alguien, bancos, sucursales y programas, modo y mensajes de ayuda. Lo del hogar se pide solo a quien lo está creando; quien ya usaba la app o se suma a un hogar ve una vez el mensaje y elige qué tarjetas tiene. Para verla con una cuenta que ya tiene hogar: `?nuevo` en un enlace de prueba (`ENSAYO`), que no guarda nada (`?nuevo=sumado`: como quien se suma con un código); en producción no existe |
| `src/utils/tenencias.js` | Qué tarjetas y programas tiene cada persona del hogar, y cómo se nombra a quién los tiene |
| `src/utils/programas.js`, `src/components/SiTuvieras.jsx` | Cuánto se ahorraría con un programa de socios que nadie del hogar tiene |
| `src/components/Personas.jsx`, `src/utils/personas.js` | Solo para el administrador de la app: invitar cuentas de Gmail, ver juntas a las que comparten un hogar y quitar el acceso |
| `src/components/AcercaDe.jsx` | Quién hizo la app y cómo avisar un problema, desde Más |
| `src/components/MiHogar.jsx`, `SumarPersona.jsx` | Solo para quien creó el hogar: sumar a alguien con un código (también en la bienvenida), ver quiénes lo comparten y quitarlos |
| `src/components/NombrePersona.jsx`, `src/hooks/usePersonas.js`, `src/services/personas.js` | Nombres de quienes comparten el hogar |
| `src/components/Cambios.jsx`, `src/services/cambios.js`, `src/utils/cambios.js` | Quién agregó, editó o borró productos y listas |
| `src/components/UnirseConCodigo.jsx` | En "Cuenta sin acceso", sumarse a un hogar con un código |
| `src/services/mudanza.js` | Copia los datos de siempre al hogar del administrador y los compara; no borra nada |
| `src/services/invitaciones.js` | Códigos para sumarse a un hogar |
| `src/components/CamposOpciones.jsx` | Campos que comparten Opciones y Bienvenida |
| `src/services/rutas.js` | `coleccion()` y `documento()`: rutas de Firestore del hogar en uso |
| `src/services/hogares.js` | Busca y crea el hogar de una cuenta |
| `src/data/productos-comunes.json` | Productos con los que empieza un hogar nuevo, sin marcas |
| `src/components/Lista.jsx` | Lista única: catálogo y productos escritos a mano, con buscador y filtros |
| `src/components/FilaProducto.jsx` | Fila de producto: marcar, cantidad y comentario; en modo administrador, editar y borrar |
| `src/components/AgregarProducto.jsx` | Ventana para agregar un producto, al catálogo o solo a esta lista |
| `src/components/BorrarHistorial.jsx` | En modo administrador, borra todas las listas, desde Estadísticas |
| `src/components/BarraInferior.jsx` | Secciones (Lista, Buscar, Comparar, Historial y Más) y acciones de la lista |
| `src/components/Mas.jsx` | Entrada a Marcas, Estadísticas y Opciones; autoselección, modo oscuro, administrador, sesión y el botón de Cafecito |
| `src/components/Historial.jsx` | Listas guardadas: usar, enviar, PDF y borrar |
| `src/components/Hoja.jsx`, `Fila.jsx` | Ventana que sube desde abajo y renglón de menú |
| `src/components/Ancho.module.css` | Cómo se acomoda cada pantalla en PC, tablet y celular acostado |
| `src/components/Cafecito.jsx` | Botón de Cafecito, en Más y en el menú del costado |
| `src/components/Icono.jsx` | Íconos de las pantallas nuevas |
| `src/components/Estadisticas.jsx`, `GraficoEstadisticas.jsx` | Más y menos comprados; gráficos con Recharts |
| `src/components/Marcas.jsx` | Marcas, tamaños y variedades aceptados por producto |
| `src/components/Opciones.jsx` | Ciudad, código postal, supermercados, sucursales y aviso de ahorro |
| `src/components/Comparador.jsx` | Reparte una lista entre supermercados según el precio |
| `src/components/BuscarPrecio.jsx` | Sección Buscar: dónde está más barato un producto suelto, también con las promociones bancarias |
| `src/components/Carrito.jsx` | Dentro de Buscar: carrito presencial, con dónde conviene ir, y carrito web |
| `src/components/ComprarEnLocal.jsx`, `src/utils/presencial.js` | Dentro de Comparar, con compra presencial: pregunta si ir a un supermercado o repartir, y arma el carrito desde la lista |
| `src/components/Plan.jsx`, `ElegirCompra.jsx`, `Espera.jsx` | Una forma de comprar todo; compra web o presencial; círculo de avance |
| `src/components/ElegirModo.jsx` | Modo fácil o completo: en la bienvenida y en Más |
| `src/components/Variacion.jsx` | Desde Historial: cuánto cambió el precio de lo que se compra |
| `src/components/Paseo.jsx`, `src/data/guia.js`, `src/hooks/useGuia.js` | Paseo que explica cada pantalla, sus textos y qué vio cada persona |
| `src/components/Guia.jsx` | "Cómo se usa la app", desde Más: repetir el paseo de una pantalla o leerlo |
| `src/hooks/useCarritos.js` | Los dos carritos de cada persona, en `localStorage` |
| `src/hooks/usePreciosWeb.js` | Consulta los precios web para Buscar y los carritos |
| `src/services/usuario.js` | Modo de cada persona |
| `src/services/registro.js` | Guarda y lee los precios de cada mes; lee lo pagado según los correos |
| `src/utils/carrito.js` | Cotiza un carrito, lo reparte entre supermercados y arma la lista del historial |
| `src/utils/variacion.js` | Qué precios se siguen y cuánto cambiaron |
| `src/utils/estadisticas.js` | Cuántas veces se compró cada producto, sin repetir la misma compra |
| `src/components/EstadoPrecios.jsx` | Renglón verde, amarillo o rojo con la última actualización, en Buscar y Comparar |
| `src/hooks/usePromos.js` | Trae las promociones bancarias de cada supermercado |
| `src/hooks/usePlus.js`, `src/utils/plus.js` | Precios PLUS de La Anónima, en Buscar y Comparar; `EstadoPlus.jsx` avisa si faltan o son de otro día |
| `src/components/PromosBancarias.jsx` | Promociones bancarias del día elegido, dentro del comparador |
| `src/components/Contador.jsx` | Cantidad con "−" y "+", en el comparador |
| `src/components/SearchBar.jsx` | Campo de búsqueda |
| `src/services/firebase.js` | Inicializa Firebase y exporta `db` y `auth`; si falta una variable, muestra cuál y corta |
| `src/services/db.js` | Accesos a Firestore; guarda, edita y borra productos y listas, y anota quién lo hizo |
| `src/services/hogar.js` | Propuesta de marcas, historial de compras, opciones y catálogo de supermercados |
| `src/utils/actualizacion.js` | Decide si los precios oficiales están al día, pendientes o atrasados |
| `src/utils/fecha.js` | Mes y año de la lista; días desde una fecha |
| `src/utils/items.js` | Normaliza, ordena y formatea los ítems de las listas |
| `src/utils/lista.js` | Categorías; arma los grupos que muestra la lista |
| `src/utils/marcas.js` | Propone marcas, vincula compras anteriores y busca opciones |
| `src/utils/comparador.js` | Variedades, ofertas, precio por medida y reparto entre supermercados |
| `src/utils/buscador.js` | Busca en los precios oficiales y ordena por kilo, litro o metro |
| `src/utils/formato.js` | Escribe precios, fechas y sucursales |
| `src/utils/medidas.js` | Medida para comparar rollos y bolsas |
| `src/utils/equivalentes.js` | Busca lo mismo que se compra, de otra marca o tamaño |
| `src/services/web.js` | Consulta y guarda los precios web, por 30 minutos, y las promociones bancarias, por turno |
| `src/utils/web.js` | Pedidos de precios web y enlace que arma el carrito |
| `src/utils/favorito.js` | Código del favorito que carga el carrito de Jumbo |
| `src/utils/bancos.js` | Bancos, tarjetas y billeteras; elige qué promociones se pueden usar y estima el precio con ellas |
| `src/utils/packs.js` | Unidades que trae un pack de bebidas, para Buscar |
| `src/utils/opciones.js` | Valores iniciales y validación de las opciones |
| `src/utils/tipos.js` | Fiambres y quesos que se comparan por tipo y no por marca |
| `src/utils/pdf.js` | Escribe los PDF, con salto de página |
| `src/utils/similares.js` | Detecta productos iguales o parecidos |
| `src/utils/search.js` | Filtro por nombre |

### Datos en Firestore

- `productos`: `{ nombre, categoria }`, con `categoria` = `alimentos`, `limpieza` u `otros`, y opcionalmente `marcas`: `[{ variedad, soloOferta, valeIr, opciones: [{ nombre, ean?, medida? }] }]`. Con `marcas: []`, sirve cualquiera. `agregadoPor` y `editadoPor` (el último, también si cambió marcas): correos; los de antes del 26/12/2026 no los tienen. La carga inicial (`productos.json`) incluye `activo`, que la app no usa.
- `listas`: `{ mes, anio, fecha, items: [{ producto, cantidad, comentario }] }`. `mes` va de 1 a 12. Un ítem puede tener `variedades: [{ variedad, cantidad }]`, que vale mientras sume su `cantidad`. Los ítems de "Otros" también pueden tener `categoria`. `por`: correo de quien la hizo; `editadaPor`: el último que cambió cantidades. Las anteriores al 26/12/2026 no tenían `por`: quien creó el hogar lo completa desde Historial (`DatosLista.jsx`), con `compra`: `web` o `presencial`, que es solo una etiqueta y se pregunta al guardar la lista del mes. No usar `modo` para eso: `modo` es de los carritos y los saca de Comparar.

- `hogar/datos`: `{ generado, propuesta, compras }`, un solo documento con las marcas propuestas y las compras de los últimos 24 meses.
- `listas` guardadas desde un carrito: además `modo` (`presencial` o `web`), `total` y `supermercados`; sus ítems, `ean`, `cadena` y `precio` (de toda la cantidad). Suman a las estadísticas, pero no se muestran en Comparar.
- `hogar/usuario-{correo}`: `{ modo, bienvenida }`. `modo`: `facil` o `completo`; sin el documento, se le pregunta. `bienvenida: true`: ya la vio.
- `hogar/personas`: `{ nombres: { [correo]: nombre }, porCodigo }`. Los pone solo quien creó el hogar, al crearlo, al invitar o en Mi hogar; es una regla de la pantalla, no de Firestore. `porCodigo` guarda el nombre hasta que la persona entra con el código.
- `hogar/cambios-AAAA-MM`: `{ cambios: [{ fecha, por, accion, ... }] }`. Todo lo que agregue, edite o borre productos, marcas o listas guardadas lo anota con `anotacion()`, en el mismo paso. `por` es el correo.
- `hogar/precios-AAAA-MM`: `{ fecha, precios }`, con `precios` en JSON: `{ [ean]: [nombre, { [cadena]: precio de lista }] }`.
- `hogar/pagados-AAAA-MM`: `{ precios, compras }`, en JSON, sacados de los correos de los supermercados. `precios`, como el anterior, pero lo que se pagó, con ofertas. `compras`: `[[día, [productos]]]`. La app solo los lee; se cargan a pedido, y un hogar puede no tenerlos.
- `hogar/plus`: `{ fecha, capturado, conPlus, conCodigo, productos, porCantidad }`, un solo documento que se reemplaza cada día. `productos` es un JSON en texto: `{ [ean]: [precio PLUS, cantidad mínima, precio sin PLUS] }`. `porCantidad`, opcional, es igual con las ofertas 3x2 y 6x5: `[precio de cada una, cuántas llevar, precio de lista]`.
- `hogar/opciones`: `{ ciudad, codigoPostal, medios, jubilado, ahorroMinimo, minimoPedido, ahorroExtra, diferenciaExcepcion, minimoProductos, supermercados: { [cadena]: { uso, sucursales, armado, conEnvio, envio, socio } } }`, con `uso` = `siempre`, `siConviene` o `no`. `sucursales` vacío: se comparan todas. `armado`: costo de preparar el pedido; solo en los de `CON_ARMADO` (hoy, MasOnline: $1.500 si no se cambió), en los demás vale 0. `conEnvio` y `envio`: en Carrefour, MasOnline y Jumbo (`CON_ENVIO`), lo que cobran hasta el domicilio, que completa cada hogar; si falta el monto se puede guardar igual, con aviso (`faltaEnvio()`); se suma igual que el armado, solo en compras web y en Comparar (`gastosWeb()`). `socio`: si se tiene Mi Carrefour, PLUS en La Anónima o MasClub en MasOnline. `medios`: ID de `src/utils/bancos.js`. `cuentaPatagonia`: tipo de cuenta, o vacío si no se sabe. `jubilado`: suma las promociones para jubilados y Anses. `tenencias`: `{ [correo]: { medios, cuentaPatagonia, jubilado, socios, supuesta } }`, lo de cada persona; si está, `medios`, `jubilado` y `socio` son la suma de todos (`sumarTenencias()`) y no se editan aparte. `supuesta: true`: lo marcado antes de que existiera, atribuido a quien creó el hogar hasta que lo revise.

**Hogares** (en uso desde el 26/12/2026; lo que está en la raíz, salvo `hogar/plus`, quedó como respaldo y las reglas no dejan usarlo): cada hogar tiene lo mismo de arriba en `hogares/{id}/productos`, `listas` y `hogar/{datos,opciones}`. `hogares/{id}`: `{ nombre, creado, creador, sembrado }`. `accesos/{correo}`: `{ hogar, admin }`, con `hogar: null` si la cuenta está invitada y todavía no creó el suyo. `admin: true` es el administrador de toda la app: solo se pone a mano en la consola de Firebase; invita y quita accesos, pero no ve los datos de otros hogares. Mudanza: con la app nueva publicada, se crea a mano `accesos/{correo del administrador}` con `hogar: null` y `admin: true`; al entrar, la app copia los datos a su hogar. Después suma a los demás desde "Invitar personas". `invitaciones/{codigo}`: `{ hogar, nombre, creador, vence }`, código de un solo uso, de 24 horas, que genera solo el creador; se borra al usarlo. Suma a alguien a ese hogar: por ahora solo el administrador puede invitar a armar uno nuevo. `hogar/plus` es de todos y no se muda. Sin documento en `accesos`, la app usa las rutas de siempre; si no se puede preguntar por falta de conexión, da error y no abre ninguna. Usar siempre `coleccion()` y `documento()`, nunca `collection(db, ...)` directo. Los datos de este hogar no se copian a otro: `precios/hogar.json` solo se lee en las rutas de siempre o con `admin`.

`productos`, `listas` y `hogar/opciones` se leen en tiempo real con `onSnapshot`; `hogar/datos`, una vez al abrir.

En `localStorage` se guardan `darkMode`, `autoSel` y `guia|{correo}`.

### Estado principal

- `datos`: selección del catálogo, indexada por ID de producto: `{ producto, checked, cantidad, comentario }`.
- `otros`: array de productos escritos a mano: `{ nombre, cantidad, comentario, categoria }`.

## Reglas de negocio

- **Período:** la lista es del mes actual; en los últimos 3 días del mes, del siguiente. Usar `obtenerPeriodoLista()`.
- **Autoselección:** marca los productos comprados en 2 o más meses consecutivos, si todavía no hay nada seleccionado.
- **Orden:** alfabético en español dentro de cada categoría, en pantalla, WhatsApp y PDF.
- **`nombre` y `producto`:** el catálogo y "Otros" usan `nombre`; los ítems de una lista usan `producto`. Hay listas viejas guardadas con `nombre`, así que todo ítem leído o guardado pasa por `normalizarItem()`.
- **Repetidos:** `buscarIgual()` ignora mayúsculas y tildes; `buscarSimilar()` tolera plurales y errores de tipeo. "Pan" y "Pan rallado" son distintos. Al agregar uno que ya existe solo se puede tocar "Usar ese"; si es parecido, se avisa.
- **Marcas:** entre las opciones de una variedad se busca la más barata por kilo, litro o metro. Las variedades no se reemplazan entre sí. La propuesta se guarda recién al tocar "Guardar".
- **Vínculo:** un producto nuevo que se guarda en el catálogo queda con las marcas de sus compras anteriores, salvo que se toque "No vincular".
- **Fiambres y quesos:** jamón, salame, queso en fetas, muzzarella, provolone y port salut se comparan por kilo entre todas las marcas, salvo que el producto tenga marcas guardadas. Lo que se vende por peso se calcula por porción (200 g; muzzarella, 500 g).
- **Reparto:** no se va a un supermercado por menos de `minimoPedido`, salvo por un producto con `valeIr` que ahí esté en oferta o cueste `diferenciaExcepcion` % menos. Los de "Solo si conviene" se suman si ahorran `ahorroExtra`. El `armado` y el envío de cada supermercado cuentan como gasto de ir, pero no suman para llegar al mínimo. Lo que queda afuera siempre se muestra, y se puede incluir igual.
- **Mínimo de cada web:** `MINIMO_WEB` (`src/utils/opciones.js`) es lo que exige cada supermercado para aceptar un pedido, informado por el usuario el 24/12/2026. Es distinto de `minimoPedido`, que elige cada hogar. Solo se informa, en Comparar y en Buscar: no cambia el reparto.
- **Edición en el comparador:** cantidad, opción, supermercado y productos sacados valen solo para esa comparación; no cambian las marcas ni la lista guardada, salvo las cantidades al tocar "Guardar cantidades en la lista". Lo elegido a mano se respeta aunque no llegue al mínimo, con aviso. "Si compraras todo en un solo supermercado" es informativo: no influye en el reparto.
- **Precios web:** en Carrefour, MasOnline y Jumbo el precio de la web reemplaza al oficial, porque trae ofertas que SEPA no informa y que dependen de la cantidad. Lo que la web no tiene disponible no se asigna a ese supermercado: se busca otra opción u otro supermercado, y si no hay, se muestra en "No disponibles en la web". Si la web falla, o de 5 o más productos no tiene ninguno, vale el oficial. Lo que uno de esos tres no informa a SEPA, pero su web tiene con el mismo código de barras, también se compara, con el precio de la web (`soloWeb`), salvo que esté a menos de la mitad o a más del doble de los demás. "Armar carrito" solo abre un enlace: la app no pide ni guarda cuentas de los supermercados. Jumbo no acepta ese enlace: el pedido va en la dirección (`#pedido=canal/vendedor/sku:cantidad,...`) y lo carga un favorito que cada persona crea en su navegador; si cambia `favorito.js`, hay que volver a crearlo. En La Anónima, que no permite nada de eso, y también en Jumbo, se abre la búsqueda de cada producto, por código de barras, y se va tildando. En Jumbo esa lista es lo principal y el favorito queda plegado, como opcional: un carrito armado desde la app o un servidor no se puede pasar al navegador de quien compra.
- **Buscador de precios:** busca en todos los productos oficiales, aunque no estén en la lista, y solo en los supermercados que se usan. Compara la cantidad elegida en cada producto (de 1 a 99; no se guarda), con las ofertas por cantidad y el tope de la promoción sobre ese total (`estimarPrecio()`): puede cambiar dónde conviene. "¿Cuántas unidades llevás?", siempre a la vista, fija la cantidad inicial de toda la búsqueda y con ella se ordena; vuelve a 1 al borrar el texto, y cambiar la de un producto no cambia el orden. El contador de cada producto se muestra solo al elegir uno de sus supermercados. En bebidas, un pack cuenta por lo que trae (`paraUnidades()`): 6 unidades son 1 pack de 6; en lo demás no, porque el número suele ser el contenido de un paquete. Cada producto resalta en verde el supermercado que conviene el día elegido, con la promoción que se descuenta al pagar, o el único que lo tiene. El cartel "★ El más barato de esta búsqueda" va en uno solo, por kilo, litro o metro y con la promoción (`elegirMejor()`), entre los que se muestran; si no es el primero, también se nombra arriba. Al elegir un supermercado aparece un botón flotante: en Carrefour y MasOnline agrega esa cantidad al carrito de su web; en los demás abre ahí el producto. No cambia la lista ni el reparto. Consulta la web de a 8 productos, para no hacer pedidos de más. Lo que ningún supermercado informa a SEPA no aparece, aunque lo vendan. Con las sucursales marcadas en Opciones, lo que está solo en otra no se muestra. Busca también por el nombre completo de las webs (`public/datos/nombres-web.json`), unido por código de barras: los oficiales suelen venir abreviados. Muestra el de MasOnline o, si no hay, el de Carrefour o Jumbo; las palabras que solo usan las otras webs ("Criadores") sirven para encontrarlo. Solo en Buscar: marcas, tipos y reparto usan el oficial.
- **Paseo:** explica todas las pantallas, menos Invitar personas, Quién hizo cambios y Modo de uso. Se abre solo la primera vez, en etapas, porque hay partes que aparecen al elegir o buscar; las que ya están a la vista van juntas. Una pantalla nueva suma las suyas en `guia.js`. Busca lo que resalta por `data-guia`: si se saca o cambia una parte de la pantalla, actualizar `guia.js`. "Ver después" lo vuelve a ofrecer al entrar de nuevo; "No mostrar más" lo apaga en todas; se vuelve a activar en Más > Opciones ("Mensajes de ayuda") o en "Cómo se usa la app". Lo visto se guarda en `localStorage`, por persona y por celular. En Opciones, además, cada opción nueva lleva su "?" (`ConAyuda`).
- **Modos:** los elige cada persona. En `facil` hay solo Buscar (siempre presencial), Historial de carritos presenciales, precios y Más; no se avisa lo que está más barato por la web. No cambia los datos del hogar.
- **Carritos:** Buscar pregunta primero si la compra es web o presencial; una vez elegida se muestra solo esa, con "Cambiar". Son dos carritos independientes y se pueden usar a la vez, con un total de los dos. El presencial recomienda el supermercado con el total más bajo, con promos y programas, y primero los que tienen todos los productos (`armarPlanes()`). Repartir en 2 o 3 se muestra solo si mejora, con al menos `minimoProductos` en cada uno, salvo un producto con `valeIr` en Marcas o marcado en el carrito. En los dos, cada producto queda en el supermercado donde se agregó (`cadena`), y en el carrito presencial se puede cambiar; "Como lo armaste" (`armarElegido()`) es el plan inicial. El primero que se agrega al presencial define dónde se está comprando (`lugar`, "Compro en"): las búsquedas muestran primero lo de ese supermercado y después el resto (`ordenarPara()`). Vuelve a empezar al guardar.
- **Otro supermercado más barato:** en el carrito presencial, aunque quede elegido "Como lo armaste", se avisa arriba si comprar todo en un solo lugar sale menos (`mejorLugar`), con un botón para pasarse.
- **Cómo pagar:** al guardar un carrito quedan `pagos` (`[{ cadena, total, con, ahorro, despues, porCuenta }]`) y `fechaPromos`; con eso WhatsApp y el PDF dicen cuánto se paga y con qué. Los guardados antes no los tienen.
- **De la lista al carrito:** al guardar la lista del mes con compra web se abre Comparar; con presencial, también, pero pregunta dónde comprar (uno, 2 o 3 lugares) y arma el carrito presencial (`armarPresencial()`). En cada supermercado se elige lo que más conviene entre las marcas aceptadas (`cotizarLista()`); como puede ser otro tamaño, los planes se comparan con `factor` y `comparable`, pero se muestra lo que se paga. Avisa si por la web sale menos solo si ahí está todo. El carrito guarda de qué `lista` salió, el `nombre` de cada producto en ella, los `kilos` de lo que va por peso y los `sueltos`, sin precio. Al guardarlo queda `deLista`: no suma a las estadísticas mientras exista esa lista. Desde Historial, cualquier lista del mes se puede usar de las dos formas.
- **Pasar a compra web:** también desde Historial, con "Usar en compra web". Antes de guardar, el carrito presencial se puede pasar entero al web, con el total estimado a la vista y "Deshacer". Cada producto sigue en el mismo supermercado o, si su web no lo tiene, en el más barato; lo que no está en ninguna queda en el presencial. No aparece en modo fácil.
- **Total del carrito web:** se muestran dos montos. "Total carrito web" es lo que muestra la web más el armado o envío, sin descuentos bancarios; "Vas a pagar", lo que queda al final con la promoción, también si es un reintegro (`despues`). No siempre se sabe si se descuenta al pagar o lo devuelven: se aclaran los dos casos. En el historial se guarda el segundo.
- **Cambio de precios:** se sigue, por código de barras, lo comprado antes, lo que tiene marca guardada y lo de los carritos. Se guarda solo, una vez por día y por celular; queda el último precio de lista oficial de cada mes. Se comparan los mismos supermercados en los dos meses, y un cambio de más del triple no se cuenta.
- **Lo que pagaste:** en la misma pantalla, solo si hay `pagados-`. No se cruza con el precio de lista: lo pagado ya tiene descuentos y parecería un aumento. El total compara lo comprado en los primeros 3 meses del período con lo de los últimos 3; cada producto, su primera con su última compra en el mismo supermercado (`variacionPagada()`).
- **Estadísticas:** cada lista guardada suma una vez, y cada día de compra de los correos también. No se cuenta de nuevo lo que ya estaba en una lista guardada ese día o hasta 7 días antes, ni lo que no está en el catálogo (`contarCompras()`).
- **ChangoMás y MasOnline:** son el mismo supermercado (`masonline`). En todo lo presencial y en el modo fácil se nombra ChangoMás (`EN_LOCAL`); en la web y en Comparar, MasOnline (`SUPERMERCADOS`).
- **Compra presencial:** se elige en Buscar, no se guarda. Usa el precio de la web sin las ofertas que son solo online (`aplicarLocal()`), por pedido del usuario, y solo las promociones con `presencial` (`promosEn()`). Carrefour las nombra "Exclusivo online" y Jumbo "Ecommerce" (`EXCLUSIVA`, en `api/precios-web.js`); MasOnline no lo aclara, y se avisa en pantalla. El precio común de las tres webs es el mismo que el oficial (visto el 26/12/2026). Vale el oficial si el producto no está en la web o si informa una oferta mejor. Lo que un supermercado no informa a SEPA no se cuenta como disponible en el local; sin marcarla, no se cuentan las que son solo del local. Un cartel dice si sale menos presencial o por la web (`compararLugares()`): del lado de la web cuentan solo Carrefour, MasOnline y Jumbo, sin sumar el armado, que se aclara al lado solo si ese supermercado lo cobra (hoy, MasOnline). MasOnline y Jumbo no informan a SEPA ninguna oferta de sus sucursales: si el producto no está en su web, se aclara en pantalla.
- **Por peso en la web:** Carrefour, MasOnline y Jumbo venden por pieza (`pieza`, en kilos: vacío de a 1,3 kg). MasOnline y Carrefour usan el mismo código que en los oficiales; el de Jumbo se calcula (`codigoWeb()`). Solo en Buscar, la cantidad va de a una pieza y se muestra lo que salen y el kilo. Si la web no lo tiene, vale el oficial, de a 1 kilo. También en La Anónima y la Coope: no se sabe de a cuánto fraccionan. Las promociones que excluyen carnicería o verdulería no se estiman en nada de lo que se vende por peso, salvo fiambres y quesos.
- **Precio con promoción:** solo en Buscar. Si sirven varios bancos o billeteras se muestran todos, cada uno con su precio y su tope (`otras`); el precio principal es el del más barato. Si el producto está en oferta, se nombra con qué no hay descuento por eso (`sinSumarse()`). El precio principal ya la incluye y debajo se aclara de dónde sale: precio sin promo menos el descuento. Es estimado: no se sabe qué productos excluye cada promoción, y el tope vale para toda la compra. Un banco puede tener varios porcentajes según la tarjeta o el plan: se muestra el rango y se decide con el menor. No se estima si es para una primera compra o algunas categorías, ni si el producto está en oferta y la promoción no se suma. La Coope no informa el porcentaje y La Anónima no se puede consultar. También se estima sobre las ofertas por cantidad (`estimarPorCantidad()`): 3x2 más el 20 % del banco, por ejemplo.
- **Programas de socios:** Carrefour informa qué descuentos son de Mi Carrefour: se restan solo si `socio` está marcado. Los de Jumbo Prime figuran en la misma consulta que sus ofertas generales, pero no se usan: falta confirmarlos en un carrito con Prime. Los precios de socio por producto de MasClub y la Coope no se pueden consultar de forma confiable: no se tienen en cuenta, y el carrito puede dar menos que la app.
- **PLUS de La Anónima:** con `socio` marcado. En Comparar es una oferta más, que vence el mismo día. Se lee de la web de una sola sucursal (`anonima-1-021`), pero se aplica en todas, porque el programa no distingue sucursales (informado por el usuario el 28/12/2026; falta comprobarlo con precios). Se une por código de barras, nunca por nombre. Para elegir el más barato cuenta solo si se capturó hoy y vale llevando uno; si no, dice "PLUS sin verificar", hasta 3 días. El precio oficial siempre se muestra. Si un producto todavía no tiene código, su precio de La Anónima dice "Puede tener PLUS" (`faltaPlus()`). Lo captura y sube un programa aparte, en la PC del usuario (`plus-anonima`, fuera del repo): faltan códigos de barras y se van sumando.
- **3x2 y 6x5 de La Anónima:** no figuran en los precios oficiales. Vienen en `porCantidad` de `hogar/plus` y valen para todos, sin `socio`, en todas las sucursales (informado por el usuario el 28/12/2026) y solo el día que se capturaron (`catalogoConOfertas()`).
- **Precio común de La Anónima:** el que se captura cada mañana (tercer dato de `productos` y `porCantidad`) reemplaza al oficial en `anonima-1-021`, aunque no se tenga PLUS, solo el día que se capturó (`catalogoConOfertas()`): es el mismo que informa a SEPA (545 de 545 el 26/12/2026), pero sin atraso. Alcanza a lo que ya tiene código de barras; el resto sigue con el oficial.
- **Quién tiene cada tarjeta:** cada persona marca solo lo suyo, en la bienvenida o en Opciones; al sumarse a un hogar empieza con lo que ya está marcado. Con más de una persona, el nombre va en `con` ("MODO de Ana"), y así llega a Buscar, los carritos, WhatsApp y el PDF. Una promoción que pide dos condiciones (jubilado y banco) tiene que cumplirlas la misma persona. Al quitar a alguien del hogar se borra lo suyo.
- **"Si tuvieras PLUS, ahorrarías...":** en Buscar, Comparar y los carritos, si nadie del hogar tiene PLUS, Mi Carrefour o MasClub (`ahorroConPrograma()`). Es lo que se ahorra de más sobre lo que ya se paga con las promos, en ese supermercado y con esos productos. En Comparar, PLUS y Mi Carrefour se calculan rehaciendo el reparto completo (`siTuvieran`), porque puede convenir ir a otro lado. De PLUS cuentan solo los productos con precio capturado hoy. Jumbo Prime y la Coope no se muestran, por falta de datos confiables.
- **MasClub:** sus descuentos por día vienen en la lista de promociones de MasOnline (`programa`) y se muestran con `socio` marcado en MasOnline, sin pedir banco. Se estiman solo en Buscar, y no si el producto está en oferta o si las condiciones nombran su rubro o marca (`quedaExcluido()`; ante la duda, queda afuera: por eso tampoco en sidras y espumantes).
- **Códigos distintos en la web:** un supermercado puede cargar un producto con otro código de barras que el oficial. Los pares confirmados están en `src/data/codigos-web.js`; no se agrega ninguno por parecido de nombre sin que el usuario lo confirme.
- **Ofertas por cantidad:** en Comparar, si hay una oferta por llevar más (común, de Mi Carrefour o PLUS) y así cada unidad cuesta `ahorroMinimo` % menos que hoy, se ofrece agregar las que faltan. No se agregan solas. Si el supermercado no está en el recorrido, se ofrece solo si el reparto pasaría el producto ahí con esa cantidad: alcanza con uno si tiene `valeIr`. En Buscar se muestra como "Si llevás 2, conviene...". El producto pasa a ese supermercado por precio, no queda fijado, y vuelve si se sacan.
- **2do al 70% con Carrefour Banco:** la web lo aplica solo al pagar con Tarjeta Carrefour o Prepaga (medios 502 y 505); `probarBanco()` simula la compra con ese medio. Con "Carrefour crédito" o "Cuenta Digital Carrefour" marcados en `medios` (`tieneCarrefourBanco()`; antes eran una sola opción, `carrefour`, que `completarOpciones()` convierte en las dos) es un precio más: cuenta en el total y en el reparto, a diferencia de las promociones bancarias, porque la web confirma el precio de cada producto. No incluye el 10 % extra por pagar en un pago, que tiene tope.
- **Cuenta de Banco Patagonia:** su descuento cambia según el tipo (Clásica, Plus o Singular) y si se cobra el sueldo ahí. `leerCuentaPatagonia()` lo saca de las condiciones o del título, y se elige en Opciones (`cuentaPatagonia`). Con "No lo sé" se muestran todos, se decide con el menor y se avisa que hay que confirmar (`porCuenta`). En Singular, el cartel de MasOnline dice 30 % y sus condiciones 25 % (visto el 26/12/2026): se usa el del cartel.
- **Carrefour crédito y Cuenta Digital:** tienen promociones distintas según el día. Las de crédito que hablan de "devolución" o "reintegro" y no dicen "en el acto" quedan con `despues`: no se descuentan al pagar en la web (visto el 24/12/2026), así que se informan aparte y no se restan.
- **Promociones bancarias:** se muestran las del día elegido que se pueden usar con `medios`. Son informativas: en el comparador no se restan del total ni cambian el reparto, porque tienen topes y exclusiones. Debajo del total de cada supermercado, `estimarCompra()` estima cuánto se pagaría ese día con la mejor, hasta su tope. En Carrefour, `excluye` sale de las condiciones completas (carnicería, fiambrería, huevos, bodegas); los "Precio súper bajo" quedan afuera, pero no se pueden reconocer. Si piden banco y billetera, hace falta tener el banco. También si el banco figura solo en el logo o en la letra chica (`banco`, que saca `leerBancoDeModo()`): "Con App MODO o App BNA+" es solo de Banco Nación. Si nombra un banco que no está en `MEDIOS`, no se muestra a nadie. No se muestran las de otras provincias, las de MasGo (también las de MasClub en MasGo), Maxi Carrefour o electrodomésticos, ni las que son solo para empleados públicos. Las de jubilados y Anses, solo con `jubilado` marcado; la de Carrefour pide además `socio`.
- **Ofertas fuera de lo habitual:** en el comparador, si lo mismo de otra marca o tamaño está en oferta y ahorra `ahorroMinimo` % o más, aparece primero una sola sugerencia. El producto se resalta y su supermercado, que empieza plegado, indica cuántos hay para revisar. Nunca se elige sola.
- La autoselección solo borra la selección al apagarla. Eso, vaciar la selección y usar una lista vieja se pueden deshacer desde el aviso.
- Las listas se relacionan con el catálogo por nombre, no por ID: renombrar un producto lo separa de su historial.

## Convenciones

- Interfaz, nombres de funciones y comentarios en español (rioplatense en la interfaz).
- Componentes funcionales con hooks. `src/index.css` tiene los estilos globales; `src/App.css` no se importa.
- **Estilos:** las pantallas usan CSS Modules: `Pantalla.module.css` tiene lo común; Comparar, Marcas y Opciones, `Detalle.module.css`. Los colores salen de `src/index.css` (`--verde`, `--tinta`...) y cambian con `data-tema`; los avisos son siempre claros y usan el verde fijo.
- **Pantallas anchas**: `Ancho.module.css` acomoda PC, tablet y celular acostado, desde 700 px de ancho, o desde 560 si el alto es de 500 o menos: menú al costado y contenido en columnas. Desde 1000 px, el menú lleva el nombre y el botón de guardar; con 660 de alto o más, también el Cafecito y quién la creó. En el celular parado sus clases no hacen nada: al cambiar una pantalla, no poner ahí estilos fuera de `@media`, salvo los de `.app`. Una pantalla nueva usa `grilla` (tarjetas), `mitades` (dos columnas) o `angosta`. El paseo, con poco alto, pone la explicación al costado.
- Avisos con `react-hot-toast`.
- La lógica nueva sin interfaz va en `src/utils/`, para no agrandar `App.jsx`.
- Cambios chicos y puntuales: no reformatear `App.jsx` al corregir otra cosa.

## Acceso

- `main.jsx` envuelve `App` con `Acceso`, que le pasa el `usuario` de Firebase Authentication.
- Quién puede leer o escribir lo deciden las reglas de Firestore, que se cargan a mano en la consola de Firebase. `firestore.rules` es la copia del repo; no lleva correos: quién entra está en `accesos`. Nunca escribir correos reales en el repo. Al cambiarlas, probarlas antes en el simulador de Firestore.
- Si las reglas rechazan la cuenta (`permission-denied`), la app muestra "Cuenta sin acceso".
- Publicar una versión compatible **antes** de endurecer las reglas: si no, la app en producción deja de cargar datos.
- Cada dominio desde el que se ingresa, incluidos los de Preview, tiene que estar en Authentication > Dominios autorizados.
- Cada cuenta ve solo los datos de su hogar, según `accesos/{correo}`.

## Entorno y Vercel

Las seis variables `VITE_FIREBASE_*` de `.env.example` van en `.env.local` y en Vercel (Production y Preview). Vite las incorpora al compilar: cambiarlas exige un nuevo deploy y sus valores quedan visibles en el navegador. No usar el prefijo `VITE_` para secretos.

`api/precios-web.js` consulta la web de Carrefour, MasOnline y Jumbo (VTEX). MasOnline no informa sus ofertas por cantidad: se simula también la compra de 2, 3 y 4 (`probar`). Los dos primeros usan el código postal; en Jumbo la sucursal es el vendedor `jumboargentinaj5277comodoro`: al sumar otra ciudad hay que cambiarlo. La simulación de Jumbo no incluye sus ofertas: se piden aparte, por sucursal, a `/_v/search-promotions`, que usa su propia página (`leerPromocion()`). Solo se descuentan las generales y con un formato conocido; en "Llevando 2", las que no completan el par van a precio de lista. Si falla, vale el precio sin oferta. La Anónima bloquea las consultas automáticas: no intentar evitarlo.

`api/promos-bancarias.js` lee en el momento las promociones que publican Carrefour, MasOnline, Jumbo y la Coope: no dependen de la actualización diaria de precios, y se piden de nuevo en cada turno de 3 horas (6, 9, 12..., `turnoActual()`), cuando alguien abre la app o la tiene abierta. La consulta de Carrefour lleva un código (`sha256Hash`) que puede cambiar si actualizan su web: en ese caso se muestra que no se pudo consultar. En la Coope, el porcentaje y el tope están solo en una imagen.

`api/search.js` es una función de Vercel que lee `carrefour_full.json` desde la raíz. Para probarla hace falta `vercel dev` o un deploy de Preview.

## Precios oficiales y datos del hogar

- `node scripts/precios/actualizar.js` descarga los precios oficiales (SEPA) de Comodoro Rivadavia y genera `precios/comodoro.json` y `public/datos/comodoro.json`, la versión reducida que usa la app. Son datos públicos: esa sí se sube al repo. Lo vendido por peso tiene código propio de cada cadena y se guarda como `cadena-código`, con el precio de 1 kilo. Pruebas: `node --test scripts/precios/sepa.test.js scripts/precios/horario.test.js`.
- **Actualización diaria:** `.github/workflows/precios.yml` publica los precios en la rama `precios`, de un solo commit que se reemplaza: no pasarla a `main` ni trabajar en ella. Si a un supermercado le falta más del 30 % de los productos, conserva los anteriores hasta 3 días.
- **Horario:** GitHub arranca las tareas programadas entre 4 y 6 horas tarde, así que empiezan a la mañana y el programa espera (`--esperar`): busca desde las 12:30 y reintenta cada 30 minutos. Si se corta la descarga, vuelve a empezar; un archivo que vino incompleto se baja una vez más y después se espera otro. La app muestra amarillo desde las 12:30 si faltan los del día, y rojo a las 3 horas, contadas desde el primer día que falta: si falta más de uno, sigue en rojo. La hora está en `horario.js` y en `actualizacion.js`: cambiarla en los dos.
- La app pide `/datos/diarios.json`, que Vercel trae de esa rama (`vercel.json`; exige que el repo sea público). Si falla o tiene más de 3 días, usa `public/datos/comodoro.json` cuando es más nuevo. En desarrollo usa siempre ese archivo.
- `/precios/` está en `.gitignore`: `hogar.json` tiene compras privadas y no se sube al repo. `npm run dev` sirve la carpeta; el build no la incluye.
- Si `precios/hogar.json` difiere de `hogar/datos`, la pestaña Marcas muestra en desarrollo un botón para subirlo. Las reglas tienen que permitir `hogar`; sin ese permiso, la app funciona sin sugerencias.
- `src/data/ciudades.json` tiene las sucursales de cada ciudad, con los mismos ID que `precios/comodoro.json`. Hoy solo está Comodoro Rivadavia.
- `public/datos/nombres-web.json` (`{ [código]: nombre }` o `[nombre, otras palabras]`) se generó el 24/12/2026 y no se actualiza solo: lo nuevo queda con el nombre oficial. Si la medida no coincide con la oficial, el nombre va sin medida.

## Sin integrar

- **Precios de Carrefour:** la app no llama a `/api/search`. `src/data/prices.json` es una copia sin uso de `carrefour_full.json`.
- **PWA:** la app se instala con `public/manifest.webmanifest`, sin service worker: no funciona sin conexión ni guarda versiones viejas. `vite-plugin-pwa` está instalado, pero no se usa. `display` es `minimal-ui` y `display_override`, `standalone`: en iPhone se busca que el ingreso con Google no se haga en una ventana aislada.
- **Logo:** `public/favicon.svg`. Los PNG (`icono-*.png` y `apple-touch-icon.png`) salen del mismo dibujo: si cambia, hay que rehacerlos.

## Problemas conocidos

- El código del modo administrador (`hogar/admin`: `{ codigo }`, `CodigoAdmin.jsx`) lo define solo quien creó el hogar (`esCreador()`), que también lo puede cambiar sin saber el anterior. Lo puede leer cualquiera del hogar: es comodidad, no seguridad. Las reglas nuevas tienen que permitir escribirlo solo al `creador`.
