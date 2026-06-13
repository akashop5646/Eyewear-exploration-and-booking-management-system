const mongoose = require('mongoose');

const reservationItemSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  name: String,
  price: Number,
  image: String,
});

const reservationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  // Support both single product (legacy) and multiple items
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
  },
  items: [reservationItemSchema],
  totalAmount: {
    type: Number,
    default: 0,
  },
  status: {
    type: String,
    enum: ['Pending', 'Ready for Pickup', 'Completed', 'Expired', 'Cancelled'],
    default: 'Pending',
  },
  pickupDate: {
    type: Date,
    required: true,
  },
  expiresAt: {
    type: Date,
  },
  collectedAt: {
    type: Date,
  },
  reservationDate: {
    type: Date,
    default: Date.now,
  },
  lensCategory: {
    type: String,
    enum: ['Frame Only', 'Zero Power', 'Single Vision', 'Bifocal/Progressive'],
  },
  lensCoating: {
    type: String,
    enum: ['None', 'Anti-Glare', 'Blue Cut'],
  },
  prescriptionMethod: {
    type: String,
    enum: ['Test at Store', 'Manual Entry', 'Uploaded File', 'Use Saved Profile Prescription'],
  },
  prescriptionFile: {
    type: String, // Cloudinary URL
  },
  powerDetails: {
    rightEyeOD: {
      sph: String,
      cyl: String,
      axis: String,
      add: String,
    },
    leftEyeOS: {
      sph: String,
      cyl: String,
      axis: String,
      add: String,
    },
  },
  customizationDetails: {
    right: {
      sph: String,
      cyl: String,
      axis: String,
      pd: String,
    },
    left: {
      sph: String,
      cyl: String,
      axis: String,
      pd: String,
    },
  },
}, {
  timestamps: true,
});

// Set expiresAt to end of pickup date
reservationSchema.pre('save', function() {
  if (this.pickupDate && !this.expiresAt) {
    const expiry = new Date(this.pickupDate);
    expiry.setHours(23, 59, 59, 999);
    this.expiresAt = expiry;
  }
});

module.exports = mongoose.model('Reservation', reservationSchema);
