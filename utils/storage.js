const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const { ApiError } = require('./response');

const BUCKET = process.env.SUPABASE_BUCKET || 'bukti-pembayaran';
const MASA_BERLAKU = 60 * 60; // link bukti berlaku 1 jam (dalam detik)

let client;

// Koneksi dibuat sekali saat pertama dibutuhkan, lalu dipakai ulang
function getBucket() {
  if (!client) {
    const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
    if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
      throw new ApiError(500, 'Konfigurasi penyimpanan file belum lengkap');
    }
    client = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client.storage.from(BUCKET);
}

// Detail error asli hanya untuk log server, client cukup menerima pesan umum
function gagal(aksi, error) {
  console.error(`[storage] gagal ${aksi}:`, error.message);
  return new ApiError(502, `Gagal ${aksi} bukti pembayaran, coba lagi nanti`);
}

// Upload req.file dari Multer, hasilnya PATH untuk disimpan di database
// contoh hasil: pesanan-12/3f0c9a52-....png
async function simpanBukti(file, pesananId) {
  const ekstensi = file.mimetype === 'image/png' ? 'png' : 'jpg';
  const path = `pesanan-${pesananId}/${crypto.randomUUID()}.${ekstensi}`;

  const { error } = await getBucket().upload(path, file.buffer, {
    contentType: file.mimetype,
    upsert: false, // jangan pernah menimpa file lama
  });
  if (error) throw gagal('menyimpan', error);
  return path;
}

// Ubah path menjadi link sementara yang bisa dibuka di browser
async function buatUrlBukti(path) {
  if (!path) return null; // pembayaran tunai tidak punya bukti
  const { data, error } = await getBucket().createSignedUrl(path, MASA_BERLAKU);
  if (error) throw gagal('membuka', error);
  return data.signedUrl;
}

// Hapus file dari bucket
async function hapusBukti(path) {
  if (!path) return;
  const { error } = await getBucket().remove([path]);
  if (error) throw gagal('menghapus', error);
}

module.exports = { simpanBukti, buatUrlBukti, hapusBukti };