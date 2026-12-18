const express = require('express');
const paketController = require('../controllers/paketController');
const { verifyToken, authorizeRole } = require('../middlewares/auth');

const router = express.Router();

// Publik: siapa pun boleh melihat & mencari paket
router.get('/', paketController.getAll);
router.get('/:id', paketController.getById);

// Khusus owner
router.post('/', verifyToken, authorizeRole('owner'), paketController.create);
router.put('/:id', verifyToken, authorizeRole('owner'), paketController.update);
router.delete('/:id', verifyToken, authorizeRole('owner'), paketController.remove);

module.exports = router;