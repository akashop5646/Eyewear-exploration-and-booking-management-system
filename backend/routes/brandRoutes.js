const express = require('express');
const router = express.Router();
const { getBrands, createBrand, deleteBrand } = require('../controllers/brandController');
const { adminProtect } = require('../middleware/adminMiddleware');

router.route('/').get(getBrands).post(adminProtect, createBrand);
router.route('/:id').delete(adminProtect, deleteBrand);

module.exports = router;
