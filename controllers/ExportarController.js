const Libro = require('../models/LibroModel');
const Socio = require('../models/SocioModel');
const Prestamo = require('../models/PrestamoModel');
const MultaService = require('../services/MultaService');
const Csv = require('../helpers/csv');
const { hoy } = require('../helpers/fecha');
const { error } = require('../helpers/response');

const nombreLibro = id => (Libro.buscar(id) || {}).titulo || '';
const nombreSocio = id => (Socio.buscar(id) || {}).nombre || '';
const estado = p => p.devuelto ? 'Devuelto' : (p.fechaLimite < hoy() ? 'Atrasado' : 'Activo');

const REPORTES = {
  libros: () => Csv.generar(Libro.todos(), [
    { titulo: 'ID', valor: l => l.id }, { titulo: 'Título', valor: l => l.titulo }, { titulo: 'Autor', valor: l => l.autor },
    { titulo: 'Categoría', valor: l => l.categoria }, { titulo: 'Ejemplares', valor: l => l.ejemplares }, { titulo: 'Disponibles', valor: l => l.disponibles }]),
  socios: () => Csv.generar(Socio.todos(), [
    { titulo: 'ID', valor: s => s.id }, { titulo: 'Nombre', valor: s => s.nombre }, { titulo: 'DNI', valor: s => s.dni },
    { titulo: 'Correo', valor: s => s.correo }, { titulo: 'Préstamos activos', valor: s => Prestamo.activosDeSocio(s.id).length },
    { titulo: 'Multa pendiente (S/)', valor: s => MultaService.pendienteDeSocio(s.id).toFixed(2) }]),
  prestamos: () => Csv.generar(Prestamo.todos(), [
    { titulo: 'ID', valor: p => p.id }, { titulo: 'Libro', valor: p => nombreLibro(p.idLibro) }, { titulo: 'Socio', valor: p => nombreSocio(p.idSocio) },
    { titulo: 'Fecha de préstamo', valor: p => p.fechaPrestamo }, { titulo: 'Fecha límite', valor: p => p.fechaLimite },
    { titulo: 'Fecha de devolución', valor: p => p.fechaDevolucion }, { titulo: 'Estado', valor: estado },
    { titulo: 'Multa (S/)', valor: p => p.multa ? p.multa.toFixed(2) : '' }]),
  multas: () => Csv.generar(MultaService.listar(), [
    { titulo: 'Préstamo', valor: m => m.idPrestamo }, { titulo: 'Socio', valor: m => m.socio }, { titulo: 'Libro', valor: m => m.libro },
    { titulo: 'Fecha límite', valor: m => m.fechaLimite }, { titulo: 'Días de atraso', valor: m => m.diasAtraso },
    { titulo: 'Monto (S/)', valor: m => m.monto.toFixed(2) }, { titulo: 'Estado', valor: m => m.estado }, { titulo: 'Fecha de pago', valor: m => m.fechaPago }])
};

// GET /api/exportar/:tipo  ->  descarga bibliotec-<tipo>-<fecha>.csv
exports.descargar = (req, res) => {
  const generar = REPORTES[req.params.tipo];
  if (!generar) return error(res, 'Tipo de reporte no válido: usa libros, socios, prestamos o multas', 404);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="bibliotec-${req.params.tipo}-${hoy()}.csv"`);
  res.send(generar());
};
