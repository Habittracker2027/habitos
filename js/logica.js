// Fechas, metas semanales, racha y puntaje. Sin interfaz, para poder probarlo.
// Un hábito: { id, nombre, detalle, grupo, desde, hasta, cantidad, metas: [{ desde, min, max }] }. min 7 = todos los días.
// cantidad: cuántas veces al día hay que hacerlo (1 = se tacha una vez).

// Las fechas son textos AAAA-MM-DD y se operan en UTC, así no dependen de la zona horaria.
// Se recuerdan las ya convertidas: la gráfica repasa las mismas miles de veces.
const numeros = new Map(), textos = new Map();
function enMs(f) {
  let n = numeros.get(f);
  if (n === undefined) { n = Date.UTC(+f.slice(0, 4), f.slice(5, 7) - 1, +f.slice(8, 10)); numeros.set(f, n); }
  return n;
}
function deMs(ms) {
  let f = textos.get(ms);
  if (f === undefined) { f = Number.isNaN(ms) ? '' : new Date(ms).toISOString().slice(0, 10); textos.set(ms, f); }
  return f;
}
export const fechaLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const sumarDias = (f, n) => deMs(enMs(f) + n * 864e5);
export const diasEntre = (a, b) => Math.round((enMs(b) - enMs(a)) / 864e5);
export const lunesDe = (f) => sumarDias(f, -((new Date(enMs(f)).getUTCDay() + 6) % 7));
export const esFecha = (f) => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f) && deMs(enMs(f)) === f;

export const hecho = (e, id, f) => Boolean(e.marcas[f]?.includes(id));
// `marcas` dice qué días quedaron cumplidos; `cantidades` guarda la cuenta de los que se cuentan.
// Así, cambiar la meta diaria no altera los días que ya se cumplieron.
export const cuantos = (e, h, f) => e.cantidades?.[f]?.[h.id] ?? (hecho(e, h.id, f) ? h.cantidad || 1 : 0);
export function marcar(e, id, f, si) {
  const otras = (e.marcas[f] ?? []).filter((x) => x !== id);
  if (si) otras.push(id);
  if (otras.length) e.marcas[f] = otras; else delete e.marcas[f];
}
export function ponerCantidad(e, h, f, n) {
  e.cantidades ??= {};
  const dia = { ...e.cantidades[f] };
  if (n > 0) dia[h.id] = Math.min(n, 99); else delete dia[h.id];
  if (Object.keys(dia).length) e.cantidades[f] = dia; else delete e.cantidades[f];
  marcar(e, h.id, f, n >= h.cantidad);
}
export const inicioDe = (e, h) => (h.desde > e.inicio ? h.desde : e.inicio);
export const activo = (e, h, f) => f >= inicioDe(e, h) && (!h.hasta || f < h.hasta);
export function metaEn(h, f) {
  const lunes = lunesDe(f);
  return h.metas.filter((m) => m.desde <= lunes).at(-1) ?? h.metas[0];
}
export function cuenta(e, id, desde, hasta) {
  let n = 0;
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) if (hecho(e, id, f)) n += 1;
  return n;
}
const proporcional = (min, dias) => (dias >= 7 ? min : Math.floor((min * dias) / 7));

// ¿Este hábito deja bien el día? Los diarios, si se hicieron. Los semanales solo fallan
// el día en que, por no hacerlo, el mínimo de la semana deja de ser alcanzable.
export function cumple(e, h, f) {
  if (hecho(e, h.id, f)) return true;
  const { min } = metaEn(h, f);
  if (min === 7) return false;
  const lunes = lunesDe(f), domingo = sumarDias(lunes, 6);
  const primero = inicioDe(e, h) > lunes ? inicioDe(e, h) : lunes;
  const objetivo = proporcional(min, diasEntre(primero, domingo) + 1);
  const llevaba = f > primero ? cuenta(e, h.id, primero, sumarDias(f, -1)) : 0;
  const quedan = diasEntre(f, domingo);
  return llevaba + quedan + 1 < objetivo || llevaba + quedan >= objetivo;
}
export const pendientes = (e, f) => e.habitos.filter((h) => activo(e, h, f) && !cumple(e, h, f));

// Suma cada día completo. Perdona un día fallado por semana: ese día no suma ni rompe.
export function racha(e, hoy) {
  let actual = 0, mejor = 0, perdonado = false;
  for (let f = e.inicio; f <= hoy; f = sumarDias(f, 1)) {
    if (f === lunesDe(f)) perdonado = false;
    if (!e.habitos.some((h) => activo(e, h, f))) continue;
    if (!pendientes(e, f).length) { actual += 1; mejor = Math.max(mejor, actual); }
    else if (f < hoy) { if (perdonado) actual = 0; else perdonado = true; }
  }
  return { actual, mejor, perdonado };
}

// Parte de la meta cumplida en los 7 días que terminan en f, de 0 a 1.
export function ritmo(e, h, f) {
  if (!activo(e, h, f)) return null;
  const hace7 = sumarDias(f, -6);
  const desde = inicioDe(e, h) > hace7 ? inicioDe(e, h) : hace7;
  const objetivo = proporcional(metaEn(h, f).min, diasEntre(desde, f) + 1);
  return objetivo ? Math.min(1, cuenta(e, h.id, desde, f) / objetivo) : null;
}
export function puntaje(e, f) {
  const r = e.habitos.map((h) => ritmo(e, h, f)).filter((x) => x !== null);
  return r.length ? Math.round((100 * r.reduce((a, b) => a + b, 0)) / r.length) : null;
}
export function rango(e, dias, hoy) {
  const desde = [sumarDias(hoy, 1 - dias), e.inicio].sort().at(-1);
  const fs = [];
  for (let f = desde; f <= hoy; f = sumarDias(f, 1)) fs.push(f);
  return fs;
}

// Promedio de cada mes, { '2027-01': 81 }. valores va en el mismo orden que las fechas.
export function porMes(fechas, valores) {
  const m = {};
  fechas.forEach((f, i) => { if (valores[i] !== null) (m[f.slice(0, 7)] ??= []).push(valores[i]); });
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, Math.round(v.reduce((a, b) => a + b, 0) / v.length)]));
}

/* ---------- Copia de seguridad ---------- */
const falla = (m) => { throw new Error(m); };
const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const veces = (v) => Number.isInteger(v) && v >= 1 && v <= 7;

export const estadoVacio = () => ({ inicio: fechaLocal(), habitos: [], marcas: {}, cantidades: {} });
export const crearCopia = (e) => ({ app: 'habitos', formato: 1, creada: new Date().toISOString(), estado: e });
export function leerCopia(contenido) {
  let c;
  try { c = JSON.parse(contenido); } catch { /* se avisa abajo */ }
  const e = c?.app === 'habitos' ? c.estado : null;
  if (!e || !Array.isArray(e.habitos) || !e.marcas || typeof e.marcas !== 'object') falla('Ese archivo no es una copia de esta app.');
  if (c.formato !== 1) falla('La copia es de una versión más nueva. Actualiza la app e inténtalo otra vez.');
  if (!esFecha(e.inicio)) falla('La copia no tiene una fecha de inicio válida.');
  const habitos = e.habitos.map((h) => {
    const id = texto(h?.id, 80), nombre = texto(h?.nombre, 50);
    if (!id || !nombre || !Array.isArray(h.metas) || !h.metas.length) falla('La copia tiene un hábito dañado.');
    const metas = h.metas.map((m) => {
      if (!veces(m?.min) || !veces(m.max) || m.max < m.min || (m.desde !== '' && !esFecha(m.desde))) falla(`La meta de «${nombre}» no es válida.`);
      return { desde: m.desde, min: m.min, max: m.max };
    }).sort((a, b) => (a.desde < b.desde ? -1 : 1));
    return { id, nombre, detalle: texto(h.detalle, 24), grupo: texto(h.grupo, 24), metas,
      cantidad: Number.isInteger(h.cantidad) && h.cantidad >= 1 && h.cantidad <= 99 ? h.cantidad : 1,
      desde: esFecha(h.desde) ? h.desde : '', hasta: esFecha(h.hasta) ? h.hasta : '' };
  });
  const ids = new Set(habitos.map((h) => h.id));
  if (ids.size !== habitos.length) falla('La copia tiene hábitos repetidos.');
  const marcas = {};
  for (const [f, lista] of Object.entries(e.marcas)) {
    if (!esFecha(f) || !Array.isArray(lista) || !lista.every((id) => ids.has(id))) falla('La copia tiene días dañados.');
    if (lista.length) marcas[f] = [...new Set(lista)];
  }
  const cantidades = {};
  for (const [f, dia] of Object.entries(e.cantidades ?? {})) {
    const pares = Object.entries(dia ?? {});
    if (!esFecha(f) || !pares.every(([id, n]) => ids.has(id) && Number.isInteger(n) && n >= 1 && n <= 99)) falla('La copia tiene cantidades dañadas.');
    if (pares.length) cantidades[f] = Object.fromEntries(pares);
  }
  return { inicio: e.inicio, habitos, marcas, cantidades };
}
