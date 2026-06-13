const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    minlength: 6,
    // Not required — Google OAuth users don't have a password
  },
  googleId: {
    type: String,
    default: null,
  },
  picture: {
    type: String,
    default: null,
  },
  name: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    enum: ['user', 'admin', 'staff'],
    default: 'user',
  },
  phoneNumber: {
    type: String,
    validate: {
      validator: function (v) {
        // Allow empty or exactly 10 digits
        return !v || /^\d{10}$/.test(v);
      },
      message: 'Phone number must be exactly 10 digits'
    }
  },
  phoneCountryCode: {
    type: String,
    default: '+91',
    validate: {
      validator: function (v) {
        return !v || /^\+\d{1,4}$/.test(v);
      },
      message: 'Country code must be in +NN format',
    },
  },
  address: {
    type: String,
  },
  frameSize: {
    type: String,
    enum: ['Small', 'Medium', 'Large'],
  },
  prescription: {
    savedMethod: {
      type: String,
      enum: ['Manual Entry', 'Uploaded File'],
    },
    prescriptionFile: {
      type: String, // URL from Cloudinary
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
  },
  eyePower: {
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
  isBlacklisted: {
    type: Boolean,
    default: false,
  },
  reservationTimestamps: {
    type: [Date],
    default: [],
  },
  reservationCooldownUntil: {
    type: Date,
    default: null,
  },
  receiveEmailNotifications: {
    type: Boolean,
    default: false,
  },
}, {
  timestamps: true,
});

// Hash password before saving (skip for Google OAuth users who have no password)
userSchema.pre('save', async function () {
  if (!this.isModified('password') || !this.password) {
    return;
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
