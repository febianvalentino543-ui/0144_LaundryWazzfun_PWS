const { ApiError } = require('../utils/response');
const { verifyAccessToken } = require('../utils/jwt');

// Cek access token di header: Authorization: Bearer <token>
function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Akses ditolak, token tidak ditemukan');
  }

  const token = authHeader.split(' ')[1];
  // Kalau token salah/kedaluwarsa, verify melempar error
  // yang otomatis diubah jadi 401 oleh errorHandler
  const payload = verifyAccessToken(token);

  req.user = { id: payload.id, role: payload.role }; // dipakai controller berikutnya
  next();
}

// Cek role. Contoh: authorizeRole('owner') atau authorizeRole('owner', 'pegawai')
function authorizeRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) throw new ApiError(401, 'Belum login');
    if (!allowedRoles.includes(req.user.role)) {
      throw new ApiError(403, 'Anda tidak memiliki akses ke fitur ini');
    }
    next();
  };
}

module.exports = { verifyToken, authorizeRole };