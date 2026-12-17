const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { sequelize, User, Pelanggan, RefreshToken } = require('../models');
const { success, ApiError } = require('../utils/response');
const { generateAccessToken, generateRefreshToken, hashToken } = require('../utils/jwt');

// Helper: buat pasangan token + simpan hash refresh token ke DB
async function issueTokens(user) {
  const accessToken = generateAccessToken(user);
  const { token, tokenHash, expiresAt } = generateRefreshToken();
  await RefreshToken.create({ user_id: user.id, token_hash: tokenHash, expires_at: expiresAt });
  return { accessToken, refreshToken: token };
}

// POST /api/auth/register  (khusus pelanggan)
async function register(req, res) {
  const { nama, email, password, no_hp, alamat } = req.body;
  if (!nama || !email || !password || !no_hp) {
    throw new ApiError(400, 'nama, email, password, dan no_hp wajib diisi');
  }
  if (password.length < 6) throw new ApiError(400, 'Password minimal 6 karakter');

  const password_hash = await bcrypt.hash(password, 10);

  // Transaction: User dan Pelanggan dibuat bersama, gagal satu = batal semua
  const user = await sequelize.transaction(async (t) => {
    const newUser = await User.create(
      { nama, email, password_hash, no_hp, role: 'pelanggan' }, // role dipaksa, tidak dari body
      { transaction: t }
    );
    await Pelanggan.create(
      { user_id: newUser.id, nama, no_hp, alamat },
      { transaction: t }
    );
    return newUser;
  });

  const tokens = await issueTokens(user);
  const { password_hash: _, ...userData } = user.toJSON(); // buang hash dari respons
  return success(res, { user: userData, ...tokens }, 'Registrasi berhasil', 201);
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) throw new ApiError(400, 'Email dan password wajib diisi');

  const user = await User.scope('withPassword').findOne({ where: { email } });
  // Pesan sengaja disamakan agar penyerang tidak tahu email mana yang terdaftar
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new ApiError(401, 'Email atau password salah');
  }
  if (!user.aktif) throw new ApiError(403, 'Akun dinonaktifkan');

  const tokens = await issueTokens(user);
  const { password_hash: _, ...userData } = user.toJSON();
  return success(res, { user: userData, ...tokens }, 'Login berhasil');
}

// POST /api/auth/refresh  body: { refreshToken }
async function refresh(req, res) {
  const { refreshToken } = req.body;
  if (!refreshToken) throw new ApiError(400, 'refreshToken wajib diisi');

  const stored = await RefreshToken.findOne({
    where: {
      token_hash: hashToken(refreshToken),
      revoked: false,
      expires_at: { [Op.gt]: new Date() }, // belum kedaluwarsa
    },
    include: [{ model: User, as: 'user' }],
  });
  if (!stored || !stored.user || !stored.user.aktif) {
    throw new ApiError(401, 'Refresh token tidak valid atau kedaluwarsa');
  }

  // Rotation: token lama dicabut, diganti token baru
  await stored.update({ revoked: true });
  const tokens = await issueTokens(stored.user);
  return success(res, tokens, 'Token diperbarui');
}

// POST /api/auth/logout  body: { refreshToken }
async function logout(req, res) {
  const { refreshToken } = req.body;
  if (!refreshToken) throw new ApiError(400, 'refreshToken wajib diisi');

  await RefreshToken.update(
    { revoked: true },
    { where: { token_hash: hashToken(refreshToken) } }
  );
  return success(res, null, 'Logout berhasil');
}

// GET /api/auth/me  (butuh access token)
async function me(req, res) {
  const user = await User.findByPk(req.user.id, {
    include: [{ model: Pelanggan, as: 'profilPelanggan' }],
  });
  if (!user) throw new ApiError(404, 'User tidak ditemukan');
  return success(res, user, 'Profil user');
}

module.exports = { register, login, refresh, logout, me };