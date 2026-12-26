// Dokumentasi API dalam format OpenAPI 3, ditampilkan di /api-docs

// ===== HELPER (supaya tidak menulis hal yang sama berulang-ulang) =====

const PESAN = {
  200: 'Berhasil',
  201: 'Data berhasil dibuat',
  400: 'Data yang dikirim tidak valid',
  401: 'Belum login, atau token salah/kedaluwarsa',
  403: 'Tidak punya akses',
  404: 'Data tidak ditemukan',
  409: 'Bentrok dengan data atau status saat ini',
  502: 'Penyimpanan bukti (Supabase) gagal',
};

// respons(200, 404) → daftar respons beserta bentuk JSON-nya
const respons = (...kode) => Object.fromEntries(kode.map((k) => [k, {
  description: PESAN[k],
  content: {
    'application/json': {
      schema: { $ref: `#/components/schemas/${k < 400 ? 'Sukses' : 'Gagal'}` },
    },
  },
}]));

const teks = (example) => ({ type: 'string', example });
const angka = (example) => ({ type: 'integer', example });
const bool = (example) => ({ type: 'boolean', example });
const pilihan = (...isi) => ({ type: 'string', enum: isi });

// Body request: JSON atau form-data (untuk upload file)
const body = (properties, required = [], tipe = 'application/json') => ({
  required: true,
  content: {
    [tipe]: { schema: { type: 'object', properties, ...(required.length && { required }) } },
  },
});
const formData = (properties, required) => body(properties, required, 'multipart/form-data');

const query = (name, schema, description) => ({ name, in: 'query', schema, description });
const idParam = [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }];
const halaman = [
  query('page', { type: 'integer', default: 1 }, 'Halaman ke berapa'),
  query('limit', { type: 'integer', default: 10, maximum: 100 }, 'Jumlah data per halaman'),
];
const tanggal = [
  query('dari', { type: 'string', format: 'date' }, 'Dari tanggal (YYYY-MM-DD)'),
  query('sampai', { type: 'string', format: 'date' }, 'Sampai tanggal (YYYY-MM-DD)'),
];
const PUBLIK = { security: [] }; // endpoint yang tidak butuh token

// ===== BENTUK BODY =====

const paket = {
  kode: teks('CK-REG'),
  nama: teks('Cuci Kering Reguler'),
  satuan: teks('kg'),
  harga: angka(6000),
  estimasi_hari: angka(2),
  pakai_setrika: bool(false),
  aktif: bool(true),
};
const pelanggan = {
  nama: teks('Siti Aminah'),
  no_hp: teks('081298765432'),
  alamat: teks('Jl. Melati 5'),
};
const user = {
  nama: teks('Andi Pegawai'),
  email: teks('andi@wazzfun.com'),
  password: { type: 'string', minLength: 6, example: 'rahasia123' },
};
const items = {
  type: 'array',
  items: {
    type: 'object',
    required: ['paket_id', 'jumlah'],
    properties: { paket_id: angka(1), jumlah: { type: 'number', example: 3 } },
  },
};
const refreshToken = { refreshToken: teks('tempel_refresh_token_di_sini') };
const bukti = { type: 'string', format: 'binary', description: 'JPG/PNG, maksimal 2 MB' };
const statusPesanan = pilihan(
  'Menunggu Timbang', 'Dicuci', 'Disetrika', 'Siap Diambil', 'Selesai', 'Batal'
);
const statusBayar = pilihan('pending', 'lunas', 'ditolak');
const metode = pilihan('tunai', 'transfer', 'qris');

// ===== DAFTAR ENDPOINT =====

const paths = {
  // --- AUTH ---
  '/api/auth/register': {
    post: {
      tags: ['Auth'], summary: 'Daftar akun pelanggan', ...PUBLIK,
      requestBody: body({
        nama: teks('Budi'), email: teks('budi@mail.com'), password: user.password,
        no_hp: teks('081234567890'), alamat: teks('Jl. Melati 1'),
      }, ['nama', 'email', 'password', 'no_hp']),
      responses: respons(201, 400, 409),
    },
  },
  '/api/auth/login': {
    post: {
      tags: ['Auth'], summary: 'Login, menghasilkan accessToken dan refreshToken', ...PUBLIK,
      requestBody: body(
        { email: teks('budi@mail.com'), password: teks('rahasia123') }, ['email', 'password']
      ),
      responses: respons(200, 400, 401, 403),
    },
  },
  '/api/auth/refresh': {
    post: {
      tags: ['Auth'], summary: 'Tukar refresh token dengan token baru', ...PUBLIK,
      requestBody: body(refreshToken, ['refreshToken']),
      responses: respons(200, 400, 401),
    },
  },
  '/api/auth/logout': {
    post: {
      tags: ['Auth'], summary: 'Logout (refresh token dicabut)', ...PUBLIK,
      requestBody: body(refreshToken, ['refreshToken']),
      responses: respons(200, 400),
    },
  },
  '/api/auth/me': {
    get: { tags: ['Auth'], summary: 'Profil akun yang sedang login', responses: respons(200, 401, 404) },
  },

  // --- PAKET ---
  '/api/paket': {
    get: {
      tags: ['Paket'], summary: 'Daftar dan cari paket (publik)', ...PUBLIK,
      parameters: [
        query('q', { type: 'string' }, 'Cari nama atau kode'),
        query('satuan', { type: 'string' }, 'Contoh: kg atau pcs'),
        query('min_harga', { type: 'integer' }, 'Harga minimal'),
        query('max_harga', { type: 'integer' }, 'Harga maksimal'),
        query('aktif', { type: 'boolean' }, 'Hanya paket aktif/nonaktif'),
        ...halaman,
      ],
      responses: respons(200),
    },
    post: {
      tags: ['Paket'], summary: 'Tambah paket (owner)',
      requestBody: body(paket, ['kode', 'nama', 'satuan', 'harga']),
      responses: respons(201, 400, 401, 403, 409),
    },
  },
  '/api/paket/{id}': {
    parameters: idParam,
    get: { tags: ['Paket'], summary: 'Detail paket (publik)', ...PUBLIK, responses: respons(200, 404) },
    put: {
      tags: ['Paket'], summary: 'Ubah paket (owner)', requestBody: body(paket),
      responses: respons(200, 400, 401, 403, 404, 409),
    },
    delete: {
      tags: ['Paket'], summary: 'Hapus paket yang belum pernah dipesan (owner)',
      responses: respons(200, 401, 403, 404, 409),
    },
  },

  // --- PELANGGAN ---
  '/api/pelanggan/me': {
    get: {
      tags: ['Pelanggan'], summary: 'Profil saya (pelanggan)',
      responses: respons(200, 401, 403, 404),
    },
  },
  '/api/pelanggan': {
    get: {
      tags: ['Pelanggan'], summary: 'Daftar dan cari pelanggan (staf)',
      parameters: [
        query('q', { type: 'string' }, 'Cari nama, no HP, atau alamat'),
        query('punya_akun', { type: 'boolean' }, 'Punya akun login atau tidak'),
        ...halaman,
      ],
      responses: respons(200, 401, 403),
    },
    post: {
      tags: ['Pelanggan'], summary: 'Tambah pelanggan walk-in (staf)',
      requestBody: body(pelanggan, ['nama', 'no_hp']),
      responses: respons(201, 400, 401, 403, 409),
    },
  },
  '/api/pelanggan/{id}': {
    parameters: idParam,
    get: {
      tags: ['Pelanggan'], summary: 'Detail pelanggan (staf)',
      responses: respons(200, 401, 403, 404),
    },
    put: {
      tags: ['Pelanggan'], summary: 'Ubah pelanggan (staf)', requestBody: body(pelanggan),
      responses: respons(200, 400, 401, 403, 404, 409),
    },
    delete: {
      tags: ['Pelanggan'], summary: 'Hapus pelanggan tanpa pesanan (owner)',
      responses: respons(200, 401, 403, 404, 409),
    },
  },

  // --- USERS ---
  '/api/users': {
    get: {
      tags: ['Users'], summary: 'Daftar dan cari user (owner)',
      parameters: [
        query('q', { type: 'string' }, 'Cari nama atau email'),
        query('role', pilihan('owner', 'pegawai', 'pelanggan'), 'Filter role'),
        query('aktif', { type: 'boolean' }, 'Akun aktif/nonaktif'),
        ...halaman,
      ],
      responses: respons(200, 400, 401, 403),
    },
    post: {
      tags: ['Users'], summary: 'Buat akun pegawai atau owner (owner)',
      requestBody: body(
        { ...user, role: pilihan('pegawai', 'owner') }, ['nama', 'email', 'password']
      ),
      responses: respons(201, 400, 401, 403, 409),
    },
  },
  '/api/users/{id}': {
    parameters: idParam,
    get: { tags: ['Users'], summary: 'Detail user (owner)', responses: respons(200, 401, 403, 404) },
    put: {
      tags: ['Users'], summary: 'Ubah atau nonaktifkan user (owner)',
      requestBody: body({
        ...user, role: pilihan('pegawai', 'owner', 'pelanggan'), aktif: bool(true),
      }),
      responses: respons(200, 400, 401, 403, 404, 409),
    },
    delete: {
      tags: ['Users'], summary: 'Hapus user (owner)',
      responses: respons(200, 400, 401, 403, 404, 409),
    },
  },

  // --- PESANAN ---
  '/api/pesanan': {
    get: {
      tags: ['Pesanan'], summary: 'Daftar dan cari pesanan (pelanggan: miliknya saja)',
      parameters: [
        query('q', { type: 'string' }, 'Cari kode nota atau nama pelanggan'),
        query('status', statusPesanan, 'Filter status'),
        ...tanggal, ...halaman,
      ],
      responses: respons(200, 400, 401, 404),
    },
    post: {
      tags: ['Pesanan'], summary: 'Buat pesanan',
      description: '`pelanggan_id` wajib untuk staf dan diabaikan untuk pelanggan. '
        + 'Harga dihitung server dari data paket.',
      requestBody: body(
        { pelanggan_id: angka(1), items, catatan: teks('Pisahkan baju putih') }, ['items']
      ),
      responses: respons(201, 400, 401, 404),
    },
  },
  '/api/pesanan/{id}': {
    parameters: idParam,
    get: {
      tags: ['Pesanan'], summary: 'Detail pesanan beserta isi dan riwayat status',
      responses: respons(200, 401, 403, 404),
    },
    put: {
      tags: ['Pesanan'], summary: 'Isi hasil timbang (staf)',
      description: '`items` mengganti seluruh isi nota, hanya saat status Menunggu Timbang.',
      requestBody: body({ items, catatan: teks('Hasil timbang') }),
      responses: respons(200, 400, 401, 403, 404, 409),
    },
    delete: {
      tags: ['Pesanan'], summary: 'Hapus pesanan berstatus Batal (owner)',
      responses: respons(200, 401, 403, 404, 409),
    },
  },
  '/api/pesanan/{id}/status': {
    parameters: idParam,
    patch: {
      tags: ['Pesanan'], summary: 'Ubah status (pelanggan hanya boleh Batal)',
      description: 'Menunggu Timbang → Dicuci → Disetrika (bila ada paket setrika) → '
        + 'Siap Diambil → Selesai. Batal hanya dari Menunggu Timbang dan wajib memakai `alasan`.',
      requestBody: body({
        status: { ...statusPesanan, example: 'Dicuci' },
        alasan: { type: 'string', description: 'Wajib diisi kalau status Batal' },
      }, ['status']),
      responses: respons(200, 400, 401, 403, 404, 409),
    },
  },

  // --- PEMBAYARAN ---
  '/api/pembayaran': {
    get: {
      tags: ['Pembayaran'], summary: 'Daftar dan cari pembayaran (pelanggan: miliknya saja)',
      parameters: [
        query('q', { type: 'string' }, 'Cari kode nota atau nama pelanggan'),
        query('status', statusBayar, 'Filter status'),
        query('metode', metode, 'Filter metode'),
        query('pesanan_id', { type: 'integer' }, 'Pembayaran untuk satu pesanan'),
        ...tanggal, ...halaman,
      ],
      responses: respons(200, 400, 401, 404),
    },
    post: {
      tags: ['Pembayaran'], summary: 'Bayar pesanan dan upload bukti',
      description: 'Transfer dan QRIS wajib menyertakan `bukti`, statusnya pending. '
        + 'Tunai hanya untuk staf dan langsung lunas.',
      requestBody: formData(
        { pesanan_id: angka(2), jumlah: angka(5000), metode, bukti },
        ['pesanan_id', 'jumlah', 'metode']
      ),
      responses: respons(201, 400, 401, 403, 404, 409, 502),
    },
  },
  '/api/pembayaran/{id}': {
    parameters: idParam,
    get: {
      tags: ['Pembayaran'], summary: 'Detail pembayaran, link bukti, dan sisa tagihan',
      responses: respons(200, 401, 403, 404, 502),
    },
    put: {
      tags: ['Pembayaran'], summary: 'Koreksi pembayaran yang masih pending',
      requestBody: formData({ jumlah: angka(6000), metode, bukti }),
      responses: respons(200, 400, 401, 403, 404, 409, 502),
    },
    delete: {
      tags: ['Pembayaran'], summary: 'Hapus pembayaran yang belum lunas (owner)',
      responses: respons(200, 401, 403, 404, 409),
    },
  },
  '/api/pembayaran/{id}/verifikasi': {
    parameters: idParam,
    patch: {
      tags: ['Pembayaran'], summary: 'Tandai lunas atau ditolak (staf)',
      requestBody: body({ status: pilihan('lunas', 'ditolak') }, ['status']),
      responses: respons(200, 400, 401, 403, 404, 409),
    },
  },
};

// ===== DOKUMEN UTAMA =====

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Laundry Wazzfun API',
    version: '1.0.0',
    description: 'Cara pakai: login, salin `accessToken`, klik **Authorize**, lalu tempel '
      + 'token-nya (tanpa kata Bearer). Staf = owner dan pegawai.',
  },
  servers: [{ url: '/' }], // otomatis mengikuti alamat server (localhost maupun Vercel)
  tags: ['Auth', 'Paket', 'Pelanggan', 'Users', 'Pesanan', 'Pembayaran'].map((name) => ({ name })),
  security: [{ bearerAuth: [] }], // semua endpoint butuh token, kecuali yang PUBLIK
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Sukses: {
        type: 'object',
        properties: {
          success: bool(true),
          message: teks('Berhasil'),
          data: { nullable: true, description: 'Objek, daftar, atau null', example: {} },
          meta: {
            type: 'object',
            description: 'Hanya ada di endpoint daftar',
            properties: { page: angka(1), limit: angka(10), total: angka(25), totalPages: angka(3) },
          },
        },
      },
      Gagal: {
        type: 'object',
        properties: {
          success: bool(false),
          message: teks('Pesan kesalahan'),
          errors: {
            type: 'array',
            description: 'Hanya ada kalau validasi data gagal',
            items: { type: 'object', properties: { field: teks('email'), message: teks('Format email salah') } },
          },
        },
      },
    },
  },
  paths,
};