const router = require('express').Router();
const { requiereSesion } = require('../middleware/auth');

// Pública: iniciar sesión. Todo lo demás exige un token válido.
router.use('/auth', require('./auth'));
router.use(requiereSesion);

router.use('/libros', require('./libros'));
router.use('/socios', require('./socios'));
router.use('/prestamos', require('./prestamos'));
router.use('/reportes', require('./reportes'));
router.use('/multas', require('./multas'));
router.use('/reservas', require('./reservas'));
router.use('/exportar', require('./exportar'));

module.exports = router;
