const { ApiError } = require('../utils/response');

// 404: dipanggil kalau tidak ada route yang cocok
function notFound(req, res, next) {
  next(new ApiError(404, `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`));
}

// Error handler global: Express mengenalinya karena punya 4 parameter
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Terjadi kesalahan pada server';
  let errors = err.errors;

  // Validasi model Sequelize (notEmpty, isEmail, min, dll.)
  if (err.name === 'SequelizeValidationError') {
    statusCode = 400;
    message = 'Data tidak valid';
    errors = err.errors.map((e) => ({ field: e.path, message: e.message }));
  }

  // Data duplikat (email / no_hp / kode sudah dipakai)
  if (err.name === 'SequelizeUniqueConstraintError') {
    statusCode = 409;
    message = 'Data sudah ada';
    errors = err.errors.map((e) => ({ field: e.path, message: e.message }));
  }

  // Data masih dipakai tabel lain (onDelete RESTRICT) atau FK tidak ada
  if (err.name === 'SequelizeForeignKeyConstraintError') {
    statusCode = 409;
    message = 'Data masih berelasi dengan data lain atau referensi tidak ditemukan';
    errors = undefined;
  }

  // JWT (dipakai nanti di middleware auth)
  if (err.name === 'JsonWebTokenError') { statusCode = 401; message = 'Token tidak valid'; }
  if (err.name === 'TokenExpiredError') { statusCode = 401; message = 'Token kedaluwarsa'; }

  // Body JSON rusak (salah ketik di Postman)
  if (err.type === 'entity.parse.failed') { statusCode = 400; message = 'Format JSON tidak valid'; }

  if (statusCode === 500) console.error(err); // log detail hanya untuk error server

  res.status(statusCode).json({
    success: false,
    message: statusCode === 500 && process.env.NODE_ENV === 'production'
      ? 'Terjadi kesalahan pada server' // jangan bocorkan detail di production
      : message,
    ...(errors && { errors }),
  });
}

module.exports = { notFound, errorHandler };