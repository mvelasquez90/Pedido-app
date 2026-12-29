import jsPDF from "jspdf";
import { useEffect, useMemo, useState } from "react";
import { onSnapshot } from "firebase/firestore";
import { signOut } from "firebase/auth";
import { auth } from "./services/firebase";
import { coleccion } from "./services/rutas";
import { Toaster } from "react-hot-toast";
import toast from "react-hot-toast";
import {
  borrarLista,
  guardarCantidades,
  guardarDatosLista,
  guardarLista as subirLista,
  guardarProducto,
} from "./services/db";
import { aplicarCantidades } from "./utils/comparador";
import { cargarHogar, escucharOpciones, subirHogar } from "./services/hogar";
import { registrarPrecios } from "./services/registro";
import { esCreador, hogarActual } from "./services/rutas";
import { escucharModo, guardarModo } from "./services/usuario";
import useCarritos from "./hooks/useCarritos";
import useGuia from "./hooks/useGuia";
import usePersonas from "./hooks/usePersonas";
import { nombreMes, obtenerPeriodoLista } from "./utils/fecha";
import {
  compararMasRecientes,
  compararPorProducto,
  formatearItem,
  normalizarItem
} from "./utils/items";
import { escribirCategorias, escribirCompra } from "./utils/pdf";
import { categoriaDe } from "./utils/lista";
import { textoDelCarrito } from "./utils/carrito";
import { proponerMarcas } from "./utils/marcas";
import { completarOpciones } from "./utils/opciones";
import { buscarIgual, normalizarNombre } from "./utils/similares";

import Lista from "./components/Lista";
import BarraInferior from "./components/BarraInferior";
import Fila from "./components/Fila";
import Historial from "./components/Historial";
import Hoja from "./components/Hoja";
import Icono from "./components/Icono";
import Mas from "./components/Mas";
import estilos from "./components/Pantalla.module.css";
import BorrarHistorial from "./components/BorrarHistorial";
import Estadisticas from "./components/Estadisticas";
import Guia from "./components/Guia";
import Marcas from "./components/Marcas";
import Opciones from "./components/Opciones";
import Personas from "./components/Personas";
import MiHogar from "./components/MiHogar";
import UnirseConCodigo from "./components/UnirseConCodigo";
import BuscarPrecio from "./components/BuscarPrecio";
import Comparador from "./components/Comparador";
import ElegirModo from "./components/ElegirModo";
import Variacion from "./components/Variacion";
import Paseo from "./components/Paseo";
import Cambios from "./components/Cambios";
import NombrePersona from "./components/NombrePersona";
import ancho from "./components/Ancho.module.css";

// `codigo`: con el que se sumó al hogar, si usó uno.
export default function App({ usuario, codigo }) {

  // 🔥 Fecha
  const { mes, anio } = obtenerPeriodoLista();

  // ✅ ESTADOS
  const [productos, setProductos] = useState([]);
  const [categoria, setCategoria] = useState("lista");
  const [precioBuscado, setPrecioBuscado] = useState("");
  const [datos, setDatos] = useState({});
  const [otros, setOtros] = useState([]);
  const [listas, setListas] = useState([]);
  const [autoSeleccion, setAutoSeleccion] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [devMode, setDevMode] = useState(false);
  const [sinPermiso, setSinPermiso] = useState(false);
  const [hogar, setHogar] = useState(null);
  const [hogarPorSubir, setHogarPorSubir] = useState(null);
  const [opciones, setOpciones] = useState(null);
  const [opcionesSinGuardar, setOpcionesSinGuardar] = useState(null);
  const [marcasPorRevisar, setMarcasPorRevisar] = useState(null);
  const [ajustesComparador, setAjustesComparador] = useState({ cantidades: {}, forzados: {}, fijadas: {} });
  const [marcasSinGuardar, setMarcasSinGuardar] = useState({});
  const [modo, setModo] = useState(undefined); // undefined = buscando; null = todavía no eligió
  const [compra, setCompra] = useState(null);
  const [enCarrito, setEnCarrito] = useState(false);
  const guia = useGuia(usuario.email);
  const [paseoPedido, setPaseoPedido] = useState(null);
  const carritos = useCarritos(`carritos|${hogarActual() || ""}|${usuario.email}`);

  const { nombres, falta: faltaNombre } = usePersonas(usuario.email, codigo);
  const [preguntado, setPreguntado] = useState(false);
  const [preguntandoCompra, setPreguntandoCompra] = useState(false);
  // ✅ con los nombres, para decir de quién es la tarjeta que conviene (utils/tenencias.js)
  const opcionesConNombres = useMemo(() => opciones && { ...opciones, nombres }, [opciones, nombres]);
  const miNombre = nombres[usuario.email.toLowerCase()];

  // ✅ cada persona del hogar tiene el suyo
  useEffect(() => escucharModo(usuario.email, setModo), [usuario.email]);
  const facil = modo === "facil";
  const seccion = facil && ["lista", "comparar", "marcas", "stats"].includes(categoria) ? "buscar" : categoria;
  const pantallaGuia = seccion === "buscar" && enCarrito ? "carrito" : seccion;

  // ✅ precio de este mes de lo que compra el hogar. Espera un poco, para no demorar el arranque
  useEffect(() => {
    if (!opciones || !productos.length) return;
    const espera = setTimeout(() => {
      registrarPrecios({ hogar, productos, listas, opciones }).catch(error => console.error(error));
    }, 8000);
    return () => clearTimeout(espera);
  }, [hogar, productos, listas, opciones]);


  // ✅ guardar preferencia dark mode
  useEffect(() => {
    const saved = localStorage.getItem("darkMode");
    if (saved) setDarkMode(saved === "true");
  }, []);

  useEffect(() => {
    localStorage.setItem("darkMode", darkMode);
  }, [darkMode]);

  
useEffect(() => {
  const saved = localStorage.getItem("autoSel");
  if (saved) setAutoSeleccion(saved === "true");
}, []);

useEffect(() => {
  localStorage.setItem("autoSel", autoSeleccion);
}, [autoSeleccion]);

  function manejarErrorFirebase(error) {
    console.error("🔥 ERROR FIREBASE:", error);

    if (error.code === "permission-denied") {
      setSinPermiso(true);
    } else {
      toast.error("No se pudieron cargar los datos", { id: "error-firebase" });
    }
  }

  function cerrarSesion() {
    if (confirm("¿Cerrar sesión?")) signOut(auth);
  }

  // ✅ propuesta de marcas y compras anteriores
  useEffect(() => {
    cargarHogar().then(({ datos, porSubir }) => {
      setHogar(datos);
      setHogarPorSubir(porSubir);
    }).catch(error => console.error(error));
  }, []);

  // ✅ ciudad, supermercados y sucursales, compartidos por el hogar
  useEffect(() => escucharOpciones(guardadas => setOpciones(completarOpciones(guardadas))), []);

  async function subirDatosHogar() {
    if (!confirm("¿Subir la propuesta de marcas y el historial de compras a Firebase? Si ya había una versión, se reemplaza.")) return;

    try {
      await subirHogar(hogarPorSubir);
      setHogarPorSubir(null);
      toast.success("Propuesta e historial subidos");
    } catch (error) {
      console.error(error);
      toast.error(error.code === "permission-denied"
        ? "Falta agregar el permiso de \"hogar\" en las reglas de Firebase"
        : "No se pudieron subir los datos");
    }
  }

  // ✅ PRODUCTOS (tiempo real)

useEffect(() => {
  const unsubscribe = onSnapshot(coleccion("productos"), (snapshot) => {

    console.log("🟢 snapshot recibido");
    console.log("📦 docs:", snapshot.docs.length);

    const data = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    console.log("📊 data:", data);

    setProductos(data);
  }, (error) => {
    manejarErrorFirebase(error);
  });

  return () => unsubscribe();
}, []);



// ✅ LISTAS (tiempo real)
useEffect(() => {
  const unsubscribe = onSnapshot(coleccion("listas"), (snapshot) => {
    const data = snapshot.docs.map(doc => {
      const lista = doc.data();
      return {
        id: doc.id,
        ...lista,
        items: lista.items?.map(normalizarItem).sort(compararPorProducto)
      };
    }).sort(compararMasRecientes);

    setListas(data);
  }, manejarErrorFirebase);

  return () => unsubscribe();
}, []);


  // ✅ autoselección
  

useEffect(() => {

  if (!autoSeleccion) return;

  // ✅ esperar datos de firebase
  if (!listas.length || !productos.length) return;

  // ✅ NO pisar si el usuario ya seleccionó cosas
  if (Object.keys(datos).length > 0) return;

  const frecuencia = obtenerFrecuenciaConsecutiva();
  const nuevoDatos = {};

  for (const p of productos) {
    if (frecuencia[p.nombre] >= 2) {
      nuevoDatos[p.id] = {
        producto: p.nombre,
        checked: true,
        cantidad: 1
      };
    }
  }

  setDatos(nuevoDatos);

}, [listas, productos, autoSeleccion]);



function generarTextoLista(items) {
  const alimentos = [];
  const limpieza = [];
  const otros = [];

  // ✅ orden alfabético dentro de cada categoría
  const ordenados = [...items].sort(compararPorProducto);

  ordenados.forEach(i => {
    const prod = productos.find(p => p.nombre === i.producto);

    
const linea = formatearItem(i);

    // ✅ lo escrito a mano va en la categoría que se le eligió
    const categoria = categoriaDe(prod || i);
    if (categoria === "alimentos") {
      alimentos.push(linea);
    } else if (categoria === "limpieza") {
      limpieza.push(linea);
    } else {
      otros.push(linea);
    }
  });

  let texto = "";

  if (alimentos.length) {
    texto += "Alimentos:\n" + alimentos.join("\n") + "\n\n";
  }

  if (limpieza.length) {
    texto += "Limpieza:\n" + limpieza.join("\n") + "\n\n";
  }

  if (otros.length) {
    texto += "Otros:\n" + otros.join("\n") + "\n\n";
  }

  return texto.trim();
}



 
function obtenerFrecuenciaConsecutiva() {
   const historial = {};
  listas.forEach(l => {
    if (!l?.items) return;

    const claveMes = `${l.anio}-${l.mes}`;

    l.items.forEach(i => {

      // ✅ crear array si no existe
      if (!historial[i.producto]) {
        historial[i.producto] = [];
      }

      // ✅ evitar duplicados del mismo mes
      if (!historial[i.producto].includes(claveMes)) {
        historial[i.producto].push(claveMes);
      }

    });
  });

  const consecutivos = {};

  // ✅ calcular racha por producto
  
Object.entries(historial).forEach(([producto, meses]) => {

  const ordenados = meses
    .map(m => {
      const [anio, mes] = m.split("-").map(Number);
      return { anio, mes };
    })
    .sort((a, b) => a.anio * 12 + a.mes - (b.anio * 12 + b.mes));

  // ✅ caso simple (solo aparece 1 vez)
  if (ordenados.length === 1) {
    consecutivos[producto] = 1;
    return;
  }

  let maxStreak = 1;
  let actual = 1;

  for (let i = 1; i < ordenados.length; i++) {
    const prev = ordenados[i - 1];
    const curr = ordenados[i];

    const diff =
      (curr.anio - prev.anio) * 12 + (curr.mes - prev.mes);

    if (diff === 1) {
      actual++;
      maxStreak = Math.max(maxStreak, actual);
    } else {
      actual = 1;
    }
  }

  consecutivos[producto] = maxStreak;
});


  return consecutivos;
}
 



  // ✅ lista final
  function generarLista() {
    const items = Object.values(datos)
      .filter(d => d?.checked)
      .map(d => ({
        producto: d.producto,
        cantidad: d.cantidad || 1,
        comentario: d.comentario || "",
        ...(d.variedades && { variedades: d.variedades })
      }));

    otros.forEach(o => {
      if (!o.nombre?.trim()) return;

      const item = normalizarItem({ ...o, nombre: o.nombre.trim() });
      delete item.sinVincular;
      const existente = buscarIgual(o.nombre, productos);
      const yaElegido = existente && items.find(
        i => normalizarNombre(i.producto) === normalizarNombre(existente.nombre)
      );

      // ✅ si ya está seleccionado, no repetirlo: vale lo escrito en "Otros"
      if (yaElegido) {
        yaElegido.cantidad = item.cantidad;
        yaElegido.comentario = item.comentario || yaElegido.comentario;
      } else {
        items.push({ ...item, producto: existente?.nombre || item.producto });
      }
    });

    return items;
  }

  // ✅ cantidades elegidas en el comparador: a la lista guardada o a la selección actual
  async function guardarCantidadesLista(idLista, cambios) {
    if (!idLista) {
      const aplicar = o => aplicarCantidades([o], cambios)[0];
      setDatos(prev => Object.fromEntries(Object.entries(prev).map(([id, d]) => [id, d?.checked ? aplicar(d) : d])));
      setOtros(prev => prev.map(o => {
        const nuevo = { ...aplicar({ ...o, producto: o.nombre }) };
        delete nuevo.producto;
        return nuevo;
      }));
      toast.success("Cantidades actualizadas. Se guardan con la lista, al tocar \"Guardar lista\".");
      return true;
    }

    try {
      await guardarCantidades(idLista, cambios);
      toast.success("Cantidades guardadas en la lista");
      return true;
    } catch (error) {
      console.error(error);
      toast.error("No se pudieron guardar las cantidades. Revisá la conexión.");
      return false;
    }
  }

  function seleccionarProducto(producto, o) {
    setDatos(prev => ({
      ...prev,
      [producto.id]: {
        producto: producto.nombre,
        checked: true,
        cantidad: o.cantidad || 1,
        comentario: o.comentario || prev[producto.id]?.comentario || ""
      }
    }));
  }

  // ✅ usa el del catálogo en lugar de lo que se estaba escribiendo
  function usarExistente(producto, previo) {
    const actual = datos[producto.id];
    seleccionarProducto(producto, previo || (actual?.checked ? actual : {}));
    if (previo) setOtros(prev => prev.filter(o => o !== previo));
    toast.success(`${producto.nombre} está en la lista`);
  }

  // ✅ suma un producto nuevo: al catálogo, o solo a esta lista. `previo` es el que reemplaza
  async function agregarProducto({ nombre, categoria, guardar, sinVincular }, previo) {
    const elegido = { cantidad: previo?.cantidad || 1, comentario: previo?.comentario || "" };

    if (!guardar) {
      const nuevo = { nombre, ...elegido, categoria };
      setOtros(prev => (previo ? prev.map(o => (o === previo ? nuevo : o)) : [...prev, nuevo]));
      return;
    }

    const nuevo = { nombre, categoria };
    // ✅ lo que ya se compró queda vinculado con sus marcas
    const propuesta = !sinVincular && proponerMarcas(nombre, hogar, productos);
    if (propuesta) nuevo.marcas = propuesta.marcas;
    const id = await guardarProducto(nuevo);
    seleccionarProducto({ ...nuevo, id }, elegido);
    if (previo) setOtros(prev => prev.filter(o => o !== previo));
    toast.success(`${nombre} se guardó en el catálogo`);
  }


function guardar() {

 const faltantes = obtenerFaltantesFrecuentes();
  if (faltantes.length > 0) {
    toast((t) => (
      <div>
        🤖 Productos que comprás seguido:
        <br />

        {faltantes.slice(0, 3).map(p => (
          <div key={p.id}>• {p.nombre}</div>
        ))}

        {faltantes.length > 3 && (
          <div>y {faltantes.length - 3} más...</div>
        )}
        
<div style={{ fontSize: 12, marginTop: 5 }}>
  {faltantes.length} sugeridos no seleccionados
</div>


        <br />

        <button
          onClick={() => {
            toast.dismiss(t.id);
            setPreguntandoCompra(true);
          }}
          
style={{
    padding: "6px 10px",
    borderRadius: 6,
    border: "none",
    background: "#17693f",
    color: "white",
    marginRight: 6,
    cursor: "pointer"
  }}

        >
          ✅ Guardar igual
        </button>

        <button onClick={() => toast.dismiss(t.id)}>
          🔄 Revisar
        </button>
      </div>
    ));

    return; // ⛔ cortar ejecución
  }

  setPreguntandoCompra(true);
}

// `compra`: "web", "presencial" o null si todavía no se sabe
async function guardarLista(compra) {
  setPreguntandoCompra(false);
  const lista = {
    mes,
    anio,
    fecha: new Date(),
    items: generarLista(),
    ...(compra && { compra })
  };

  let id;
  try {
    id = await subirLista(lista);
  } catch (error) {
    console.error(error);
    toast.error("No se pudo guardar la lista. Revisá la conexión");
    return;
  }

  setOtros([]);
  toast.success("✅ Guardado");
  if (compra) comprarLista(id, compra);
}

// Abre el comparador con esa lista, para comprarla por la web o en el local
function comprarLista(id, compra) {
  setAjustesComparador({ elegida: id, compra, cantidades: {}, forzados: {}, fijadas: {} });
  ir("comparar");
}

// ✅ se arrepintió de ir: si es la lista de este mes, también cambia cómo figura en el historial
function pasarListaAWeb(id) {
  setAjustesComparador(prev => ({ ...prev, compra: "web" }));
  window.scrollTo(0, 0);
  const lista = listas.find(l => l.id === id);
  if (lista?.compra !== "presencial" || lista.mes !== mes || lista.anio !== anio) return;
  guardarDatosLista([id], { compra: "web" }).catch(error => console.error(error));
}

// `lista`: el id, o "actual" si es la selección sin guardar
function armarPresencial({ presencial, sueltos, lugar, lista }) {
  const anterior = carritos.copia;
  carritos.restaurar({ ...anterior, presencial, sueltos, lugar, lista });
  ir("buscar");
  setCompra("presencial");
  setEnCarrito(true);
  avisarConDeshacer(Object.keys(anterior.presencial).length ? "Carrito armado: reemplazó al que tenías" : "Carrito armado", () => carritos.restaurar(anterior));
}


// ✅ avisa y permite volver a la selección anterior
function avisarConDeshacer(mensaje, deshacer) {
  toast(t => (
    <span>
      {mensaje}{" "}
      <button
        onClick={() => {
          deshacer();
          toast.dismiss(t.id);
        }}
        style={{ padding: 10, border: "none", background: "none", color: "#17693f", fontWeight: 700, cursor: "pointer" }}
      >
        Deshacer
      </button>
    </span>
  ), { duration: 6000 });
}

function borrarSeleccion() {
  setDatos({});
  setOtros([]);
  avisarConDeshacer("Selección vacía", () => {
    setDatos(datos);
    setOtros(otros);
  });
}

// ✅ al desactivarla → limpiar la selección
function cambiarAutoSeleccion() {
  setAutoSeleccion(!autoSeleccion);
  if (!autoSeleccion) return;
  setDatos({});
  avisarConDeshacer("Se vació la selección", () => {
    setDatos(datos);
    setAutoSeleccion(true);
  });
}

async function eliminarLista(id) {
  toast((t) => (
    <div>
      ¿Eliminar esta lista?
      <br /><br />

      <button
        onClick={async () => {
          await borrarLista(listas.find(l => l.id === id));
          toast.dismiss(t.id);
          toast.success("🗑️ Lista eliminada");
        }}
        style={{
          marginRight: 6,
          padding: "6px 10px",
          borderRadius: 6,
          border: "none",
          background: "#b8321f",
          color: "white",
          cursor: "pointer"
        }}
      >
        ✅ Sí
      </button>

      <button
        onClick={() => toast.dismiss(t.id)}
        style={{
          padding: "6px 10px",
          borderRadius: 6,
          border: "none",
          background: "#ccc",
          cursor: "pointer"
        }}
      >
        ❌ Cancelar
      </button>
    </div>
  ));
}





  
function generarTexto() {
  return generarTextoLista(generarLista());
}


  function compartir() {
    window.open(`https://wa.me/?text=${encodeURIComponent(generarTexto())}`);
  }

  function generarPDF() {
    const doc = new jsPDF();
    escribirLista(doc, generarLista());
    doc.save("lista.pdf");
  }

function enviarLista(lista) {
  if (lista.modo) {
    window.open(`https://wa.me/?text=${encodeURIComponent(textoDelCarrito(lista))}`);
    return;
  }
  
const itemsNormalizados = lista.items.map(i => ({
  producto: i.producto,
  cantidad: i.cantidad || 1,
  comentario: i.comentario || "",
  categoria: i.categoria
}));

const texto = generarTextoLista(itemsNormalizados);


  window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`);
}



// ✅ en dos columnas
function escribirLista(doc, items) {
  const { alimentos, limpieza, otros } = agruparItemsPDF(items);

  escribirCategorias(doc, [
    { titulo: "Alimentos:", items: alimentos },
    { titulo: "Limpieza:", items: limpieza },
    { titulo: "Otros:", items: otros }
  ]);
}

function generarPDFLista(lista) {
  const doc = new jsPDF();
  if (lista.modo) escribirCompra(doc, lista);
  else escribirLista(doc, lista.items);
  doc.save(`lista-${lista.mes}-${lista.anio}.pdf`);
}

function agruparItemsPDF(items) {
  const alimentos = [];
  const limpieza = [];
  const otros = [];

  items.forEach(i => {
    const prod = productos.find(p => p.nombre === i.producto);

    const categoria = categoriaDe(prod || i);
    if (categoria === "alimentos") {
      alimentos.push(i);
    } else if (categoria === "limpieza") {
      limpieza.push(i);
    } else {
      otros.push(i);
    }
  });

  return { alimentos, limpieza, otros };
}


function reutilizarLista(lista) {
  const nuevoDatos = {};
  const nuevosOtros = [];

  lista.items.forEach(item => {

    const prod = productos.find(
      p => p.nombre.toLowerCase() === item.producto.toLowerCase()
    );

    if (prod) {
      // ✅ existe → lo cargamos en datos
      nuevoDatos[prod.id] = {
        producto: item.producto,
        checked: true,
        cantidad: item.cantidad || 1,
        comentario: item.comentario || ""
      };
    } else {
      // ✅ no existe → va a "Otros"
      nuevosOtros.push({
        nombre: item.producto,
        cantidad: item.cantidad || 1,
        comentario: item.comentario || "",
        categoria: item.categoria || "otros"
      });
    }

  });

  setDatos(nuevoDatos);
  setOtros(nuevosOtros);

  setCategoria("lista");
}


function usarDeNuevo(lista) {
  if (lista.modo) {
    usarCarrito(lista);
    return;
  }
  reutilizarLista(lista);
  avisarConDeshacer("Lista cargada", () => {
    setDatos(datos);
    setOtros(otros);
  });
}

// ✅ vuelve a armar un carrito guardado
// `cual`: una compra presencial también se puede usar en el carrito web.
function usarCarrito({ modo, items }, cual = modo) {
  const anterior = carritos.copia;
  carritos.restaurar({
    ...anterior,
    [cual]: Object.fromEntries(items.filter(i => i.ean && (cual === "presencial" || i.cadena)).map(i => [i.ean, {
      cantidad: i.cantidad,
      ...(i.cadena && { cadena: i.cadena }),
      ...(i.kilos && cual === "presencial" && { kilos: i.kilos }),
      // ✅ con detalle en el comentario, `producto` es el nombre que tiene en el hogar
      ...(i.comentario && { nombre: i.producto })
    }])),
    lista: null,
    sueltos: items.filter(i => !i.ean).map(({ producto, cantidad, comentario }) => ({ producto, cantidad, comentario }))
  });
  ir("buscar");
  setCompra(cual);
  setEnCarrito(true);
  const sinPrecio = cual === "web" ? items.filter(i => i.ean && !i.cadena).length : 0;
  avisarConDeshacer(sinPrecio ? `Carrito cargado, sin ${sinPrecio} que no ${sinPrecio === 1 ? "tenía" : "tenían"} precio` : "Carrito cargado", () => carritos.restaurar(anterior));
}

function vaciarCarrito(cual) {
  const anterior = carritos.copia;
  carritos.reemplazar(cual, {});
  if (cual === "presencial") carritos.reemplazar("lugar", null);
  avisarConDeshacer("Carrito vacío", () => carritos.restaurar(anterior));
}

function enviarCarritos(listas) {
  window.open(`https://wa.me/?text=${encodeURIComponent(listas.map(textoDelCarrito).join("\n\n"))}`);
}

// ✅ se arrepintió de ir: `web` es el carrito web con todo, y `quedan`, lo que la web no tiene
function pasarAWeb(web, quedan) {
  const anterior = carritos.copia;
  carritos.reemplazar("web", web);
  carritos.reemplazar("presencial", quedan);
  if (!Object.keys(quedan).length) carritos.reemplazar("lugar", null);
  setCompra("web");
  window.scrollTo(0, 0);
  avisarConDeshacer("Pasaste a compra web", () => {
    carritos.restaurar(anterior);
    setCompra("presencial");
  });
}

async function guardarCarritos(nuevas) {
  for (const lista of nuevas) {
    await subirLista({ mes, anio, fecha: new Date(), ...lista });
    carritos.reemplazar(lista.modo, {});
    if (lista.modo === "presencial") carritos.reemplazar("lugar", null);
  }
  toast.success("Guardado en el historial");
  ir("listas");
}

async function elegirModo(nuevo) {
  const anterior = modo;
  setModo(nuevo);
  setCategoria(nuevo === "facil" ? "buscar" : anterior === null ? "lista" : "mas");
  setEnCarrito(false);
  window.scrollTo(0, 0);
  try {
    await guardarModo(usuario.email, nuevo);
  } catch (error) {
    console.error(error);
    toast.error("No se pudo guardar el modo. Revisá la conexión");
  }
}

function ir(seccion) {
  setMarcasPorRevisar(null);
  setEnCarrito(false);
  setCategoria(seccion);
  window.scrollTo(0, 0);
}

function formatearFecha(fecha) {
  if (!fecha) return "";

  const f = fecha.toDate ? fecha.toDate() : new Date(fecha);

  const dia = String(f.getDate()).padStart(2, "0");
  const mes = String(f.getMonth() + 1).padStart(2, "0");
  const anio = f.getFullYear();

  const hora = String(f.getHours()).padStart(2, "0");
  const min = String(f.getMinutes()).padStart(2, "0");

  return `${dia}/${mes}/${anio} - ${hora}:${min}`;
}


function obtenerFaltantesFrecuentes() {
  const frecuencia = obtenerFrecuenciaConsecutiva();

  // productos que deberían estar sugeridos
  const sugeridos = productos.filter(
    p => frecuencia[p.nombre] >= 2
  );

  // productos que el usuario ya seleccionó
  const seleccionados = generarLista().map(i => normalizarNombre(i.producto));

  // filtrar los que faltan
  
const faltantes = sugeridos.filter(
  p => !seleccionados.includes(normalizarNombre(p.nombre))
);


  return faltantes;
}

  if (sinPermiso) {
    return (
      <div data-tema={darkMode ? "oscuro" : "claro"} style={{
        minHeight: "100vh",
        padding: 20,
        boxSizing: "border-box",
        textAlign: "center",
        fontFamily: "Arial",
        background: "var(--fondo)",
        color: "var(--tinta)"
      }}>
        <h2 style={{ color: "inherit" }}>🔒 Cuenta sin acceso</h2>
        <p>{usuario.email} no está autorizada para usar esta app.</p>
        <UnirseConCodigo correo={usuario.email} />
        <button
          onClick={() => signOut(auth)}
          style={{
            padding: "10px 16px",
            borderRadius: 8,
            border: "none",
            background: "#17693f",
            color: "white",
            cursor: "pointer"
          }}
        >
          Usar otra cuenta
        </button>
      </div>
    );
  }

  if (modo === null) {
    return (
      <main data-tema={darkMode ? "oscuro" : "claro"} className={`${ancho.app} ${ancho.pregunta}`}>
        <h1 className={estilos.titulo}>¿Cómo querés usar la app?</h1>
        <ElegirModo elegir={elegirModo} />
        <Toaster position="top-center" />
      </main>
    );
  }

  return (
    

<div data-tema={darkMode ? "oscuro" : "claro"} className={categoria === "lista" ? `${ancho.app} ${ancho.conAcciones}` : ancho.app}>


     
{seccion === "precios" && (
  <button className={estilos.volver} onClick={() => ir("listas")}>
    <Icono nombre="volver" /> Historial
  </button>
)}
{["stats", "marcas", "opciones", "personas", "hogar", "cambios", "modo", "guia"].includes(seccion) && !marcasPorRevisar && (
  <button className={estilos.volver} onClick={() => ir("mas")}>
    <Icono nombre="volver" /> Más
  </button>
)}

      {/* CONTENIDO */}
      <div key={seccion} className={["personas", "hogar", "cambios", "modo"].includes(seccion) ? ancho.angosta : undefined} style={{
        animation: "fadeSlide 0.25s ease"
      }}>

        
{seccion === "stats" ? (
  <>
    <Estadisticas listas={listas} productos={productos} />
    {devMode && <BorrarHistorial />}
  </>

) : seccion === "marcas" ? (
  <Marcas
    productos={productos}
    hogar={hogar}
    subirHogar={hogarPorSubir && subirDatosHogar}
    porRevisar={marcasPorRevisar}
    verTodas={() => setMarcasPorRevisar(null)}
    volver={() => setCategoria("comparar")}
    borradores={marcasSinGuardar}
    setBorradores={setMarcasSinGuardar}
  />

) : seccion === "buscar" ? (
  <BuscarPrecio
    opciones={opcionesConNombres}
    texto={precioBuscado}
    setTexto={setPrecioBuscado}
    facil={facil}
    compra={compra}
    setCompra={setCompra}
    pasarAWeb={pasarAWeb}
    vaciarCarritos={vaciarCarrito}
    enviarCarritos={enviarCarritos}
    volverALista={id => comprarLista(id, "presencial")}
    carritos={carritos}
    enCarrito={enCarrito}
    verCarrito={ver => {
      setEnCarrito(ver);
      window.scrollTo(0, 0);
    }}
    productos={productos}
    hogar={hogar}
    guardarCarritos={guardarCarritos}
  />

) : seccion === "precios" ? (
  <Variacion />

) : seccion === "guia" ? (
  <Guia
    facil={facil}
    apagada={guia.apagada}
    apagar={guia.apagar}
    verPaseo={pantalla => {
      setPaseoPedido(pantalla);
      ir(pantalla === "carrito" ? "buscar" : pantalla);
      setEnCarrito(pantalla === "carrito");
    }}
  />

) : seccion === "modo" ? (
  <>
    <h1 className={estilos.titulo}>Modo de uso</h1>
    <ElegirModo actual={modo} elegir={elegirModo} />
  </>

) : seccion === "comparar" ? (
  <Comparador
    listaActual={generarLista()}
    listas={listas.filter(l => !l.modo)}
    productos={productos}
    hogar={hogar}
    opciones={opcionesConNombres}
    ajustes={ajustesComparador}
    setAjustes={setAjustesComparador}
    revisarMarcas={nombres => {
      setMarcasPorRevisar(nombres);
      setCategoria("marcas");
    }}
    guardarCantidades={guardarCantidadesLista}
    pasarAWeb={pasarListaAWeb}
    armarPresencial={armarPresencial}
  />

) : seccion === "opciones" ? (
  <Opciones
    correo={usuario.email.toLowerCase()}
    nombres={nombres}
    guia={guia}
    verModo={() => ir("modo")}
    facil={facil}
    opciones={opciones}
    borrador={opcionesSinGuardar}
    setBorrador={setOpcionesSinGuardar}
  />

) : seccion === "personas" ? (
  <Personas correoPropio={usuario.email} nombres={nombres} />

) : seccion === "hogar" ? (
  <MiHogar correoPropio={usuario.email} nombres={nombres} />

) : seccion === "cambios" ? (
  <Cambios nombres={nombres} />

) : seccion === "listas" ? (
  <Historial
    listas={listas}
    nombres={nombres}
    facil={facil}
    verPrecios={() => ir("precios")}
    reutilizar={usarDeNuevo}
    usarEnWeb={l => usarCarrito(l, "web")}
    comprar={comprarLista}
    enviar={enviarLista}
    descargar={generarPDFLista}
    borrar={eliminarLista}
    formatearFecha={formatearFecha}
  />

) : seccion === "mas" ? (
  <Mas
    ir={ir}
    facil={facil}
    autoSeleccion={autoSeleccion}
    cambiarAutoSeleccion={cambiarAutoSeleccion}
    darkMode={darkMode}
    setDarkMode={setDarkMode}
    devMode={devMode}
    setDevMode={setDevMode}
    correo={usuario.email}
    nombre={miNombre}
    cerrarSesion={cerrarSesion}
  />

) : (
  <Lista
    titulo={`Lista de ${nombreMes(mes)}`}
    productos={productos}
    datos={datos}
    setDatos={setDatos}
    otros={otros}
    setOtros={setOtros}
    agregarProducto={agregarProducto}
    usarExistente={usarExistente}
    hogar={hogar}
    nombres={nombres}
    devMode={devMode}
  />
)}


      </div>


{/* ✅ sin modo elegido todavía no se sabe qué explicar */}
{modo && (
  <Paseo
    key={`paseo-${pantallaGuia}`}
    pantalla={pantallaGuia}
    facil={facil}
    guia={guia}
    pedido={paseoPedido === pantallaGuia}
    terminarPedido={() => setPaseoPedido(null)}
  />
)}
<BarraInferior
  seccion={seccion}
  facil={facil}
  ir={ir}
  cantidad={generarLista().length}
  guardar={guardar}
  enviar={compartir}
  descargar={generarPDF}
  vaciar={borrarSeleccion}
/>
{/* ✅ los nombres los pone quien creó el hogar: a los demás no se les pregunta */}
{faltaNombre && esCreador() && !preguntado && (
  <NombrePersona
    propio
    correo={usuario.email}
    inicial={(usuario.displayName || "").split(" ")[0]}
    cerrar={() => setPreguntado(true)}
  />
)}
{preguntandoCompra && (
  <Hoja titulo="¿Cómo vas a comprar esta lista?" cerrar={() => setPreguntandoCompra(false)}>
    <Fila icono="web" texto="Compra web" detalle="Compara los precios y arma los carritos" alTocar={() => guardarLista("web")} />
    <Fila icono="local" texto="Compra presencial" detalle="Te dice a dónde conviene ir y arma el carrito" alTocar={() => guardarLista("presencial")} />
    <Fila icono="tilde" texto="Todavía no sé" detalle="Se guarda igual" alTocar={() => guardarLista(null)} />
  </Hoja>
)}
<Toaster position="top-center" />
    </div>


  );
}