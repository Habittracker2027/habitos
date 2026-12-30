// La gráfica: una línea de subidas y bajadas de 0 a 100. En la pantalla principal es el borde de la tierra.
const NS = 'http://www.w3.org/2000/svg';
const nodo = (n, a = {}) => { const el = document.createElementNS(NS, n); for (const k in a) el.setAttribute(k, a[k]); return el; };
const r = (n) => Math.round(n * 10) / 10;

// Curva suave que nunca sube ni baja más que los datos (cúbica monótona).
function curva(p) {
  if (p.length === 1) return `M${r(p[0].x)} ${r(p[0].y)}`;
  const n = p.length, d = [], m = [];
  for (let i = 0; i < n - 1; i += 1) d.push((p[i + 1].y - p[i].y) / (p[i + 1].x - p[i].x));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i += 1) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  let t = `M${r(p[0].x)} ${r(p[0].y)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const k = (p[i + 1].x - p[i].x) / 3;
    t += `C${r(p[i].x + k)} ${r(p[i].y + m[i] * k)} ${r(p[i + 1].x - k)} ${r(p[i + 1].y - m[i + 1] * k)} ${r(p[i + 1].x)} ${r(p[i + 1].y)}`;
  }
  return t;
}

// Línea pequeña para cada hábito. valores: de 0 a 1 o null.
export function lineaChica(valores) {
  const svg = nodo('svg', { viewBox: '0 0 96 32', class: 'chica', 'aria-hidden': 'true' });
  const paso = valores.length > 1 ? 92 / (valores.length - 1) : 0;
  const p = valores.map((v, i) => ({ v, x: 2 + i * paso, y: 29 - v * 26 })).filter((q) => q.v !== null);
  if (p.length) svg.append(nodo('path', { d: curva(p) }), nodo('circle', { cx: r(p.at(-1).x), cy: r(p.at(-1).y), r: 2.6 }));
  return svg;
}

// La fecha sigue al dedo. Al llegar a un borde, la gráfica avanza sola hacia ese lado.
export function crearHorizonte() {
  const ALTO = 146, CIMA = 32, BASE = 124, ORILLA = 28, LEJOS = 1000, ZONA = 52;
  const svg = nodo('svg', { 'aria-hidden': 'true' });
  const tope = nodo('line', { class: 'tope' }), tierra = nodo('path', { class: 'masa' }), linea = nodo('path', { class: 'filo' });
  const guia = nodo('line', { class: 'guia' }), eje = nodo('g', { class: 'eje' });
  const punto = nodo('circle', { class: 'punto', r: 6 }), cifra = nodo('text', { 'text-anchor': 'middle' });
  const cinta = nodo('g');
  cinta.append(tierra, linea, eje, guia, punto, cifra);
  const fecha = nodo('text', { class: 'fecha', y: 8, 'text-anchor': 'middle' });
  svg.append(tope, cinta, fecha);

  let antes = [], puntos = [], vivos = [], elegido = -1, tocado = null;
  let ancho = 0, paso = 0, ventana = 0, corrido = 0; // corrido: días hacia atrás desde hoy
  let cuadro, inercia, espera, gesto = null;
  const sinAnimar = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const maximo = () => Math.max(0, vivos.length - ventana);
  const yo = { svg, poner, alTocar: () => '', alMover: () => {}, volver };

  function mover(n) {
    corrido = Math.min(maximo(), Math.max(0, n));
    cinta.setAttribute('transform', `translate(${r(corrido * paso)} 0)`);
  }
  function avisarMovida() {
    const desde = Math.round(maximo() - corrido);
    yo.alMover(desde, Math.min(vivos.length, desde + ventana) - 1, corrido >= 0.5);
  }
  function volver() {
    cancelAnimationFrame(inercia);
    const desde = corrido, t0 = performance.now();
    const seguir = (t) => {
      const k = sinAnimar() ? 1 : Math.min(1, Math.max(0, (t - t0) / 400));
      mover(desde * (1 - k) ** 3);
      if (k < 1) inercia = requestAnimationFrame(seguir); else avisarMovida();
    };
    seguir(t0);
  }

  const enSvg = (ev) => { const c = svg.getBoundingClientRect(); return ((ev.clientX - c.left) / c.width) * ancho; };
  function leer() {
    if (!vivos.length) return;
    const x = Math.min(ancho - ORILLA, Math.max(ORILLA, gesto.x)) - corrido * paso;
    const i = puntos.reduce((m, p, k) => (vivos[k] !== null && (m < 0 || Math.abs(p.x - x) < Math.abs(puntos[m].x - x)) ? k : m), -1);
    if (i < 0) return;
    if (i !== tocado) { tocado = i; fecha.textContent = yo.alTocar(i); }
    senalar();
    // La fecha va encima del dedo, sin salirse de la pantalla.
    const lugar = puntos[i].x + corrido * paso, mitad = fecha.getComputedTextLength() / 2;
    fecha.setAttribute('x', r(Math.min(ancho - 24 - mitad, Math.max(24 + mitad, lugar))));
  }
  // Mientras el dedo esté cerca de un borde, avanza: más rápido cuanto más cerca.
  function avanzar() {
    let t0 = performance.now();
    const seguir = (t) => {
      if (!gesto) return;
      const dt = Math.min(40, Math.max(0, t - t0));
      t0 = t;
      const izq = ZONA - gesto.x, der = gesto.x - (ancho - ZONA);
      const fuerza = Math.min(1, Math.max(izq, der, 0) / ZONA) * (izq > der ? 1 : -1);
      if (fuerza && (gesto.movio || t - gesto.t > 350)) {
        const lugar = corrido;
        mover(corrido + Math.sign(fuerza) * (0.006 + 0.044 * fuerza * fuerza) * dt);
        if (corrido !== lugar) leer();
      }
      inercia = requestAnimationFrame(seguir);
    };
    inercia = requestAnimationFrame(seguir);
  }
  const terminar = (ev) => {
    if (gesto?.id !== ev.pointerId) return;
    gesto = null;
    cancelAnimationFrame(inercia);
    clearTimeout(espera);
    espera = setTimeout(() => { tocado = null; senalar(); avisarMovida(); }, 1500);
  };
  svg.addEventListener('pointerdown', (ev) => {
    if (gesto) return;
    clearTimeout(espera);
    cancelAnimationFrame(inercia);
    try { svg.setPointerCapture(ev.pointerId); } catch { /* sin captura también sirve */ }
    gesto = { id: ev.pointerId, inicio: ev.clientX, x: enSvg(ev), t: performance.now(), movio: false };
    leer();
    if (maximo()) avanzar();
  });
  svg.addEventListener('pointermove', (ev) => {
    if (gesto?.id !== ev.pointerId) return;
    gesto.x = enSvg(ev);
    if (Math.abs(ev.clientX - gesto.inicio) > 6) gesto.movio = true;
    leer();
  });
  svg.addEventListener('pointerup', terminar);
  svg.addEventListener('pointercancel', terminar);

  function senalar() {
    const i = tocado ?? elegido;
    const m = vivos[i] == null ? null : puntos[i];
    punto.style.display = m ? '' : 'none';
    cifra.style.display = m && tocado === null ? '' : 'none';
    guia.style.display = fecha.style.display = m && tocado !== null ? '' : 'none';
    if (!m) return;
    punto.setAttribute('cx', r(m.x)); punto.setAttribute('cy', r(m.y));
    for (const [k, v] of Object.entries({ x1: r(m.x), x2: r(m.x), y1: 15, y2: r(m.y) })) guia.setAttribute(k, v);
    cifra.setAttribute('x', r(m.x)); cifra.setAttribute('y', r(m.y - 15));
    cifra.textContent = Math.round(antes[i]);
  }

  // valores: de 0 a 100 o null, del más antiguo a hoy; dias: cuántos se ven a la vez;
  // marcado: índice del día elegido; etiquetas: [{ i, texto }] para el eje.
  function poner(valores, dias, marcado, anchoNuevo, etiquetas = []) {
    cancelAnimationFrame(cuadro); cancelAnimationFrame(inercia);
    clearTimeout(espera);
    gesto = null; tocado = null; vivos = valores; elegido = marcado; ancho = anchoNuevo;
    ventana = Math.min(dias, valores.length);
    paso = ventana > 1 ? (ancho - 2 * ORILLA) / (ventana - 1) : 0;
    svg.setAttribute('viewBox', `0 0 ${ancho} ${ALTO}`);
    for (const [k, v] of Object.entries({ x1: 0, x2: ancho, y1: CIMA, y2: CIMA })) tope.setAttribute(k, v);
    // Si el día elegido quedó fuera de la vista, la gráfica va hasta él.
    mover(marcado >= 0 && marcado < maximo() ? maximo() - marcado + 3 : 0);
    const meta = valores.map((v) => v ?? 0);
    const desde = antes.length === meta.length ? antes : meta;
    const t0 = performance.now();
    const pintar = (t) => {
      const k = sinAnimar() ? 1 : Math.min(1, Math.max(0, (t - t0) / 450));
      const s = 1 - (1 - k) ** 3;
      antes = meta.map((v, i) => desde[i] + (v - desde[i]) * s);
      dibujar(antes);
      if (k < 1) cuadro = requestAnimationFrame(pintar);
    };
    pintar(desde === meta ? t0 + 1000 : t0);
    eje.replaceChildren(...etiquetas.map(({ i, texto }) => {
      const t = nodo('text', { x: r(puntos[i].x), y: ALTO - 6, 'text-anchor': 'middle' });
      t.textContent = texto;
      return t;
    }));
  }
  function dibujar(v) {
    const p = v.map((n, i) => ({ x: ventana > 1 ? ORILLA + (i - maximo()) * paso : ancho / 2, y: BASE - (n / 100) * (BASE - CIMA) }));
    if (!p.length) p.push({ x: ancho / 2, y: BASE - 22 });
    // La línea sigue plana más allá de los bordes de la pantalla.
    const izq = r(p[0].x - LEJOS), der = r(p.at(-1).x + LEJOS);
    const trazo = `M${izq} ${r(p[0].y)}L${curva(p).slice(1)}L${der} ${r(p.at(-1).y)}`;
    linea.setAttribute('d', trazo);
    tierra.setAttribute('d', `${trazo}V${ALTO}H${izq}Z`);
    puntos = p;
    senalar();
  }
  return yo;
}
