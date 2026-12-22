import jsPDF from "jspdf";
import { FaWhatsapp } from "react-icons/fa";
import { useEffect, useState } from "react";
import { collection, addDoc, onSnapshot, deleteDoc, doc} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { auth, db } from "./services/firebase";
import { Toaster } from "react-hot-toast";
import toast from "react-hot-toast";
import {
  guardarProducto,
} from "./services/db";
import { obtenerPeriodoLista } from "./utils/fecha";
import {
  compararMasRecientes,
  compararPorProducto,
  normalizarItem
} from "./utils/items";

import CategoryView from "./components/CategoryView";
import Otros from "./components/Otros";
import Estadisticas from "./components/Estadisticas";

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
useEffect(() => {
  if (!otros.length) return;

  setDatos(prev => {
    const nuevo = { ...prev };

    otros.forEach(o => {
      if (!o.nombre) return;

      const prodExistente = productos.find(
        p => p.nombre.toLowerCase() === o.nombre.toLowerCase()
      );

      if (prodExistente) {
        // ✅ ya existe → asignar al ID correcto
        nuevo[prodExistente.id] = {
          producto: o.nombre,
          checked: true,
          cantidad: o.cantidad || 1,
          comentario: o.comentario || ""
        };
      }
    });

    return nuevo;
  });

}, [otros, productos]);
``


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

  // ✅ si está desactivado → limpiar todo
  if (!autoSeleccion) {
    setDatos({});
    return;
  }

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

    
const linea = i.comentario && i.comentario.trim() !== ""
  ? `- ${i.producto} x${i.cantidad} (${i.comentario})`
  : `- ${i.producto} x${i.cantidad}`;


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
        comentario: d.comentario || ""
      }));

    // ✅ si el producto ya está seleccionado, no repetirlo
    const seleccionados = new Set(items.map(i => i.producto.toLowerCase()));

    otros.forEach(o => {
      if (o.nombre && !seleccionados.has(o.nombre.toLowerCase())) {
        items.push(normalizarItem(o));
      }
    });

    return items;
  }

  function obtenerOtrosNuevos() {
    return otros.filter(o =>
      o.nombre && !productos.find(p => p.nombre === o.nombre)
    );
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
  const nuevos = obtenerOtrosNuevos();

  for (const p of nuevos) {
    if (p.categoria !== "otros") {

      
if (!productos.find(
  prod => prod.nombre.toLowerCase() === p.nombre.toLowerCase()
)){

        await guardarProducto({
          nombre: p.nombre,
          categoria: p.categoria
        });
      }

      setDatos(prev => ({
        ...prev,
        
        [p.id]: {
          producto: p.nombre,
          checked: true,
          cantidad: p.cantidad || 1,
          comentario: p.comentario || ""
        }
      }));
    }
  }

  setOtros(prev => prev.filter(o => o.categoria === "otros"));

  alert("✅ Productos guardados");
}



  
function generarTexto() {
  return generarTextoLista(generarLista());
}


  function compartir() {
    window.open(`https://wa.me/?text=${encodeURIComponent(generarTexto())}`);
  }

  function generarPDF() {
    const doc = new jsPDF();
    doc.text(generarTexto(), 10, 10);
    doc.save("lista.pdf");
  }

  // ✅ UI BUTTONS
  
  function btn(active) {
    return {
      flex: "1 1 0",
      minWidth: 0,
      padding: "8px 4px",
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

  const marginX = 10;
  const marginY = 10;
  const lineHeight = 6;

  const colWidth = 90;

  let y = marginY;

  
const itemsNormalizados = lista.items.map(i => ({
  producto: i.producto,
  cantidad: i.cantidad || 1,
  comentario: i.comentario || ""
}));

const { alimentos, limpieza, otros } = agruparItemsPDF(itemsNormalizados);


 function renderCategoria(titulo, items) {
  if (!items.length) return;
   items.sort((a, b) => 
    a.producto.localeCompare(b.producto, 'es', { sensitivity: 'base' })
  );


  const mitad = Math.ceil(items.length / 2);

  const col1 = items.slice(0, mitad);
  const col2 = items.slice(mitad);

  const x1 = marginX;
  const x2 = marginX + colWidth;

  // ✅ título
  doc.setFont("helvetica", "bold");
  doc.text(titulo, x1, y);
  y += lineHeight;

  doc.setFont("helvetica", "normal");

  let y1 = y;
  let y2 = y;

  col1.forEach(i => {
    
const linea =
  i.comentario && i.comentario.trim() !== ""
    ? `- ${i.producto} x${i.cantidad} (${i.comentario})`
    : `- ${i.producto} x${i.cantidad}`;

doc.text(linea, x1, y1);

    y1 += lineHeight;
  });

  col2.forEach(i => {
    
const linea =
  i.comentario && i.comentario.trim() !== ""
    ? `- ${i.producto} x${i.cantidad} (${i.comentario})`
    : `- ${i.producto} x${i.cantidad}`;

doc.text(linea, x2, y2);

    y2 += lineHeight;
  });

  // ✅ avanzar al final más bajo de ambas columnas
  y = Math.max(y1, y2) + lineHeight * 2;
}

  renderCategoria("Alimentos:", alimentos);
  renderCategoria("Limpieza:", limpieza);
  renderCategoria("Otros:", otros);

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
  const seleccionados = Object.values(datos)
    .filter(d => d?.checked)
    .map(d => d.producto.toLowerCase());

  // filtrar los que faltan
  
const faltantes = sugeridos.filter(
  p => !seleccionados.includes(p.nombre.toLowerCase())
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

  {/* IZQUIERDA → DEV */}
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
      onChange={() => setAutoSeleccion(!autoSeleccion)}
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
      <div style={{ display: "flex", gap: 6, marginBottom: 15, padding: "0 8px" }}>        
        <button style={btn(categoria==="alimentos")} onClick={()=>setCategoria("alimentos")}>🍎 <br/>Alimentos</button>
        <button style={btn(categoria==="limpieza")} onClick={()=>setCategoria("limpieza")}>🧼<br/>Limpieza</button>
        <button style={btn(categoria==="otros")} onClick={()=>setCategoria("otros")}>➕<br/> Otros</button>
        <button style={btn(categoria==="stats")} onClick={()=>setCategoria("stats")}>📊<br/> Stats</button>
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
    devMode={devMode}
  />

) : categoria === "stats" ? (
  <Estadisticas stats={stats} productos={productos} />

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
   display: "flex",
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