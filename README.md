# Laundry Wazzfun API

REST API untuk mengelola usaha laundry, mulai dari data pelanggan dan paket layanan sampai pesanan dan pembayaran. Project ini dibuat untuk final project mata kuliah Pengembangan Web Service.

| | |
|---|---|
| Nama | Febian Valentino |
| Repository | https://github.com/febianvalentino543-ui/0144_LaundryWazzfun_PWS |
| API online | https://0144-laundry-wazzfun-pws.vercel.app |
| Swagger UI | https://0144-laundry-wazzfun-pws.vercel.app/api-docs/ |


## Progress

Pengerjaan dilakukan bertahap, dan setiap tahap bisa dilihat di riwayat commit.

| Tanggal | Yang dikerjakan |
|---|---|
| 16 Desember 2026 | Setup Express, koneksi PostgreSQL lewat Sequelize, model User |
| 17 Desember 2026 | Model lain dan relasinya, format response, error handler, autentikasi, middleware role, seeder owner, controller paket |
| 19 Desember 2026 | Routes paket, CRUDS pelanggan |
| 22 Desember 2026 | CRUDS user, CRUDS pesanan |
| 24 Desember 2026 | Upload bukti pembayaran ke Supabase Storage |
| 27 Desember 2026 | CRUDS pembayaran, dokumentasi Swagger, deploy ke Vercel dengan database Supabase |

Status terhadap ketentuan project:

- [x] Register, login, JWT access token, dan refresh token
- [x] Hak akses berbasis role (owner, pegawai, pelanggan)
- [x] 8 tabel yang saling berelasi (minimal 4)
- [x] 5 fitur dengan CRUDS lengkap
- [x] Upload file dengan Multer dan cloud storage (opsional)
- [x] Validasi input, HTTP status code, error handling, dan environment variable
- [x] Dokumentasi Swagger untuk 33 endpoint
- [x] Deploy ke Vercel dengan database Supabase

## Fitur

### Autentikasi

- Pelanggan mendaftar sendiri. Akun pegawai dan owner dibuat oleh owner.
- Password di-hash dengan bcrypt.
- Access token berlaku 15 menit dan refresh token 7 hari (nilai bawaan, bisa diatur lewat `.env`).
- Refresh token disimpan di database dalam bentuk hash. Setiap kali dipakai, token lama dicabut dan diganti yang baru.

### CRUDS dan hak akses

Staf berarti owner dan pegawai.

| Fitur | Create | Read dan Search | Update | Delete |
|---|---|---|---|---|
| Paket layanan | Owner | Publik | Owner | Owner |
| Pelanggan | Staf | Staf | Staf | Owner |
| User | Owner | Owner | Owner | Owner |
| Pesanan | Semua role | Semua role* | Staf | Owner |
| Pembayaran | Semua role | Semua role* | Semua role* | Owner |

\* Pelanggan hanya bisa mengakses data miliknya sendiri.


### Aturan pembayaran

- Pembayaran baru bisa dicatat setelah pesanan ditimbang dan masuk status `Dicuci` atau sesudahnya.
- Transfer dan QRIS wajib menyertakan bukti berupa gambar JPG atau PNG maksimal 2 MB. Statusnya `pending` sampai staf memverifikasi.
- Pembayaran tunai dicatat oleh staf dan langsung `lunas`.
- Pesanan boleh dibayar bertahap, tetapi jumlahnya tidak boleh melebihi sisa tagihan.
- Bukti disimpan di bucket private, dan link untuk membukanya berlaku 1 jam.

### Teknologi

| Kebutuhan | Yang dipakai |
|---|---|
| Backend | Node.js 24, Express 5 |
| Database dan ORM | PostgreSQL, Sequelize 6 |
| Keamanan | jsonwebtoken, bcryptjs |
| Upload file | Multer, Supabase Storage |
| Dokumentasi | swagger-ui-express (OpenAPI 3.0.3) |
| Deployment | Vercel, Supabase |

### Struktur folder

```
├── config/        koneksi database
├── controllers/   logika setiap fitur
├── docs/          dokumentasi OpenAPI untuk Swagger
├── middlewares/   cek token dan role, upload, error handler
├── models/        model Sequelize dan relasinya
├── routes/        daftar endpoint
├── seeders/       pembuat akun owner pertama
├── utils/         JWT, format response, storage
├── app.js         konfigurasi Express
└── server.js      sinkronisasi tabel dan menjalankan server lokal
```

Alur request: `Routes → Middleware → Controller → Model → Database`.

### Menjalankan di lokal

Yang perlu disiapkan: Node.js 24, PostgreSQL, dan project Supabase untuk menyimpan bukti pembayaran.

1. Clone repository dan install dependency.

   ```bash
   git clone https://github.com/febianvalentino543-ui/0144_LaundryWazzfun_PWS.git
   cd 0144_LaundryWazzfun_PWS
   npm install
   ```

2. Buat database kosong di PostgreSQL, misalnya `laundry_wazzfun`.

3. Buat file `.env` di folder utama.

   ```env
   PORT=3000

   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=laundry_wazzfun
   DB_USER=postgres
   DB_PASS=password_postgres
   DB_SSL=false

   JWT_ACCESS_SECRET=isi_dengan_teks_acak_yang_panjang
   JWT_ACCESS_EXPIRES=15m
   REFRESH_TOKEN_DAYS=7

   SUPABASE_URL=https://id-project.supabase.co
   SUPABASE_SECRET_KEY=secret_key_supabase
   SUPABASE_BUCKET=bukti-pembayaran

   OWNER_EMAIL=owner@wazzfun.com
   OWNER_PASSWORD=ganti_password_ini
   ```

   Di Supabase, buat bucket private bernama `bukti-pembayaran`. Tanpa Supabase, fitur lain tetap berjalan, tetapi upload bukti transfer dan QRIS akan gagal.

4. Jalankan server. Tabel dibuat otomatis saat server pertama kali berjalan.

   ```bash
   npm run dev
   ```

5. Buka terminal lain, lalu buat akun owner pertama.

   ```bash
   npm run seed
   ```

API berjalan di `http://localhost:3000` dan Swagger di `http://localhost:3000/api-docs/`.

## Penggunaan API

Base URL lokal `http://localhost:3000`, online `https://0144-laundry-wazzfun-pws.vercel.app`.

### Mencoba lewat Swagger

1. Buka `/api-docs/`.
2. Jalankan `POST /api/auth/login`, lalu salin `accessToken` dari response.
3. Klik **Authorize**, tempel token tanpa kata `Bearer`, lalu simpan.
4. Endpoint yang butuh login sekarang bisa dijalankan sesuai role akun.

Di Postman atau aplikasi client, kirim token lewat header:

```
Authorization: Bearer <accessToken>
```

### Contoh alur

Login:

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "budi@mail.com",
  "password": "rahasia123"
}
```

Pelanggan membuat pesanan:

```http
POST /api/pesanan
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "items": [{ "paket_id": 1, "jumlah": 3 }],
  "catatan": "Pisahkan baju putih"
}
```

Kalau pesanan dibuat oleh staf, tambahkan `pelanggan_id` di body.

Staf mengisi hasil timbang lewat `PUT /api/pesanan/1`:

```json
{ "items": [{ "paket_id": 1, "jumlah": 3.5 }] }
```

Lalu staf mengubah status lewat `PATCH /api/pesanan/1/status`:

```json
{ "status": "Dicuci" }
```

Pelanggan membayar lewat `POST /api/pembayaran` dengan body `form-data`:

| Field | Isi |
|---|---|
| `pesanan_id` | `1` |
| `jumlah` | `21000` |
| `metode` | `transfer` atau `qris` (`tunai` khusus staf) |
| `bukti` | file JPG atau PNG |

Staf memverifikasi lewat `PATCH /api/pembayaran/1/verifikasi`:

```json
{ "status": "lunas" }
```

Kalau access token kedaluwarsa, kirim `refreshToken` ke `POST /api/auth/refresh` untuk mendapat pasangan token baru.

### Daftar endpoint

Auth

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| POST | `/api/auth/register` | Publik | Daftar akun pelanggan |
| POST | `/api/auth/login` | Publik | Login |
| POST | `/api/auth/refresh` | Publik | Menukar refresh token dengan token baru |
| POST | `/api/auth/logout` | Publik | Mencabut refresh token |
| GET | `/api/auth/me` | Semua role | Profil akun yang sedang login |

Paket layanan

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/paket` | Publik | Daftar dan cari paket |
| GET | `/api/paket/:id` | Publik | Detail paket |
| POST | `/api/paket` | Owner | Tambah paket |
| PUT | `/api/paket/:id` | Owner | Ubah paket |
| DELETE | `/api/paket/:id` | Owner | Hapus paket yang belum pernah dipesan |

Pelanggan

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/pelanggan/me` | Pelanggan | Profil pelanggan sendiri |
| GET | `/api/pelanggan` | Staf | Daftar dan cari pelanggan |
| GET | `/api/pelanggan/:id` | Staf | Detail pelanggan |
| POST | `/api/pelanggan` | Staf | Tambah pelanggan tanpa akun |
| PUT | `/api/pelanggan/:id` | Staf | Ubah pelanggan |
| DELETE | `/api/pelanggan/:id` | Owner | Hapus pelanggan yang belum punya pesanan |

User

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/users` | Owner | Daftar dan cari user |
| GET | `/api/users/:id` | Owner | Detail user |
| POST | `/api/users` | Owner | Buat akun pegawai atau owner |
| PUT | `/api/users/:id` | Owner | Ubah atau nonaktifkan user |
| DELETE | `/api/users/:id` | Owner | Hapus user |

Pesanan

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/pesanan` | Semua role | Daftar dan cari pesanan |
| GET | `/api/pesanan/:id` | Semua role | Detail, isi nota, dan riwayat status |
| POST | `/api/pesanan` | Semua role | Buat pesanan |
| PUT | `/api/pesanan/:id` | Staf | Isi hasil timbang atau ubah catatan |
| PATCH | `/api/pesanan/:id/status` | Semua role | Ubah status (pelanggan hanya bisa `Batal`) |
| DELETE | `/api/pesanan/:id` | Owner | Hapus pesanan berstatus `Batal` |

Pembayaran

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/pembayaran` | Semua role | Daftar dan cari pembayaran |
| GET | `/api/pembayaran/:id` | Semua role | Detail, link bukti, dan sisa tagihan |
| POST | `/api/pembayaran` | Semua role | Catat pembayaran |
| PUT | `/api/pembayaran/:id` | Semua role | Koreksi pembayaran yang masih `pending` |
| PATCH | `/api/pembayaran/:id/verifikasi` | Staf | Tandai `lunas` atau `ditolak` |
| DELETE | `/api/pembayaran/:id` | Owner | Hapus pembayaran yang belum lunas |

### Pencarian dan filter

Semua endpoint daftar menerima `q` untuk mencari, serta `page` dan `limit` (bawaan 10, maksimal 100) untuk membagi halaman.

| Endpoint | Yang dicari `q` | Filter lain |
|---|---|---|
| `/api/paket` | nama, kode | `satuan`, `min_harga`, `max_harga`, `aktif` |
| `/api/pelanggan` | nama, nomor HP, alamat | `punya_akun` |
| `/api/users` | nama, email | `role`, `aktif` |
| `/api/pesanan` | kode nota, nama pelanggan | `status`, `dari`, `sampai` |
| `/api/pembayaran` | kode nota, nama pelanggan | `status`, `metode`, `pesanan_id`, `dari`, `sampai` |

Contoh:

```
GET /api/paket?q=cuci&satuan=kg&max_harga=10000
GET /api/pesanan?q=budi&status=Dicuci&dari=2026-12-01&sampai=2026-12-31
```

### Format response

Berhasil (`meta` hanya ada di endpoint daftar):

```json
{
  "success": true,
  "message": "Daftar paket layanan",
  "data": [],
  "meta": { "page": 1, "limit": 10, "total": 0, "totalPages": 0 }
}
```

Gagal (`errors` hanya ada kalau ada field yang bermasalah):

```json
{
  "success": false,
  "message": "Data tidak valid",
  "errors": [{ "field": "email", "message": "Format email tidak valid" }]
}
```

| Status | Arti |
|---|---|
| 200 | Berhasil |
| 201 | Data berhasil dibuat |
| 400 | Data yang dikirim tidak valid |
| 401 | Belum login, atau token salah atau kedaluwarsa |
| 403 | Role tidak punya akses, data milik orang lain, atau akun dinonaktifkan |
| 404 | Data atau endpoint tidak ditemukan |
| 409 | Data duplikat, masih dipakai data lain, atau bentrok dengan status saat ini |
| 500 | Kesalahan di server |
| 502 | Penyimpanan bukti di Supabase gagal |

## Deployment

Backend di-deploy ke Vercel dari repository GitHub ini. Database dan file bukti pembayaran ada di Supabase.

1. Buat file `.env.supabase` yang isinya sama dengan `.env`, tetapi memakai koneksi database Supabase dan `DB_SSL=true`.
2. Buat tabel di Supabase dengan menjalankan server sekali dari komputer lokal, lalu hentikan dengan `Ctrl+C`. Setelah itu jalankan seeder.

   ```bash
   node --env-file=.env.supabase server.js
   node --env-file=.env.supabase seeders/seedOwner.js
   ```

3. Import repository di Vercel dan isi environment variable yang sama.
4. Buka `/` dan `/api-docs/` di alamat Vercel untuk memastikan API berjalan.

Di Vercel, tabel tidak disinkronkan otomatis karena yang dijalankan hanya `app.js`. Kalau model berubah, ulangi langkah 2 tanpa seeder. File `.env` dan `.env.supabase` tidak ikut di-commit.
