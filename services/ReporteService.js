const Libro = require('../models/LibroModel');
const Socio = require('../models/SocioModel');
const Prestamo = require('../models/PrestamoModel');
const { hoy } = require('../helpers/fecha');
const MultaService = require('./MultaService');
const ReservaService = require('./ReservaService');

// Resumen general de la biblioteca para el módulo de reportes
exports.resumen = () => {
  const libros = Libro.todos();
  const prestamos = Prestamo.todos();
  const activos = prestamos.filter(p => !p.devuelto);
  const atrasados = activos.filter(p => p.fechaLimite < hoy());

  // Cuenta cuántas veces se prestó cada libro
  const conteo = {};
  prestamos.forEach(p => { conteo[p.idLibro] = (conteo[p.idLibro] || 0) + 1; });
  const idTop = Object.keys(conteo).sort((a, b) => conteo[b] - conteo[a])[0];
  const masPrestado = idTop ? Libro.buscar(parseInt(idTop, 10)) : null;

  return {
    totalLibros: libros.length,
    totalEjemplares: libros.reduce((s, l) => s + l.ejemplares, 0),
    ejemplaresDisponibles: libros.reduce((s, l) => s + l.disponibles, 0),
    totalSocios: Socio.todos().length,
    prestamosActivos: activos.length,
    prestamosAtrasados: atrasados.length,
    libroMasPrestado: masPrestado ? masPrestado.titulo : null,
    multas: MultaService.totales(),
    reservas: ReservaService.totales()
  };
};

// Datos para los gráficos del panel
exports.estadisticas = (dias = 14) => {
  const libros = Libro.todos();
  const prestamos = Prestamo.todos();

  // Préstamos registrados por día en los últimos `dias` días
  const porDia = [];
  for (let i = dias - 1; i >= 0; i--) {
    const d = new Date(hoy() + 'T00:00:00');
    d.setDate(d.getDate() - i);
    const f = d.toISOString().slice(0, 10);
    porDia.push({ fecha: f, prestamos: prestamos.filter(p => p.fechaPrestamo === f).length });
  }

  // Préstamos por categoría del libro
  const categoria = id => (libros.find(l => l.id === id) || {}).categoria || 'Otros';
  const cat = {};
  prestamos.forEach(p => { const c = categoria(p.idLibro); cat[c] = (cat[c] || 0) + 1; });
  const porCategoria = Object.entries(cat).map(([nombre, total]) => ({ nombre, total })).sort((a, b) => b.total - a.total);

  // Estado actual de los préstamos
  const atrasados = prestamos.filter(p => !p.devuelto && p.fechaLimite < hoy()).length;
  const activos = prestamos.filter(p => !p.devuelto).length - atrasados;
  const devueltos = prestamos.filter(p => p.devuelto).length;

  return { porDia, porCategoria, porEstado: { activos, atrasados, devueltos } };
};
