// Ignora mayúsculas, tildes, signos y espacios de más.
export function normalizarNombre(nombre = "") {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function singular(palabra) {
  if (palabra.length > 4 && /[^aeiou]es$/.test(palabra)) return palabra.slice(0, -2);
  if (palabra.length > 3 && palabra.endsWith("s")) return palabra.slice(0, -1);
  return palabra;
}

// Cantidad de letras que hay que cambiar, agregar o quitar.
function distancia(a, b) {
  let fila = Array.from({ length: b.length + 1 }, (_, i) => i);

  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++) {
      nueva[j] = Math.min(
        fila[j] + 1,
        nueva[j - 1] + 1,
        fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    fila = nueva;
  }

  return fila[b.length];
}

function palabrasParecidas(a, b) {
  if (a === b || singular(a) === singular(b)) return true;
  if (/\d/.test(a + b)) return false;

  const largo = Math.min(a.length, b.length);
  if (largo < 4) return false;
  return distancia(a, b) <= (largo >= 8 ? 2 : 1);
}

// "Pan" y "Pan rallado" no son similares: tienen distinta cantidad de palabras.
export function sonSimilares(nombreA, nombreB) {
  const a = normalizarNombre(nombreA);
  const b = normalizarNombre(nombreB);
  if (!a || !b) return false;
  if (a.replaceAll(" ", "") === b.replaceAll(" ", "")) return true;

  const palabrasA = a.split(" ");
  const palabrasB = b.split(" ");
  if (palabrasA.length !== palabrasB.length) return false;

  const ordenar = palabras => palabras.map(singular).sort().join(" ");
  return ordenar(palabrasA) === ordenar(palabrasB)
    || palabrasA.every((p, i) => palabrasParecidas(p, palabrasB[i]));
}

export function buscarIgual(nombre, productos) {
  const buscado = normalizarNombre(nombre);
  if (!buscado) return undefined;
  return productos.find(p => normalizarNombre(p.nombre) === buscado);
}

export function buscarSimilar(nombre, productos) {
  return productos.find(p => sonSimilares(nombre, p.nombre));
}
