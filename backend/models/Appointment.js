const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false,
  },
  walkInDetails: {
    name: { type: String },
    phone: { type: String },
    email: { type: String },
  },
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor',
    default: null,
  },
  date: {
    type: Date,
    required: true,
  },
  session: {
    type: String,
    enum: ['Morning', 'Evening'],
    required: true,
  },
  reason: {
    type: String,
    enum: ['Eye Checkup', 'Consultation', 'Frame Fitting', 'Prescription Renewal'],
    required: true,
  },
  notes: {
    type: String,
    default: '',
  },
  status: {
    type: String,
    enum: ['Scheduled', 'Completed', 'Cancelled', 'Reschedule Requested'],
    default: 'Scheduled',
  },
}, {
  timestamps: true,
});

module.exports = mongoose.model('Appointment', appointmentSchema);

