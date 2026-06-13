const express = require('express');
const dotenv = require('dotenv');
dotenv.config();

const cors = require('cors');
const path = require('path');
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

connectDB();

const app = express();

app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://localhost:3000',
    'https://prashant-opticals.vercel.app',
    'https://prashantopticals.in',
    'https://www.prashantopticals.in'
  ],
  credentials: true
}));

app.use(express.json());

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/reservations', require('./routes/reservationRoutes'));
app.use('/api/appointments', require('./routes/appointmentRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/upload', require('./routes/uploadRoutes'));
app.use('/api/brands', require('./routes/brandRoutes'));

app.get('/', (req, res) => {
  res.send('API is running...');
});

// Error handling
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
const HOST = '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Local: http://localhost:${PORT}`);

  // ── Auto-cancel missed reservations/appointments ─────────────────────
  // Runs once at startup, then on an interval
  const Reservation = require('./models/Reservation');
  const Appointment = require('./models/Appointment');
  const User = require('./models/User');
  const {
    sendOrderCancelledEmail,
    sendReservationAutoExpiredAdminEmail,
    sendAppointmentCancelledEmail,
    sendAppointmentAutoCancelledAdminEmail,
  } = require('./utils/emailService');
  const {
    getSessionEndTime,
    getSessionDisplayLabel,
  } = require('./utils/appointmentSession');

  const AUTO_CANCEL_INTERVAL_MINUTES = Number(process.env.AUTO_CANCEL_INTERVAL_MINUTES || 10);
  const APPOINTMENT_NO_SHOW_GRACE_MINUTES = Number(process.env.APPOINTMENT_NO_SHOW_GRACE_MINUTES || 15);

  console.log(`[AutoCancel] Interval set to ${AUTO_CANCEL_INTERVAL_MINUTES} minute(s)`);

  const getAdminEmails = async () => {
    const admins = await User.find({ role: 'admin', receiveEmailNotifications: true }).select('email');
    return admins.map(a => a.email).filter(Boolean);
  };

  const parseTimeSlotTo24h = (timeSlot) => {
    if (!timeSlot || typeof timeSlot !== 'string') return null;
    const match = timeSlot.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i);
    if (!match) return null;

    let hours = Number(match[1]);
    const minutes = match[2] ? Number(match[2]) : 0;
    const ampm = match[3].toUpperCase();

    if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) return null;

    if (ampm === 'AM') {
      if (hours === 12) hours = 0;
    } else {
      if (hours !== 12) hours += 12;
    }

    return { hours, minutes };
  };

  const getLegacyTimeSlotEndTime = (dateValue, timeSlot) => {
    const parsed = parseTimeSlotTo24h(timeSlot);
    if (!parsed) return null;

    const baseDate = new Date(dateValue);
    if (Number.isNaN(baseDate.getTime())) return null;

    const year = baseDate.getFullYear();
    const month = baseDate.getMonth();
    const day = baseDate.getDate();

    const start = new Date(year, month, day, parsed.hours, parsed.minutes, 0, 0);
    const totalMinutes = 30 + APPOINTMENT_NO_SHOW_GRACE_MINUTES;
    return new Date(start.getTime() + totalMinutes * 60 * 1000);
  };

  const getAppointmentEndTime = (appointment) => {
    if (appointment?.session) {
      return getSessionEndTime(
        appointment.date,
        appointment.session,
        APPOINTMENT_NO_SHOW_GRACE_MINUTES,
      );
    }
    return getLegacyTimeSlotEndTime(appointment?.date, appointment?.timeSlot);
  };

  const getAppointmentTimingLabel = (appointment) => {
    if (appointment?.session) return getSessionDisplayLabel(appointment.session);
    return appointment?.timeSlot || 'N/A';
  };

  const cancelOverdueReservations = async () => {
    try {
      const now = new Date();

      const adminEmails = await getAdminEmails();

      // 1) Check expiresAt first (most reliable)
      // 2) Fallback: pickupDate + 1 day for reservations without expiresAt
      const overdue = await Reservation.find({
        status: { $in: ['Pending', 'Ready for Pickup'] },
        $or: [
          { expiresAt: { $lt: now } },
          { expiresAt: { $exists: false }, pickupDate: { $lt: new Date(now.getTime() - 24 * 60 * 60 * 1000) } },
        ],
      }).populate('userId', 'name email phoneNumber');

      if (overdue.length === 0) return;
      console.log(`[AutoCancel] Found ${overdue.length} overdue reservation(s) — cancelling...`);

      for (const reservation of overdue) {
        reservation.status = 'Expired';
        await reservation.save();

        const user = reservation.userId;
        const emailItems =
          reservation.items && reservation.items.length > 0
            ? reservation.items
            : [{ name: 'Reserved Item', price: reservation.totalAmount || 0 }];

        if (user && user.email) {
          sendOrderCancelledEmail(user.email, {
            orderId: reservation._id.toString(),
            customerName: user.name,
            items: emailItems,
            totalAmount:
              reservation.totalAmount ||
              emailItems.reduce((sum, i) => sum + i.price, 0),
            pickupDate: reservation.pickupDate,
          }).catch(err => console.error('[AutoCancel] Email error:', err));
        }

        if (adminEmails.length > 0) {
          sendReservationAutoExpiredAdminEmail(adminEmails, {
            orderId: reservation._id.toString(),
            customerName: user?.name || 'N/A',
            customerEmail: user?.email || 'N/A',
            customerPhone: user?.phoneNumber || 'N/A',
            items: emailItems,
            totalAmount:
              reservation.totalAmount ||
              emailItems.reduce((sum, i) => sum + i.price, 0),
            pickupDate: reservation.pickupDate,
          }).catch(err => console.error('[AutoCancel] Admin email error:', err));
        }

        console.log(
          `[AutoCancel] Expired reservation ${reservation._id} for ${user?.name || 'unknown user'}`
        );
      }
    } catch (err) {
      console.error('[AutoCancel] Scheduler error:', err.message);
    }
  };

  const cancelMissedAppointments = async () => {
    try {
      const now = new Date();
      const endOfToday = new Date(now);
      endOfToday.setHours(23, 59, 59, 999);

      const adminEmails = await getAdminEmails();

      const candidates = await Appointment.find({
        status: 'Scheduled',
        date: { $lte: endOfToday },
      });

      if (candidates.length === 0) return;

      let cancelledCount = 0;
      for (const appointment of candidates) {
        const apptEnd = getAppointmentEndTime(appointment);
        if (!apptEnd || apptEnd > now) continue;

        appointment.status = 'Cancelled';
        await appointment.save();
        cancelledCount++;

        const user = appointment.userId ? await User.findById(appointment.userId).select('name email phoneNumber') : null;
        const walkIn = appointment.walkInDetails;

        const targetEmail = user?.email || walkIn?.email;
        const targetName = user?.name || walkIn?.name || 'Customer';
        const targetPhone = user?.phoneNumber || walkIn?.phone || 'N/A';

        if (targetEmail) {
          sendAppointmentCancelledEmail(targetEmail, {
            customerName: targetName,
            date: appointment.date,
            timeSlot: getAppointmentTimingLabel(appointment),
            reason: appointment.reason || 'Eye Checkup',
            cancellationReason: 'No-show (auto-cancelled due to missed session)',
          }).catch(err => console.error('[AutoCancel] Appt user email error:', err));
        }

        if (adminEmails.length > 0) {
          sendAppointmentAutoCancelledAdminEmail(adminEmails, {
            customerName: targetName,
            customerEmail: targetEmail || 'N/A',
            customerPhone: targetPhone,
            date: appointment.date,
            timeSlot: getAppointmentTimingLabel(appointment),
            reason: appointment.reason || 'Eye Checkup',
            cancellationReason: 'No-show / did not visit within allocated session',
          }).catch(err => console.error('[AutoCancel] Appt admin email error:', err));
        }

        console.log(`[AutoCancel] Cancelled missed appointment ${appointment._id} for ${targetName}`);
      }

      if (cancelledCount > 0) {
        console.log(`[AutoCancel] Cancelled ${cancelledCount} missed appointment(s)`);
      }
    } catch (err) {
      console.error('[AutoCancel] Appointment scheduler error:', err.message);
    }
  };

  // Run immediately on server start, then on an interval
  const runAutoCancelJobs = async () => {
    await cancelOverdueReservations();
    await cancelMissedAppointments();
  };

  runAutoCancelJobs();
  setInterval(runAutoCancelJobs, AUTO_CANCEL_INTERVAL_MINUTES * 60 * 1000);
});
