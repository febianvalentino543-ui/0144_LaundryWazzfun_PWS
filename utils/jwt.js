const jwt = require('jsonwebtoken');
const crypto = require('crypto');

// ===== ACCESS TOKEN (JWT, umur pendek) =====
function generateAccessToken(user) {
  // payload hanya berisi data yang perlu untuk otorisasi, JANGAN password
  const payload = { id: user.id, role: user.role };
  return jwt.sign(payload, process.env.JWT_ACCESS_SECRET, {
    expiresIn: process.env.JWT_ACCESS_EXPIRES || '15m',
  });
}

function verifyAccessToken(token) {
  // melempar JsonWebTokenError / TokenExpiredError kalau tidak valid
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET);
}

// ===== REFRESH TOKEN (string acak, disimpan hash-nya di DB) =====
function generateRefreshToken() {
  const token = crypto.randomBytes(40).toString('hex'); // dikirim ke client
  const days = Number(process.env.REFRESH_TOKEN_DAYS || 7);
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return { token, tokenHash: hashToken(token), expiresAt };
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

module.exports = {
  generateAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  hashToken,
};