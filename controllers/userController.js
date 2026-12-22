const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { User } = require('../models');
const { success, ApiError } = require('../utils/response');

const ROLES = ['owner', 'pegawai', 'pelanggan'];
const SAFE_ATTR = { exclude: ['password_hash'] };

// GET /api/users → list + SEARCH + filter + pagination
// contoh: /api/users?q=andi&role=pegawai&aktif=true&page=1&limit=10
async function getAll(req, res) {
  const { q, role, aktif } = req.query;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit) || 10, 100);

  const where = {};
  if (q) {
    where[Op.or] = [
      { nama: { [Op.iLike]: `%${q}%` } },
      { email: { [Op.iLike]: `%${q}%` } },
    ];
  }
  if (role) {
    if (!ROLES.includes(role)) throw new ApiError(400, `Role harus salah satu: ${ROLES.join(', ')}`);
    where.role = role;
  }
  if (aktif === 'true') where.aktif = true;
  if (aktif === 'false') where.aktif = false;

  const { count, rows } = await User.findAndCountAll({
    where,
    attributes: SAFE_ATTR,
    order: [['nama', 'ASC']],
    limit,
    offset: (page - 1) * limit,
  });

  return success(res, rows, 'Daftar user', 200, {
    page, limit, total: count, totalPages: Math.ceil(count / limit),
  });
}

// GET /api/users/:id
async function getById(req, res) {
  const user = await User.findByPk(req.params.id, { attributes: SAFE_ATTR });
  if (!user) throw new ApiError(404, 'User tidak ditemukan');
  return success(res, user, 'Detail user');
}

// POST /api/users → owner membuat akun pegawai/owner
async function create(req, res) {
  const { nama, email, password, role = 'pegawai' } = req.body;

  if (!nama || !email || !password) throw new ApiError(400, 'nama, email, dan password wajib diisi');
  if (password.length < 6) throw new ApiError(400, 'Password minimal 6 karakter');
  if (!['owner', 'pegawai'].includes(role)) {
    throw new ApiError(400, 'Role hanya boleh owner atau pegawai (pelanggan daftar lewat /api/auth/register)');
  }

  const sudahAda = await User.findOne({ where: { email } });
  if (sudahAda) throw new ApiError(409, 'Email sudah terdaftar');

  const user = await User.create({
    nama,
    email,
    role,
    password_hash: await bcrypt.hash(password, 10),
  });

  const { password_hash, ...data } = user.toJSON();
  return success(res, data, 'User berhasil dibuat', 201);
}

// PUT /api/users/:id → ubah nama/email/role/aktif/password
async function update(req, res) {
  const user = await User.findByPk(req.params.id);
  if (!user) throw new ApiError(404, 'User tidak ditemukan');

  const { nama, email, role, aktif, password } = req.body;
  const isSelf = user.id === req.user.id;

  // Cegah owner mengunci dirinya sendiri
  if (isSelf && (aktif === false || (role && role !== 'owner'))) {
    throw new ApiError(400, 'Tidak bisa menonaktifkan atau menurunkan role akun sendiri');
  }
  if (role && !ROLES.includes(role)) throw new ApiError(400, `Role harus salah satu: ${ROLES.join(', ')}`);

  if (email && email !== user.email) {
    const dipakai = await User.findOne({ where: { email } });
    if (dipakai) throw new ApiError(409, 'Email sudah dipakai user lain');
  }

  const changes = {};
  if (nama !== undefined) changes.nama = nama;
  if (email !== undefined) changes.email = email;
  if (role !== undefined) changes.role = role;
  if (aktif !== undefined) changes.aktif = aktif;
  if (password !== undefined) {
    if (password.length < 6) throw new ApiError(400, 'Password minimal 6 karakter');
    changes.password_hash = await bcrypt.hash(password, 10);
  }

  await user.update(changes);
  const { password_hash, ...data } = user.toJSON();
  return success(res, data, 'User berhasil diperbarui');
}

// DELETE /api/users/:id
async function remove(req, res) {
  const user = await User.findByPk(req.params.id);
  if (!user) throw new ApiError(404, 'User tidak ditemukan');
  if (user.id === req.user.id) throw new ApiError(400, 'Tidak bisa menghapus akun sendiri');

  try {
    await user.destroy();
  } catch (err) {
    // User masih dipakai di pesanan/pembayaran/status log
    if (err.name === 'SequelizeForeignKeyConstraintError') {
      throw new ApiError(409, 'User masih punya riwayat transaksi. Nonaktifkan saja (aktif: false).');
    }
    throw err;
  }
  return success(res, null, 'User berhasil dihapus');
}

module.exports = { getAll, getById, create, update, remove };