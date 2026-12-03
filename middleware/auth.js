const AuthService = require('../services/AuthService');
const { error } = require('../helpers/response');

const tokenDe = req => (req.headers.authorization || '').replace(/^Bearer\s+/i, '');

// Exige una sesión válida en todas las rutas de la API
exports.requiereSesion = (req, res, next) => {
  const usuario = AuthService.validar(tokenDe(req));
  if (!usuario) return error(res, 'Debes iniciar sesión', 401);
  req.usuario = usuario;
  next();
};

// Limita una ruta a ciertos roles, por ejemplo soloRol('admin')
exports.soloRol = (...roles) => (req, res, next) =>
  roles.includes(req.usuario.rol) ? next() : error(res, 'No tienes permiso para esta acción', 403);

exports.tokenDe = tokenDe;
