// La pantalla principal: racha y horizonte arriba, los hábitos para tachar abajo.
import { h, icono, aviso } from './ui.js';
import * as L from './logica.js';
import { leer, guardar } from './db.js';
import { crearHorizonte } from './horizonte.js';
import { progreso, abrirAjustes, cargarArchivo, editar, mayus, fechaLarga } from './hojas.js';

const vista = document.getElementById('vista');
const horizonte = crearHorizonte();
const app = {
  estado: { inicio: L.fechaLocal(), habitos: [], marcas: {}, cantidades: {} },
  hoy: L.fechaLocal(),
  async guardar() { pintar(); await persistir(); },
  async reemplazar(nuevo) { app.estado = nuevo; elegida = app.hoy; await app.guardar(); aviso('Hábitos cargados.'); },
};
let elegida = app.hoy;

async function persistir() {
  try { await guardar('estado', app.estado); } catch (e) { console.error(e); aviso('No se pudo guardar. Cierra la app y vuelve a abrirla.'); }
}

let seccion = 'hoy'; // 'hoy' o 'progreso'
let periodo = 30;
const HISTORIA = 1100; // unos tres años hacia atrás

function pintar() {
  const { estado: e, hoy } = app;
  if (!e.habitos.length) return bienvenida();
  const enHoy = seccion === 'hoy';
  const numero = h('b', { class: 'racha' }), unidad = h('span'), falta = h('p', { class: 'falta' });
  const verHoy = h('button', { class: 'enlace ver-hoy', hidden: true, onclick: () => horizonte.volver() }, 'Ver hoy');
  const grafica = h('div', { class: 'horizonte', role: 'img' }, horizonte.svg);
  const refrescos = [];
  const refrescar = () => { refrescos.forEach((f) => f()); resumen(); };

  function resumen() {
    const antes = numero.textContent;
    cifras();
    if (antes && Number(numero.textContent) > Number(antes)) { numero.classList.remove('sube'); void numero.offsetWidth; numero.classList.add('sube'); }
    grafico();
  }
  function cifras() {
    if (hoy < e.inicio) {
      const n = L.diasEntre(hoy, e.inicio);
      numero.textContent = String(n);
      unidad.textContent = n === 1 ? 'día para empezar' : 'días para empezar';
      falta.textContent = 'Mientras tanto, puedes ensayar.';
    } else {
      const { actual } = L.racha(e, hoy), n = L.pendientes(e, hoy).length;
      numero.textContent = String(actual);
      unidad.textContent = actual === 1 ? 'día de racha' : 'días de racha';
      falta.textContent = n ? `Hoy ${n === 1 ? 'falta 1' : `faltan ${n}`} para sumar otro.` : 'El día de hoy ya suma.';
    }
  }
  function grafico() {
    const dias = enHoy ? 30 : periodo;
    const fs = L.rango(e, HISTORIA, hoy); // toda la historia: la gráfica se desplaza sobre ella
    const v = fs.map((f) => L.puntaje(e, f));
    const meses = L.porMes(fs, v);
    let tramo = null;
    const base = () => {
      verHoy.hidden = !tramo;
      if (!tramo) { cifras(); return; }
      const vistos = v.slice(tramo[0], tramo[1] + 1).filter((x) => x !== null);
      numero.textContent = vistos.length ? String(Math.round(vistos.reduce((a, b) => a + b, 0) / vistos.length)) : '0';
      unidad.textContent = 'de promedio';
      falta.textContent = `${corta(fs[tramo[0]])} a ${corta(fs[tramo[1]])}`;
    };
    // Mientras se toca o se mueve la gráfica, la parte de arriba cuenta lo que se ve.
    horizonte.alMover = (a, b, atras) => { tramo = atras ? [a, b] : null; base(); };
    // Devuelve la fecha, que la gráfica dibuja encima del dedo.
    horizonte.alTocar = (i) => {
      verHoy.hidden = true;
      numero.textContent = String(v[i]);
      unidad.textContent = 'de 100';
      falta.textContent = '';
      return dias === 30 ? mayus(fechaLarga(fs[i])) : `${corta(fs[i])}. Promedio del mes: ${meses[fs[i].slice(0, 7)]}`;
    };
    verHoy.hidden = true;
    horizonte.poner(v, dias, fs.indexOf(enHoy ? elegida : hoy), vista.clientWidth, etiquetas(fs, dias));
    grafica.setAttribute('aria-label', v.length ? `Gráfica, ${dias === 30 ? '30 días' : 'un año'}. Hoy vas en ${v.at(-1) ?? 0} de 100. Desliza para ver fechas anteriores.` : 'Gráfica, aún sin datos');
  }

  const pestana = (id, texto) => h('button', { 'aria-current': id === seccion ? 'page' : null, onclick: () => {
    if (id === seccion) return;
    seccion = id;
    elegida = app.hoy;
    pintar();
    scrollTo(0, 0);
  } }, texto);

  vista.replaceChildren(
    h('header', { class: 'cielo' },
      h('button', { class: 'icono', 'aria-label': 'Ajustes', onclick: () => abrirAjustes(app) }, icono('ajustes')),
      h('p', { class: 'cuenta' }, numero, unidad), h('div', { class: 'debajo' }, falta, verHoy)),
    grafica,
    h('section', { class: 'tierra' }, enHoy ? listaDelDia(refrescos, refrescar) : progreso(e, hoy, periodo, (n) => { periodo = n; pintar(); })),
    h('nav', { class: 'barra', 'aria-label': 'Secciones' }, h('div', {}, pestana('hoy', 'Hoy'), pestana('progreso', 'Progreso'))));
  refrescar();
}

const corta = (f, o = { day: 'numeric', month: 'short' }) => fechaLarga(f, o).replace('.', '').replace(' de ', ' ');

// Fechas del eje: meses en el año, y una por semana en los 30 días.
function etiquetas(fs, dias) {
  if (dias === 30) return fs.map((f, i) => ({ i, texto: corta(f) })).filter(({ i }) => (fs.length - 1 - i) % 7 === 0);
  const aire = Math.min(fs.length, dias) / 14; // evita que el primer mes, si está incompleto, choque con el segundo
  const marcas = fs.map((f, i) => ({ i, f })).filter(({ i, f }) => i === 0 || f.endsWith('-01'));
  return marcas.filter((m, k) => k !== 0 || !marcas[1] || marcas[1].i > aire).map(({ i, f }) => ({ i, texto: corta(f, { month: 'short' }) }));
}

function listaDelDia(refrescos, refrescar) {
  const { estado: e, hoy } = app;
  const visibles = e.habitos.filter((x) => (elegida < e.inicio ? !x.hasta : L.activo(e, x, elegida)));
  const diarios = visibles.filter((x) => L.metaEn(x, elegida).min === 7);
  const semanales = visibles.filter((x) => !diarios.includes(x));
  const ir = (n) => () => { elegida = L.sumarDias(elegida, n); pintar(); };
  const titulo = elegida === hoy ? 'Hoy' : elegida === L.sumarDias(hoy, -1) ? 'Ayer' : mayus(fechaLarga(elegida, { weekday: 'long' }));
  const grupo = (nombre, lista) => (lista.length ? [h('h2', { class: 'grupo' }, nombre, h('span', {}, 'Semana')), h('div', {}, lista.map((x) => habito(x, refrescos, refrescar)))] : []);
  return [
    h('div', { class: 'dia' },
      h('h1', {}, titulo, h('small', {}, fechaLarga(elegida, { day: 'numeric', month: 'long' }))),
      elegida !== hoy ? h('button', { class: 'enlace', onclick: () => { elegida = hoy; pintar(); } }, 'Hoy') : '',
      h('button', { class: 'icono', 'aria-label': 'Día anterior', disabled: elegida <= e.inicio, onclick: ir(-1) }, icono('izq')),
      h('button', { class: 'icono', 'aria-label': 'Día siguiente', disabled: elegida >= hoy, onclick: ir(1) }, icono('der'))),
    ...grupo('Todos los días', diarios),
    ...grupo('Por semana', semanales),
  ];
}

// Tocar el renglón lo tacha. Los palitos son las veces de la semana.
function habito(x, refrescos, refrescar) {
  if (x.cantidad > 1) return contador(x, refrescos, refrescar);
  const e = app.estado, f = elegida;
  const nota = h('span', { class: 'nota' }), palitos = h('span', { class: 'palitos', 'aria-hidden': 'true' });
  const boton = h('button', { class: 'renglon', onclick: () => {
    L.marcar(e, x.id, f, !L.hecho(e, x.id, f));
    refrescar();
    persistir();
  } }, h('span', { class: 'texto' }, h('span', { class: 'nombre' }, x.nombre)), nota, palitos);
  refrescos.push(() => {
    const { min, max } = L.metaEn(x, f);
    const lunes = L.lunesDe(f);
    const n = L.cuenta(e, x.id, lunes, L.sumarDias(lunes, 6));
    const toca = min < 7 && f >= e.inicio && !L.cumple(e, x, f);
    boton.classList.toggle('hecho', L.hecho(e, x.id, f));
    boton.setAttribute('aria-pressed', String(L.hecho(e, x.id, f)));
    boton.setAttribute('aria-label', `${x.nombre}, ${n} de ${min} esta semana${toca ? ', hoy toca' : ''}`);
    nota.textContent = toca ? 'hoy toca' : min < 7 ? `${n} de ${min}` : x.detalle;
    nota.classList.toggle('toca', toca);
    ponerPalitos(palitos, n, min, max);
  });
  return boton;
}

// Los más cortos son opcionales: van del mínimo al máximo.
function ponerPalitos(palitos, n, min, max) {
  const total = Math.max(min, max === 7 && min < 7 ? n : max, n);
  palitos.replaceChildren(...Array.from({ length: total }, (_, i) => h('i', { class: `${i < n ? 'lleno' : ''} ${i >= min ? 'extra' : ''}` })));
}

// Hábito que se cuenta varias veces al día, con − y +. Se tacha solo al llegar a la meta.
function contador(x, refrescos, refrescar) {
  const e = app.estado, f = elegida;
  const nota = h('small'), cuenta = h('span', { class: 'cifra', role: 'status' }), palitos = h('span', { class: 'palitos', 'aria-hidden': 'true' });
  const sumar = (n) => () => { L.ponerCantidad(e, x, f, L.cuantos(e, x, f) + n); refrescar(); persistir(); };
  const menos = h('button', { class: 'paso', 'aria-label': `Restar uno a ${x.nombre}`, onclick: sumar(-1) }, icono('menos'));
  const mas = h('button', { class: 'paso', 'aria-label': `Sumar uno a ${x.nombre}`, onclick: sumar(1) }, icono('mas'));
  const fila = h('div', { class: 'renglon' }, h('span', { class: 'texto' }, h('span', { class: 'nombre' }, x.nombre), nota),
    h('span', { class: 'contador' }, menos, cuenta, mas), palitos);
  refrescos.push(() => {
    const { min, max } = L.metaEn(x, f);
    const lunes = L.lunesDe(f), n = L.cuantos(e, x, f);
    fila.classList.toggle('hecho', L.hecho(e, x.id, f));
    cuenta.textContent = `${n} de ${x.cantidad}`;
    menos.disabled = n === 0;
    nota.textContent = min < 7 && f >= e.inicio && !L.cumple(e, x, f) ? 'hoy toca' : x.detalle;
    ponerPalitos(palitos, L.cuenta(e, x.id, lunes, L.sumarDias(lunes, 6)), min, max);
  });
  return fila;
}

function bienvenida() {
  vista.replaceChildren(h('header', { class: 'cielo vacia' }, h('h1', {}, 'Tacha tus días'),
    h('p', {}, 'Carga el archivo con tus hábitos o crea el primero.')),
  h('div', { class: 'horizonte' }, horizonte.svg),
  h('section', { class: 'tierra vacia' },
    h('button', { class: 'boton fuerte', onclick: () => cargarArchivo(app) }, 'Cargar mis hábitos'),
    h('button', { class: 'boton', onclick: () => editar(app, null) }, 'Crear un hábito'),
    esSafariSinInstalar() ? h('p', {}, 'Primero instálala: toca Compartir y luego «Agregar a inicio». La app instalada no comparte datos con Safari.') : ''));
  horizonte.poner([30, 62, 48, 80, 70, 92], 6, -1, vista.clientWidth);
}
const esSafariSinInstalar = () => /iPhone/.test(navigator.userAgent) && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches;

async function activarSinConexion() {
  if (!('serviceWorker' in navigator)) return;
  let actualizando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (actualizando) location.reload(); });
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const ofrecer = () => {
      if (!reg.waiting || !navigator.serviceWorker.controller) return;
      aviso('Hay una versión nueva.', 'Actualizar', () => { actualizando = true; reg.waiting?.postMessage('actualizar'); });
    };
    ofrecer();
    reg.addEventListener('updatefound', () => {
      const nuevo = reg.installing;
      nuevo.addEventListener('statechange', () => { if (nuevo.state === 'installed') ofrecer(); });
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  } catch (e) { console.error('No se pudo activar el modo sin conexión', e); }
}

// Si cambia el día con la app abierta, pasa sola al nuevo.
function revisarFecha() {
  const ahora = L.fechaLocal();
  if (ahora === app.hoy) return;
  if (elegida === app.hoy) elegida = ahora;
  app.hoy = ahora;
  pintar();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') revisarFecha(); });
setInterval(revisarFecha, 60000);
let anchoAnterior = innerWidth;
addEventListener('resize', () => { if (innerWidth !== anchoAnterior) { anchoAnterior = innerWidth; pintar(); } });

try {
  const guardado = await leer('estado');
  if (guardado) app.estado = guardado;
  pintar();
  navigator.storage?.persist?.().catch(() => {});
} catch (e) {
  console.error(e);
  vista.replaceChildren(h('header', { class: 'cielo vacia' }, h('h1', {}, 'No se pudieron abrir tus datos'),
    h('p', {}, 'Cierra la app por completo y vuelve a abrirla. No la borres: tus datos siguen guardados.')));
}
activarSinConexion();
