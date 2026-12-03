// Convierte una lista de objetos en texto CSV que Excel abre con tildes y en columnas
// columnas: [{ titulo: 'Título', valor: fila => fila.titulo }]
const celda = v => {
  const t = v === null || v === undefined ? '' : String(v);
  return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
};

exports.generar = (filas, columnas) => {
  const lineas = [columnas.map(c => celda(c.titulo)).join(';')]
    .concat(filas.map(f => columnas.map(c => celda(c.valor(f))).join(';')));
  // BOM para que Excel reconozca UTF-8; punto y coma como separador (configuración regional de Perú)
  return '﻿' + lineas.join('\r\n');
};
