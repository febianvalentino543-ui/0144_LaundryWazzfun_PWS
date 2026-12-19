const express = require('express');
const pelangganController = require('../controllers/pelangganController');
const { verifyToken, authorizeRole } = require('../middlewares/auth');

const router = express.Router();

// Semua route pelanggan wajib login
router.use(verifyToken);

// Pelanggan melihat profilnya sendiri (HARUS di atas '/:id')
router.get('/me', authorizeRole('pelanggan'), pelangganController.getMe);

// Staf (owner & pegawai)
router.get('/', authorizeRole('owner', 'pegawai'), pelangganController.getAll);
router.get('/:id', authorizeRole('owner', 'pegawai'), pelangganController.getById);
router.post('/', authorizeRole('owner', 'pegawai'), pelangganController.create);
router.put('/:id', authorizeRole('owner', 'pegawai'), pelangganController.update);

// Hapus hanya owner
router.delete('/:id', authorizeRole('owner'), pelangganController.remove);

module.exports = router;