// Lo que explica el paseo de cada pantalla (components/Paseo.jsx) y "Cómo se usa la app" (Guia.jsx).
// `ancla`: el `data-guia` de lo que se resalta. Los pasos van en etapas, porque hay partes que aparecen
// después de tocar algo: cada etapa se muestra sola la primera vez que está el ancla de su primer paso,
// o del que tenga `inicia`. `cuando`: qué hay que hacer para verlo. `completo`: no va en el modo fácil.
export const GUIA = {
  buscar: {
    nombre: "Buscar",
    icono: "buscar",
    detalle: "Dónde está más barato un producto",
    etapas: [
      {
        id: "buscar-compra",
        pasos: [
          {
            ancla: "compra", completo: true, titulo: "¿Web o presencial?",
            texto: "Elegí primero cómo vas a comprar, porque cambian los precios y las promos. Lo podés cambiar cuando quieras, sin perder lo que tengas en los carritos."
          }
        ]
      },
      {
        id: "buscar-texto",
        cuando: "Aparece cuando elegís cómo vas a comprar.",
        pasos: [
          {
            ancla: "buscador", inicia: true, titulo: "Buscá un producto",
            texto: "Escribí el producto y, si querés, la marca o el tamaño. Por ejemplo: \"papas noisette mc cain\". No hace falta que esté en tu lista."
          },
          {
            ancla: "lugar", titulo: "Dónde estás comprando", cuando: "Aparece en compra presencial.",
            texto: "Si ya estás en un supermercado, elegilo acá: vas a ver primero sus precios y te avisamos si en otro sale menos."
          },
          {
            ancla: "estado", titulo: "Si los precios están al día",
            texto: "Verde: actualizados. Amarillo: faltan los de hoy, que llegan después del mediodía. Rojo: están atrasados, y al lado dice de qué día son y en qué supermercados."
          }
        ]
      },
      {
        id: "buscar-resultados",
        cuando: "Aparece después de buscar un producto.",
        pasos: [
          {
            ancla: "unidades", titulo: "Cuántas unidades llevás",
            texto: "Cambia el resultado: hay ofertas que valen solo llevando 2 o más, y puede convenir otro supermercado."
          },
          {
            ancla: "dia", titulo: "Qué día comprás", cuando: "Aparece si marcaste tus bancos o tarjetas en Opciones.",
            texto: "Las promos de los bancos cambian según el día. Elegí otro para ver cuánto pagarías ese día."
          },
          {
            ancla: "precio", inicia: true, titulo: "Dónde te conviene",
            texto: "En verde está el supermercado que más conviene, con la promo ya descontada. Debajo de cada precio se aclara de dónde sale. Si preferís otro, tocalo."
          },
          {
            ancla: "agregar", titulo: "Sumalo a tu carrito", cuando: "Aparece en compra presencial.",
            texto: "Agrega el producto en el supermercado elegido. Con el carrito armado te decimos cuánto vas a pagar y si conviene ir a otro lado."
          }
        ]
      },
      {
        id: "buscar-web",
        cuando: "Aparece en compra web, cuando tocás un supermercado.",
        pasos: [
          {
            ancla: "guardar-web", completo: true, titulo: "Guardar en tu carrito web",
            texto: "Lo guarda en el carrito de esta app, para seguir buscando y ver el total. Todavía no se carga nada en el supermercado."
          },
          {
            ancla: "abrir-web", completo: true, titulo: "Ir a la web del supermercado",
            texto: "Lleva solo este producto a su web. Donde no se puede cargar el carrito desde acá, se abre el producto y lo agregás vos. Iniciá sesión ahí antes."
          }
        ]
      }
    ]
  },

  comparar: {
    nombre: "Comparar",
    icono: "comparar",
    detalle: "Dónde comprar toda tu lista",
    completo: true,
    etapas: [
      {
        id: "comparar-lista",
        pasos: [
          {
            ancla: "lista", titulo: "Qué lista comparar",
            texto: "Podés comparar lo que tenés marcado ahora en la Lista o cualquier lista guardada."
          },
          {
            ancla: "compra", titulo: "¿Web o presencial?", cuando: "Aparece cuando hay una lista para comparar.",
            texto: "Compra web reparte la lista y te ayuda a armar el carrito de cada supermercado. Compra presencial te dice a dónde conviene ir."
          }
        ]
      },
      {
        id: "comparar-web",
        cuando: "Aparece en compra web, cuando terminan de buscarse los precios.",
        pasos: [
          {
            ancla: "total", titulo: "Lo que vas a gastar",
            texto: "Es el total de toda la lista repartida, con el armado y el envío si los hay. Si tenés promos, debajo dice cuánto sería con ellas."
          },
          {
            ancla: "supermercado", titulo: "Qué comprar en cada uno",
            texto: "Tocá el supermercado para ver sus productos. Si dice \"para revisar\", hay una oferta que quizás te interese: nunca la elegimos por vos."
          },
          {
            ancla: "carrito-web", titulo: "Armar el carrito", cuando: "Aparece en los supermercados que lo permiten.",
            texto: "Abre la web del supermercado con los productos ya cargados. Iniciá sesión ahí antes y revisá la sucursal. La compra se termina en su web."
          },
          {
            ancla: "carrito-guiado", titulo: "Comprar uno por uno", cuando: "Aparece en los supermercados que no dejan cargar el carrito desde acá.",
            texto: "Te da la lista con un botón para buscar cada producto en su web, y lo vas tildando a medida que lo agregás."
          },
          {
            ancla: "no-ir", titulo: "No ir a un supermercado", cuando: "Aparece si la compra está repartida.",
            texto: "Lo saca de esta compra y reparte de nuevo sus productos. Más abajo lo podés volver a usar."
          },
          {
            ancla: "promos", titulo: "Promos de tus bancos",
            texto: "Son las del día que elijas. No están restadas del total, porque tienen topes y algunas excluyen productos."
          },
          {
            ancla: "enviar", titulo: "Mandarla por WhatsApp",
            texto: "Envía qué comprar en cada supermercado, por si va otra persona."
          }
        ]
      },
      {
        id: "comparar-producto",
        cuando: "Aparece cuando abrís un supermercado.",
        pasos: [
          {
            ancla: "producto", titulo: "Cambiar un producto",
            texto: "Tocá el producto para cambiar la cantidad, elegir otra marca u otro supermercado, o sacarlo. Vale solo para esta comparación: no cambia tus marcas."
          }
        ]
      },
      {
        id: "comparar-local",
        cuando: "Aparece en compra presencial.",
        pasos: [
          {
            ancla: "planes", titulo: "A dónde ir",
            texto: "Elegí si querés comprar todo en un solo lugar o repartir en 2 o 3. Se muestra repartir solo si te ahorra."
          },
          {
            ancla: "armar", titulo: "Armar el carrito",
            texto: "Con la opción que elegiste, carga el carrito presencial en Buscar. Ahí ves qué llevar y con qué te conviene pagar."
          }
        ]
      }
    ]
  },

  opciones: {
    nombre: "Opciones",
    icono: "opciones",
    detalle: "Supermercados, bancos y cuándo conviene",
    etapas: [
      {
        id: "opciones",
        pasos: [
          {
            ancla: "ayuda", titulo: "¿Qué cambia cada opción?",
            texto: "Tocá el \"?\" que tienen al lado y te explicamos para qué sirve y cuándo te conviene."
          },
          {
            ancla: "supermercados", titulo: "Tus supermercados",
            texto: "Elegí cuáles usás y en qué sucursales comprás. Si no marcás ninguna sucursal, se comparan todas. También podés marcar los programas de socios que tengas."
          },
          {
            ancla: "bancos", titulo: "Con qué pagás",
            texto: "Marcá tus bancos, tarjetas y billeteras para ver el precio con sus promos. No te pedimos ningún número."
          },
          {
            ancla: "conviene", titulo: "Cuándo conviene",
            texto: "Con estos montos la app decide si vale la pena ir a un supermercado más. Los valores que vienen sirven para empezar."
          },
          {
            ancla: "guardar", titulo: "No te olvides de guardar",
            texto: "Los cambios valen recién cuando tocás este botón, y son para todo tu hogar."
          }
        ]
      }
    ]
  }
};

export const pasosDe = (etapa, facil) => etapa.pasos.filter(p => !facil || !p.completo);

// Las pantallas que tienen paseo en ese modo: [[id, datos]].
export const pantallasConGuia = facil => Object.entries(GUIA).filter(([, g]) => !facil || !g.completo);
