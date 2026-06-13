const asyncHandler = require('express-async-handler');
const Reservation = require('../models/Reservation');
const Product = require('../models/Product');
const User = require('../models/User');
const {
  sendOrderConfirmationEmail,
  sendOrderCompletionEmail,
  sendOrderCancelledEmail,
  sendNewReservationAdminEmail,
  sendReservationCancelledByUserEmail,
  sendReservationCancelledAdminEmail,
} = require('../utils/emailService');

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;

const getRecentReservationTimestamps = (timestamps, now) => {
  return (timestamps || []).filter((ts) => {
    const parsed = new Date(ts);
    return !Number.isNaN(parsed.getTime()) && now.getTime() - parsed.getTime() <= TWENTY_FOUR_HOURS_MS;
  });
};

// @desc    Create a reservation (supports cart with multiple items)
// @route   POST /api/reservations
// @access  Private
const createReservation = asyncHandler(async (req, res) => {
  const {
    userId,
    items,
    pickupDate,
    totalAmount,
    productId,
    customizationDetails,
    lensCategory,
    lensCoating,
    prescriptionMethod,
    prescriptionFile,
    powerDetails,
  } = req.body;

  // Validate pickup date is within 3 working days (skipping Sundays)
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  let maxDate = new Date(today);
  let validDays = 0;
  while (validDays < 3) {
    maxDate.setDate(maxDate.getDate() + 1);
    if (maxDate.getDay() !== 0) { // Skip Sunday
      validDays++;
    }
  }
  maxDate.setHours(23, 59, 59, 999); // Set to end of day to cover timezone parsing

  // Parse YYYY-MM-DD reliably to local timezone midnight
  const parts = pickupDate.split('T')[0].split('-');
  const pickup = new Date(parts[0], parts[1] - 1, parts[2]);
  pickup.setHours(0, 0, 0, 0);

  if (pickup < today || pickup > maxDate) {
    res.status(400);
    throw new Error('Pickup date must be within the next 3 available days');
  }

  if (pickup.getDay() === 0) {
    res.status(400);
    throw new Error('Pickup date cannot be a Sunday as the store is closed');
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
      message: 'Please complete your profile with phone number and password before making a reservation.',
    });
    return;
  }

  const now = new Date();
  const cooldownUntil = user.reservationCooldownUntil ? new Date(user.reservationCooldownUntil) : null;
  if (cooldownUntil && cooldownUntil > now) {
    res.status(429).json({
      code: 'RESERVATION_COOLDOWN_ACTIVE',
      cooldownUntil,
      message: `Reservation limit reached. You can reserve again after ${cooldownUntil.toLocaleString()}.`,
    });
    return;
  }

  const recentReservationTimestamps = getRecentReservationTimestamps(user.reservationTimestamps, now);
  if (recentReservationTimestamps.length >= 3) {
    const newCooldownUntil = new Date(now.getTime() + FORTY_EIGHT_HOURS_MS);
    user.reservationTimestamps = recentReservationTimestamps;
    user.reservationCooldownUntil = newCooldownUntil;
    await user.save();

    res.status(429).json({
      code: 'RESERVATION_COOLDOWN_ACTIVE',
      cooldownUntil: newCooldownUntil,
      message: `Reservation limit reached. You can reserve again after ${newCooldownUntil.toLocaleString()}.`,
    });
    return;
  }

  // Handle cart-based reservation (multiple items)
  if (items && items.length > 0) {
    // Validate max 3 items
    if (items.length > 3) {
      res.status(400);
      throw new Error('Maximum 3 items per reservation');
    }

    // Check availability for all items
    for (const item of items) {
      const product = await Product.findById(item.productId);
      if (!product) {
        res.status(404);
        throw new Error(`Product ${item.name} not found`);
      }
      if (product.inStock === false) {
        res.status(400);
        throw new Error(`${item.name} is out of stock`);
      }
    }

    // Create reservation
    const reservation = await Reservation.create({
      userId,
      items,
      pickupDate,
      totalAmount,
      status: 'Pending',
      lensCategory,
      lensCoating,
      prescriptionMethod,
      prescriptionFile,
      powerDetails,
    });

    // Save prescription to user profile if method is Manual Entry or Uploaded File
    if (prescriptionMethod === 'Manual Entry' || prescriptionMethod === 'Uploaded File') {
      user.prescription = {
        savedMethod: prescriptionMethod,
        prescriptionFile: prescriptionFile || null,
        powerDetails: powerDetails || null, // Assuming powerDetails matches User schema structure
      };
    }

    const updatedTimestamps = [...recentReservationTimestamps, now];
    user.reservationTimestamps = updatedTimestamps;
    if (updatedTimestamps.length >= 3) {
      user.reservationCooldownUntil = new Date(now.getTime() + FORTY_EIGHT_HOURS_MS);
    } else {
      user.reservationCooldownUntil = null;
    }
    await user.save();

    // Note: Stock is NOT deducted here - it will be deducted when admin marks as Collected
    // This ensures accurate inventory tracking

    // Send order confirmation email (async, don't wait)
    sendOrderConfirmationEmail(user.email, {
      orderId: reservation._id.toString(),
      customerName: user.name,
      items: items,
      totalAmount: totalAmount,
      pickupDate: pickupDate,
    }).catch(err => console.error('Email send error:', err));

    // Notify opted-in Admins about new reservation
    const admins = await User.find({ role: 'admin', receiveEmailNotifications: true }).select('email');
    const adminEmails = admins.map(admin => admin.email);
    if (adminEmails.length > 0) {
      sendNewReservationAdminEmail(adminEmails, {
        customerName: user.name,
        customerEmail: user.email,
        customerPhone: user.phoneNumber || 'N/A',
        items: items,
        pickupDate: pickupDate,
        totalAmount: totalAmount,
      }).catch(err => console.error('Admin res email error:', err));
    }

    res.status(201).json(reservation);
  }
  // Handle single product reservation (legacy support)
  else if (productId) {
    const product = await Product.findById(productId);

    if (!product) {
      res.status(404);
      throw new Error('Product not found');
    }

    if (product.inStock === false) {
      res.status(400);
      throw new Error('Product out of stock');
    }

    const reservation = await Reservation.create({
      userId,
      productId,
      customizationDetails,
      pickupDate,
      status: 'Pending',
      lensCategory,
      lensCoating,
      prescriptionMethod,
      prescriptionFile,
      powerDetails,
    });

    // Save prescription to user profile if method is Manual Entry or Uploaded File
    if (prescriptionMethod === 'Manual Entry' || prescriptionMethod === 'Uploaded File') {
      user.prescription = {
        savedMethod: prescriptionMethod,
        prescriptionFile: prescriptionFile || null,
        powerDetails: powerDetails || null,
      };
    }

    const updatedTimestamps = [...recentReservationTimestamps, now];
    user.reservationTimestamps = updatedTimestamps;
    if (updatedTimestamps.length >= 3) {
      user.reservationCooldownUntil = new Date(now.getTime() + FORTY_EIGHT_HOURS_MS);
    } else {
      user.reservationCooldownUntil = null;
    }
    await user.save();

    // Note: Stock is NOT deducted here - it will be deducted when admin marks as Collected

    // Notify opted-in Admins about new reservation (legacy support path)
    const admins = await User.find({ role: 'admin', receiveEmailNotifications: true }).select('email');
    const adminEmails = admins.map(admin => admin.email);
    if (adminEmails.length > 0) {
      sendNewReservationAdminEmail(adminEmails, {
        customerName: user.name,
        customerEmail: user.email,
        customerPhone: user.phoneNumber || 'N/A',
        items: [{ name: product.name || 'Reserved Item', price: product.price || 0 }],
        pickupDate: pickupDate,
        totalAmount: product.price || 0,
      }).catch(err => console.error('Admin res email error:', err));
    }

    res.status(201).json(reservation);
  } else {
    res.status(400);
    throw new Error('No items provided for reservation');
  }
});

// @desc    Get user reservations
// @route   GET /api/reservations/user/:userId
// @access  Private
const getUserReservations = asyncHandler(async (req, res) => {
  const reservations = await Reservation.find({ userId: req.params.userId })
    .populate('productId', 'name price images')
    .sort({ createdAt: -1 });

  // Real-time expiry check (response only) — scheduler handles DB updates + notifications
  const now = new Date();
  for (const r of reservations) {
    if (['Pending', 'Ready for Pickup'].includes(r.status)) {
      const isExpired = r.expiresAt
        ? new Date(r.expiresAt) < now
        : r.pickupDate && new Date(r.pickupDate).getTime() + 24 * 60 * 60 * 1000 < now.getTime();
      if (isExpired) {
        r.status = 'Expired';
      }
    }
  }

  res.json(reservations);
});

// @desc    Get all reservations (admin)
// @route   GET /api/reservations
// @access  Admin
const getAllReservations = asyncHandler(async (req, res) => {
  const reservations = await Reservation.find({})
    .populate('userId', 'name email phoneNumber')
    .populate('productId', 'name price images')
    .sort({ createdAt: -1 });

  // Real-time expiry check (response only) — scheduler handles DB updates + notifications
  const now = new Date();
  for (const r of reservations) {
    if (['Pending', 'Ready for Pickup'].includes(r.status)) {
      const isExpired = r.expiresAt
        ? new Date(r.expiresAt) < now
        : r.pickupDate && new Date(r.pickupDate).getTime() + 24 * 60 * 60 * 1000 < now.getTime();
      if (isExpired) {
        r.status = 'Expired';
      }
    }
  }

  res.json(reservations);
});

// @desc    Update reservation status
// @route   PUT /api/reservations/:id/status
// @access  Admin
const updateReservationStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const reservation = await Reservation.findById(req.params.id);

  if (!reservation) {
    res.status(404);
    throw new Error('Reservation not found');
  }

  // Prevent completing an already-expired reservation
  if (status === 'Completed') {
    const now = new Date();
    const isExpiredByTime = reservation.expiresAt
      ? new Date(reservation.expiresAt) < now
      : reservation.pickupDate && new Date(reservation.pickupDate).getTime() + 24 * 60 * 60 * 1000 < now.getTime();

    if (reservation.status === 'Expired' || isExpiredByTime) {
      res.status(400);
      throw new Error('Cannot complete a reservation that has expired');
    }
  }

  reservation.status = status;

  if (status === 'Completed') {
    reservation.collectedAt = new Date();
  }

  await reservation.save();
  res.json(reservation);
});

// @desc    Cancel reservation
// @route   PUT /api/reservations/:id/cancel
// @access  Private
const cancelReservation = asyncHandler(async (req, res) => {
  const reservation = await Reservation.findById(req.params.id).populate('userId', 'name email phoneNumber');

  if (!reservation) {
    res.status(404);
    throw new Error('Reservation not found');
  }

  if (reservation.status === 'Completed') {
    res.status(400);
    throw new Error('Cannot cancel a completed reservation');
  }

  if (reservation.status === 'Cancelled') {
    res.status(400);
    throw new Error('Reservation is already cancelled');
  }

  if (reservation.status === 'Expired') {
    res.status(400);
    throw new Error('Cannot cancel an expired reservation');
  }

  reservation.status = 'Cancelled';
  await reservation.save();

  const customer = reservation.userId;
  const items = reservation.items?.length > 0
    ? reservation.items
    : [{ name: 'Reserved Item', price: reservation.totalAmount || 0 }];
  const total = reservation.totalAmount || items.reduce((sum, item) => sum + (item.price || 0), 0);

  if (customer?.email) {
    sendReservationCancelledByUserEmail(customer.email, {
      orderId: reservation._id.toString(),
      customerName: customer.name,
      items,
      totalAmount: total,
      pickupDate: reservation.pickupDate,
    }).catch((err) => console.error('Reservation cancel customer email error:', err));
  }

  const admins = await User.find({ role: 'admin', receiveEmailNotifications: true }).select('email');
  const adminEmails = admins.map((admin) => admin.email).filter(Boolean);
  if (adminEmails.length > 0) {
    sendReservationCancelledAdminEmail(adminEmails, {
      orderId: reservation._id.toString(),
      customerName: customer?.name,
      customerEmail: customer?.email,
      customerPhone: customer?.phoneNumber || 'N/A',
      items,
      pickupDate: reservation.pickupDate,
      totalAmount: total,
      cancelledBy: 'Customer',
    }).catch((err) => console.error('Reservation cancel admin email error:', err));
  }

  res.json({ message: 'Reservation cancelled', reservation });
});

// @desc    Mark reservation as collected (creates purchase record)
// @route   PUT /api/reservations/:id/collect
// @access  Admin
const collectReservation = asyncHandler(async (req, res) => {
  const reservation = await Reservation.findById(req.params.id)
    .populate('userId', 'name email');

  if (!reservation) {
    res.status(404);
    throw new Error('Reservation not found');
  }

  if (reservation.status === 'Completed') {
    res.status(400);
    throw new Error('Reservation already collected');
  }

  // Prevent collecting an already-expired reservation
  {
    const now = new Date();
    const isExpiredByTime = reservation.expiresAt
      ? new Date(reservation.expiresAt) < now
      : reservation.pickupDate && new Date(reservation.pickupDate).getTime() + 24 * 60 * 60 * 1000 < now.getTime();
    if (reservation.status === 'Expired' || isExpiredByTime) {
      res.status(400);
      throw new Error('Cannot collect a reservation that has expired');
    }
  }

  // Boolean inventory model: mark reserved items as out of stock
  if (reservation.items && reservation.items.length > 0) {
    for (const item of reservation.items) {
      await Product.findByIdAndUpdate(item.productId, {
        $set: { inStock: false }
      });
    }
  } else if (reservation.productId) {
    await Product.findByIdAndUpdate(reservation.productId, {
      $set: { inStock: false }
    });
  }

  reservation.status = 'Completed';
  reservation.collectedAt = new Date();
  await reservation.save();

  // Send completion email to customer (async, non-blocking)
  const user = reservation.userId; // already populated
  if (user && user.email) {
    const emailItems = reservation.items && reservation.items.length > 0
      ? reservation.items
      : [{ name: 'Reserved Item', price: reservation.totalAmount || 0 }];

    sendOrderCompletionEmail(user.email, {
      orderId: reservation._id.toString(),
      customerName: user.name,
      items: emailItems,
      totalAmount: reservation.totalAmount || emailItems.reduce((s, i) => s + i.price, 0),
    }).catch(err => console.error('Completion email error:', err));
  }

  res.json({ message: 'Reservation marked as collected', reservation });
});

module.exports = {
  createReservation,
  getUserReservations,
  getAllReservations,
  updateReservationStatus,
  cancelReservation,
  collectReservation
};
