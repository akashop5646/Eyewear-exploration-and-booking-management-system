const express = require('express');
const router = express.Router();
const upload = require('../middleware/uploadMiddleware');
const { deleteFromCloudinary, uploadPrescriptions } = require('../middleware/uploadMiddleware');
const asyncHandler = require('express-async-handler');
const { adminProtect } = require('../middleware/adminMiddleware');
const { userProtect } = require('../middleware/userMiddleware');

// @desc    Upload prescription files (PDFs and images) to Cloudinary
// @route   POST /api/upload/prescriptions
// @access  Protected (authenticated users)
router.post(
  '/prescriptions',
  userProtect,
  uploadPrescriptions.array('prescriptions', 5),
  asyncHandler(async (req, res) => {
    if (!req.files || req.files.length === 0) {
      res.status(400);
      throw new Error('No prescription files uploaded');
    }

    const prescriptionUrls = req.files.map(file => ({
      url: file.path,
      mimeType: file.mimetype,
    }));

    res.status(200).json({
      message: 'Prescription files uploaded successfully',
      prescriptions: prescriptionUrls,
    });
  })
);
// @access  Admin only
router.post(
  '/products',
  adminProtect,
  upload.array('images', 5),
  asyncHandler(async (req, res) => {
    if (!req.files || req.files.length === 0) {
      res.status(400);
      throw new Error('No images uploaded');
    }

    // Cloudinary stores the URL in file.path (via multer-storage-cloudinary)
    const imageUrls = req.files.map(file => file.path);

    res.status(200).json({
      message: 'Images uploaded successfully',
      images: imageUrls,
    });
  })
);

// @desc    Delete a product image from Cloudinary
// @route   DELETE /api/upload/products
// @access  Admin only
// Body: { url: "https://res.cloudinary.com/..." }
router.delete(
  '/products',
  adminProtect,
  asyncHandler(async (req, res) => {
    const { url } = req.body;
    if (!url) {
      res.status(400);
      throw new Error('Image URL is required');
    }

    await deleteFromCloudinary(url);
    res.json({ message: 'Image deleted successfully' });
  })
);

module.exports = router;
