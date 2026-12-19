const express = require('express');

const router = express.Router();
const { protect, adminOnly } = require('../middleware/authMiddleware');
const {
    getServices,
    createService,
    updateService,
    deleteService
} = require('../controllers/serviceController');

router.get('/', getServices);
router.post('/', protect, adminOnly, createService);
router.patch('/:id', protect, adminOnly, updateService);
router.delete('/:id',protect, adminOnly, deleteService);

module.exports = router;