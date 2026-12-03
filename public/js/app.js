// ---------- Sesión: el token se guarda solo mientras la pestaña esté abierta
let token = null;
try { token = sessionStorage.getItem('bibliotec-token'); } catch (e) {}
const cabeceras = (extra = {}) => (token ? { ...extra, Authorization: 'Bearer ' + token } : { ...extra });
const api = async (url, opciones = {}) => {
  const r = await fetch('/api' + url, { ...opciones, headers: cabeceras(opciones.headers) });
  if (r.status === 401 && !url.startsWith('/auth/login')) { mostrarLogin(); throw new Error('Sesión vencida'); }
  return r.json();
};
const json = (metodo, datos) => ({ method: metodo, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) });
const $ = sel => document.querySelector(sel);
const hoy = () => new Date().toISOString().slice(0, 10);
const fecha = f => f ? new Date(f + 'T00:00:00').toLocaleDateString('es-PE', { day: '2-digit', month: 'short' }) : '–';

let libros = [], socios = [], prestamos = [], reservas = [], filtro = 'todos';
const soles = n => 'S/ ' + Number(n || 0).toFixed(2);

function aviso(texto, esError = false) {
  const a = $('#aviso');
  a.textContent = texto;
  a.className = 'aviso ver' + (esError ? ' error' : '');
  clearTimeout(a.t);
  a.t = setTimeout(() => (a.className = 'aviso'), 2800);
}

const estadoDe = p => p.devuelto ? 'devuelto' : (p.fechaLimite < hoy() ? 'atrasado' : 'activo');

// ---------- Menú en celular
const lateral = document.querySelector('.lateral');
$('#btn-menu').onclick = () => {
  const abierta = lateral.classList.toggle('abierta');
  $('#btn-menu').setAttribute('aria-expanded', abierta);
};

// En pantallas pequeñas las tablas se muestran como tarjetas: cada celda toma el nombre de su columna
function etiquetar(tabla) {
  const nombres = [...tabla.querySelectorAll('thead th')].map(th => th.textContent.trim());
  tabla.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => {
    if (!td.hasAttribute('colspan')) td.dataset.label = nombres[i] || '';
  }));
}
document.querySelectorAll('table').forEach(t => {
  etiquetar(t);
  new MutationObserver(() => etiquetar(t)).observe(t.querySelector('tbody'), { childList: true });
});

// ---------- Navegación entre vistas
document.querySelectorAll('.nav').forEach(b => b.onclick = () => {
  lateral.classList.remove('abierta');
  window.scrollTo({ top: 0 });
  document.querySelectorAll('.nav').forEach(x => x.classList.toggle('activo', x === b));
  document.querySelectorAll('.vista').forEach(v => v.classList.toggle('activa', v.id === 'vista-' + b.dataset.vista));
});

// ---------- Carga general
async function cargar() {
  [libros, socios, prestamos, reservas] = await Promise.all([api('/libros'), api('/socios'), api('/prestamos'), api('/reservas')]).then(r => r.map(x => x.datos));
  filtrarLibros();
  cargarCategorias();
  pintarSocios(socios);
  pintarPrestamos();
  $('#sel-libro').innerHTML = libros.map(l =>
    `<option value="${l.id}">${l.titulo} ${l.disponibles < 1 ? '(agotado · reservar)' : `(${l.disponibles} disp.)`}</option>`).join('');
  $('#sel-socio').innerHTML = socios.map(s => `<option value="${s.id}">${s.nombre}</option>`).join('');
  pintarReporte((await api('/reportes/resumen')).datos);
  pintarGraficos((await api('/reportes/estadisticas')).datos);
  pintarMultas((await api('/multas')).datos);
  pintarReservas();
  modoPrestamo();
}

// ---------- Panel
function pintarReporte(r) {
  $('#r-libros').textContent = r.totalLibros;
  $('#r-ejemplares').textContent = `${r.totalEjemplares} ejemplares`;
  $('#r-socios').textContent = r.totalSocios;
  $('#r-activos').textContent = r.prestamosActivos;
  $('#r-atrasados').textContent = r.prestamosAtrasados;
  $('#r-top').textContent = r.libroMasPrestado || 'Aún no hay préstamos';
  const pct = r.totalEjemplares ? Math.round(r.ejemplaresDisponibles / r.totalEjemplares * 100) : 0;
  $('#barra-disp').style.width = pct + '%';
  $('#r-disp').textContent = `${r.ejemplaresDisponibles} de ${r.totalEjemplares} ejemplares en estantería (${pct}%)`;
  $('#r-reservas').textContent = r.reservas.listas;
  $('#r-reservas-det').textContent = `listas para recoger · ${r.reservas.pendientes} en cola`;
  $('#r-multas').textContent = soles(r.multas.pendiente);
  $('#r-multas-det').textContent = `${r.multas.cantidadPendientes} por cobrar · ${soles(r.multas.enCurso)} en curso`;
  const b = $('#badge-atrasados');
  b.hidden = !r.prestamosAtrasados;
  b.textContent = r.prestamosAtrasados;

  const atrasados = prestamos.filter(p => estadoDe(p) === 'atrasado');
  $('#lista-atrasados').innerHTML = atrasados.length
    ? atrasados.map(p => `<li><span>${nombreLibro(p.idLibro)} · ${nombreSocio(p.idSocio)}</span><span class="estado atrasado">venció ${fecha(p.fechaLimite)}</span></li>`).join('')
    : '<li class="vacio">No hay préstamos atrasados. ¡Todo al día!</li>';
}

// ---------- Gráficos del panel (SVG, sin librerías externas)
const svg = (w, h, contenido) => `<svg viewBox="0 0 ${w} ${h}" role="img">${contenido}</svg>`;
function graficoBarras(datos) {
  const W = 520, H = 190, base = 160, max = Math.max(1, ...datos.map(d => d.valor));
  const ancho = W / datos.length;
  const barras = datos.map((d, i) => {
    const h = d.valor / max * 130, x = i * ancho + ancho * 0.2, w = ancho * 0.6;
    return `<rect class="g-barra" x="${x}" y="${base - h}" width="${w}" height="${h}" rx="4"><title>${d.etiqueta}: ${d.valor}</title></rect>`
      + (d.valor ? `<text class="g-valor" x="${x + w / 2}" y="${base - h - 5}" text-anchor="middle">${d.valor}</text>` : '')
      + (i % 2 === 0 ? `<text class="g-texto" x="${x + w / 2}" y="${base + 16}" text-anchor="middle">${d.etiqueta}</text>` : '');
  }).join('');
  return svg(W, H, `<line class="g-eje" x1="0" y1="${base}" x2="${W}" y2="${base}"/>` + barras);
}
function graficoDona(segmentos) {
  const total = segmentos.reduce((s, x) => s + x.valor, 0);
  const r = 60, c = 2 * Math.PI * r;
  let acumulado = 0;
  const arcos = total ? segmentos.filter(x => x.valor).map(x => {
    const largo = x.valor / total * c;
    const arco = `<circle cx="90" cy="90" r="${r}" fill="none" stroke="${x.color}" stroke-width="26" stroke-dasharray="${largo} ${c - largo}" stroke-dashoffset="${-acumulado}" transform="rotate(-90 90 90)"><title>${x.nombre}: ${x.valor}</title></circle>`;
    acumulado += largo;
    return arco;
  }).join('') : `<circle cx="90" cy="90" r="${r}" fill="none" stroke="var(--linea)" stroke-width="26"/>`;
  return svg(180, 180, arcos + `<text class="g-total" x="90" y="96" text-anchor="middle">${total}</text><text class="g-texto" x="90" y="114" text-anchor="middle">préstamos</text>`)
    + `<ul class="leyenda">${segmentos.map(x => `<li><i style="background:${x.color}"></i>${x.nombre}<b>${x.valor}</b></li>`).join('')}</ul>`;
}
function pintarGraficos(e) {
  $('#g-dias').innerHTML = graficoBarras(e.porDia.map(d => ({ etiqueta: fecha(d.fecha), valor: d.prestamos })));
  $('#g-estado').innerHTML = graficoDona([
    { nombre: 'Activos', valor: e.porEstado.activos, color: 'var(--ambar)' },
    { nombre: 'Atrasados', valor: e.porEstado.atrasados, color: 'var(--rojo)' },
    { nombre: 'Devueltos', valor: e.porEstado.devueltos, color: 'var(--verde)' }]);
  const max = Math.max(1, ...e.porCategoria.map(c => c.total));
  $('#g-categorias').innerHTML = e.porCategoria.length ? e.porCategoria.map(c =>
    `<div class="cat-fila"><span>${c.nombre}</span><div class="barra"><div style="width:${c.total / max * 100}%"></div></div><b>${c.total}</b></div>`).join('')
    : '<p class="vacio">Aún no hay préstamos.</p>';
}

const nombreLibro = id => (libros.find(x => x.id === id) || {}).titulo || '–';
const nombreSocio = id => (socios.find(x => x.id === id) || {}).nombre || '–';

// ---------- Libros
let categoria = '';
const COLORES = { 'Novela': ['1f4d3a', 'e9d8a6'], 'Cuento': ['9b2226', 'f6e7cb'], 'Poesía': ['3d405b', 'f2cc8f'],
  'Infantil': ['e07a5f', 'fff3e0'], 'Historia': ['6b4f2c', 'efe1c6'], 'Ciencia': ['1d3557', 'a8dadc'], 'Otros': ['495057', 'e9ecef'] };

// Portada: la imagen subida o, si no hay, una portada generada con el color de su categoría
function portada(l) {
  if (l.portada) return `<img class="portada" src="${l.portada}" alt="Portada de ${l.titulo}">`;
  const [fondo, texto] = COLORES[l.categoria] || COLORES.Otros;
  return `<div class="portada generada" style="--pfondo:#${fondo};--texto:#${texto}">
    <span class="p-cat">${l.categoria || ''}</span><strong>${l.titulo}</strong><span class="p-autor">${l.autor}</span></div>`;
}

function pintarLibros(lista) {
  $('#catalogo').innerHTML = lista.length ? lista.map(l => {
    const pct = l.ejemplares ? l.disponibles / l.ejemplares * 100 : 0;
    return `<article class="libro">
      ${portada(l)}
      <div class="libro-info">
        <span class="etiqueta">${l.categoria || 'Otros'}</span>
        ${l.disponibles < 1 ? `<span class="agotado">Agotado${enCola(l.id) ? ` · ${enCola(l.id)} en cola` : ''}</span>` : ''}
        <strong>${l.titulo}</strong><span class="sub">${l.autor}</span>
        <div class="disp"><div class="barra"><div style="width:${pct}%"></div></div>${l.disponibles}/${l.ejemplares}</div>
        <div class="acciones">
          <button class="secundario" onclick="elegirPortada(${l.id})">Portada</button>
          <button class="secundario peligro solo-admin" onclick="eliminarLibro(${l.id})">Eliminar</button>
        </div>
      </div></article>`;
  }).join('') : '<p class="vacio">No se encontraron libros.</p>';
}

async function cargarCategorias() {
  const cats = (await api('/libros/categorias')).datos;
  $('#sel-categoria').innerHTML = cats.map(c => `<option>${c.nombre}</option>`).join('');
  $('#filtro-categorias').innerHTML = [`<button class="chip ${categoria ? '' : 'activo'}" data-cat="">Todas</button>`]
    .concat(cats.filter(c => c.libros).map(c => `<button class="chip ${categoria === c.nombre ? 'activo' : ''}" data-cat="${c.nombre}">${c.nombre} <small>${c.libros}</small></button>`)).join('');
  document.querySelectorAll('#filtro-categorias .chip').forEach(b => b.onclick = () => { categoria = b.dataset.cat; filtrarLibros(); cargarCategorias(); });
}
async function filtrarLibros() {
  const q = encodeURIComponent($('#buscar').value);
  pintarLibros((await api(`/libros?q=${q}&categoria=${encodeURIComponent(categoria)}`)).datos);
}
$('#buscar').oninput = filtrarLibros;

const leerImagen = archivo => new Promise((ok, mal) => {
  if (archivo.size > 2 * 1024 * 1024) return mal(new Error('La portada no puede pesar más de 2 MB'));
  const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = mal; r.readAsDataURL(archivo);
});
async function subirPortada(id, archivo) {
  try {
    const r = await api(`/libros/${id}/portada`, json('POST', { imagen: await leerImagen(archivo) }));
    if (!r.ok) throw new Error(r.mensaje);
    return true;
  } catch (e) { aviso(e.message, true); return false; }
}
$('#form-libro input[name=portada]').onchange = e => ($('#nombre-portada').textContent = e.target.files[0] ? e.target.files[0].name : 'Portada…');
$('#form-libro').onsubmit = async e => {
  e.preventDefault();
  const datos = Object.fromEntries(new FormData(e.target));
  const archivo = e.target.portada.files[0];
  delete datos.portada;
  const r = await api('/libros', json('POST', datos));
  if (!r.ok) return aviso(r.mensaje, true);
  if (archivo) await subirPortada(r.datos.id, archivo);
  aviso(`Libro “${r.datos.titulo}” agregado`);
  e.target.reset(); $('#nombre-portada').textContent = 'Portada…';
  cargar();
};
let libroPortada = null;
window.elegirPortada = id => { libroPortada = id; $('#cambiar-portada').click(); };
$('#cambiar-portada').onchange = async e => {
  const archivo = e.target.files[0]; e.target.value = '';
  if (archivo && await subirPortada(libroPortada, archivo)) { aviso('Portada actualizada'); cargar(); }
};
window.eliminarLibro = async id => {
  if (prestamos.some(p => p.idLibro === id && !p.devuelto)) return aviso('No se puede eliminar: el libro tiene préstamos activos', true);
  const r = await api('/libros/' + id, { method: 'DELETE' });
  aviso(r.ok ? 'Libro eliminado' : r.mensaje, !r.ok);
  cargar();
};

// ---------- Socios
function pintarSocios(lista) {
  $('#tabla-socios tbody').innerHTML = lista.length ? lista.map(s => {
    const activos = prestamos.filter(p => p.idSocio === s.id && !p.devuelto).length;
    return `<tr><td><strong>${s.nombre}</strong></td><td>${s.dni}</td><td>${s.correo || '–'}</td><td>${activos} de 3</td>
      <td><button class="secundario" onclick="verHistorial(${s.id})">Historial</button></td></tr>`;
  }).join('') : '<tr><td colspan="5" class="vacio">No se encontraron socios.</td></tr>';
}
$('#buscar-socio').oninput = async e => pintarSocios((await api('/socios?q=' + encodeURIComponent(e.target.value))).datos);
$('#form-socio').onsubmit = async e => {
  e.preventDefault();
  const r = await api('/socios', json('POST', Object.fromEntries(new FormData(e.target))));
  aviso(r.ok ? `Socio ${r.datos.nombre} registrado` : r.mensaje, !r.ok);
  if (r.ok) { e.target.reset(); cargar(); }
};

// ---------- Préstamos
function pintarPrestamos() {
  const lista = prestamos.filter(p => filtro === 'todos' || estadoDe(p) + 's' === filtro)
    .sort((a, b) => b.id - a.id);
  const etiqueta = { activo: 'Activo', atrasado: 'Atrasado', devuelto: 'Devuelto' };
  $('#tabla-prestamos tbody').innerHTML = lista.length ? lista.map(p => {
    const e = estadoDe(p);
    const accion = p.devuelto ? `<span class="sub">${fecha(p.fechaDevolucion)}</span>${p.multa ? `<span class="multa">Multa ${soles(p.multa)}${p.multaPagada ? ' · pagada' : ''}</span>` : ''}`
      : `<div class="botones"><button class="secundario" onclick="devolver(${p.id})">Devolver</button>${e === 'activo' && !p.renovaciones
          ? `<button class="secundario btn-renovar" onclick="renovar(${p.id})">Renovar</button>` : ''}</div>`;
    return `<tr><td><strong>${nombreLibro(p.idLibro)}</strong></td><td>${nombreSocio(p.idSocio)}</td>
      <td>${fecha(p.fechaPrestamo)}</td><td>${fecha(p.fechaLimite)}${p.renovaciones ? '<span class="renovado">renovado</span>' : ''}</td>
      <td><span class="estado ${e}">${etiqueta[e]}</span></td><td>${accion}</td></tr>`;
  }).join('') : '<tr><td colspan="6" class="vacio">No hay préstamos en esta categoría.</td></tr>';
}
document.querySelectorAll('#vista-prestamos .chip').forEach(c => c.onclick = () => {
  filtro = c.dataset.filtro;
  document.querySelectorAll('#vista-prestamos .chip').forEach(x => x.classList.toggle('activo', x === c));
  pintarPrestamos();
});
// Si el libro está agotado y el socio no tiene un ejemplar apartado, el formulario reserva en lugar de prestar
const necesitaReserva = () => {
  const idLibro = +$('#sel-libro').value, idSocio = +$('#sel-socio').value;
  const libro = libros.find(l => l.id === idLibro);
  const apartado = reservas.some(r => r.idLibro === idLibro && r.idSocio === idSocio && r.estado === 'lista');
  return libro && libro.disponibles < 1 && !apartado;
};
function modoPrestamo() {
  const reservar = necesitaReserva();
  $('#btn-prestar').textContent = reservar ? 'Reservar' : 'Registrar préstamo';
  const nota = $('#nota-reserva');
  nota.hidden = !reservar;
  if (reservar) {
    const n = enCola(+$('#sel-libro').value);
    nota.textContent = `Este libro no tiene ejemplares disponibles. Al reservar, el socio entra a la cola (${n} persona(s) antes que él) y se le aparta el próximo ejemplar que se devuelva.`;
  }
}
$('#sel-libro').onchange = modoPrestamo;
$('#sel-socio').onchange = modoPrestamo;
$('#form-prestamo').onsubmit = async e => {
  e.preventDefault();
  const datos = { idLibro: $('#sel-libro').value, idSocio: $('#sel-socio').value };
  if (necesitaReserva()) {
    const r = await api('/reservas', json('POST', datos));
    aviso(r.ok ? 'Reserva registrada: el socio está en la cola de espera' : r.mensaje, !r.ok);
  } else {
    const r = await api('/prestamos', json('POST', datos));
    aviso(r.ok ? `Préstamo registrado. Devolver hasta el ${fecha(r.datos.fechaLimite)}` : r.mensaje, !r.ok);
  }
  cargar();
};
window.devolver = async id => {
  const r = await api(`/prestamos/${id}/devolver`, { method: 'PUT' });
  aviso(r.ok ? 'Devolución registrada' : r.mensaje, !r.ok);
  cargar();
};

window.renovar = async id => {
  const r = await api(`/prestamos/${id}/renovar`, { method: 'PUT' });
  aviso(r.ok ? `Préstamo renovado hasta el ${fecha(r.datos.fechaLimite)}` : r.mensaje, !r.ok);
  cargar();
};

// ---------- Reservas
const enCola = idLibro => reservas.filter(r => r.idLibro === idLibro && r.estado === 'pendiente').length;
function pintarReservas() {
  const listas = reservas.filter(r => r.estado === 'lista').length;
  $('#rv-listas').textContent = listas;
  $('#rv-cola').textContent = reservas.filter(r => r.estado === 'pendiente').length;
  const b = $('#badge-reservas'); b.hidden = !listas; b.textContent = listas;
  $('#tabla-reservas tbody').innerHTML = reservas.length ? reservas.map(r => {
    const estado = { lista: `<span class="estado lista">Lista · recoger hasta ${fecha(r.recogerHasta)}</span>`,
      pendiente: `<span class="estado encola">En cola · puesto ${r.posicion}</span>`,
      cumplida: `<span class="estado cumplida">Prestado ${fecha(r.fechaCumplida)}</span>`,
      cancelada: '<span class="estado cancelada">Cancelada</span>' }[r.estado];
    const acciones = r.estado === 'lista'
      ? `<button class="primario" onclick="prestarReserva(${r.idLibro}, ${r.idSocio})">Prestar</button><button class="secundario peligro" onclick="cancelarReserva(${r.id})">Cancelar</button>`
      : r.estado === 'pendiente' ? `<button class="secundario peligro" onclick="cancelarReserva(${r.id})">Cancelar</button>` : '';
    return `<tr><td><strong>${r.libro}</strong></td><td>${r.socio}</td><td>${fecha(r.fecha)}</td><td>${estado}</td><td><div class="fila-acciones">${acciones}</div></td></tr>`;
  }).join('') : '<tr><td colspan="5" class="vacio">No hay reservas.</td></tr>';
}
window.prestarReserva = async (idLibro, idSocio) => {
  const r = await api('/prestamos', json('POST', { idLibro, idSocio }));
  aviso(r.ok ? `Préstamo registrado. Devolver hasta el ${fecha(r.datos.fechaLimite)}` : r.mensaje, !r.ok);
  cargar();
};
window.cancelarReserva = async id => {
  const r = await api(`/reservas/${id}/cancelar`, { method: 'PUT' });
  aviso(r.ok ? 'Reserva cancelada' : r.mensaje, !r.ok);
  cargar();
};

// ---------- Multas
const ETIQ_MULTA = { pendiente: 'Pendiente', pagada: 'Pagada', 'en curso': 'En curso' };
function pintarMultas({ multas, totales }) {
  $('#m-pendiente').textContent = soles(totales.pendiente);
  $('#m-cantidad').textContent = `${totales.cantidadPendientes} multa(s) por cobrar`;
  $('#m-curso').textContent = soles(totales.enCurso);
  $('#m-cobrado').textContent = soles(totales.cobrado);
  $('#tarifa-multa').textContent = `${soles(totales.tarifaPorDia)} por cada día de atraso. Un socio con multas pendientes no puede pedir nuevos préstamos.`;
  const b = $('#badge-multas'); b.hidden = !totales.cantidadPendientes; b.textContent = totales.cantidadPendientes;
  $('#tabla-multas tbody').innerHTML = multas.length ? multas.map(m => `<tr>
      <td><strong>${m.socio}</strong></td><td>${m.libro}</td><td>${fecha(m.fechaLimite)}</td><td>${m.diasAtraso}</td><td><strong>${soles(m.monto)}</strong></td>
      <td><span class="estado ${m.estado.replace(' ', '')}">${ETIQ_MULTA[m.estado]}</span></td>
      <td>${m.estado === 'pendiente' ? `<button class="primario solo-admin" onclick="pagarMulta(${m.idPrestamo})">Registrar pago</button><span class="sub solo-biblio">por cobrar</span>`
        : (m.estado === 'pagada' ? `<span class="sub">pagó ${fecha(m.fechaPago)}</span>` : '<span class="sub">falta devolver</span>')}</td></tr>`).join('')
    : '<tr><td colspan="7" class="vacio">No hay multas registradas.</td></tr>';
}
window.pagarMulta = async id => {
  const r = await api(`/multas/${id}/pagar`, { method: 'PUT' });
  aviso(r.ok ? `Pago de ${soles(r.datos.multa)} registrado` : r.mensaje, !r.ok);
  cargar();
};

// ---------- Historial del socio
window.verHistorial = async id => {
  const h = (await api(`/socios/${id}/historial`)).datos;
  $('#h-nombre').textContent = h.socio.nombre;
  $('#h-resumen').textContent = `DNI ${h.socio.dni} · ${h.total} préstamo(s), ${h.activos} activo(s) · multa pendiente ${soles(h.multaPendiente)}`;
  $('#h-filas').innerHTML = h.prestamos.length ? h.prestamos.map(p => {
    const e = estadoDe(p);
    return `<tr><td><strong>${p.libro}</strong></td><td>${fecha(p.fechaPrestamo)}</td><td>${fecha(p.fechaLimite)}</td><td>${fecha(p.fechaDevolucion)}</td>
      <td><span class="estado ${e}">${{ activo: 'Activo', atrasado: 'Atrasado', devuelto: 'Devuelto' }[e]}</span></td>
      <td>${p.multa ? soles(p.multa) + (p.multaPagada ? ' (pagada)' : ' (pendiente)') : '–'}</td></tr>`;
  }).join('') : '<tr><td colspan="6" class="vacio">Este socio aún no tiene préstamos.</td></tr>';
  $('#dlg-historial').showModal();
};

// ---------- Modo oscuro
const textoTema = () => { $('.txt-tema').textContent = document.documentElement.dataset.tema === 'oscuro' ? 'Modo claro' : 'Modo oscuro'; };
$('#btn-tema').onclick = () => {
  const nuevo = document.documentElement.dataset.tema === 'oscuro' ? 'claro' : 'oscuro';
  document.documentElement.dataset.tema = nuevo;
  try { localStorage.setItem('bibliotec-tema', nuevo); } catch (e) {}
  textoTema();
};
textoTema();

// ---------- Exportar a Excel (CSV)
window.descargar = async tipo => {
  const r = await fetch('/api/exportar/' + tipo, { headers: cabeceras() });
  if (!r.ok) return aviso('No se pudo generar el archivo', true);
  const url = URL.createObjectURL(await r.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = `bibliotec-${tipo}-${hoy()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  aviso('Archivo descargado: ábrelo con Excel');
};

// ---------- Inicio de sesión y roles
const ROLES = { admin: 'Administrador', bibliotecario: 'Bibliotecario' };
function mostrarLogin() {
  token = null;
  try { sessionStorage.removeItem('bibliotec-token'); } catch (e) {}
  $('#login').hidden = false;
  document.body.classList.add('sin-sesion');
}
function entrar(usuario) {
  document.body.dataset.rol = usuario.rol;
  $('#u-nombre').textContent = usuario.nombre;
  $('#u-rol').textContent = ROLES[usuario.rol] || usuario.rol;
  $('#u-inicial').textContent = usuario.nombre.charAt(0).toUpperCase();
  $('#login').hidden = true;
  document.body.classList.remove('sin-sesion');
  cargar();
}
$('#form-login').onsubmit = async e => {
  e.preventDefault();
  const r = await api('/auth/login', json('POST', Object.fromEntries(new FormData(e.target))));
  $('#login-error').hidden = r.ok;
  if (!r.ok) { $('#login-error').textContent = r.mensaje; return; }
  token = r.datos.token;
  try { sessionStorage.setItem('bibliotec-token', token); } catch (e) {}
  e.target.reset();
  entrar(r.datos.usuario);
};
$('#btn-salir').onclick = async () => {
  try { await api('/auth/logout', { method: 'POST' }); } catch (e) {}
  mostrarLogin();
};

$('#fecha-hoy').textContent = new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
if (!token) mostrarLogin();
else api('/auth/yo').then(r => entrar(r.datos)).catch(() => {});
