const ReporteService = require('../services/ReporteService');
const { ok } = require('../helpers/response');

exports.resumen = (req, res) => ok(res, ReporteService.resumen());
exports.estadisticas = (req, res) => ok(res, ReporteService.estadisticas(parseInt(req.query.dias, 10) || 14));
