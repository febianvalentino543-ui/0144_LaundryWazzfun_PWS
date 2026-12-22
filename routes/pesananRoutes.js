const express = require('express');
const pesananController = require('../controllers/pesananController');
const { verifyToken, authorizeRole } = require('../middlewares/auth');

const router = express.Router();

// Semua route pesanan wajib login
router.use(verifyToken);

// Semua role (pelanggan dibatasi ke pesanannya sendiri di controller)
router.get('/', pesananController.getAll);
router.get('/:id', pesananController.getById);
router.post('/', pesananController.create);
router.patch('/:id/status', pesananController.updateStatus);

// Staf: isi hasil timbang
router.put('/:id', authorizeRole('owner', 'pegawai'), pesananController.update);

// Hapus hanya owner
router.delete('/:id', authorizeRole('owner'), pesananController.remove);

module.exports = router;