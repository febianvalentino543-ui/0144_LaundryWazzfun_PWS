// Format respons sukses: { success, message, data, meta? }
function success(res, data = null, message = 'Berhasil', statusCode = 200, meta) {
  const body = { success: true, message, data };
  if (meta) body.meta = meta; // contoh: info pagination
  return res.status(statusCode).json(body);
}

// Format respons gagal: { success, message, errors? }
function error(res, message = 'Terjadi kesalahan', statusCode = 500, errors) {
  const body = { success: false, message };
  if (errors) body.errors = errors; // contoh: daftar field yang tidak valid
  return res.status(statusCode).json(body);
}

// Error khusus yang membawa status code, untuk di-throw dari controller
class ApiError extends Error {
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

module.exports = { success, error, ApiError };