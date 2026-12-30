// Todo se guarda en este iPhone, en IndexedDB, como un solo registro.
const abrir = () => new Promise((ok, mal) => {
  const p = indexedDB.open('habitos', 1);
  p.onupgradeneeded = () => p.result.createObjectStore('datos');
  p.onsuccess = () => ok(p.result);
  p.onerror = () => mal(p.error);
});
let conexion;
async function usar(modo, hacer) {
  conexion ??= abrir();
  let db;
  try { db = await conexion; } catch (e) { conexion = undefined; throw e; }
  db.onclose = () => { conexion = undefined; };
  return new Promise((ok, mal) => {
    const t = db.transaction('datos', modo);
    const r = hacer(t.objectStore('datos'));
    t.oncomplete = () => ok(r.result);
    t.onerror = t.onabort = () => mal(t.error);
  });
}
export const leer = (clave) => usar('readonly', (s) => s.get(clave));
export const guardar = (clave, valor) => usar('readwrite', (s) => s.put(valor, clave));
