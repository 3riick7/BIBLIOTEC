const db = require('../helpers/db');

const todos = () => db.leer('usuarios');
const porUsuario = usuario => todos().find(u => u.usuario === usuario);

module.exports = { todos, porUsuario };
