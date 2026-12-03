const AuthService = require('../services/AuthService');
const { tokenDe } = require('../middleware/auth');
const { ok, error } = require('../helpers/response');

exports.login = (req, res) => {
  try { ok(res, AuthService.iniciarSesion(req.body.usuario, req.body.clave)); }
  catch (e) { error(res, e.message, 401); }
};
exports.yo = (req, res) => { const { expira, ...usuario } = req.usuario; ok(res, usuario); };
exports.logout = (req, res) => { AuthService.cerrarSesion(tokenDe(req)); ok(res, { cerrada: true }); };
