const { Op } = require('sequelize');
const { sequelize, Pembayaran, Pesanan, Pelanggan, User } = require('../models');
const { success, ApiError } = require('../utils/response');
const { simpanBukti, buatUrlBukti, hapusBukti } = require('../utils/storage');

const METODE = Pembayaran.getAttributes().metode.values; // tunai, transfer, qris
const STATUS = Pembayaran.getAttributes().status.values; // pending, lunas, ditolak

// ===== HELPER =====

const includePesanan = {
  model: Pesanan,
  as: 'pesanan',
  attributes: ['id', 'kode_nota', 'status', 'total_harga', 'pelanggan_id'],
  include: [{ model: Pelanggan, as: 'pelanggan', attributes: ['id', 'nama', 'no_hp'] }],
};
const includeVerifikator = { model: User, as: 'verifikator', attributes: ['id', 'nama'] };

// Data pelanggan milik akun yang sedang login
async function profilSaya(req) {
  const profil = await Pelanggan.findOne({ where: { user_id: req.user.id } });
  if (!profil) throw new ApiError(404, 'Profil pelanggan belum ada');
  return profil;
}

// Pelanggan hanya boleh menyentuh pembayaran pesanannya sendiri, staf boleh semua
async function cekPemilik(req, pesanan) {
  if (req.user.role !== 'pelanggan') return;
  const profil = await profilSaya(req);
  if (pesanan.pelanggan_id !== profil.id) throw new ApiError(403, 'Pesanan ini bukan milik Anda');
}

// Jumlahkan pembayaran satu pesanan berdasarkan status
async function totalBayar(pesananId, status, opsi = {}) {
  const where = { pesanan_id: pesananId, status };
  if (opsi.kecualiId) where.id = { [Op.ne]: opsi.kecualiId };
  return (await Pembayaran.sum('jumlah', { where, transaction: opsi.transaction })) || 0;
}

// Pembayaran pending ikut dihitung, supaya tagihan tidak dibayar dobel
async function cekSisa(pesanan, jumlah, opsi) {
  const sisa = pesanan.total_harga - (await totalBayar(pesanan.id, ['lunas', 'pending'], opsi));
  if (sisa <= 0) throw new ApiError(409, 'Tagihan sudah tertutup oleh pembayaran lunas atau pending');
  if (jumlah > sisa) throw new ApiError(400, `Jumlah melebihi sisa tagihan (Rp${sisa})`);
}

// Data dari form-data selalu berupa teks, jadi diubah ke angka dulu
function parseJumlah(nilai) {
  const jumlah = Number(nilai);
  if (!Number.isInteger(jumlah) || jumlah < 1) {
    throw new ApiError(400, 'jumlah harus bilangan bulat minimal 1');
  }
  return jumlah;
}

function cekMetode(req, metode) {
  if (!METODE.includes(metode)) {
    throw new ApiError(400, `metode harus salah satu: ${METODE.join(', ')}`);
  }
  if (metode === 'tunai' && req.user.role === 'pelanggan') {
    throw new ApiError(403, 'Pembayaran tunai dicatat oleh pegawai');
  }
}

// Kunci pesanan dulu, baru pembayarannya, supaya perhitungan sisa selalu akurat
async function kunciPembayaran(id, t) {
  const awal = await Pembayaran.findByPk(id, { transaction: t });
  if (!awal) throw new ApiError(404, 'Pembayaran tidak ditemukan');
  const pesanan = await Pesanan.findByPk(awal.pesanan_id, { transaction: t, lock: t.LOCK.UPDATE });
  const bayar = await Pembayaran.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
  if (!bayar) throw new ApiError(404, 'Pembayaran tidak ditemukan');
  return { bayar, pesanan };
}

// Gagal menghapus file lama tidak boleh menggagalkan request (sudah dicatat di log)
const bersihkan = (path) => hapusBukti(path).catch(() => {});

// Detail pembayaran + link bukti sementara + ringkasan tagihan
async function ambilLengkap(id) {
  const bayar = await Pembayaran.findByPk(id, { include: [includePesanan, includeVerifikator] });
  if (!bayar) throw new ApiError(404, 'Pembayaran tidak ditemukan');

  const total = bayar.pesanan.total_harga;
  const lunas = await totalBayar(bayar.pesanan_id, 'lunas');
  return {
    ...bayar.toJSON(),
    bukti_url: await buatUrlBukti(bayar.bukti_url), // path di database → link 1 jam
    tagihan: { total, sudah_lunas: lunas, sisa: total - lunas },
  };
}

// 'YYYY-MM-DD' → Date dalam WIB
function parseTanggal(teks, jam) {
  const tanggal = new Date(`${teks}T${jam}+07:00`);
  if (Number.isNaN(tanggal.getTime())) throw new ApiError(400, 'Format tanggal harus YYYY-MM-DD');
  return tanggal;
}

// ===== ENDPOINT =====

// GET /api/pembayaran → list + SEARCH + filter + pagination
// contoh: /api/pembayaran?q=siti&status=pending&metode=qris&dari=2026-12-01&sampai=2026-12-31
async function getAll(req, res) {
  const { q, status, metode, pesanan_id, dari, sampai } = req.query;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 100);

  const where = {};
  if (req.user.role === 'pelanggan') {
    where['$pesanan.pelanggan_id$'] = (await profilSaya(req)).id;
  }
  if (q) {
    where[Op.or] = [
      { '$pesanan.kode_nota$': { [Op.iLike]: `%${q}%` } },
      { '$pesanan.pelanggan.nama$': { [Op.iLike]: `%${q}%` } },
    ];
  }
  if (status) {
    if (!STATUS.includes(status)) throw new ApiError(400, `status harus salah satu: ${STATUS.join(', ')}`);
    where.status = status;
  }
  if (metode) {
    if (!METODE.includes(metode)) throw new ApiError(400, `metode harus salah satu: ${METODE.join(', ')}`);
    where.metode = metode;
  }
  if (pesanan_id) {
    if (!Number.isInteger(Number(pesanan_id))) throw new ApiError(400, 'pesanan_id tidak valid');
    where.pesanan_id = Number(pesanan_id);
  }
  if (dari || sampai) {
    where.dibayar_pada = {};
    if (dari) where.dibayar_pada[Op.gte] = parseTanggal(dari, '00:00:00');
    if (sampai) where.dibayar_pada[Op.lte] = parseTanggal(sampai, '23:59:59.999');
  }

  const { count, rows } = await Pembayaran.findAndCountAll({
    where,
    attributes: { exclude: ['bukti_url'] }, // link bukti hanya dibuat di halaman detail
    include: [includePesanan, includeVerifikator],
    order: [['id', 'DESC']],
    limit,
    offset: (page - 1) * limit,
  });

  return success(res, rows, 'Daftar pembayaran', 200, {
    page, limit, total: count, totalPages: Math.ceil(count / limit),
  });
}

// GET /api/pembayaran/:id
async function getById(req, res) {
  const data = await ambilLengkap(req.params.id);
  await cekPemilik(req, data.pesanan);
  return success(res, data, 'Detail pembayaran');
}

// POST /api/pembayaran  form-data: pesanan_id, jumlah, metode, bukti (file)
async function create(req, res) {
  const { pesanan_id, metode } = req.body || {};
  const pesananId = Number(pesanan_id);
  if (!Number.isInteger(pesananId) || pesananId < 1) throw new ApiError(400, 'pesanan_id tidak valid');
  const jumlah = parseJumlah(req.body.jumlah);
  cekMetode(req, metode);

  const tunai = metode === 'tunai';
  if (!tunai && !req.file) throw new ApiError(400, 'Bukti wajib diupload untuk transfer dan QRIS');

  let path = null;
  try {
    const id = await sequelize.transaction(async (t) => {
      // lock: dua pembayaran bersamaan untuk pesanan yang sama harus antre
      const pesanan = await Pesanan.findByPk(pesananId, { transaction: t, lock: t.LOCK.UPDATE });
      if (!pesanan) throw new ApiError(404, 'Pesanan tidak ditemukan');
      await cekPemilik(req, pesanan);
      if (pesanan.status === 'Batal') throw new ApiError(409, 'Pesanan sudah dibatalkan');
      if (pesanan.status === 'Menunggu Timbang') {
        throw new ApiError(409, 'Pesanan belum selesai ditimbang, totalnya masih perkiraan');
      }
      await cekSisa(pesanan, jumlah, { transaction: t });

      if (!tunai) path = await simpanBukti(req.file, pesanan.id);

      const bayar = await Pembayaran.create({
        pesanan_id: pesanan.id,
        jumlah,
        metode,
        bukti_url: path,
        // Uang tunai diterima langsung oleh staf, jadi tidak perlu menunggu verifikasi
        status: tunai ? 'lunas' : 'pending',
        diverifikasi_oleh: tunai ? req.user.id : null,
      }, { transaction: t });
      return bayar.id;
    });
    path = null; // sudah tersimpan di database, jangan dihapus
    return success(res, await ambilLengkap(id), 'Pembayaran berhasil dicatat', 201);
  } catch (err) {
    if (path) await bersihkan(path); // database gagal → file yang terlanjur diupload dihapus
    throw err;
  }
}

// PUT /api/pembayaran/:id  form-data: jumlah, metode, bukti (semua opsional) → koreksi saat pending
async function update(req, res) {
  const body = req.body || {};
  if (body.jumlah === undefined && body.metode === undefined && !req.file) {
    throw new ApiError(400, 'Isi jumlah, metode, atau bukti yang ingin diubah');
  }

  let pathBaru = null;
  let pathLama = null;
  try {
    await sequelize.transaction(async (t) => {
      const { bayar, pesanan } = await kunciPembayaran(req.params.id, t);
      await cekPemilik(req, pesanan);
      if (bayar.status !== 'pending') {
        throw new ApiError(409, `Pembayaran sudah ${bayar.status}, tidak bisa diubah`);
      }

      const changes = {};
      if (body.metode !== undefined) {
        cekMetode(req, body.metode);
        changes.metode = body.metode;
      }
      if (body.jumlah !== undefined) {
        changes.jumlah = parseJumlah(body.jumlah);
        await cekSisa(pesanan, changes.jumlah, { transaction: t, kecualiId: bayar.id });
      }
      if (req.file) {
        pathBaru = await simpanBukti(req.file, pesanan.id);
        pathLama = bayar.bukti_url;
        changes.bukti_url = pathBaru;
      }
      await bayar.update(changes, { transaction: t });
    });
  } catch (err) {
    if (pathBaru) await bersihkan(pathBaru);
    throw err;
  }

  if (pathLama) await bersihkan(pathLama); // bukti lama sudah diganti
  return success(res, await ambilLengkap(req.params.id), 'Pembayaran berhasil diperbarui');
}

// PATCH /api/pembayaran/:id/verifikasi (staf)  body: { status: 'lunas' | 'ditolak' }
async function verifikasi(req, res) {
  const { status } = req.body || {};
  if (!['lunas', 'ditolak'].includes(status)) {
    throw new ApiError(400, 'status harus lunas atau ditolak');
  }

  await sequelize.transaction(async (t) => {
    const { bayar } = await kunciPembayaran(req.params.id, t);
    if (bayar.status !== 'pending') {
      throw new ApiError(409, `Pembayaran sudah ${bayar.status}, tidak bisa diverifikasi lagi`);
    }
    await bayar.update({ status, diverifikasi_oleh: req.user.id }, { transaction: t });
  });

  return success(res, await ambilLengkap(req.params.id), `Pembayaran ditandai ${status}`);
}

// DELETE /api/pembayaran/:id (owner)
async function remove(req, res) {
  const path = await sequelize.transaction(async (t) => {
    const { bayar } = await kunciPembayaran(req.params.id, t);
    if (bayar.status === 'lunas') {
      throw new ApiError(409, 'Pembayaran lunas tidak boleh dihapus karena menjadi catatan keuangan');
    }
    await bayar.destroy({ transaction: t });
    return bayar.bukti_url;
  });

  if (path) await bersihkan(path);
  return success(res, null, 'Pembayaran berhasil dihapus');
}

module.exports = { getAll, getById, create, update, verifikasi, remove };