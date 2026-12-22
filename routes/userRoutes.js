const express = require('express');
const userController = require('../controllers/userController');
const { verifyToken, authorizeRole } = require('../middlewares/auth');

const router = express.Router();

// Semua route user: wajib login DAN hanya owner
router.use(verifyToken, authorizeRole('owner'));

router.get('/', userController.getAll);
router.get('/:id', userController.getById);
router.post('/', userController.create);
router.put('/:id', userController.update);
router.delete('/:id', userController.remove);

module.exports = router;