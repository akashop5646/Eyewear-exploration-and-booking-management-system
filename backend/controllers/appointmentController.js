const asyncHandler = require('express-async-handler');
const Appointment = require('../models/Appointment');
const User = require('../models/User');
const {
  sendAppointmentConfirmationEmail,
  sendNewAppointmentAdminEmail,
  sendAppointmentCancelledEmail,
  sendAppointmentCancelledAdminEmail,
} = require('../utils/emailService');
const {
  getAvailableSessionsForDate,
  isSessionAvailableOnDate,
  getSessionDisplayLabel,
  SESSION_RULES,
} = require('../utils/appointmentSession');

const ACTIVE_APPOINTMENT_STATUSES = ['Scheduled', 'Completed', 'Reschedule Requested'];
// Statuses that mean the user already has a pending/in-flight appointment.
// 'Completed' is intentionally excluded — a completed appointment must not block new bookings.
const BLOCKING_APPOINTMENT_STATUSES = ['Scheduled', 'Reschedule Requested'];

const toDateKey = (dateValue) => {
  const d = new Date(dateValue);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getDoctorLimitForDate = (doctor, dateValue) => {
  const dateKey = toDateKey(dateValue);
  const override = doctor?.dailyPatientLimitOverride;

  if (override?.date === dateKey && Number(override?.limit) > 0) {
    return Number(override.limit);
  }

  const limit = Number(doctor?.dailyPatientLimit);
  return limit > 0 ? limit : null;
};

const getDayRange = (dateValue) => {
  const day = new Date(dateValue);
  day.setHours(0, 0, 0, 0);
  const nextDay = new Date(day);
  nextDay.setDate(nextDay.getDate() + 1);
  return { dayStart: day, dayEnd: nextDay };
};

const getDateCapacity = async (dateValue, doctorId) => {
  const Doctor = require('../models/Doctor');
  const { dayStart, dayEnd } = getDayRange(dateValue);

  if (doctorId) {
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return null;
    }

    const activeCount = await Appointment.countDocuments({
      doctorId,
      date: { $gte: dayStart, $lt: dayEnd },
      status: { $in: ACTIVE_APPOINTMENT_STATUSES },
    });

    const dailyPatientLimit = getDoctorLimitForDate(doctor, dateValue);
    const hasLimit = dailyPatientLimit !== null;
    const remainingSlots = hasLimit ? Math.max(0, dailyPatientLimit - activeCount) : null;

    return {
      scope: 'doctor',
      doctorId: doctor._id,
      activeCount,
      dailyPatientLimit,
      remainingSlots,
      hasLimit,
      isFullyBooked: hasLimit ? activeCount >= dailyPatientLimit : false,
    };
  }

  const activeDoctors = await Doctor.find({ isActive: true }).select('_id dailyPatientLimit dailyPatientLimitOverride');
  
  let totalLimit = 0;
  let hasLimit = true;

  for (const doc of activeDoctors) {
    const limit = getDoctorLimitForDate(doc, dateValue);
    if (limit === null) {
      hasLimit = false;
      totalLimit = null;
      break;
    }
    totalLimit += limit;
  }

  const activeDoctorIds = activeDoctors.map((doc) => doc._id);

  const activeCount = await Appointment.countDocuments({
    date: { $gte: dayStart, $lt: dayEnd },
    status: { $in: ACTIVE_APPOINTMENT_STATUSES },
    ...(activeDoctorIds.length > 0
      ? {
          $or: [
            { doctorId: { $in: activeDoctorIds } },
            { doctorId: null },
            { doctorId: { $exists: false } },
          ],
        }
      : {
          $or: [{ doctorId: null }, { doctorId: { $exists: false } }],
        }),
  });

  const remainingSlots = hasLimit ? Math.max(0, totalLimit - activeCount) : null;
  const isFullyBooked = hasLimit ? activeCount >= totalLimit : false;

  return {
    scope: 'all-doctors',
    activeCount,
    dailyPatientLimit: totalLimit,
    remainingSlots,
    hasLimit,
    isFullyBooked,
  };
};

const buildCapacityMessage = (capacity) => {
  if (!capacity) return 'Selected doctor was not found.';
  if (capacity.isFullyBooked) {
    return 'Fully Booked for this date. Please select another day.';
  }
  if (!capacity.hasLimit) {
    return 'Slots Available';
  }
  if (capacity.remainingSlots <= 2) {
    return `High Demand Today: Only ${capacity.remainingSlots} slot(s) left.`;
  }
  return `Slots Available: ${capacity.remainingSlots}`;
};

const getAppointmentTimingLabel = (appointment) => {
  if (appointment?.session) return getSessionDisplayLabel(appointment.session);
  return appointment?.timeSlot || 'N/A';
};

// @desc    Book an appointment
// @route   POST /api/appointments
// @access  Private
const bookAppointment = asyncHandler(async (req, res) => {
  const { userId, date, session, reason } = req.body;

  if (!userId || !date || !session || !reason) {
    res.status(400);
    throw new Error('Please provide userId, date, session, and reason.');
  }

  if (!isSessionAvailableOnDate(date, session)) {
    res.status(400).json({
      code: 'SESSION_NOT_AVAILABLE',
      message:
        'Selected doctor session is not available on this date. Morning is available Mon-Sat and Evening is available Mon-Fri.',
    });
    return;
  }

  // Enforce 1-hour lead time cutoff for same-day bookings.
  try {
    // Determine if requested date is 'today' (server-local date)
    const reqDate = new Date(date);
    const nowLocal = new Date();
    const isToday =
      reqDate.getFullYear() === nowLocal.getFullYear() &&
      reqDate.getMonth() === nowLocal.getMonth() &&
      reqDate.getDate() === nowLocal.getDate();

    if (isToday && SESSION_RULES && SESSION_RULES[session]) {
      const rule = SESSION_RULES[session];

      // Compute session end time in IST to avoid timezone skew.
      // Parse incoming date 'YYYY-MM-DD'
      const parts = String(date).split('-').map((v) => Number(v));
      if (parts.length === 3) {
        const [y, m, d] = parts;
        const monthIdx = m - 1;

        // IST offset (UTC+5:30)
        const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

        // Compute UTC milliseconds for the moment that corresponds to session end in IST.
        const sessionEndUtcMs = Date.UTC(y, monthIdx, d, rule.endHour, rule.endMinute) - IST_OFFSET_MS;
        const cutoffUtcMs = sessionEndUtcMs - 60 * 60 * 1000; // 1 hour before end

        // Current UTC ms
        const nowUtcMs = Date.now() + new Date().getTimezoneOffset() * 60 * 1000;

        if (nowUtcMs >= cutoffUtcMs) {
          res.status(400).json({
            code: 'SESSION_EXPIRED',
            message: 'Cannot book. This session has expired or is too close to ending.',
          });
          return;
        }
      }
    }
  } catch (err) {
    // If any unexpected error occurs, log and continue — fallback to default behavior
    console.error('Session cutoff check error:', err);
  }

  // Get user info for email
  const user = await User.findById(userId);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  if (!user.phoneNumber) {
    res.status(400).json({
      code: 'PROFILE_INCOMPLETE',
      message: 'Please complete your profile with phone number and password before booking an appointment.',
    });
    return;
  }

  // Enforce one active appointment per user at a time.
  const existingActive = await Appointment.findOne({
    userId,
    status: { $in: BLOCKING_APPOINTMENT_STATUSES },
  });
  if (existingActive) {
    res.status(409).json({
      code: 'APPOINTMENT_ALREADY_ACTIVE',
      message: 'You already have an active appointment. Please wait until it is completed or cancelled before booking a new one.',
    });
    return;
  }

  const capacity = await getDateCapacity(date, req.body.doctorId || null);
  if (!capacity) {
    res.status(404).json({
      code: 'DOCTOR_NOT_FOUND',
      message: 'Selected doctor was not found.',
    });
    return;
  }

  if (capacity.isFullyBooked) {
    res.status(409).json({
      code: 'DAILY_PATIENT_LIMIT_REACHED',
      message: 'Fully Booked for this date. Please select another day.',
      activeCount: capacity.activeCount,
      dailyPatientLimit: capacity.dailyPatientLimit,
      remainingSlots: capacity.remainingSlots,
    });
    return;
  }

  const appointment = await Appointment.create({
    userId,
    date,
    session,
    reason,
    doctorId: req.body.doctorId || null,
    notes: req.body.notes || '',
  });

  if (appointment) {
    const timingLabel = getSessionDisplayLabel(session);

    // Send appointment confirmation email (async, don't wait)
    sendAppointmentConfirmationEmail(user.email, {
      appointmentId: appointment._id.toString(),
      customerName: user.name,
      date: date,
      timeSlot: timingLabel,
      type: reason || 'Eye Checkup',
    }).catch(err => console.error('Appointment email error:', err));

    // Notify opted-in Admins about new appointment
    const admins = await User.find({ role: 'admin', receiveEmailNotifications: true }).select('email');
    const adminEmails = admins.map(admin => admin.email);
    
    if (adminEmails.length > 0) {
      sendNewAppointmentAdminEmail(adminEmails, {
        customerName: user.name,
        customerEmail: user.email,
        customerPhone: user.phoneNumber || 'N/A',
        date,
        timeSlot: timingLabel,
        type: reason || 'Eye Checkup',
        reason
      }).catch(err => console.error('Admin appt email error:', err));
    }

    res.status(201).json(appointment);
  } else {
    res.status(400);
    throw new Error('Invalid appointment data');
  }
});

// @desc    Get user appointments
// @route   GET /api/appointments/:userId
// @access  Private
const getUserAppointments = asyncHandler(async (req, res) => {
  const appointments = await Appointment.find({ userId: req.params.userId });
  res.json(appointments);
});

// @desc    Get booked slots for a specific date
// @route   GET /api/appointments/booked-slots
// @access  Public
const getBookedSlots = asyncHandler(async (req, res) => {
  const { date } = req.query;
  if (!date) {
    res.json([]);
    return;
  }
  const appointments = await Appointment.find({
    date,
    status: { $ne: 'Cancelled' }
  }).select('session');

  // Kept endpoint name for backward compatibility.
  res.json(appointments.map((a) => a.session).filter(Boolean));
});

// @desc    Get appointment availability for a date
// @route   GET /api/appointments/availability
// @access  Public
const getAppointmentAvailability = asyncHandler(async (req, res) => {
  const { date, doctorId } = req.query;
  if (!date) {
    res.json({
      bookedSlots: [],
      bookedSessions: [],
      availableSessions: [],
      isDoctorUnavailable: false,
      activeCount: 0,
      dailyPatientLimit: null,
      remainingSlots: null,
      hasLimit: false,
      isFullyBooked: false,
      message: '',
    });
    return;
  }

  const appointments = await Appointment.find({
    date,
    status: { $ne: 'Cancelled' },
  }).select('session');

  const capacity = await getDateCapacity(date, doctorId || null);
  if (!capacity && doctorId) {
    res.status(404).json({
      code: 'DOCTOR_NOT_FOUND',
      message: 'Selected doctor was not found.',
    });
    return;
  }

  const availableSessions = getAvailableSessionsForDate(date);
  const bookedSessions = appointments.map((a) => a.session).filter(Boolean);
  const isDoctorUnavailable = availableSessions.length === 0;
  const message = isDoctorUnavailable
    ? 'Doctor is unavailable on Sunday. Please choose another date.'
    : buildCapacityMessage(capacity);

  res.json({
    bookedSlots: bookedSessions,
    bookedSessions,
    availableSessions,
    isDoctorUnavailable,
    activeCount: capacity?.activeCount ?? 0,
    dailyPatientLimit: capacity?.dailyPatientLimit ?? null,
    remainingSlots: capacity?.remainingSlots ?? null,
    hasLimit: capacity?.hasLimit ?? false,
    isFullyBooked: Boolean(capacity?.isFullyBooked),
    message,
  });
});

// @desc    Cancel appointment (user)
// @route   PUT /api/appointments/:id/cancel
// @access  Private
const cancelAppointment = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findById(req.params.id).populate('userId', 'name email phoneNumber');

  if (!appointment) {
    res.status(404);
    throw new Error('Appointment not found');
  }

  if (appointment.status === 'Completed') {
    res.status(400);
    throw new Error('Cannot cancel a completed appointment');
  }

  if (appointment.status === 'Cancelled') {
    res.status(400);
    throw new Error('Appointment is already cancelled');
  }

  appointment.status = 'Cancelled';
  await appointment.save();

  const user = appointment.userId;
  if (user?.email) {
    sendAppointmentCancelledEmail(user.email, {
      customerName: user.name,
      date: appointment.date,
      timeSlot: getAppointmentTimingLabel(appointment),
      reason: appointment.reason || 'Eye Checkup',
      cancellationReason: 'Cancelled by customer',
    }).catch((err) => console.error('User appointment cancel user email error:', err));
  }

  const admins = await User.find({ role: 'admin', receiveEmailNotifications: true }).select('email');
  const adminEmails = admins.map((admin) => admin.email).filter(Boolean);
  if (adminEmails.length > 0) {
    sendAppointmentCancelledAdminEmail(adminEmails, {
      customerName: user?.name,
      customerEmail: user?.email,
      customerPhone: user?.phoneNumber || 'N/A',
      date: appointment.date,
      timeSlot: getAppointmentTimingLabel(appointment),
      reason: appointment.reason || 'Eye Checkup',
      cancellationReason: 'Cancelled by customer',
      cancelledBy: 'Customer',
    }).catch((err) => console.error('User appointment cancel admin email error:', err));
  }

  res.json({ message: 'Appointment cancelled', appointment });
});

module.exports = { bookAppointment, getUserAppointments, getBookedSlots, getAppointmentAvailability, cancelAppointment };

