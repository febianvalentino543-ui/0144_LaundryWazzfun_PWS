const multer = require('multer');
const { ApiError } = require('../utils/response');

const MAKS_MB = 2;
const TIPE_DIIZINKAN = ['image/jpeg', 'image/png'];

const upload = multer({
  storage: multer.memoryStorage(), // file disimpan di RAM (req.file.buffer), bukan di disk
  limits: { fileSize: MAKS_MB * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!TIPE_DIIZINKAN.includes(file.mimetype)) {
      return cb(new ApiError(400, 'Bukti harus berupa gambar JPG atau PNG'));
    }
    cb(null, true);
  },
});

// Cek byte awal file, karena mimetype dari client bisa dipalsukan
function gambarAsli(buffer) {
  const hex = buffer.subarray(0, 8).toString('hex');
  return hex.startsWith('ffd8ff') || hex === '89504e470d0a1a0a'; // JPG atau PNG
}

// Middleware: terima 1 file opsional dari field form-data bernama "bukti"
function uploadBukti(req, res, next) {
  upload.single('bukti')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      const pesan = {
        LIMIT_FILE_SIZE: `Ukuran file maksimal ${MAKS_MB} MB`,
        LIMIT_UNEXPECTED_FILE: 'Kirim 1 file saja dengan nama field "bukti"',
        LIMIT_FILE_COUNT: 'Kirim 1 file saja dengan nama field "bukti"',
      };
      return next(new ApiError(400, pesan[err.code] || err.message));
    }
    if (err) return next(err);
    if (req.file && !gambarAsli(req.file.buffer)) {
      return next(new ApiError(400, 'Isi file bukan gambar JPG atau PNG yang valid'));
    }
    next();
  });
}

module.exports = { uploadBukti };