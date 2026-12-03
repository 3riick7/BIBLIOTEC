const router = require('express').Router();
const c = require('../controllers/ExportarController');

router.get('/:tipo', c.descargar);

module.exports = router;
