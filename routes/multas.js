const router = require('express').Router();
const c = require('../controllers/MultaController');
const { soloRol } = require('../middleware/auth');

router.get('/', c.listar);
router.put('/:id/pagar', soloRol('admin'), c.pagar);

module.exports = router;
