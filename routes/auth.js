const router = require('express').Router();
const c = require('../controllers/AuthController');
const { requiereSesion } = require('../middleware/auth');

router.post('/login', c.login);
router.get('/yo', requiereSesion, c.yo);
router.post('/logout', requiereSesion, c.logout);

module.exports = router;
