const express = require('express');
const router = express.Router();
const { getProducts, getShowcase, getShowcaseSection, getProductById, getRelatedProducts } = require('../controllers/productController');

router.route('/showcase').get(getShowcase);         // Must come before /:id
router.route('/showcase/section').get(getShowcaseSection); // Must come before /:id
router.route('/:id/related').get(getRelatedProducts); // Must come before /:id
router.route('/:id').get(getProductById);
router.route('/').get(getProducts);

module.exports = router;
