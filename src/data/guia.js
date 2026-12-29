// Lo que explica el paseo de cada pantalla (components/Paseo.jsx) y "Cómo se usa la app" (Guia.jsx).
// `ancla`: el `data-guia` de lo que se resalta. Los pasos van en etapas, porque hay partes que aparecen
// después de tocar algo: cada etapa se muestra sola la primera vez que está el ancla de su primer paso,
// o del que tenga `inicia`. `cuando`: qué hay que hacer para verlo. `completo`: no va en el modo fácil.
// `creador`: solo para quien creó el hogar.
export const GUIA = {
  lista: {
    nombre: "Lista",
    icono: "lista",
    detalle: "Lo que vas a comprar este mes",
    completo: true,
    etapas: [
      {
        id: "lista",
        pasos: [
          {
            ancla: "buscar-lista", titulo: "Buscar o agregar",
            texto: "Escribí para encontrar un producto. Si no está, te ofrece agregarlo: a tus productos de siempre o solo a esta lista."
          },
          {
            ancla: "filtros-lista", titulo: "Ver una parte",
            texto: "Mostrá todos los productos, solo los que elegiste o los de una categoría."
          },
          {
            ancla: "marcar", inicia: true, titulo: "Elegí lo que falta",
            texto: "Tocá un producto para sumarlo a la lista y tocalo de nuevo para sacarlo. Los que comprás seguido pueden venir ya marcados."
          }
        ]
      },
      {
        id: "lista-elegido",
        cuando: "Aparece cuando elegís un producto.",
        pasos: [
          {
            ancla: "cantidad", inicia: true, titulo: "Cuánto llevás",
            texto: "Cambiá la cantidad con − y +, o tocá el número para escribirla."
          },
          {
            ancla: "comentar", titulo: "Aclarar algo",
            texto: "Con el lápiz agregás un comentario, por ejemplo \"sin sal\". También sale en WhatsApp y en el PDF."
          },
          {
            ancla: "guardar-lista", titulo: "Guardar la lista",
            texto: "Queda en el Historial y te pregunta cómo la vas a comprar, para buscarte dónde conviene."
          },
          {
            ancla: "acciones-lista", titulo: "Enviarla o vaciarla",
            texto: "Acá podés mandarla por WhatsApp, descargarla en PDF o vaciar lo que elegiste."
          }
        ]
      }
    ]
  },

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

  carrito: {
    nombre: "Carrito",
    icono: "carrito",
    detalle: "Cuánto vas a pagar y a dónde ir",
    etapas: [
      {
        id: "carrito-presencial",
        cuando: "Aparece si agregaste productos en compra presencial.",
        pasos: [
          {
            ancla: "producto-carrito", titulo: "Tus productos",
            texto: "Cambiá la cantidad, o tocá el supermercado para comprarlo en otro lado. Para sacarlo, bajá la cantidad a 0."
          },
          {
            ancla: "pasar-web", completo: true, titulo: "Comprarlo por la web",
            texto: "Te dice cuánto pagarías por la web y pasa todo junto al carrito web. Se puede deshacer."
          },
          {
            ancla: "donde-ir", inicia: true, titulo: "A dónde conviene ir",
            texto: "Compará comprar como lo armaste, todo en un solo lugar o repartido. Tocá la opción que prefieras y el total cambia."
          }
        ]
      },
      {
        id: "carrito-web",
        cuando: "Aparece si agregaste productos en compra web.",
        pasos: [
          {
            ancla: "cart-web", completo: true, titulo: "Tu carrito web",
            texto: "Está separado por supermercado, con lo que muestra su web y lo que terminarías pagando con tu promo. Desde ahí se abre su web para hacer el pedido."
          }
        ]
      },
      {
        id: "carrito-cierre",
        cuando: "Aparece cuando tu carrito tiene productos.",
        pasos: [
          {
            ancla: "pagar", inicia: true, titulo: "Cuánto vas a pagar",
            texto: "Es un estimado con tus promos y programas. En la góndola el precio puede ser otro."
          },
          {
            ancla: "dia-carrito", titulo: "Qué día comprás", cuando: "Aparece si marcaste tus bancos o tarjetas en Opciones.",
            texto: "Cambiá el día para ver si otro te conviene más. Las promos son las de ese día, pero los precios son los de hoy."
          },
          {
            ancla: "guardar-carrito", titulo: "Cuando termines",
            texto: "Guardalo en el Historial y el carrito queda vacío para la próxima. Con el botón de abajo lo mandás por WhatsApp, con qué comprar y con qué pagar."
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

  listas: {
    nombre: "Historial",
    icono: "historial",
    detalle: "Listas y carritos guardados",
    etapas: [
      {
        id: "historial",
        pasos: [
          {
            ancla: "ver-precios", titulo: "Cómo cambiaron los precios",
            texto: "Entrá para ver cuánto aumentó lo que comprás."
          }
        ]
      },
      {
        id: "historial-listas",
        cuando: "Aparece cuando guardaste algo.",
        pasos: [
          {
            ancla: "usar-lista", inicia: true, titulo: "Usar de nuevo",
            texto: "Vuelve a cargar esos productos, para no empezar de cero. Los precios son los de hoy."
          },
          {
            ancla: "acciones-historial", titulo: "Más acciones",
            texto: "Ver qué tiene, enviarla por WhatsApp, descargarla en PDF o borrarla."
          },
          {
            ancla: "filtros-historial", titulo: "Ver una parte", cuando: "Aparece cuando hay de varios tipos.",
            texto: "Separá las listas del mes de los carritos, o lo que compraste por la web de lo presencial."
          }
        ]
      }
    ]
  },

  precios: {
    nombre: "Cómo cambiaron los precios",
    icono: "precios",
    detalle: "Dentro de Historial",
    etapas: [
      {
        id: "precios",
        cuando: "Aparece cuando hay precios de dos meses.",
        pasos: [
          {
            ancla: "vista-precios", titulo: "Qué se compara", cuando: "Aparece si se cargaron compras de los correos.",
            texto: "\"Lo que pagaste\" ya tiene los descuentos de cada compra. \"Precio de lista\" es el de la góndola, sin ofertas."
          },
          {
            ancla: "periodo", inicia: true, titulo: "Entre qué meses",
            texto: "Elegí desde y hasta cuándo comparar. Abajo cambia todo."
          },
          {
            ancla: "cambio", titulo: "Cuánto cambió",
            texto: "Es cuánto cambió el total de lo que comprás, llevando uno de cada producto."
          },
          {
            ancla: "por-producto", titulo: "Producto por producto",
            texto: "Del que más subió al que más bajó. Podés buscar uno."
          }
        ]
      }
    ]
  },

  marcas: {
    nombre: "Marcas",
    icono: "marcas",
    detalle: "Qué marcas y tamaños aceptás",
    completo: true,
    etapas: [
      {
        id: "marcas",
        pasos: [
          {
            ancla: "marca-producto", inicia: true, titulo: "Qué marcas te sirven",
            texto: "Tocá un producto para elegirlas. Al comparar, se busca la más barata entre esas. Sin ninguna queda afuera de la comparación, salvo los fiambres y algunos quesos."
          },
          {
            ancla: "filtros-marcas", titulo: "Ver una parte",
            texto: "\"Para revisar\" son las que encontramos por el nombre en tus compras. \"Sin marcas\", los que todavía faltan."
          },
          {
            ancla: "propuestas", titulo: "Guardar las propuestas", cuando: "Aparece si hay marcas propuestas según tus compras.",
            texto: "Guarda todas juntas las que ya elegimos por lo que comprás siempre. Después las podés cambiar."
          }
        ]
      },
      {
        id: "marcas-editor",
        cuando: "Aparece cuando abrís un producto.",
        pasos: [
          {
            ancla: "agregar-marca", inicia: true, titulo: "Sumar una marca",
            texto: "Buscala por marca o tamaño y tocala. Si la elegís de la lista, el precio se encuentra mejor que escribiéndola."
          },
          {
            ancla: "solo-oferta", titulo: "Solo en oferta",
            texto: "Para una variedad que comprás únicamente rebajada: no se suma sola a la compra, y te avisamos si hoy está en oferta."
          },
          {
            ancla: "vale-ir", titulo: "Vale la pena ir por esto",
            texto: "Para algo caro o difícil de encontrar en oferta: puede mandarte a otro supermercado solo por ese producto."
          },
          {
            ancla: "variedad", titulo: "Variedades",
            texto: "Usalas para lo que no se reemplaza entre sí, como mermelada de durazno y de frutilla. Cada una se compara aparte."
          },
          {
            ancla: "guardar-marcas", titulo: "No te olvides de guardar",
            texto: "Los cambios valen recién cuando tocás este botón, y son para todo tu hogar."
          }
        ]
      }
    ]
  },

  stats: {
    nombre: "Estadísticas",
    icono: "comparar",
    detalle: "Lo que más y menos comprás",
    completo: true,
    etapas: [
      {
        id: "estadisticas",
        cuando: "Aparece cuando guardaste alguna lista.",
        pasos: [
          {
            ancla: "mas-comprados", titulo: "Más y menos comprados",
            texto: "El número es en cuántas compras estuvo cada producto, no cuántas unidades llevaste."
          },
          {
            ancla: "graficos", titulo: "Por categoría",
            texto: "Los cinco que más comprás de alimentos y los cinco de limpieza."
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
            texto: "Marcá tus bancos, tarjetas y billeteras para ver el precio con sus promos. Si compartís el hogar, cada uno marca lo suyo y te decimos quién tiene la que conviene. No te pedimos ningún número."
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
  },

  mas: {
    nombre: "Más",
    icono: "menu",
    detalle: "Todo lo que se configura",
    etapas: [
      {
        id: "mas",
        pasos: [
          {
            ancla: "ir-marcas", completo: true, titulo: "Marcas",
            texto: "Es lo primero que conviene completar: con las marcas que aceptás, la app sabe qué comparar."
          },
          {
            ancla: "ir-opciones", inicia: true, titulo: "Opciones",
            texto: "Qué supermercados usás y con qué pagás. De ahí salen las promos que te mostramos."
          },
          {
            ancla: "siempre", completo: true, titulo: "Marcar lo que comprás siempre",
            texto: "Prendido, la lista del mes empieza con lo que compraste al menos dos meses seguidos."
          },
          {
            ancla: "ir-modo", titulo: "Modo de uso",
            texto: "El fácil es solo para comprar en el local, con menos botones. El completo suma la lista del mes y las compras por la web. Es tuyo: no le cambia a los demás."
          },
          {
            ancla: "ir-guia", titulo: "Cómo se usa la app",
            texto: "Acá volvés a ver estos paseos cuando quieras, o los apagás."
          }
        ]
      }
    ]
  },

  hogar: {
    nombre: "Mi hogar",
    icono: "mas",
    detalle: "Compartir la app con los de tu casa",
    creador: true,
    etapas: [
      {
        id: "hogar",
        pasos: [
          {
            ancla: "sumar", titulo: "Sumar a alguien",
            texto: "Poné su nombre y generá un código para mandarle. Va a ver y poder cambiar lo mismo que vos: la lista, el historial, las marcas y las opciones."
          },
          {
            ancla: "personas", titulo: "Quiénes lo comparten",
            texto: "Podés cambiar los nombres o quitar a alguien. Si lo quitás, deja de poder entrar."
          }
        ]
      }
    ]
  }
};

export const pasosDe = (etapa, facil) => etapa.pasos.filter(p => !facil || !p.completo);

// Las pantallas que puede ver esa persona: [[id, datos]].
export const pantallasConGuia = ({ facil, creador }) => Object.entries(GUIA)
  .filter(([, g]) => (!facil || !g.completo) && (creador || !g.creador));
