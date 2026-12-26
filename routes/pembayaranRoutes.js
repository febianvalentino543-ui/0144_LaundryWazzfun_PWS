const express = require('express');
const pembayaranController = require('../controllers/pembayaranController');
const { verifyToken, authorizeRole } = require('../middlewares/auth');
const { uploadBukti } = require('../middlewares/upload');

const router = express.Router();

// Semua route pembayaran wajib login
router.use(verifyToken);

// Semua role (pelanggan dibatasi ke pembayarannya sendiri di controller)
router.get('/', pembayaranController.getAll);
router.get('/:id', pembayaranController.getById);
router.post('/', uploadBukti, pembayaranController.create);
router.put('/:id', uploadBukti, pembayaranController.update);

// Staf: tandai lunas atau ditolak
router.patch('/:id/verifikasi', authorizeRole('owner', 'pegawai'), pembayaranController.verifikasi);

// Hapus hanya owner
router.delete('/:id', authorizeRole('owner'), pembayaranController.remove);

module.exports = router;