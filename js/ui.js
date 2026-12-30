// Piezas de interfaz compartidas. Los textos se insertan como texto, nunca como HTML.

export function h(etiqueta, props = {}, ...hijos) {
  const el = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...hijos.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}

const TRAZOS = {
  ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  detalle: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
  menos: 'M6 12h12',
  mas: 'M12 6v12M6 12h12',
  si: 'm5.5 12.5 4.3 4.2L18.5 8',
  izq: 'm14.5 6-6 6 6 6',
  der: 'm9.5 6 6 6-6 6',
};

export function icono(nombre) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', TRAZOS[nombre]);
  svg.append(p);
  return svg;
}

// Hoja inferior. `pie` son los botones, siempre al alcance del pulgar.
export function hoja({ titulo, cuerpo, pie, clase = '', alCerrar }) {
  const d = h('dialog', { class: `hoja ${clase}`, 'aria-label': titulo },
    h('div', { class: 'hoja-cuerpo' }, h('h2', {}, titulo), cuerpo),
    h('div', { class: 'hoja-pie' }, pie));
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => { d.remove(); alCerrar?.(); });
  document.body.append(d);
  d.showModal();
  return d;
}

export function confirmar(titulo, texto, accion) {
  return new Promise((ok) => {
    let respuesta = false;
    const d = hoja({
      titulo,
      cuerpo: h('p', {}, texto),
      pie: [
        h('button', { class: 'boton', onclick: () => d.close() }, 'Cancelar'),
        h('button', { class: 'boton fuerte', onclick: () => { respuesta = true; d.close(); } }, accion),
      ],
      alCerrar: () => ok(respuesta),
    });
  });
}

export function aviso(texto, boton, alTocar) {
  const caja = document.getElementById('avisos');
  // Un diálogo abierto tapa todo lo demás: el aviso debe vivir dentro de él.
  const abiertos = document.querySelectorAll('dialog[open]');
  (abiertos[abiertos.length - 1] || document.body).append(caja);
  const el = h('div', { class: 'aviso' }, h('span', {}, texto),
    boton && h('button', { onclick: () => { el.remove(); alTocar(); } }, boton));
  caja.replaceChildren(el);
  if (!boton) setTimeout(() => el.remove(), 3500);
}

// Si se cierra el diálogo que contiene los avisos, la caja vuelve al documento.
document.addEventListener('close', (e) => {
  const caja = e.target.querySelector?.('#avisos');
  if (caja) document.body.append(caja);
}, true);
