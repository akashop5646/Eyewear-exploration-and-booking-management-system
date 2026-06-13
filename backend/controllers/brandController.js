const asyncHandler = require('express-async-handler');
const Brand = require('../models/Brand');

// @desc    Get all brands
// @route   GET /api/brands
// @access  Public
const getBrands = asyncHandler(async (req, res) => {
  const brands = await Brand.find({}).sort({ name: 1 });
  res.json(brands);
});

// @desc    Create a brand
// @route   POST /api/brands
// @access  Private/Admin
const createBrand = asyncHandler(async (req, res) => {
  const { name } = req.body;

  if (!name) {
    res.status(400);
    throw new Error('Please provide a brand name');
  }

  const brandExists = await Brand.findOne({ name });

  if (brandExists) {
    res.status(400);
    throw new Error('Brand already exists');
  }

  const brand = await Brand.create({
    name,
  });

  res.status(201).json(brand);
});

// @desc    Update a brand
// @route   PUT /api/brands/:id
// @access  Private/Admin
const updateBrand = asyncHandler(async (req, res) => {
  const normalizedName = String(req.body?.name || '').trim();

  if (!normalizedName) {
    res.status(400);
    throw new Error('Please provide a brand name');
  }

  const brand = await Brand.findById(req.params.id);

  if (!brand) {
    res.status(404);
    throw new Error('Brand not found');
  }

  const duplicateBrand = await Brand.findOne({
    _id: { $ne: brand._id },
    name: normalizedName,
  });

  if (duplicateBrand) {
    res.status(400);
    throw new Error('Brand already exists');
  }

  brand.name = normalizedName;
  const updatedBrand = await brand.save();
  res.json(updatedBrand);
});

// @desc    Delete a brand
// @route   DELETE /api/brands/:id
// @access  Private/Admin
const deleteBrand = asyncHandler(async (req, res) => {
  const brand = await Brand.findById(req.params.id);

  if (!brand) {
    res.status(404);
    throw new Error('Brand not found');
  }

  await Brand.findByIdAndDelete(req.params.id);
  res.json({ message: 'Brand deleted' });
});

module.exports = {
  getBrands,
  createBrand,
  updateBrand,
  deleteBrand,
};
