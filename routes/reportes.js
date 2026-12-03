const router = require('express').Router();
const c = require('../controllers/ReporteController');

router.get('/resumen', c.resumen);
router.get('/estadisticas', c.estadisticas);

module.exports = router;
