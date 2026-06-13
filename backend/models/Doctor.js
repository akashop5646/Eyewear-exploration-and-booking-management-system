const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  specialization: {
    type: String,
    default: 'Optometrist',
    trim: true,
  },
  photo: {
    type: String,   // stores relative path like /uploads/doctors/abc.jpg
    default: null,
  },
  bannerImage: {
    type: String,   // stores relative path for the large section image
    default: null,
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
  },
  emailVerified: {
    type: Boolean,
    default: false,
  },
  emailVerifiedAt: {
    type: Date,
    default: null,
  },
  qualifications: {
    type: String,
    trim: true,
  },
  dailyPatientLimit: {
    type: Number,
    default: null,
  },
  dailyPatientLimitOverride: {
    date: {
      type: String,
      default: null,
    },
    limit: {
      type: Number,
      default: null,
    },
  },
  workingDays: {
    type: [String],
    enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    default: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  },
  isActive: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

module.exports = mongoose.model('Doctor', doctorSchema);
