const { Op } = require('sequelize');
const {
  sequelize, Pesanan, DetailPesanan, PaketLayanan, Pelanggan, User, StatusLog,
} = require('../models');
const { success, ApiError } = require('../utils/response');

// ===== HELPER =====

// Relasi yang ikut ditampilkan di detail pesanan
const includeLengkap = [
  { model: Pelanggan, as: 'pelanggan', attributes: ['id', 'nama', 'no_hp', 'alamat'] },
  { model: User, as: 'pegawai', attributes: ['id', 'nama'] },
  {
    model: DetailPesanan,
    as: 'detail',
    include: [{ model: PaketLayanan, as: 'paket', attributes: ['id', 'kode', 'nama', 'satuan'] }],
  },
  { model: StatusLog, as: 'riwayatStatus' },
];

const ambilLengkap = (id) => Pesanan.findByPk(id, {
  include: includeLengkap,
  order: [[{ model: StatusLog, as: 'riwayatStatus' }, 'id', 'ASC']],
});

// Data pelanggan milik akun yang sedang login
async function profilSaya(req) {
  const profil = await Pelanggan.findOne({ where: { user_id: req.user.id } });
  if (!profil) throw new ApiError(404, 'Profil pelanggan belum ada');
  return profil;
}

// Pelanggan hanya boleh menyentuh pesanannya sendiri, staf boleh semua
async function cekPemilik(req, pesanan) {
  if (req.user.role !== 'pelanggan') return;
  const profil = await profilSaya(req);
  if (pesanan.pelanggan_id !== profil.id) throw new ApiError(403, 'Pesanan ini bukan milik Anda');
}

// Ubah items dari body menjadi baris detail + total. Harga SELALU dari database.
async function hitungItems(items, t) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ApiError(400, 'items wajib diisi minimal 1 paket');
  }

  const detail = [];
  let total = 0;
  let hari = 0;

  for (const item of items) {
    const paketId = Number(item?.paket_id);
    const jumlah = Number(item?.jumlah);
    if (!Number.isInteger(paketId) || paketId < 1) throw new ApiError(400, 'paket_id tidak valid');
    if (!(jumlah >= 0.01 && jumlah <= 9999)) throw new ApiError(400, 'jumlah harus antara 0.01 dan 9999');
    if (detail.some((d) => d.paket_id === paketId)) {
      throw new ApiError(400, 'Paket yang sama cukup ditulis sekali, gabungkan jumlahnya');
    }

    const paket = await PaketLayanan.findByPk(paketId, { transaction: t });
    if (!paket || !paket.aktif) throw new ApiError(400, `Paket id ${paketId} tidak tersedia`);
    if (paket.satuan === 'pcs' && !Number.isInteger(jumlah)) {
      throw new ApiError(400, `Jumlah ${paket.nama} harus bilangan bulat (pcs)`);
    }

    const subtotal = Math.round(jumlah * paket.harga);
    detail.push({ paket_id: paketId, jumlah, harga_satuan: paket.harga, subtotal });
    total += subtotal;
    hari = Math.max(hari, paket.estimasi_hari); // ikut paket yang paling lama
  }

  return { detail, total, estimasi: new Date(Date.now() + hari * 24 * 60 * 60 * 1000) };
}

// Contoh hasil: WZ-20261222-001
async function buatKodeNota(t) {
  // Antre: dua pesanan bersamaan tidak akan mendapat nomor yang sama
  await sequelize.query('SELECT pg_advisory_xact_lock(144)', { transaction: t });

  const tanggal = new Date()
    .toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
    .replaceAll('-', '');
  const prefix = `WZ-${tanggal}-`;
  const terakhir = await Pesanan.findOne({
    where: { kode_nota: { [Op.like]: `${prefix}%` } },
    order: [['id', 'DESC']],
    transaction: t,
  });
  const urutan = terakhir ? Number(terakhir.kode_nota.split('-')[2]) + 1 : 1;
  return prefix + String(urutan).padStart(3, '0');
}

// 'YYYY-MM-DD' → Date dalam WIB
function parseTanggal(teks, jam) {
  const tanggal = new Date(`${teks}T${jam}+07:00`);
  if (Number.isNaN(tanggal.getTime())) throw new ApiError(400, 'Format tanggal harus YYYY-MM-DD');
  return tanggal;
}

// ===== ENDPOINT =====

// GET /api/pesanan → list + SEARCH + filter + pagination
// contoh: /api/pesanan?q=siti&status=Dicuci&dari=2026-12-01&sampai=2026-12-31
async function getAll(req, res) {
  const { q, status, dari, sampai } = req.query;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 100);

  const where = {};
  if (req.user.role === 'pelanggan') where.pelanggan_id = (await profilSaya(req)).id;
  if (q) {
    where[Op.or] = [
      { kode_nota: { [Op.iLike]: `%${q}%` } },
      { '$pelanggan.nama$': { [Op.iLike]: `%${q}%` } }, // kolom milik tabel relasi
    ];
  }
  if (status) {
    if (!Pesanan.STATUS.includes(status)) {
      throw new ApiError(400, `Status harus salah satu: ${Pesanan.STATUS.join(', ')}`);
    }
    where.status = status;
  }
  if (dari || sampai) {
    where.created_at = {};
    if (dari) where.created_at[Op.gte] = parseTanggal(dari, '00:00:00');
    if (sampai) where.created_at[Op.lte] = parseTanggal(sampai, '23:59:59.999');
  }

  const { count, rows } = await Pesanan.findAndCountAll({
    where,
    include: [{ model: Pelanggan, as: 'pelanggan', attributes: ['id', 'nama', 'no_hp'] }],
    order: [['id', 'DESC']], // terbaru di atas
    limit,
    offset: (page - 1) * limit,
  });

  return success(res, rows, 'Daftar pesanan', 200, {
    page, limit, total: count, totalPages: Math.ceil(count / limit),
  });
}

// GET /api/pesanan/:id
async function getById(req, res) {
  const pesanan = await ambilLengkap(req.params.id);
  if (!pesanan) throw new ApiError(404, 'Pesanan tidak ditemukan');
  await cekPemilik(req, pesanan);
  return success(res, pesanan, 'Detail pesanan');
}

// POST /api/pesanan  body: { pelanggan_id (khusus staf), items: [{ paket_id, jumlah }], catatan }
async function create(req, res) {
  const { items, catatan } = req.body;
  const isStaf = req.user.role !== 'pelanggan';

  let pelanggan;
  if (isStaf) {
    if (!req.body.pelanggan_id) throw new ApiError(400, 'pelanggan_id wajib diisi');
    pelanggan = await Pelanggan.findByPk(req.body.pelanggan_id);
    if (!pelanggan) throw new ApiError(404, 'Pelanggan tidak ditemukan');
  } else {
    pelanggan = await profilSaya(req); // pelanggan_id dari body diabaikan
  }

  const id = await sequelize.transaction(async (t) => {
    const { detail, total, estimasi } = await hitungItems(items, t);

    // 1. Simpan nota
    const pesanan = await Pesanan.create({
      kode_nota: await buatKodeNota(t),
      pelanggan_id: pelanggan.id,
      pegawai_id: isStaf ? req.user.id : null,
      total_harga: total,
      estimasi_selesai: estimasi,
      catatan,
    }, { transaction: t });

    // 2. Simpan isi nota
    await DetailPesanan.bulkCreate(
      detail.map((d) => ({ ...d, pesanan_id: pesanan.id })),
      { transaction: t }
    );

    // 3. Catat riwayat pertama
    await StatusLog.create({
      pesanan_id: pesanan.id, dari: null, ke: pesanan.status, diubah_oleh: req.user.id,
    }, { transaction: t });

    return pesanan.id;
  });

  return success(res, await ambilLengkap(id), 'Pesanan berhasil dibuat', 201);
}

// PUT /api/pesanan/:id (staf) → isi hasil timbang (items) dan/atau catatan
async function update(req, res) {
  const { items, catatan } = req.body;
  if (items === undefined && catatan === undefined) {
    throw new ApiError(400, 'Isi items atau catatan yang ingin diubah');
  }

  await sequelize.transaction(async (t) => {
    // lock: baris ini tidak bisa diubah request lain sampai transaksi selesai
    const pesanan = await Pesanan.findByPk(req.params.id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!pesanan) throw new ApiError(404, 'Pesanan tidak ditemukan');

    const changes = {};
    if (catatan !== undefined) changes.catatan = catatan;

    if (items !== undefined) {
      if (pesanan.status !== 'Menunggu Timbang') {
        throw new ApiError(409, 'Items hanya bisa diubah saat status Menunggu Timbang');
      }
      const { detail, total, estimasi } = await hitungItems(items, t);
      // Ganti seluruh isi nota dengan hasil timbang
      await DetailPesanan.destroy({ where: { pesanan_id: pesanan.id }, transaction: t });
      await DetailPesanan.bulkCreate(
        detail.map((d) => ({ ...d, pesanan_id: pesanan.id })),
        { transaction: t }
      );
      changes.total_harga = total;
      changes.estimasi_selesai = estimasi;
      changes.pegawai_id = req.user.id; // pegawai yang menimbang
    }

    await pesanan.update(changes, { transaction: t });
  });

  return success(res, await ambilLengkap(req.params.id), 'Pesanan berhasil diperbarui');
}

// PATCH /api/pesanan/:id/status  body: { status, alasan }
async function updateStatus(req, res) {
  const { status, alasan } = req.body;
  if (!Pesanan.STATUS.includes(status)) {
    throw new ApiError(400, `Status harus salah satu: ${Pesanan.STATUS.join(', ')}`);
  }
  if (status === 'Batal' && !alasan) throw new ApiError(400, 'alasan wajib diisi untuk membatalkan');
  if (req.user.role === 'pelanggan' && status !== 'Batal') {
    throw new ApiError(403, 'Pelanggan hanya boleh membatalkan pesanan');
  }

  await sequelize.transaction(async (t) => {
    const pesanan = await Pesanan.findByPk(req.params.id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!pesanan) throw new ApiError(404, 'Pesanan tidak ditemukan');
    await cekPemilik(req, pesanan);

    // Paket tanpa setrika melewati tahap Disetrika
    const adaSetrika = await DetailPesanan.count({
      where: { pesanan_id: pesanan.id },
      include: [{ model: PaketLayanan, as: 'paket', where: { pakai_setrika: true } }],
      transaction: t,
    });

    // Dari status ini → boleh ke mana saja
    const alur = {
      'Menunggu Timbang': ['Dicuci', 'Batal'],
      Dicuci: [adaSetrika ? 'Disetrika' : 'Siap Diambil'],
      Disetrika: ['Siap Diambil'],
      'Siap Diambil': ['Selesai'],
      Selesai: [],
      Batal: [],
    };
    const boleh = alur[pesanan.status];
    if (!boleh.includes(status)) {
      throw new ApiError(409, `Status ${pesanan.status} tidak bisa diubah ke ${status}. `
        + `Pilihan: ${boleh.join(', ') || 'tidak ada (sudah final)'}`);
    }

    const dari = pesanan.status; // simpan dulu sebelum ditimpa
    await pesanan.update({ status }, { transaction: t });
    await StatusLog.create({
      pesanan_id: pesanan.id, dari, ke: status, diubah_oleh: req.user.id, alasan,
    }, { transaction: t });
  });

  return success(res, await ambilLengkap(req.params.id), `Status diubah menjadi ${status}`);
}

// DELETE /api/pesanan/:id (owner)
async function remove(req, res) {
  const pesanan = await Pesanan.findByPk(req.params.id);
  if (!pesanan) throw new ApiError(404, 'Pesanan tidak ditemukan');
  if (pesanan.status !== 'Batal') {
    throw new ApiError(409, 'Hanya pesanan berstatus Batal yang boleh dihapus');
  }
  await pesanan.destroy(); // detail & riwayat ikut terhapus (CASCADE)
  return success(res, null, 'Pesanan berhasil dihapus');
}

module.exports = { getAll, getById, create, update, updateStatus, remove };