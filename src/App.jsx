import jsPDF from "jspdf";
import { FaWhatsapp } from "react-icons/fa";
import { useEffect, useState } from "react";
import { collection, addDoc, onSnapshot, deleteDoc, doc} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { auth, db } from "./services/firebase";
import { Toaster } from "react-hot-toast";
import toast from "react-hot-toast";
import {
  guardarCantidades,
  guardarProducto,
} from "./services/db";
import { aplicarCantidades } from "./utils/comparador";
import { cargarHogar, escucharOpciones, subirHogar } from "./services/hogar";
import { obtenerPeriodoLista } from "./utils/fecha";
import {
  compararMasRecientes,
  compararPorProducto,
  formatearItem,
  normalizarItem
} from "./utils/items";
import { escribirCategorias, escribirTexto } from "./utils/pdf";
import { proponerMarcas } from "./utils/marcas";
import { completarOpciones } from "./utils/opciones";
import { buscarIgual, buscarSimilar, normalizarNombre } from "./utils/similares";

import CategoryView from "./components/CategoryView";
import Otros from "./components/Otros";
import Estadisticas from "./components/Estadisticas";
import Marcas from "./components/Marcas";
import Opciones from "./components/Opciones";
import Comparador from "./components/Comparador";

export default function App({ usuario }) {

  // 🔥 Fecha
  const { mes, anio } = obtenerPeriodoLista();

  // ✅ ESTADOS
  const [productos, setProductos] = useState([]);
  const [categoria, setCategoria] = useState("alimentos");
  const [datos, setDatos] = useState({});
  const [otros, setOtros] = useState([]);
  const [listas, setListas] = useState([]);
  const [autoSeleccion, setAutoSeleccion] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [devMode, setDevMode] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [password, setPassword] = useState("");
  const [sinPermiso, setSinPermiso] = useState(false);
  const [guardandoProductos, setGuardandoProductos] = useState(false);
  const [hogar, setHogar] = useState(null);
  const [hogarPorSubir, setHogarPorSubir] = useState(null);
  const [opciones, setOpciones] = useState(null);
  const [opcionesSinGuardar, setOpcionesSinGuardar] = useState(null);
  const [marcasPorRevisar, setMarcasPorRevisar] = useState(null);
  const [ajustesComparador, setAjustesComparador] = useState({ cantidades: {}, forzados: {}, fijadas: {} });
  const [marcasSinGuardar, setMarcasSinGuardar] = useState({});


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

  // ✅ TEMA
  const theme = {
    background: darkMode ? "#121212" : "#ffffff",
    text: darkMode ? "#ffffff" : "#000000",
    subText: darkMode ? "#bbbbbb" : "#666",
    card: darkMode ? "#1e1e1e" : "#f0f0f0"
  };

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
  const unsubscribe = onSnapshot(collection(db, "productos"), (snapshot) => {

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
  const unsubscribe = onSnapshot(collection(db, "listas"), (snapshot) => {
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



function obtenerFrecuencia() {
  const contador = {};

  listas.forEach(l => {
    if (!l?.items) return;

    l.items.forEach(i => {
      contador[i.producto] =
        (contador[i.producto] || 0) + 1;
    });
  });

  return contador;
}



function generarTextoLista(items) {
  const alimentos = [];
  const limpieza = [];
  const otros = [];

  // ✅ orden alfabético dentro de cada categoría
  const ordenados = [...items].sort(compararPorProducto);

  ordenados.forEach(i => {
    const prod = productos.find(p => p.nombre === i.producto);

    
const linea = formatearItem(i);

    if (prod?.categoria === "alimentos") {
      alimentos.push(linea);
    } else if (prod?.categoria === "limpieza") {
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
 



  function generarEstadisticas() {
    const frecuencia = obtenerFrecuencia();

    const ordenado = Object.entries(frecuencia)
      .sort((a, b) => b[1] - a[1]);

    return {
      masComprados: ordenado.slice(0, 5),
      menosComprados: ordenado.slice(-5).reverse(),
      total: ordenado
    };
  }

  const stats = listas.length > 0 ? generarEstadisticas() : null;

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
      toast.success("Cantidades actualizadas. Se guardan con la lista, al tocar Guardar.");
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

  // ✅ reemplaza lo escrito en "Otros" por el producto del catálogo
  function usarExistente(o, producto) {
    seleccionarProducto(producto, o);
    setOtros(prev => prev.filter(x => x !== o));
    toast.success(`${producto.nombre} seleccionado`);
  }


async function guardar() {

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
          onClick={async () => {
            await guardarLista();
            toast.dismiss(t.id);
          }}
          
style={{
    padding: "6px 10px",
    borderRadius: 6,
    border: "none",
    background: "#4CAF50",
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

  // ✅ si no hay faltantes → guardar directo
  await guardarLista();
}

async function guardarLista() {
  const lista = {
    mes,
    anio,
    fecha: new Date(),
    items: generarLista()
  };

  await addDoc(collection(db, "listas"), lista);

  setOtros([]);
  toast.success("✅ Guardado");
}


function borrarSeleccion() {
  if (confirm("¿Borrar toda la selección?")) {
    setDatos({});
    setOtros([]);
  }
}



async function eliminarLista(id) {
  toast((t) => (
    <div>
      ¿Eliminar esta lista?
      <br /><br />

      <button
        onClick={async () => {
          await deleteDoc(doc(db, "listas", id));
          toast.dismiss(t.id);
          toast.success("🗑️ Lista eliminada");
        }}
        style={{
          marginRight: 6,
          padding: "6px 10px",
          borderRadius: 6,
          border: "none",
          background: "#f44336",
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





async function guardarProductos() {
  const aGuardar = otros.filter(
    o => o.nombre?.trim() && (o.categoria || "otros") !== "otros"
  );

  if (!aGuardar.length) {
    toast("Escribí un producto y elegí 🍎 o 🧼 para guardarlo");
    return;
  }

  const catalogo = [...productos];
  const listos = new Set();
  setGuardandoProductos(true);

  try {
    for (const o of aGuardar) {
      const nombre = o.nombre.trim();
      let producto = buscarIgual(nombre, catalogo);

      if (!producto) {
        const similar = buscarSimilar(nombre, catalogo);

        if (similar && !confirm(
          `"${nombre}" se parece a "${similar.nombre}", que ya existe. ¿Agregarlo igual como producto nuevo?`
        )) continue;

        const nuevo = { nombre, categoria: o.categoria };
        // ✅ lo que ya se compró queda vinculado con sus marcas
        const propuesta = !o.sinVincular && proponerMarcas(nombre, hogar, catalogo);
        if (propuesta) nuevo.marcas = propuesta.marcas;
        producto = { ...nuevo, id: await guardarProducto(nuevo) };
        catalogo.push(producto);
      }

      seleccionarProducto(producto, o);
      listos.add(o);
    }

    if (listos.size) toast.success("✅ Productos guardados");
  } catch (error) {
    console.error(error);
    toast.error("No se pudieron guardar todos los productos");
  } finally {
    // ✅ los que no se guardaron quedan para revisar
    setOtros(prev => prev.filter(o => !listos.has(o)));
    setGuardandoProductos(false);
  }
}



  
function generarTexto() {
  return generarTextoLista(generarLista());
}


  function compartir() {
    window.open(`https://wa.me/?text=${encodeURIComponent(generarTexto())}`);
  }

  function generarPDF() {
    const doc = new jsPDF();
    escribirTexto(doc, generarTexto());
    doc.save("lista.pdf");
  }

  // ✅ UI BUTTONS
  
  function btn(active) {
    return {
      flex: "1 1 0",
      minWidth: 0,
      padding: "8px 0",
      borderRadius: 12,
      border: "none",
      background: active ? "#4CAF50" : theme.card,
      color: active ? "white" : theme.text,
      fontSize: 11,
      textAlign: "center",
      lineHeight: "1.2",
      transition: "0.2s",
      boxShadow: active
        ? "0 4px 10px rgba(0,0,0,0.2)"
        : "none"
    };
  }


  function actionBtn(color) {
    return {
      flex: "0 0 auto",
      padding: 8,
      borderRadius: 12,
      border: "none",
      background: color,
      color: "white",
      fontSize: 12,
      fontWeight: 600,  
      fontFamily: "var(--sans)", 
      display: "flex",
      flexDirection: "column",
      alignItems:"center",
      justifyContent:"center",
      gap:2,
      letterSpacing: "-0.2px"

    };
  }
  



function enviarLista(lista) {
  
const itemsNormalizados = lista.items.map(i => ({
  producto: i.producto,
  cantidad: i.cantidad || 1,
  comentario: i.comentario || ""
}));

const texto = generarTextoLista(itemsNormalizados);


  window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`);
}



function generarPDFLista(lista) {
  const doc = new jsPDF();

  const { alimentos, limpieza, otros } = agruparItemsPDF(lista.items);

  escribirCategorias(doc, [
    { titulo: "Alimentos:", items: alimentos },
    { titulo: "Limpieza:", items: limpieza },
    { titulo: "Otros:", items: otros }
  ]);

  doc.save(`lista-${lista.mes}-${lista.anio}.pdf`);
}

function agruparItemsPDF(items) {
  const alimentos = [];
  const limpieza = [];
  const otros = [];

  items.forEach(i => {
    const prod = productos.find(p => p.nombre === i.producto);

    if (prod?.categoria === "alimentos") {
      alimentos.push(i);
    } else if (prod?.categoria === "limpieza") {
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

  setCategoria("alimentos");
}


function handleReutilizar(lista) {
  const confirmar = window.confirm("¿Reutilizar esta lista?");

  if (!confirmar) return;

  reutilizarLista(lista);
  toast.success("✅ Lista cargada");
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
      <div style={{
        minHeight: "100vh",
        padding: 20,
        boxSizing: "border-box",
        textAlign: "center",
        fontFamily: "Arial",
        background: theme.background,
        color: theme.text
      }}>
        <h2 style={{ color: "inherit" }}>🔒 Cuenta sin acceso</h2>
        <p>{usuario.email} no está autorizada para usar esta app.</p>
        <button
          onClick={() => signOut(auth)}
          style={{
            padding: "10px 16px",
            borderRadius: 8,
            border: "none",
            background: "#4CAF50",
            color: "white",
            cursor: "pointer"
          }}
        >
          Usar otra cuenta
        </button>
      </div>
    );
  }

  return (
    

<div style={{
  width: "100%",
  maxWidth: 480,
  minWidth: 320,
  margin: "0 auto",
  padding: 15,
  paddingBottom: 100,
  fontFamily: "Arial",

  background: theme.background,
  color: theme.text,
  minHeight: "100vh",

  transition: "0.3s",

  // ✅ RESPONSIVE FIX
  boxSizing: "border-box",
  overflowX: "hidden"
}}>


     
{/* HEADER */}
<div
  style={{
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    position: "relative"   // ✅ clave para centrar
  }}
>

  {/* IZQUIERDA → DEV Y OPCIONES */}
  <div>
  <button
    

onClick={() => {
  if (devMode) {
    setDevMode(false);
  } else {
    setShowLogin(true);
  }
}}


    style={{
      background: devMode ? "#ff9800" : "transparent",
      border: "none",
      color: theme.text,
      fontSize: 18,
      cursor: "pointer"
    }}
  >
    🛠️
  </button>

  <button
    onClick={() => setCategoria(categoria === "opciones" ? "alimentos" : "opciones")}
    title="Opciones"
    aria-label="Opciones"
    style={{
      background: categoria === "opciones" ? "#4CAF50" : "transparent",
      border: "none",
      borderRadius: 8,
      color: theme.text,
      fontSize: 18,
      cursor: "pointer"
    }}
  >
    ⚙️
  </button>
  </div>

  {/* CENTRO → TÍTULO */}
  <h2
    style={{
      position: "absolute",
      left: "50%",
      transform: "translateX(-50%)",
      fontWeight: 600,
      letterSpacing: "-0.3px",
      margin: 0
    }}
  >
    🛒 Compras
  </h2>

  {/* DERECHA → DARK MODE Y SESIÓN */}
  <div>
    <button
      onClick={() => setDarkMode(!darkMode)}
      style={{
        background: "none",
        border: "none",
        color: theme.text,
        fontSize: 20,
        cursor: "pointer"
      }}
    >
      {darkMode ? "☀️" : "🌙"}
    </button>

    <button
      onClick={cerrarSesion}
      title={`Cerrar sesión (${usuario.email})`}
      aria-label="Cerrar sesión"
      style={{
        background: "none",
        border: "none",
        color: theme.text,
        fontSize: 20,
        cursor: "pointer"
      }}
    >
      🚪
    </button>
  </div>

</div>


{showLogin && (
  <div
    style={{
      position: "fixed",
      top: 0,
      left: 0,
      width: "100%",
      height: "100%",
      background: "rgba(0,0,0,0.4)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 1000
    }}
  >
    <div
      style={{
        background: theme.background,
        color: theme.text,
        padding: "24px 20px",
        borderRadius: 12,
        width: 300,
        textAlign: "center",
        boxShadow: "0 4px 20px rgba(0,0,0,0.2)",
        lineHeight: "1.4"
      }}
    >
      <h3 style={{ marginBottom: 10 }}>Modo administrador</h3>

      <input
        type="password"
        placeholder="Código"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        style={{
          width: "100%",
          padding: 10,
          borderRadius: 8,
          marginTop: 6,
          marginBottom: 12,
          border: "1px solid #ccc",
          boxSizing: "border-box"
        }}
      />

      <button
        onClick={() => {
          if (password === "4321") {   // 🔑 cambiá tu código
            setDevMode(true);
            setShowLogin(false);
            setPassword("");
          } else {
            toast.error("Código incorrecto");
          }
        }}
        style={{
          width: "100%",
          padding: 8,
          borderRadius: 8,
          background: "#4CAF50",
          color: "white",
          border: "none",
          marginBottom: 5,
          cursor: "pointer"
        }}
      >
        Ingresar
      </button>

      <button
        onClick={() => {
          setShowLogin(false);
          setPassword("");
        }}
        style={{
          width: "100%",
          padding: 6,
          borderRadius: 8,
          border: "none",
          background: "#ccc",
          cursor: "pointer"
        }}
      >
        Cancelar
      </button>
    </div>
  </div>
)}



      <p style={{ textAlign: "center", color: theme.subText }}>
        {mes}/{anio}
      </p>
      <div style={{
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  marginBottom: 15,
  padding: 10,
  borderRadius: 10,
  background: theme.card
}}>

  <span style={{ fontSize: 14 }}>
    🤖 Auto selección
  </span>

  <label style={{
    position: "relative",
    display: "inline-block",
    width: 40,
    height: 20
  }}>

    <input
      type="checkbox"
      checked={autoSeleccion}
      onChange={() => {
        // ✅ al desactivarla → limpiar la selección
        if (autoSeleccion) setDatos({});
        setAutoSeleccion(!autoSeleccion);
      }}
      style={{ opacity: 0, width: 0, height: 0 }}
    />

    <span style={{
      position: "absolute",
      cursor: "pointer",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: autoSeleccion ? "#4CAF50" : "#ccc",
      borderRadius: 20,
      transition: "0.3s"
    }} />

    <span style={{
      position: "absolute",
      height: 16,
      width: 16,
      left: autoSeleccion ? 22 : 2,
      bottom: 2,
      backgroundColor: "white",
      borderRadius: "50%",
      transition: "0.3s"
    }} />

  </label>

</div>

      {/* CATEGORÍAS */}
      <div style={{ display: "flex", gap: 4, marginBottom: 15 }}>        
        <button style={btn(categoria==="alimentos")} onClick={()=>setCategoria("alimentos")}>🍎 <br/>Alimentos</button>
        <button style={btn(categoria==="limpieza")} onClick={()=>setCategoria("limpieza")}>🧼<br/>Limpieza</button>
        <button style={btn(categoria==="otros")} onClick={()=>setCategoria("otros")}>➕<br/> Otros</button>
        <button style={btn(categoria==="stats")} onClick={()=>setCategoria("stats")}>📊<br/> Stats</button>
        <button style={btn(categoria==="marcas")} onClick={()=>{ setMarcasPorRevisar(null); setCategoria("marcas"); }}>🏷️<br/> Marcas</button>
        <button style={btn(categoria==="listas")} onClick={() => setCategoria("listas")}>📁 <br/>Listas</button>

      </div>

      
      {/* CONTENIDO */}
      <div key={categoria} style={{
        animation: "fadeSlide 0.25s ease"
      }}>

        
{categoria === "otros" ? (
 
  <Otros
    otros={otros}
    setOtros={setOtros}
    guardarProductos={guardarProductos}
    guardando={guardandoProductos}
    productos={productos}
    usarExistente={usarExistente}
    hogar={hogar}
    theme={theme}
    devMode={devMode}
  />

) : categoria === "stats" ? (
  <Estadisticas stats={stats} productos={productos} />

) : categoria === "marcas" ? (
  <Marcas
    productos={productos}
    hogar={hogar}
    subirHogar={hogarPorSubir && subirDatosHogar}
    porRevisar={marcasPorRevisar}
    verTodas={() => setMarcasPorRevisar(null)}
    volver={() => setCategoria("comparar")}
    borradores={marcasSinGuardar}
    setBorradores={setMarcasSinGuardar}
    theme={theme}
  />

) : categoria === "comparar" ? (
  <Comparador
    listaActual={generarLista()}
    listas={listas}
    productos={productos}
    hogar={hogar}
    opciones={opciones}
    ajustes={ajustesComparador}
    setAjustes={setAjustesComparador}
    revisarMarcas={nombres => {
      setMarcasPorRevisar(nombres);
      setCategoria("marcas");
    }}
    guardarCantidades={guardarCantidadesLista}
    theme={theme}
  />

) : categoria === "opciones" ? (
  <Opciones
    opciones={opciones}
    borrador={opcionesSinGuardar}
    setBorrador={setOpcionesSinGuardar}
    volver={() => setCategoria("alimentos")}
    theme={theme}
  />

) : categoria === "listas" ? (

  <div>
    {listas.map(l => (
      <div key={l.id} style={{
        padding: 10,
        marginBottom: 10,
        background: theme.card,
        borderRadius: 10
      }}>

        
<div style={{ fontSize: 14 }}>
  <b>
    {l.mes}/{l.anio} — {formatearFecha(l.fecha)}
  </b>
</div>


        <div style={{ fontSize: 13, marginTop: 5 }}>
          {l.items?.slice(0, 3).map(i => i.producto).join(", ")}
          {l.items?.length > 3 && "..."}
        </div>

<div style={{ display: "flex", gap: 6, marginTop: 8 }}>

  <button
    onClick={() => enviarLista(l)}
    style={{
      flex: 1,
      padding: 6,
      borderRadius: 6,
      border: "none",
      background: "#25D366",
      color: "white",
      cursor: "pointer"
    }}
  >
    📩 Enviar
  </button>

  <button
    onClick={() => generarPDFLista(l)}
    style={{
      flex: 1,
      padding: 6,
      borderRadius: 6,
      border: "none",
      background: "#2196F3",
      color: "white",
      cursor: "pointer"
    }}
  >
    📄 PDF
  </button>
  

<button
  onClick={() => eliminarLista(l.id)}
  style={{
    flex: 1,
    padding: 6,
    borderRadius: 6,
    border: "none",
    background: "#f44336",
    color: "white",
    cursor: "pointer"
  }}
>
  🗑️ Borrar
</button>
<button
  onClick={() => reutilizarLista(l)}
  style={{
    flex: 1,
    padding: 6,
    borderRadius: 6,
    border: "none",
    background: "#FF9800",
    color: "white",
    cursor: "pointer"
  }}
>
  🔄 Reutilizar
</button>

</div>


      </div>
    ))}
  </div>

) : (
  <CategoryView
    productos={productos}
    categoria={categoria}
    datos={datos}
    setDatos={setDatos}
    theme={theme}
    devMode={devMode}
  />
)}


      </div>


      {/* BOTTOM BAR */}
      {/* ✅ BOTTOM BAR PRO */}


<div style={{
  position: "fixed",
  bottom: 0,
  left: "50%",              
  transform: "translateX(-50%)", 
  width: "calc(100% - 30px)",
  maxWidth: 450,
  // ✅ acá "Guardar" es la lista del mes: en estas pantallas confunde
  display: ["marcas", "opciones", "comparar"].includes(categoria) ? "none" : "flex",
  justifyContent: "space-between",
  gap: 8,
  padding: "6px 8px",
  background: theme.background,
  borderTop: "1px solid var(--border)",
  zIndex: 1000,      
  boxShadow: "0 -2px 10px rgba(0,0,0,0.2)"
}}>

<button style={actionBtn("#f44336")} onClick={borrarSeleccion}>
  <span style={{
    height: 22,
    display: "flex",
    alignItems: "center",
    justifyContent: "center"
  }}>
    🗑️
  </span>
  <span>Borrar</span>
</button>





<button style={actionBtn("#4CAF50")} onClick={guardar}>
  <span style={{
    height: 22,
    display: "flex",
    alignItems: "center",
    justifyContent: "center"
  }}>
    💾
  </span>
  <span>Guardar</span>
</button>



  

<button style={actionBtn("#9c27b0")} onClick={() => setCategoria("comparar")}>
  <span style={{
    height: 22,
    display: "flex",
    alignItems: "center",
    justifyContent: "center"
  }}>
    💲
  </span>
  <span>Comparar</span>
</button>

<button style={actionBtn("#25D366")} onClick={compartir}>
  <span style={{
    height: 22,
    display: "flex",
    alignItems: "center",
    justifyContent: "center"
  }}>
    <FaWhatsapp style={{ fontSize: 18 }} />
  </span>
  <span>Enviar</span>
</button>



 

<button style={actionBtn("#2196F3")} onClick={generarPDF}>
  <span style={{
    height: 22,
    display: "flex",
    alignItems: "center",
    justifyContent: "center"
  }}>
    📄
  </span>
  <span>PDF</span>
</button>


</div>
<Toaster position="top-center" />
    </div>


  );
}