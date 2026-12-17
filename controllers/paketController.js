const { Op } = require('sequelize');
const { PaketLayanan } = require('../models');
const { success, ApiError } = require('../utils/response');

// Field yang boleh diisi dari body (whitelist)
const FIELDS = ['kode', 'nama', 'satuan', 'harga', 'estimasi_hari', 'pakai_setrika', 'aktif'];
const pick = (body) =>
  Object.fromEntries(FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

// GET /api/paket  → list + SEARCH + pagination
// contoh: /api/paket?q=cuci&satuan=kg&min_harga=5000&max_harga=10000&page=1&limit=10
async function getAll(req, res) {
  const { q, satuan, min_harga, max_harga, aktif } = req.query;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit) || 10, 100);

  const where = {};
  if (q) {
    where[Op.or] = [
      { nama: { [Op.iLike]: `%${q}%` } }, // iLike = tidak peduli huruf besar/kecil
      { kode: { [Op.iLike]: `%${q}%` } },
    ];
  }
  if (satuan) where.satuan = satuan;
  if (aktif !== undefined) where.aktif = aktif === 'true';
  if (min_harga || max_harga) {
    where.harga = {};
    if (min_harga) where.harga[Op.gte] = Number(min_harga);
    if (max_harga) where.harga[Op.lte] = Number(max_harga);
  }

  const { count, rows } = await PaketLayanan.findAndCountAll({
    where,
    order: [['nama', 'ASC']],
    limit,
    offset: (page - 1) * limit,
  });

  return success(res, rows, 'Daftar paket layanan', 200, {
    page, limit, total: count, totalPages: Math.ceil(count / limit),
  });
}

// GET /api/paket/:id
async function getById(req, res) {
  const paket = await PaketLayanan.findByPk(req.params.id);
  if (!paket) throw new ApiError(404, 'Paket tidak ditemukan');
  return success(res, paket, 'Detail paket layanan');
}

// POST /api/paket  (owner)
async function create(req, res) {
  const { kode, nama, satuan, harga } = req.body;
  if (!kode || !nama || !satuan || harga === undefined) {
    throw new ApiError(400, 'kode, nama, satuan, dan harga wajib diisi');
  }
  const paket = await PaketLayanan.create(pick(req.body));
  return success(res, paket, 'Paket berhasil ditambahkan', 201);
}

// PUT /api/paket/:id  (owner)
async function update(req, res) {
  const paket = await PaketLayanan.findByPk(req.params.id);
  if (!paket) throw new ApiError(404, 'Paket tidak ditemukan');
  await paket.update(pick(req.body));
  return success(res, paket, 'Paket berhasil diperbarui');
}

// DELETE /api/paket/:id  (owner)
async function remove(req, res) {
  const paket = await PaketLayanan.findByPk(req.params.id);
  if (!paket) throw new ApiError(404, 'Paket tidak ditemukan');
  // Kalau paket sudah dipakai di detail_pesanan, onDelete RESTRICT
  // akan melempar ForeignKeyConstraintError → otomatis 409 oleh errorHandler
  await paket.destroy();
  return success(res, null, 'Paket berhasil dihapus');
}

module.exports = { getAll, getById, create, update, remove };