const { Op } = require('sequelize');
const { Pelanggan, User } = require('../models');
const { success, ApiError } = require('../utils/response');

const FIELDS = ['nama', 'no_hp', 'alamat', 'user_id'];
const pick = (body) =>
  Object.fromEntries(FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

// Data akun yang ikut ditampilkan (password_hash TIDAK ikut)
const includeAkun = {
  model: User,
  as: 'akun',
  attributes: ['id', 'nama', 'email', 'role', 'aktif'],
};

// GET /api/pelanggan → list + SEARCH + pagination
// contoh: /api/pelanggan?q=budi&punya_akun=true&page=1&limit=10
async function getAll(req, res) {
  const { q, punya_akun } = req.query;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit) || 10, 100);

  const where = {};
  if (q) {
    where[Op.or] = [
      { nama: { [Op.iLike]: `%${q}%` } },
      { no_hp: { [Op.iLike]: `%${q}%` } },
      { alamat: { [Op.iLike]: `%${q}%` } },
    ];
  }
  if (punya_akun === 'true') where.user_id = { [Op.ne]: null };
  if (punya_akun === 'false') where.user_id = null;

  const { count, rows } = await Pelanggan.findAndCountAll({
    where,
    include: [includeAkun],
    order: [['nama', 'ASC']],
    limit,
    offset: (page - 1) * limit,
    distinct: true, // supaya count tidak dobel karena JOIN
  });

  return success(res, rows, 'Daftar pelanggan', 200, {
    page, limit, total: count, totalPages: Math.ceil(count / limit),
  });
}

// GET /api/pelanggan/me → profil milik pelanggan yang login
async function getMe(req, res) {
  const pelanggan = await Pelanggan.findOne({
    where: { user_id: req.user.id },
    include: [includeAkun],
  });
  if (!pelanggan) throw new ApiError(404, 'Profil pelanggan belum ada');
  return success(res, pelanggan, 'Profil saya');
}

// GET /api/pelanggan/:id
async function getById(req, res) {
  const pelanggan = await Pelanggan.findByPk(req.params.id, { include: [includeAkun] });
  if (!pelanggan) throw new ApiError(404, 'Pelanggan tidak ditemukan');
  return success(res, pelanggan, 'Detail pelanggan');
}

// POST /api/pelanggan (owner/pegawai) → daftarkan pelanggan walk-in
async function create(req, res) {
  const { nama, no_hp } = req.body;
  if (!nama || !no_hp) throw new ApiError(400, 'nama dan no_hp wajib diisi');
  if (!/^(\+62|08)\d{8,12}$/.test(no_hp)) {
    throw new ApiError(400, 'Format no_hp tidak valid (contoh: 081234567890)');
  }
  const pelanggan = await Pelanggan.create(pick(req.body));
  return success(res, pelanggan, 'Pelanggan berhasil ditambahkan', 201);
}

// PUT /api/pelanggan/:id (owner/pegawai)
async function update(req, res) {
  const pelanggan = await Pelanggan.findByPk(req.params.id);
  if (!pelanggan) throw new ApiError(404, 'Pelanggan tidak ditemukan');
  if (req.body.no_hp && !/^(\+62|08)\d{8,12}$/.test(req.body.no_hp)) {
    throw new ApiError(400, 'Format no_hp tidak valid');
  }
  await pelanggan.update(pick(req.body));
  return success(res, pelanggan, 'Pelanggan berhasil diperbarui');
}

// DELETE /api/pelanggan/:id (owner)
async function remove(req, res) {
  const pelanggan = await Pelanggan.findByPk(req.params.id);
  if (!pelanggan) throw new ApiError(404, 'Pelanggan tidak ditemukan');
  // Kalau sudah punya pesanan → FK RESTRICT → 409 lewat errorHandler
  await pelanggan.destroy();
  return success(res, null, 'Pelanggan berhasil dihapus');
}

module.exports = { getAll, getMe, getById, create, update, remove };