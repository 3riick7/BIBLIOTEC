# BiblioTec

Sistema web de gestión de biblioteca desarrollado con Node.js y Express.
Permite administrar libros, socios, préstamos y reportes, con búsqueda de socios y control de atrasos.

## Instalación

```
npm install
copy .env.example .env      (en Linux/Mac: cp .env.example .env)
npm start
```

Abrir http://localhost:3000

## Estructura

- `config/` configuración general
- `routes/` rutas de la API
- `controllers/` reciben las peticiones
- `models/` acceso a los datos (archivos JSON en `data/`)
- `services/` reglas de negocio de los préstamos
- `middleware/` registro de peticiones y manejo de errores
- `helpers/` funciones de apoyo
- `public/` interfaz web

## Módulo de reportes

`GET /api/reportes/resumen` devuelve el total de libros y ejemplares, socios,
préstamos activos, préstamos atrasados y el libro más prestado.
La interfaz muestra este resumen en la sección Reportes.

## Catálogo con portadas y categorías

Cada libro tiene una categoría (Novela, Cuento, Poesía, Infantil, Historia, Ciencia u Otros)
y una portada. Si no se sube una imagen, la interfaz genera una portada con el color de su categoría.

- `GET /api/libros?categoria=Novela` filtra por categoría.
- `GET /api/libros/categorias` lista las categorías y cuántos libros tiene cada una.
- `POST /api/libros/:id/portada` recibe `{ "imagen": "data:image/png;base64,..." }` (PNG, JPG o WEBP, máx. 2 MB).
  Las imágenes se guardan en `public/portadas/`, que no se sube al repositorio.

## Multas e historial de socios

Al devolver un libro después de su fecha límite se registra una multa de `MULTA_POR_DIA` soles
por cada día de atraso (1.00 por defecto, configurable en `.env`). Un socio con multas pendientes
no puede pedir nuevos préstamos hasta pagarlas.

- `GET /api/multas` lista las multas (pendientes, pagadas y en curso) con sus totales.
- `PUT /api/multas/:idPrestamo/pagar` registra el pago de una multa.
- `GET /api/socios/:id/historial` devuelve todos los préstamos de un socio y su deuda pendiente.

## Reservas

Si un libro no tiene ejemplares disponibles, un socio puede reservarlo y entra a una cola de espera.
Cuando se devuelve un ejemplar, queda apartado para el primero de la cola durante 3 días
(estado “lista”); al prestárselo, la reserva pasa a “cumplida”. Si se cancela una reserva lista,
el ejemplar pasa al siguiente de la cola o vuelve al catálogo.

- `GET /api/reservas` lista las reservas con su estado y su puesto en la cola.
- `POST /api/reservas` recibe `{ "idLibro": 8, "idSocio": 2 }` (solo para libros agotados).
- `PUT /api/reservas/:id/cancelar` cancela una reserva.

## Diseño de la interfaz

La interfaz usa una paleta índigo con acentos coral y se adapta a tres tamaños de pantalla:

- **Computadora:** barra lateral con íconos y nombres de cada vista.
- **Tablet (hasta 1000 px):** barra lateral compacta, solo con íconos.
- **Celular (hasta 760 px):** barra superior con menú desplegable; las tablas se muestran
  como tarjetas apiladas y el catálogo en dos columnas.

## Gráficos del panel

El panel muestra tres gráficos dibujados con SVG, sin librerías externas:
préstamos de los últimos 14 días, estado de los préstamos (activos, atrasados y devueltos)
y préstamos por categoría. Los datos salen de `GET /api/reportes/estadisticas?dias=14`.

## Exportar a Excel

Cada vista (Libros, Socios, Préstamos y Multas) tiene un botón **Excel** que descarga sus datos
en un archivo CSV con separador `;` y codificación UTF-8, que Excel abre directamente en columnas.

- `GET /api/exportar/libros`, `/socios`, `/prestamos` o `/multas`.

## Renovar préstamos

Un préstamo activo puede renovarse **una sola vez**, lo que amplía su fecha límite otros 7 días.
No se permite si el préstamo está atrasado o si otro socio tiene una reserva pendiente del libro.

- `PUT /api/prestamos/:id/renovar`

## Modo oscuro

El botón **Modo oscuro** de la barra lateral cambia todos los colores de la aplicación.
La elección se guarda en el navegador; la primera vez se usa el tema del sistema operativo.

## Inicio de sesión y roles

Al abrir la aplicación se pide usuario y contraseña. Las contraseñas se guardan cifradas (scrypt con sal)
en `data/usuarios.json` y la sesión dura 8 horas.

| Usuario | Contraseña | Rol | Permisos |
|---|---|---|---|
| admin | admin123 | Administrador | Todo |
| bibliotecario | biblio123 | Bibliotecario | Todo, excepto eliminar libros y registrar pagos de multas |

- `POST /api/auth/login` con `{ usuario, clave }` devuelve un token.
- Las demás rutas de la API exigen el encabezado `Authorization: Bearer <token>` (401 si falta, 403 si el rol no tiene permiso).
- `GET /api/auth/yo` y `POST /api/auth/logout`.
