const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');

// ── Configure Cloudinary ────────────────────────────────────────────────────
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// ── File filter — only allow images ────────────────────────────────────────
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only JPEG, PNG, and WebP images are allowed'), false);
  }
};

// ── Products Cloudinary Storage ─────────────────────────────────────────────
const productStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'Prashant_opticals/products',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [{ width: 1200, crop: 'limit', quality: 'auto' }],
  },
});

const upload = multer({
  storage: productStorage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

// ── Doctors Cloudinary Storage ──────────────────────────────────────────────
const doctorStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'Prashant_opticals/doctors',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [{ width: 800, crop: 'limit', quality: 'auto' }],
  },
});

const uploadDoctorPhoto = multer({
  storage: doctorStorage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

// ── Store (About Us) Cloudinary Storage ─────────────────────────────────────
const storeStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'Prashant_opticals/store',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [{ width: 1200, crop: 'limit', quality: 'auto' }],
  },
});

const uploadStoreImages = multer({
  storage: storeStorage,
  fileFilter,
  limits: { fileSize: 8 * 1024 * 1024 },
});

// ── Prescription File Filter (PDFs + Images) ────────────────────────────────
const prescriptionFileFilter = (req, file, cb) => {
  const allowedTypes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'application/pdf'
  ];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only JPEG, PNG, WebP images and PDF files are allowed'), false);
  }
};

// ── Prescriptions Cloudinary Storage ────────────────────────────────────────
const prescriptionStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'Prashant_opticals/prescriptions',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'pdf'],
    resource_type: 'auto', // Automatically handles both images and PDFs
  },
});

const uploadPrescriptions = multer({
  storage: prescriptionStorage,
  fileFilter: prescriptionFileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB for PDFs
});

// ── Helper: delete a file from Cloudinary by its URL or public_id ───────────
// Pass the full Cloudinary URL saved in your DB
const deleteFromCloudinary = async (urlOrPublicId) => {
  if (!urlOrPublicId) return;
  try {
    // Extract public_id from the full URL
    // e.g. https://res.cloudinary.com/<cloud>/image/upload/v123/Prashant_opticals/products/abc123.jpg
    // → public_id = Prashant_opticals/products/abc123
    const matches = urlOrPublicId.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-z]+$/i);
    if (matches && matches[1]) {
      await cloudinary.uploader.destroy(matches[1]);
    }
  } catch (err) {
    console.error('Cloudinary delete error:', err.message);
  }
};

module.exports = upload;
module.exports.uploadDoctorPhoto = uploadDoctorPhoto;
module.exports.uploadStoreImages = uploadStoreImages;
module.exports.uploadPrescriptions = uploadPrescriptions;
module.exports.deleteFromCloudinary = deleteFromCloudinary;
module.exports.cloudinary = cloudinary;
