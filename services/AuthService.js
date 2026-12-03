const crypto = require('crypto');
const Usuario = require('../models/UsuarioModel');

// Sesiones activas en memoria: token -> { id, usuario, nombre, rol, expira }
const sesiones = new Map();
const DURACION = 8 * 60 * 60 * 1000; // 8 horas

// La clave se guarda como "sal:hash" (scrypt), nunca en texto plano
const claveCorrecta = (clave, guardada) => {
  const [sal, hash] = guardada.split(':');
  const calculado = crypto.scryptSync(String(clave), sal, 32);
  return crypto.timingSafeEqual(calculado, Buffer.from(hash, 'hex'));
};

exports.iniciarSesion = (usuario, clave) => {
  const u = Usuario.porUsuario(String(usuario || '').trim().toLowerCase());
  if (!u || !clave || !claveCorrecta(clave, u.clave)) throw new Error('Usuario o contraseña incorrectos');
  const token = crypto.randomBytes(24).toString('hex');
  const datos = { id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol };
  sesiones.set(token, { ...datos, expira: Date.now() + DURACION });
  return { token, usuario: datos };
};

exports.validar = token => {
  const s = sesiones.get(token);
  if (!s) return null;
  if (s.expira < Date.now()) { sesiones.delete(token); return null; }
  return s;
};

exports.cerrarSesion = token => sesiones.delete(token);
