// Hojas que se abren desde la pantalla principal: progreso, ajustes y edición de un hábito.
import { h, icono, hoja, confirmar, aviso } from './ui.js';
import * as L from './logica.js';
import { lineaChica } from './horizonte.js';

export const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export const fechaLarga = (f, opciones = { weekday: 'long', day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat('es-CO', opciones).format(new Date(`${f}T12:00:00`));
const listo = (d) => h('button', { class: 'boton fuerte', onclick: () => d().close() }, 'Listo');

/* ---------- Progreso por hábito ---------- */
export function progreso(e, hoy, dias, alCambiar) {
  const fs = L.rango(e, dias, hoy);
  const paso = Math.max(1, Math.ceil(fs.length / 60));
  const filas = e.habitos.filter((x) => L.activo(e, x, hoy)).map((x) => {
    const propios = fs.filter((f) => L.activo(e, x, f));
    const serie = fs.map((f) => L.ritmo(e, x, f));
    const con = serie.filter((v) => v !== null);
    return {
      x,
      veces: propios.filter((f) => L.hecho(e, x.id, f)).length,
      meta: Math.max(1, Math.round((L.metaEn(x, hoy).min * propios.length) / 7)),
      serie: serie.filter((_, i) => (fs.length - 1 - i) % paso === 0),
      media: con.length ? con.reduce((a, b) => a + b, 0) / con.length : 2,
    };
  }).sort((a, b) => a.media - b.media);
  const { mejor, perdonado } = L.racha(e, hoy);
  return [
    h('div', { class: 'dia' }, h('h1', {}, 'Progreso'),
      h('div', { class: 'opciones', role: 'group', 'aria-label': 'Periodo' }, [[30, '30 días'], [365, 'Un año']].map(([n, t]) =>
        h('button', { 'aria-pressed': String(n === dias), onclick: () => alCambiar(n) }, t)))),
    ...(fs.length ? [
      h('p', { class: 'explica periodo' }, fs.length === dias ? (dias === 30 ? 'Los últimos 30 días.' : 'Los últimos 365 días.') : `Van ${fs.length} ${fs.length === 1 ? 'día' : 'días'}, desde el ${fechaLarga(fs[0], { day: 'numeric', month: 'long' })}.`),
      h('h2', { class: 'grupo' }, 'Primero, los que más te cuestan', h('span', {}, 'Meta a hoy')),
      h('div', {}, filas.map(({ x, veces, meta, serie }) => h('div', { class: 'renglon' },
        h('b', { class: 'texto' }, x.nombre), h('span', { class: 'nota' }, `${veces} de ${meta}`), lineaChica(serie)))),
    ] : [h('p', { class: 'explica' }, `Aquí verás cada hábito desde el ${fechaLarga(e.inicio)}.`)]),
    h('h2', { class: 'grupo' }, 'Cómo se cuenta'),
    fs.length ? h('p', { class: 'explica' }, `«${filas[0]?.veces ?? 0} de ${filas[0]?.meta ?? 0}» son las veces que lo hiciste y las que debías llevar hasta hoy. La meta crece cada día.`) : '',
    h('p', { class: 'explica' }, `La racha suma cada día en que haces todo lo que toca. Tu mejor marca es ${mejor}. Perdona un día fallado por semana, y el de esta semana ${perdonado ? 'ya lo usaste' : 'sigue disponible'}.`),
    h('p', { class: 'explica' }, 'La gráfica va de 0 a 100. Mide qué parte de tus metas cumpliste en los últimos 7 días, así que un día sin ejercicio no la baja si igual completas la semana.'),
  ];
}

/* ---------- Ajustes ---------- */
export const cadaCuanto = ({ min, max }) => (min === 7 ? 'Todos los días' : min === max ? `${min} por semana` : max === 7 ? `Mínimo ${min} por semana` : `${min} a ${max} por semana`);

export function abrirAjustes(app) {
  const { estado: e, hoy } = app;
  const cambiar = (x) => { d.close(); editar(app, x); };
  const fila = (x) => h('button', { class: 'fila', onclick: () => cambiar(x) },
    h('span', {}, h('b', {}, x.nombre), h('small', {}, x.hasta ? 'Quitado de la lista' : `${cadaCuanto(L.metaEn(x, hoy))}${x.cantidad > 1 ? `, ${x.cantidad} veces al día` : ''}`)), icono('der'));
  const inicio = h('input', { type: 'date', value: e.inicio, onchange: async () => {
    if (!L.esFecha(inicio.value)) return;
    e.inicio = inicio.value;
    await app.guardar();
  } });
  const d = hoja({
    titulo: 'Ajustes',
    cuerpo: [
      ...e.habitos.map(fila),
      h('button', { class: 'fila', onclick: () => cambiar(null) }, h('span', {}, 'Agregar un hábito'), icono('mas')),
      h('label', { class: 'campo' }, 'La cuenta empieza el', inicio),
      h('h3', {}, 'Copia de seguridad'),
      h('p', {}, 'Tus datos están solo en este teléfono. Guarda una copia de vez en cuando.'),
      h('div', { class: 'par' }, h('button', { class: 'boton', onclick: () => guardarCopia(e) }, 'Guardar copia'),
        h('button', { class: 'boton', onclick: () => cargarArchivo(app, () => d.close()) }, 'Cargar archivo')),
      h('h3', {}, 'Empezar de cero'),
      h('p', {}, 'Borra todos los hábitos y todo lo que has marcado.'),
      h('div', { class: 'par' }, h('button', { class: 'boton', onclick: () => borrarTodo(app, () => d.close()) }, 'Borrar todo')),
      h('small', {}, `Versión ${self.VERSION_APP}`),
    ],
    pie: listo(() => d),
  });
}

async function borrarTodo(app, alTerminar) {
  if (!await confirmar('¿Borrar todo?', 'Se borran tus hábitos y todo lo marcado en este teléfono. No se puede deshacer. Si quieres conservar algo, cancela y guarda una copia primero.', 'Borrar todo')) return;
  alTerminar();
  await app.reemplazar(L.estadoVacio(), 'Listo, la app quedó vacía.');
}

async function guardarCopia(e) {
  const archivo = new File([JSON.stringify(L.crearCopia(e))], `habitos-${L.fechaLocal()}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo] }); aviso('Copia lista.'); return; } catch (err) { if (err.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(archivo);
  h('a', { href: url, download: archivo.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function cargarArchivo(app, alTerminar) {
  // Va dentro de la página: Safari puede descartar un campo suelto mientras se elige el archivo, y no avisa.
  document.getElementById('archivo')?.remove();
  const campo = h('input', { id: 'archivo', type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
    const archivo = campo.files[0];
    campo.remove();
    if (!archivo) return;
    let nuevo;
    try { nuevo = L.leerCopia(await archivo.text()); } catch (err) {
      const d = hoja({ titulo: 'No se pudo cargar', cuerpo: h('p', {}, err instanceof DOMException ? 'No se pudo leer el archivo. Ábrelo una vez en Archivos e inténtalo de nuevo.' : err.message), pie: listo(() => d) });
      return;
    }
    if (app.estado.habitos.length && !await confirmar('¿Reemplazar tus datos?', 'Se borra lo que hay ahora en la app y queda lo del archivo.', 'Reemplazar')) return;
    await app.reemplazar(nuevo);
    alTerminar?.();
  } });
  document.body.append(campo);
  campo.click();
}

/* ---------- Crear o editar ---------- */
export function editar(app, x) {
  const { estado: e, hoy } = app;
  const meta = x ? L.metaEn(x, hoy) : { min: 7, max: 7 };
  const lista = (nombre, valor) => h('select', { name: nombre }, [1, 2, 3, 4, 5, 6, 7].map((n) => h('option', { value: String(n), selected: n === valor }, n === 7 ? '7, todos los días' : String(n))));
  const error = h('p', { class: 'error', role: 'alert' });
  const varias = x?.cantidad > 1;
  const veces = h('label', { class: 'campo', hidden: !varias }, '¿Cuántas veces al día?', h('input', { name: 'cantidad', type: 'number', inputmode: 'numeric', min: 2, max: 99, value: String(varias ? x.cantidad : 3) }));
  const modo = (valor, texto, marcado) => h('label', {}, h('input', { type: 'radio', name: 'modo', value: valor, checked: marcado, onchange: () => { veces.hidden = valor === 'uno'; } }), h('span', {}, texto));
  const form = h('form', { novalidate: true, onsubmit: async (ev) => {
    ev.preventDefault();
    const datos = new FormData(form);
    const nombre = datos.get('nombre').trim(), min = Number(datos.get('min')), max = Number(datos.get('max'));
    if (!nombre) { error.textContent = 'Escribe el nombre del hábito.'; return; }
    if (max < min) { error.textContent = 'El máximo no puede ser menor que el mínimo.'; return; }
    const cantidad = datos.get('modo') === 'varias' ? Number(datos.get('cantidad')) : 1;
    if (datos.get('modo') === 'varias' && !(Number.isInteger(cantidad) && cantidad >= 2 && cantidad <= 99)) { error.textContent = 'Las veces al día deben ser un número de 2 a 99.'; return; }
    const detalle = datos.get('detalle').trim();
    if (x) {
      Object.assign(x, { nombre, detalle, cantidad });
      // El día de hoy se mide con la meta nueva; los anteriores quedan como estaban.
      const hoyLleva = e.cantidades?.[hoy]?.[x.id];
      if (hoyLleva && cantidad > 1) L.ponerCantidad(e, x, hoy, hoyLleva);
      if (min !== meta.min || max !== meta.max) {
        // La meta nueva rige desde esta semana; las anteriores conservan la suya.
        const desde = L.lunesDe(hoy);
        x.metas = [...x.metas.filter((m) => m.desde !== desde), { desde, min, max }];
      }
    } else e.habitos.push({ id: crypto.randomUUID?.() ?? `h${Date.now()}`, nombre, detalle, cantidad, grupo: '', desde: hoy, hasta: '', metas: [{ desde: '', min, max }] });
    d.close();
    await app.guardar();
  } },
  h('label', { class: 'campo' }, 'Nombre', h('input', { name: 'nombre', maxlength: 50, autocomplete: 'off', value: x?.nombre ?? '' })),
  h('fieldset', { class: 'campo' }, h('legend', {}, '¿Cómo se marca?'), h('div', { class: 'modos' }, modo('uno', 'Tachar una vez', !varias), modo('varias', 'Contar en el día', varias))),
  veces,
  h('label', { class: 'campo' }, 'Nota corta, si quieres', h('input', { name: 'detalle', maxlength: 24, autocomplete: 'off', placeholder: '20 min', value: x?.detalle ?? '' })),
  h('div', { class: 'par' }, h('label', { class: 'campo' }, 'Mínimo por semana', lista('min', meta.min)), h('label', { class: 'campo' }, 'Máximo por semana', lista('max', meta.max))),
  x && h('button', { type: 'button', class: 'enlace', onclick: async () => {
    if (x.hasta) Object.assign(x, { desde: hoy, hasta: '' }); else x.hasta = hoy;
    d.close();
    await app.guardar();
    aviso(x.hasta ? 'Quitado. Lo que marcaste se conserva.' : 'De vuelta en la lista.');
  } }, x.hasta ? 'Volver a ponerlo en la lista' : 'Quitar de la lista'));
  const d = hoja({ titulo: x ? 'Editar hábito' : 'Nuevo hábito', cuerpo: form, pie: [error,
    h('button', { class: 'boton', onclick: () => d.close() }, 'Cancelar'),
    h('button', { class: 'boton fuerte', onclick: () => form.requestSubmit() }, 'Guardar')] });
}
