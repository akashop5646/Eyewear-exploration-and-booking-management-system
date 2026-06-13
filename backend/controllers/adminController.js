const asyncHandler = require('express-async-handler');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Product = require('../models/Product');
const Brand = require('../models/Brand');
const Reservation = require('../models/Reservation');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const StoreStatus = require('../models/StoreStatus');
const StoreInfo = require('../models/StoreInfo');
const OTP = require('../models/OTP');
const { deleteFromCloudinary } = require('../middleware/uploadMiddleware');
const {
  generateOTP,
  sendOTPEmail,
  sendRescheduleRequestEmail,
  sendAppointmentCompletedEmail,
  sendAppointmentCancelledEmail,
  sendAppointmentCancelledAdminEmail,
  sendOrderReadyForPickupEmail,
  sendReservationCancelledByUserEmail,
  sendReservationCancelledAdminEmail,
  verifyEmailTransport,
  getEmailConfigSummary,
} = require('../utils/emailService');
const {
  isSessionAvailableOnDate,
  getSessionDisplayLabel,
} = require('../utils/appointmentSession');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '30d',
  });
};

const ADMIN_GOOGLE_ACCESS_DENIED_MESSAGE = 'You are Not a verified admin or staff of the Store';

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

const ACTIVE_APPOINTMENT_STATUSES = ['Scheduled', 'Completed', 'Reschedule Requested'];

const getDayRange = (dateValue) => {
  const day = new Date(dateValue);
  day.setHours(0, 0, 0, 0);
  const nextDay = new Date(day);
  nextDay.setDate(nextDay.getDate() + 1);
  return { dayStart: day, dayEnd: nextDay };
};

const getDateCapacity = async (dateValue, doctorId) => {
  const { dayStart, dayEnd } = getDayRange(dateValue);

  if (doctorId) {
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) return null;

    const activeCount = await Appointment.countDocuments({
      doctorId,
      date: { $gte: dayStart, $lt: dayEnd },
      status: { $in: ACTIVE_APPOINTMENT_STATUSES },
    });

    const dailyPatientLimit = getDoctorLimitForDate(doctor, dateValue);
    const hasLimit = dailyPatientLimit !== null;
    const remainingSlots = hasLimit ? Math.max(0, dailyPatientLimit - activeCount) : null;

    return {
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
    activeCount,
    dailyPatientLimit: totalLimit,
    remainingSlots,
    hasLimit,
    isFullyBooked,
  };
};

const getAppointmentTimingLabel = (appointment) => {
  if (appointment?.session) return getSessionDisplayLabel(appointment.session);
  return appointment?.timeSlot || 'N/A';
};

// @desc    Create Walk-In Appointment
// @route   POST /api/admin/appointments/walk-in
// @access  Private/Admin
const createWalkInAppointment = asyncHandler(async (req, res) => {
  const { name, email, phone, date, session, reason, doctorId, notes } = req.body;

  if (!name || !date || !session || !reason) {
    res.status(400);
    throw new Error('Please completely fill out all required walk-in details (Name, Date, Session, Reason)');
  }

  if (!doctorId) {
    res.status(400);
    throw new Error('Assigning a specific doctor is compulsory for walk-in appointments.');
  }

  if (!isSessionAvailableOnDate(date, session)) {
    res.status(400);
    throw new Error('Selected session is unavailable on this date. Morning is available Mon-Sat and Evening is available Mon-Fri.');
  }

  const capacity = await getDateCapacity(date, doctorId || null);
  if (!capacity && doctorId) {
    res.status(404);
    throw new Error('Selected doctor not found');
  }

  if (capacity?.isFullyBooked) {
    res.status(409).json({
      code: 'DAILY_PATIENT_LIMIT_REACHED',
      message: 'Fully Booked for this date. Please select another day.',
      activeCount: capacity.activeCount,
      dailyPatientLimit: capacity.dailyPatientLimit,
    });
    return;
  }

  const appointment = await Appointment.create({
    walkInDetails: { name, email: email || '', phone: phone || '' },
    date: new Date(date),
    session,
    reason,
    notes: notes || '',
    doctorId: doctorId || null,
    status: 'Scheduled',
  });

  const timingLabel = getSessionDisplayLabel(session);

  // Attempt to send a confirmation email right away if email is provided
  if (email) {
    const { sendAppointmentConfirmationEmail } = require('../utils/emailService');
    sendAppointmentConfirmationEmail(email, {
      appointmentId: appointment._id.toString(),
      customerName: name,
      customerEmail: email,
      customerPhone: phone || '',
      date: new Date(date),
      timeSlot: timingLabel,
      type: reason,
      reason,
    });
  }

  res.status(201).json(appointment);
});

// @desc    Admin login
// @route   POST /api/admin/login
// @access  Public
const adminLogin = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400);
    throw new Error('Please provide email and password');
  }

  const user = await User.findOne({ email });

  if (!user) {
    res.status(401);
    throw new Error('Invalid credentials');
  }

  if (!['admin', 'staff'].includes(user.role)) {
    res.status(403);
    throw new Error('Access denied. Admin only.');
  }

  if (await user.comparePassword(password)) {
    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id),
    });
  } else {
    res.status(401);
    throw new Error('Invalid credentials');
  }
});

// @desc    Admin/staff login via Google OAuth token
// @route   POST /api/admin/google
// @access  Public
const adminGoogleLogin = asyncHandler(async (req, res) => {
  const { credential, accessToken } = req.body || {};

  if (!credential && !accessToken) {
    res.status(400);
    throw new Error('Google credential token or access token is required');
  }

  let payload;

  if (credential) {
    const { OAuth2Client } = require('google-auth-library');
    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    payload = ticket.getPayload();
  } else {
    const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      res.status(401);
      throw new Error('Invalid Google access token');
    }

    payload = await response.json();
  }

  const normalizedEmail = String(payload?.email || '').trim().toLowerCase();
  if (!normalizedEmail) {
    res.status(400);
    throw new Error('Google account email is required');
  }

  const user = await User.findOne({ email: normalizedEmail });
  const isVerifiedAdminOrStaff = Boolean(user && ['admin', 'staff'].includes(user.role));

  if (!isVerifiedAdminOrStaff) {
    res.status(403);
    throw new Error(ADMIN_GOOGLE_ACCESS_DENIED_MESSAGE);
  }

  if (user.isBlacklisted) {
    res.status(403);
    throw new Error('Your account has been suspended. Please contact support.');
  }

  const googleId = payload?.sub || payload?.id || null;
  const picture = payload?.picture || null;

  let shouldSaveUser = false;
  if (googleId && user.googleId !== googleId) {
    user.googleId = googleId;
    shouldSaveUser = true;
  }
  if (picture && user.picture !== picture) {
    user.picture = picture;
    shouldSaveUser = true;
  }

  if (shouldSaveUser) {
    await user.save();
  }

  res.json({
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    token: generateToken(user._id),
  });
});

// @desc    Get dashboard stats
// @route   GET /api/admin/stats
// @access  Private/Admin
const getDashboardStats = asyncHandler(async (req, res) => {
  const productCount = await Product.countDocuments();
  const reservationCount = await Reservation.countDocuments();
  const appointmentCount = await Appointment.countDocuments();
  const userCount = await User.countDocuments({ role: 'user' });

  const recentReservations = await Reservation.find()
    .populate('userId', 'name email')
    .populate('productId', 'name')
    .sort({ createdAt: -1 })
    .limit(5);

  const recentAppointments = await Appointment.find()
    .populate('userId', 'name email')
    .sort({ createdAt: -1 })
    .limit(5);

  res.json({
    stats: {
      products: productCount,
      reservations: reservationCount,
      appointments: appointmentCount,
      users: userCount,
    },
    recentReservations,
    recentAppointments,
  });
});

// @desc    Get all products (admin)
// @route   GET /api/admin/products
// @access  Private/Admin
const getProducts = asyncHandler(async (req, res) => {
  const products = await Product.find().sort({ createdAt: -1 });
  res.json(products);
});

// @desc    Create product
// @route   POST /api/admin/products
// @access  Private/Admin
const buildFallbackProductName = async ({ brandId, frameShape, category }) => {
  let brandName = '';

  if (brandId) {
    const brandDoc = await Brand.findById(brandId).select('name');
    brandName = brandDoc?.name || '';
  }

  const fallback = [brandName, frameShape, category]
    .filter(Boolean)
    .join(' ')
    .trim();

  return fallback || 'Eyewear';
};

const normalizeFrameColours = (value) => {
  let parsedValue = value;

  if (typeof parsedValue === 'string') {
    const trimmed = parsedValue.trim();

    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        parsedValue = JSON.parse(trimmed);
      } catch (error) {
        parsedValue = trimmed;
      }
    } else {
      parsedValue = trimmed;
    }
  }

  const asArray = Array.isArray(parsedValue) ? parsedValue : [parsedValue];
  const cleaned = asArray
    .map((item) => String(item || '').trim())
    .filter(Boolean);

  return cleaned.length > 0 ? cleaned : ['Black'];
};

const createProduct = asyncHandler(async (req, res) => {
  const {
    name,
    description,
    price,
    category,
    gender,
    images,
    inStock,
    isPowerSupported,
    isHighDemand,
    discountPercentage,
    brand,
    frameColour,
    weightGroup,
    material,
    frameStyle,
    condition,
    frameShape,
    frameType,
    countryOfOrigin,
  } = req.body;

  if (price === undefined || price === null || Number.isNaN(Number(price))) {
    res.status(400);
    throw new Error('Please provide a valid price');
  }

  const resolvedName = (name || '').trim() || await buildFallbackProductName({
    brandId: brand,
    frameShape,
    category: category || 'Eyeglasses',
  });

  const product = await Product.create({
    name: resolvedName,
    description: description || '',
    price: Number(price),
    category: category || 'Eyeglasses',
    gender: gender || 'Unisex',
    images: images || [],
    inStock: inStock !== undefined ? Boolean(inStock) : true,
    isPowerSupported: isPowerSupported !== undefined ? isPowerSupported : true,
    isHighDemand: Boolean(isHighDemand),
    discountPercentage: Number(discountPercentage) || 0,
    brand: brand || null,
    frameColour: normalizeFrameColours(frameColour),
    weightGroup: weightGroup || 'Average',
    material: material || 'Stainless Steel',
    frameStyle: frameStyle || 'Premium',
    condition: condition || 'New',
    frameShape: frameShape || undefined,
    frameType: frameType || 'Full Rim',
    countryOfOrigin: countryOfOrigin || 'India',
  });

  res.status(201).json(product);
});

// @desc    Update product
// @route   PUT /api/admin/products/:id
// @access  Private/Admin
const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  const {
    name,
    description,
    price,
    category,
    gender,
    images,
    inStock,
    isPowerSupported,
    isHighDemand,
    discountPercentage,
    brand,
    frameColour,
    weightGroup,
    material,
    frameStyle,
    condition,
    frameShape,
    frameType,
    countryOfOrigin,
  } = req.body;

  const updates = {};

  if (description !== undefined) updates.description = description;
  if (price !== undefined) updates.price = Number(price);
  if (category !== undefined) updates.category = category;
  if (gender !== undefined) updates.gender = gender;
  if (images !== undefined) updates.images = images;
  if (inStock !== undefined) updates.inStock = Boolean(inStock);
  if (req.body.stock !== undefined && inStock === undefined) {
    updates.inStock = Number(req.body.stock) > 0;
  }
  if (isPowerSupported !== undefined) updates.isPowerSupported = Boolean(isPowerSupported);
  if (isHighDemand !== undefined) updates.isHighDemand = Boolean(isHighDemand);
  if (discountPercentage !== undefined) updates.discountPercentage = Number(discountPercentage) || 0;
  if (brand !== undefined) updates.brand = brand || null;
  if (frameColour !== undefined) updates.frameColour = normalizeFrameColours(frameColour);
  if (weightGroup !== undefined) updates.weightGroup = weightGroup;
  if (material !== undefined) updates.material = material;
  if (frameStyle !== undefined) updates.frameStyle = frameStyle;
  if (condition !== undefined) updates.condition = condition;
  if (frameShape !== undefined) updates.frameShape = frameShape;
  if (frameType !== undefined) updates.frameType = frameType;
  if (countryOfOrigin !== undefined) updates.countryOfOrigin = countryOfOrigin;

  const nextCategory = updates.category || product.category;
  const nextFrameShape = updates.frameShape || product.frameShape;
  const nextBrandId = updates.brand !== undefined ? updates.brand : product.brand;

  updates.name = (name || '').trim() || await buildFallbackProductName({
    brandId: nextBrandId,
    frameShape: nextFrameShape,
    category: nextCategory,
  });

  const updatedProduct = await Product.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });

  res.json(updatedProduct);
});

// @desc    Delete product
// @route   DELETE /api/admin/products/:id
// @access  Private/Admin
const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  // Delete images from Cloudinary
  if (product.images && product.images.length > 0) {
    await Promise.all(product.images.map(url => deleteFromCloudinary(url)));
  }

  await Product.findByIdAndDelete(req.params.id);
  res.json({ message: 'Product deleted successfully' });
});

// @desc    Get all reservations
// @route   GET /api/admin/reservations
// @access  Private/Admin
const getReservations = asyncHandler(async (req, res) => {
  // Keep admin view consistent: expire overdue reservations on fetch.
  // (Scheduler in server.js handles emails + periodic DB updates.)
  const now = new Date();
  await Reservation.updateMany(
    {
      status: { $in: ['Pending', 'Ready for Pickup'] },
      $or: [
        { expiresAt: { $lt: now } },
        {
          expiresAt: { $exists: false },
          pickupDate: { $lt: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
        },
      ],
    },
    { $set: { status: 'Expired' } }
  );

  const reservations = await Reservation.find()
    .populate('userId', 'name email phoneNumber phoneCountryCode prescription')
    .populate('productId', 'name price images')
    .sort({ createdAt: -1 });

  res.json(reservations);
});

// @desc    Get all appointments
// @route   GET /api/admin/appointments
// @access  Private/Admin
const getAppointments = asyncHandler(async (req, res) => {
  const appointments = await Appointment.find()
    .populate('userId', 'name email phoneNumber')
    .populate('doctorId', 'name specialization')
    .sort({ date: 1 });

  res.json(appointments);
});

// @desc    Update reservation status
// @route   PUT /api/admin/reservations/:id
// @access  Private/Admin
const updateReservationStatus = asyncHandler(async (req, res) => {
  const reservation = await Reservation.findById(req.params.id).populate('userId', 'name email phoneNumber');

  if (!reservation) {
    res.status(404);
    throw new Error('Reservation not found');
  }

  const newStatus = req.body.status;
  const oldStatus = reservation.status;

  // If marking as Completed (collected), mark reserved items as out of stock
  if (newStatus === 'Completed' && oldStatus !== 'Completed') {
    // Handle cart-based reservations (multiple items)
    if (reservation.items && reservation.items.length > 0) {
      for (const item of reservation.items) {
        await Product.findByIdAndUpdate(item.productId, {
          $set: { inStock: false }
        });
      }
    }
    // Handle single product reservation (legacy)
    else if (reservation.productId) {
      await Product.findByIdAndUpdate(reservation.productId, {
        $set: { inStock: false }
      });
    }

    // Set collected timestamp
    reservation.collectedAt = new Date();
  }

  reservation.status = newStatus || reservation.status;
  const updated = await reservation.save();

  if (oldStatus !== 'Cancelled' && newStatus === 'Cancelled') {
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
      }).catch((err) => console.error('Admin reservation cancel user email error:', err));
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
        cancelledBy: 'Admin',
      }).catch((err) => console.error('Admin reservation cancel admin email error:', err));
    }
  }

  res.json(updated);
});

// @desc    Send ready-for-pickup email and mark reservation ready
// @route   PUT /api/admin/reservations/:id/ready-email
// @access  Private/Admin
const markReservationReadyByEmail = asyncHandler(async (req, res) => {
  const reservation = await Reservation.findById(req.params.id)
    .populate('userId', 'name email phoneNumber phoneCountryCode')
    .populate('productId', 'name price');

  if (!reservation) {
    res.status(404);
    throw new Error('Reservation not found');
  }

  if (['Completed', 'Cancelled', 'Expired'].includes(reservation.status)) {
    res.status(400);
    throw new Error('Only active reservations can be marked as Ready for Pickup');
  }

  const customer = reservation.userId;
  if (!customer?.email) {
    res.status(400);
    throw new Error('Customer email is missing');
  }

  const emailItems = reservation.items?.length > 0
    ? reservation.items
    : [{
        name: reservation.productId?.name || 'Reserved Item',
        price: reservation.totalAmount || reservation.productId?.price || 0,
      }];

  const totalAmount = reservation.totalAmount || emailItems.reduce((sum, item) => sum + (item.price || 0), 0);

  const emailSent = await sendOrderReadyForPickupEmail(customer.email, {
    orderId: reservation._id.toString(),
    customerName: customer.name || 'Customer',
    items: emailItems,
    totalAmount,
    pickupDate: reservation.pickupDate,
  });

  if (!emailSent) {
    res.status(502);
    throw new Error('Unable to send ready notification email. Status was not updated.');
  }

  reservation.status = 'Ready for Pickup';
  const updated = await reservation.save();

  res.json({
    message: 'Ready email sent and reservation marked as Ready for Pickup',
    reservation: updated,
  });
});

// @desc    Update appointment status
// @route   PUT /api/admin/appointments/:id
// @access  Private/Admin
const updateAppointmentStatus = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findById(req.params.id);

  if (!appointment) {
    res.status(404);
    throw new Error('Appointment not found');
  }

  const oldStatus = appointment.status;
  const newStatus = req.body.status || appointment.status;
  
  appointment.status = newStatus;
  const updated = await appointment.save();

  if (oldStatus !== newStatus) {
    const user = appointment.userId ? await User.findById(appointment.userId) : null;
    const walkIn = appointment.walkInDetails;
    
    const targetEmail = user?.email || walkIn?.email;
    const targetName = user?.name || walkIn?.name;

    if (targetEmail) {
      if (newStatus === 'Completed') {
        sendAppointmentCompletedEmail(targetEmail, {
          customerName: targetName,
          date: appointment.date,
          timeSlot: getAppointmentTimingLabel(appointment),
          reason: appointment.reason || 'Eye Checkup'
        });
      } else if (newStatus === 'Cancelled') {
        sendAppointmentCancelledEmail(targetEmail, {
          customerName: targetName,
          date: appointment.date,
          timeSlot: getAppointmentTimingLabel(appointment),
          reason: appointment.reason || 'Eye Checkup'
        });
      }
    }

    if (newStatus === 'Cancelled') {
      const admins = await User.find({ role: 'admin', receiveEmailNotifications: true }).select('email');
      const adminEmails = admins.map((admin) => admin.email).filter(Boolean);
      if (adminEmails.length > 0) {
        sendAppointmentCancelledAdminEmail(adminEmails, {
          customerName: targetName,
          customerEmail: user?.email || walkIn?.email,
          customerPhone: user?.phoneNumber || walkIn?.phone || 'N/A',
          date: appointment.date,
          timeSlot: getAppointmentTimingLabel(appointment),
          reason: appointment.reason || 'Eye Checkup',
          cancellationReason: req.body.cancellationReason || 'Cancelled from admin dashboard',
          cancelledBy: 'Admin',
        }).catch((err) => console.error('Admin appointment cancel admin email error:', err));
      }
    }
  }

  res.json(updated);
});

// @desc    Request appointment reschedule from user
// @route   POST /api/admin/appointments/:id/reschedule
// @access  Private/Admin
const requestReschedule = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findById(req.params.id);
  if (!appointment) {
    res.status(404);
    throw new Error('Appointment not found');
  }

  const user = await User.findById(appointment.userId);
  if (!user || !user.email) {
    res.status(404);
    throw new Error('User or user email not found');
  }

  // Update appointment status to 'Reschedule Requested' or just keep it Pending
  appointment.status = 'Reschedule Requested';
  await appointment.save();

  // Send the email
  const emailSent = await sendRescheduleRequestEmail(user.email, {
    customerName: user.name,
    date: appointment.date,
    timeSlot: getAppointmentTimingLabel(appointment)
  });

  if (emailSent) {
    res.json({ message: 'Reschedule request sent to user successfully.', appointment });
  } else {
    res.status(500);
    throw new Error('Failed to send reschedule request email.');
  }
});

// @desc    Get all customers
// @route   GET /api/admin/customers
// @access  Private/Admin
const getCustomers = asyncHandler(async (req, res) => {
  const customers = await User.find({ role: 'user' })
    .sort({ createdAt: -1 });

  // Get reservation and appointment counts for each customer
  const customersWithStats = await Promise.all(
    customers.map(async (customer) => {
      const reservationCount = await Reservation.countDocuments({ userId: customer._id });
      const appointmentCount = await Appointment.countDocuments({ userId: customer._id });
      const customerObj = customer.toObject();
      const isGoogleOAuthUser = Boolean(customerObj.googleId && (!customerObj.password || !customerObj.phoneNumber));
      delete customerObj.password;
      return {
        ...customerObj,
        isGoogleOAuthUser,
        reservationCount,
        appointmentCount,
      };
    })
  );

  res.json(customersWithStats);
});

// @desc    Get single customer details
// @route   GET /api/admin/customers/:id
// @access  Private/Admin
const getCustomerById = asyncHandler(async (req, res) => {
  const customer = await User.findById(req.params.id);

  if (!customer) {
    res.status(404);
    throw new Error('Customer not found');
  }

  const reservations = await Reservation.find({ userId: req.params.id })
    .populate('productId', 'name price images')
    .sort({ createdAt: -1 });

  const appointments = await Appointment.find({ userId: req.params.id })
    .sort({ createdAt: -1 });

  const customerObj = customer.toObject();
  const isGoogleOAuthUser = Boolean(customerObj.googleId && (!customerObj.password || !customerObj.phoneNumber));
  delete customerObj.password;

  res.json({
    customer: {
      ...customerObj,
      isGoogleOAuthUser,
    },
    reservations,
    appointments,
  });
});

// @desc    Toggle blacklist status of a customer
// @route   PUT /api/admin/customers/:id/blacklist
// @access  Private/Admin
const blacklistCustomer = asyncHandler(async (req, res) => {
  const customer = await User.findById(req.params.id);
  if (!customer) {
    res.status(404);
    throw new Error('Customer not found');
  }
  customer.isBlacklisted = !customer.isBlacklisted;
  await customer.save();
  res.json({ isBlacklisted: customer.isBlacklisted, message: customer.isBlacklisted ? 'Customer blacklisted' : 'Customer un-blacklisted' });
});

// @desc    Delete a customer (admin role only, staff cannot delete)
// @route   DELETE /api/admin/customers/:id
// @access  Private/Admin (role: admin only)
const deleteCustomer = asyncHandler(async (req, res) => {
  // Only admin role can delete
  if (req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Only admins can delete customers');
  }

  const customer = await User.findById(req.params.id);
  if (!customer) {
    res.status(404);
    throw new Error('Customer not found');
  }

  // Don't allow deleting admin/staff accounts through this endpoint
  if (customer.role !== 'user') {
    res.status(400);
    throw new Error('Cannot delete admin or staff accounts from here');
  }

  // Remove associated reservations and appointments
  await Reservation.deleteMany({ userId: customer._id });
  await Appointment.deleteMany({ userId: customer._id });
  await User.findByIdAndDelete(customer._id);

  res.json({ message: 'Customer and associated data deleted successfully' });
});

// @desc    Get all doctors
// @route   GET /api/admin/doctors
// @access  Private/Admin
const getDoctors = asyncHandler(async (req, res) => {
  await Doctor.updateMany(
    { phone: { $exists: true } },
    { $unset: { phone: '' } }
  );

  const doctors = await Doctor.find().select('-phone').sort({ createdAt: -1 });
  res.json(doctors);
});

// @desc    Send OTP for doctor email verification
// @route   POST /api/admin/doctors/email-otp
// @access  Private/Admin
const sendDoctorEmailOTP = asyncHandler(async (req, res) => {
  const email = (req.body?.email || '').trim().toLowerCase();

  if (!email) {
    res.status(400);
    throw new Error('Doctor email is required');
  }

  await OTP.deleteMany({ email });
  const otp = generateOTP();

  await OTP.create({
    email,
    otp,
    userData: { purpose: 'doctor-email-verify' },
  });

  await sendOTPEmail(email, otp);
  res.json({ message: `Verification OTP sent to ${email}` });
});

// @desc    Verify OTP for doctor email
// @route   POST /api/admin/doctors/email-otp/verify
// @access  Private/Admin
const verifyDoctorEmailOTP = asyncHandler(async (req, res) => {
  const email = (req.body?.email || '').trim().toLowerCase();
  const otp = (req.body?.otp || '').trim();

  if (!email || !otp) {
    res.status(400);
    throw new Error('Email and OTP are required');
  }

  const otpRecord = await OTP.findOne({ email });
  if (!otpRecord) {
    res.status(400);
    throw new Error('OTP expired or not found. Please resend.');
  }

  const isValid = await otpRecord.compareOTP(otp);
  if (!isValid) {
    res.status(400);
    throw new Error('Invalid OTP. Please try again.');
  }

  await OTP.deleteMany({ email });

  const emailVerificationToken = jwt.sign(
    { purpose: 'doctor-email-verify', email },
    process.env.JWT_SECRET,
    { expiresIn: '15m' },
  );

  res.json({ message: 'Doctor email verified successfully', emailVerificationToken });
});

// @desc    Create a doctor
// @route   POST /api/admin/doctors
// @access  Private/Admin
const createDoctor = asyncHandler(async (req, res) => {
  const {
    name,
    specialization,
    email,
    qualifications,
    workingDays,
    dailyPatientLimit,
  } = req.body;

  const normalizedName = String(name || '').trim();
  const normalizedSpecialization = String(specialization || '').trim();
  const normalizedQualifications = String(qualifications || '').trim();
  const parsedDailyLimit = Number(dailyPatientLimit);
  const hasValidDailyLimit = Number.isFinite(parsedDailyLimit) && parsedDailyLimit >= 1;
  const normalizedDailyLimit = hasValidDailyLimit ? parsedDailyLimit : null;

  if (!normalizedName || !normalizedSpecialization || !normalizedQualifications || !workingDays) {
    res.status(400);
    throw new Error('Full Name, Specialization, Qualifications, and at least one Working Day are required');
  }

  let parsedWorkingDays = workingDays;
  if (typeof parsedWorkingDays === 'string') {
    try {
      parsedWorkingDays = JSON.parse(parsedWorkingDays);
    } catch (_) {
      res.status(400);
      throw new Error('Invalid working days format');
    }
  }

  if (!Array.isArray(parsedWorkingDays) || parsedWorkingDays.length === 0) {
    res.status(400);
    throw new Error('At least one working day is required');
  }

  const normalizedEmail = String(email || '').trim().toLowerCase();

  const doctor = await Doctor.create({
    name: normalizedName,
    specialization: normalizedSpecialization,
    email: normalizedEmail || null,
    emailVerified: Boolean(normalizedEmail),
    emailVerifiedAt: normalizedEmail ? new Date() : null,
    qualifications: normalizedQualifications,
    dailyPatientLimit: normalizedDailyLimit,
    workingDays: parsedWorkingDays,
    photo: req.files?.photo?.[0] ? req.files.photo[0].path : null,
    bannerImage: req.files?.bannerImage?.[0] ? req.files.bannerImage[0].path : null,
  });

  res.status(201).json(doctor);
});

// @desc    Update a doctor
// @route   PUT /api/admin/doctors/:id
// @access  Private/Admin
const updateDoctor = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findById(req.params.id);

  if (!doctor) {
    res.status(404);
    throw new Error('Doctor not found');
  }

  const updateData = { ...req.body };

  const mergedName = String(updateData.name ?? doctor.name ?? '').trim();
  const mergedSpecialization = String(updateData.specialization ?? doctor.specialization ?? '').trim();
  const mergedQualifications = String(updateData.qualifications ?? doctor.qualifications ?? '').trim();
  const mergedDailyLimitRaw = updateData.dailyPatientLimit ?? doctor.dailyPatientLimit;
  const mergedDailyLimit = Number(mergedDailyLimitRaw);
  const hasValidMergedDailyLimit = Number.isFinite(mergedDailyLimit) && mergedDailyLimit >= 1;

  if (!mergedName || !mergedSpecialization || !mergedQualifications) {
    res.status(400);
    throw new Error('Full Name, Specialization, and Qualifications are required');
  }

  // Parse workingDays if it came as a JSON string (multipart/form-data)
  if (updateData.workingDays && typeof updateData.workingDays === 'string') {
    try { updateData.workingDays = JSON.parse(updateData.workingDays); } catch (_) { }
  }

  const mergedWorkingDays = updateData.workingDays ?? doctor.workingDays;
  if (!Array.isArray(mergedWorkingDays) || mergedWorkingDays.length === 0) {
    res.status(400);
    throw new Error('At least one working day is required');
  }

  if (updateData.dailyPatientLimit !== undefined) {
    const rawLimit = String(updateData.dailyPatientLimit ?? '').trim();
    const parsedLimit = Number(rawLimit);
    const isValidLimit = rawLimit !== '' && Number.isFinite(parsedLimit) && parsedLimit >= 1;
    const newLimit = isValidLimit ? parsedLimit : null;

    // Always update the base dailyPatientLimit field on the document
    doctor.dailyPatientLimit = newLimit;
    // Clear any override since the base limit is being explicitly changed
    doctor.dailyPatientLimitOverride = { date: null, limit: null };
    delete updateData.dailyPatientLimit;
    delete updateData.dailyPatientLimitOverride;
  }

  if (updateData.name !== undefined) {
    updateData.name = String(updateData.name || '').trim();
  }

  if (updateData.specialization !== undefined) {
    updateData.specialization = String(updateData.specialization || '').trim();
  }

  if (updateData.qualifications !== undefined) {
    updateData.qualifications = String(updateData.qualifications || '').trim();
  }

  delete updateData.phone;

  if (updateData.email !== undefined) {
    const requestedEmail = String(updateData.email || '').trim().toLowerCase();
    updateData.email = requestedEmail;
    updateData.emailVerified = Boolean(requestedEmail);
    updateData.emailVerifiedAt = requestedEmail ? new Date() : null;
  }

  delete updateData.emailVerificationToken;

  // Handle new photo upload — delete old from Cloudinary first
  if (req.files?.photo?.[0]) {
    await deleteFromCloudinary(doctor.photo);
    updateData.photo = req.files.photo[0].path;
  }

  // Handle new bannerImage upload
  if (req.files?.bannerImage?.[0]) {
    await deleteFromCloudinary(doctor.bannerImage);
    updateData.bannerImage = req.files.bannerImage[0].path;
  }

  const updated = await Doctor.findByIdAndUpdate(
    req.params.id,
    {
      ...updateData,
      ...(doctor.dailyPatientLimit !== undefined && {
        dailyPatientLimit: doctor.dailyPatientLimit,
        dailyPatientLimitOverride: doctor.dailyPatientLimitOverride,
      }),
      $unset: { phone: '' },
    },
    { new: true, runValidators: false }
  );

  res.json(updated);
});

// @desc    Delete a doctor
// @route   DELETE /api/admin/doctors/:id
// @access  Private/Admin
const deleteDoctor = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findById(req.params.id);

  if (!doctor) {
    res.status(404);
    throw new Error('Doctor not found');
  }

  await Doctor.findByIdAndDelete(req.params.id);
  res.json({ message: 'Doctor removed' });
});

// @desc    Assign doctor to appointment
// @route   PUT /api/admin/appointments/:id/assign
// @access  Private/Admin
const assignDoctor = asyncHandler(async (req, res) => {
  const { doctorId } = req.body;
  const appointment = await Appointment.findByIdAndUpdate(
    req.params.id,
    { doctorId: doctorId || null },
    { new: true }
  ).populate('userId', 'name email phoneNumber')
    .populate('doctorId', 'name specialization');

  if (!appointment) {
    res.status(404);
    throw new Error('Appointment not found');
  }

  res.json(appointment);
});

// @desc    Get store status (public)
// @route   GET /api/admin/store-status
// @access  Public
const getStoreStatus = asyncHandler(async (req, res) => {
  let status = await StoreStatus.findOne();
  if (!status) {
    status = await StoreStatus.create({ isOpen: true, adminOverride: false });
  }
  res.json({ isOpen: status.isOpen, adminOverride: status.adminOverride });
});

// @desc    Update store open/closed status
// @route   PUT /api/admin/store-status
// @access  Private/Admin
const updateStoreStatus = asyncHandler(async (req, res) => {
  const { isOpen, adminOverride } = req.body;
  const updateData = { isOpen };
  // If adminOverride is explicitly passed (false = reset to auto), respect it;
  // otherwise toggling always activates override
  updateData.adminOverride = adminOverride !== undefined ? adminOverride : true;
  const status = await StoreStatus.findOneAndUpdate(
    {},
    updateData,
    { new: true, upsert: true }
  );
  res.json({ isOpen: status.isOpen, adminOverride: status.adminOverride });
});

// @desc    Get store info / About Us (public)
// @route   GET /api/admin/store-info
// @access  Public
const getStoreInfo = asyncHandler(async (req, res) => {
  let info = await StoreInfo.findOne();
  if (!info) info = await StoreInfo.create({});  // creates with all defaults
  res.json(info);
});

// @desc    Update store info / About Us
// @route   PUT /api/admin/store-info
// @access  Private/Admin
const updateStoreInfo = asyncHandler(async (req, res) => {
  let info = await StoreInfo.findOne();
  if (!info) info = await StoreInfo.create({});

  const parseArrayField = (value) => {
    if (value === undefined) return undefined;
    if (Array.isArray(value)) return value.filter(Boolean);
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
      } catch (_) {
        return value ? [value] : [];
      }
    }
    return [];
  };

  const fields = ['ownerName', 'establishmentYear', 'ownerContact', 'ownerEmail', 'punchline', 'description', 'location'];
  fields.forEach(f => { if (req.body[f] !== undefined) info[f] = req.body[f]; });

  // Services can come as JSON string (multipart) or array (JSON)
  const parsedServices = parseArrayField(req.body.services);
  if (parsedServices !== undefined) info.services = parsedServices;

  // Handle uploaded images — delete old from Cloudinary before replacing
  if (req.files?.ownerImage?.[0]) {
    await deleteFromCloudinary(info.ownerImage);
    info.ownerImage = req.files.ownerImage[0].path;
  }
  if (req.files?.storeImage?.[0]) {
    await deleteFromCloudinary(info.storeImage);
    info.storeImage = req.files.storeImage[0].path;
  }

  const parsedGalleryImages = parseArrayField(req.body.galleryImages);
  let nextGalleryImages = Array.isArray(info.galleryImages)
    ? [...info.galleryImages]
    : [];

  // galleryImages in body represents the images admin chose to keep.
  if (parsedGalleryImages !== undefined) {
    nextGalleryImages = parsedGalleryImages;
  }

  // Append newly uploaded gallery images from Cloudinary.
  if (Array.isArray(req.files?.galleryImages) && req.files.galleryImages.length > 0) {
    nextGalleryImages = [
      ...nextGalleryImages,
      ...req.files.galleryImages.map((file) => file.path).filter(Boolean),
    ];
  }

  const uniqueGalleryImages = [...new Set(nextGalleryImages)].slice(0, 10);
  const removedGalleryImages = (info.galleryImages || []).filter(
    (url) => !uniqueGalleryImages.includes(url)
  );

  for (const removedUrl of removedGalleryImages) {
    await deleteFromCloudinary(removedUrl);
  }

  info.galleryImages = uniqueGalleryImages;

  await info.save();
  res.json(info);
});

/* ══════════════════════════════════════════════════════════════════════════
   FAQ Controllers
══════════════════════════════════════════════════════════════════════════ */
const FAQ = require('../models/FAQ');

const DEFAULT_FAQS = [
  {
    question: 'What is Prashant Opticals?',
    answer:
      'Prashant Opticals is a trusted eyewear and eye-care store established in 1997, located in Dibrugarh, Assam. We offer a wide range of prescription glasses, sunglasses, contact lenses, and professional eye examination services.',
    order: 1,
  },
  {
    question: 'Which brands are available at Prashant Opticals?',
    answer:
      'We stock a curated selection of premium and affordable brands including Ray-Ban, Titan, Lenskart, Vincent Chase, and many more. Our collection is regularly updated so you always have access to the latest styles.',
    order: 2,
  },
  {
    question: 'Do you offer any warranties on your products?',
    answer:
      'Yes. Most frames come with a manufacturer warranty of 6 to 12 months against defects. Prescription lenses carry a 3-month service warranty. Please bring your purchase receipt at the time of any warranty claim.',
    order: 3,
  },
  {
    question: 'How can I contact Prashant Opticals?',
    answer:
      'You can reach us by phone at +91 70024 97670, by email at Prashantopticals@gmail.com, or simply walk into our store near Srishti Hospital, Paltan Bazaar, Dibrugarh, Assam – 786005.',
    order: 4,
  },
  {
    question: 'What products does Prashant Opticals offer?',
    answer:
      'We offer prescription eyeglasses, sunglasses, contact lenses, protective eyewear, reading glasses, and children\'s eyewear. We also provide professional eye examinations and frame adjustments or repairs.',
    order: 5,
  },
  {
    question: 'Can I schedule an appointment online?',
    answer:
      'Absolutely! You can book an eye exam appointment directly through our website. Simply click "Book Appointment" in the navigation bar, choose a convenient date and session, and we\'ll confirm your booking.',
    order: 6,
  },
  {
    question: 'Can I order eyewear online?',
    answer:
      'Yes. You can browse our full collection on the website and reserve frames online for free — no upfront payment required. Just visit our store at your convenience to try them on and complete your purchase.',
    order: 7,
  },
];

// @desc  Get all active FAQs (public) — seeds defaults on first call
// @route GET /api/admin/faqs/public
const getFAQs = asyncHandler(async (req, res) => {
  let faqs = await FAQ.find({ isActive: true }).sort({ order: 1, createdAt: 1 });
  if (faqs.length === 0) {
    await FAQ.insertMany(DEFAULT_FAQS);
    faqs = await FAQ.find({ isActive: true }).sort({ order: 1 });
  }
  res.json(faqs);
});

// @desc  Get ALL FAQs including inactive (admin)
// @route GET /api/admin/faqs
const getAllFAQs = asyncHandler(async (req, res) => {
  const faqs = await FAQ.find().sort({ order: 1, createdAt: 1 });
  res.json(faqs);
});

// @desc  Create FAQ
// @route POST /api/admin/faqs
const createFAQ = asyncHandler(async (req, res) => {
  const { question, answer, order, isActive } = req.body;
  if (!question || !answer) { res.status(400); throw new Error('Question and answer are required'); }
  const faq = await FAQ.create({ question, answer, order: order || 0, isActive: isActive !== false });
  res.status(201).json(faq);
});

// @desc  Update FAQ
// @route PUT /api/admin/faqs/:id
const updateFAQ = asyncHandler(async (req, res) => {
  const faq = await FAQ.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!faq) { res.status(404); throw new Error('FAQ not found'); }
  res.json(faq);
});

// @desc  Delete FAQ
// @route DELETE /api/admin/faqs/:id
const deleteFAQ = asyncHandler(async (req, res) => {
  const faq = await FAQ.findByIdAndDelete(req.params.id);
  if (!faq) { res.status(404); throw new Error('FAQ not found'); }
  res.json({ message: 'FAQ deleted' });
});

// ────────────────────────────────────────────────────────────────────────────
// Staff Management
// ────────────────────────────────────────────────────────────────────────────

// @desc    Get all staff (admin users)
// @route   GET /api/admin/staff
// @access  Private/Admin
const getStaffMembers = asyncHandler(async (req, res) => {
  const staff = await User.find({ role: { $in: ['admin', 'staff'] } })
    .select('-password')
    .sort({ createdAt: -1 });
  res.json(staff);
});

// @desc    Send OTP to new staff member's email
// @route   POST /api/admin/staff
// @access  Private/Admin
const addStaffMember = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    res.status(400);
    throw new Error('Name, email, and password are required');
  }

  if (password.length < 6) {
    res.status(400);
    throw new Error('Password must be at least 6 characters');
  }

  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) {
    res.status(400);
    throw new Error('A user with this email already exists');
  }

  // Remove any previous OTP for this email
  await OTP.deleteMany({ email: email.toLowerCase() });

  // Generate and save OTP with staff data
  const otp = generateOTP();
  await OTP.create({
    email: email.toLowerCase(),
    otp,
    userData: { name, password },
  });

  // Send OTP email
  await sendOTPEmail(email, otp);

  res.json({ message: 'Verification OTP sent to ' + email });
});

// @desc    Verify OTP and create staff member
// @route   POST /api/admin/staff/verify
// @access  Private/Admin
const verifyStaffOTP = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    res.status(400);
    throw new Error('Email and OTP are required');
  }

  const otpRecord = await OTP.findOne({ email: email.toLowerCase() });
  if (!otpRecord) {
    res.status(400);
    throw new Error('OTP expired or not found. Please resend.');
  }

  const isValid = await otpRecord.compareOTP(otp);
  if (!isValid) {
    res.status(400);
    throw new Error('Invalid OTP. Please try again.');
  }

  // OTP valid — create the staff user
  // Pass plain password; the User model's pre-save hook will hash it
  const staff = await User.create({
    name: otpRecord.userData.name,
    email: email.toLowerCase(),
    password: otpRecord.userData.password,
    role: 'staff',
  });

  // Clean up OTP
  await OTP.deleteMany({ email: email.toLowerCase() });

  res.status(201).json({
    _id: staff._id,
    name: staff.name,
    email: staff.email,
    role: staff.role,
    createdAt: staff.createdAt,
  });
});

// @desc    Remove a staff member
// @route   DELETE /api/admin/staff/:id
// @access  Private/Admin
const removeStaffMember = asyncHandler(async (req, res) => {
  if (req.user._id.toString() === req.params.id) {
    res.status(400);
    throw new Error('You cannot remove yourself');
  }

  // Only admin role can remove others
  if (req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Only admins can remove staff/admin members');
  }

  const staff = await User.findById(req.params.id);
  if (!staff || !['admin', 'staff'].includes(staff.role)) {
    res.status(404);
    throw new Error('Staff member not found');
  }

  if (staff.role === 'admin') {
    res.status(403);
    throw new Error('Admins cannot remove another admin account');
  }

  await User.findByIdAndDelete(req.params.id);
  res.json({ message: 'Staff member removed' });
});

// @desc    Update a staff member's role (promote/demote)
// @route   PUT /api/admin/staff/:id/role
// @access  Private/Admin (admin only)
const updateStaffRole = asyncHandler(async (req, res) => {
  const { role } = req.body;

  if (req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Only admins can change roles');
  }

  if (req.user._id.toString() === req.params.id) {
    res.status(400);
    throw new Error('You cannot change your own role');
  }

  if (!['admin', 'staff'].includes(role)) {
    res.status(400);
    throw new Error('Invalid role. Must be admin or staff');
  }

  const user = await User.findById(req.params.id);
  if (!user || !['admin', 'staff'].includes(user.role)) {
    res.status(404);
    throw new Error('Staff member not found');
  }

  if (user.role === 'admin') {
    res.status(403);
    throw new Error('Admin accounts cannot be demoted or edited by another admin');
  }

  user.role = role;
  await user.save();

  res.json({ _id: user._id, name: user.name, email: user.email, role: user.role, message: `Role updated to ${role}` });
});

// @desc    Change own password
// @route   PUT /api/admin/change-password
// @access  Private/Admin
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    res.status(400);
    throw new Error('Current and new passwords are required');
  }

  if (newPassword.length < 6) {
    res.status(400);
    throw new Error('New password must be at least 6 characters');
  }

  const user = await User.findById(req.user._id);
  const isMatch = await bcrypt.compare(currentPassword, user.password);

  if (!isMatch) {
    res.status(401);
    throw new Error('Current password is incorrect');
  }

  const salt = await bcrypt.genSalt(10);
  user.password = await bcrypt.hash(newPassword, salt);
  await User.updateOne({ _id: user._id }, { password: user.password });

  res.json({ message: 'Password changed successfully' });
});

// @desc    Reset a staff member's password
// @route   PUT /api/admin/staff/:id/password
// @access  Private/Admin
const resetStaffPassword = asyncHandler(async (req, res) => {
  const { newPassword } = req.body;

  if (!newPassword || newPassword.length < 6) {
    res.status(400);
    throw new Error('New password must be at least 6 characters');
  }

  const target = await User.findById(req.params.id);
  if (!target || !['admin', 'staff'].includes(target.role)) {
    res.status(404);
    throw new Error('Staff member not found');
  }

  // Only admin role can reset other people's passwords
  if (req.user.role === 'staff') {
    res.status(403);
    throw new Error('Only admins can reset other accounts\' passwords');
  }

  if (target.role !== 'staff') {
    res.status(403);
    throw new Error('Admin accounts cannot have their password reset by another admin');
  }

  const salt = await bcrypt.genSalt(10);
  const hashed = await bcrypt.hash(newPassword, salt);
  await User.updateOne({ _id: target._id }, { password: hashed });

  res.json({ message: 'Password updated for ' + target.name });
});

// ────────────────────────────────────────────────────────────────────────────
// Forgot Password (public, OTP-based)
// ────────────────────────────────────────────────────────────────────────────

// @desc    Send OTP for forgot password
// @route   POST /api/admin/forgot-password
// @access  Public
const forgotPasswordSendOTP = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    res.status(400);
    throw new Error('Email is required');
  }

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user || !['admin', 'staff'].includes(user.role)) {
    res.status(404);
    throw new Error('No admin/staff account found with this email');
  }

  await OTP.deleteMany({ email: email.toLowerCase() });

  const otp = generateOTP();
  await OTP.create({ email: email.toLowerCase(), otp });
  await sendOTPEmail(email, otp);

  res.json({ message: 'OTP sent to ' + email });
});

// @desc    Verify OTP and reset password
// @route   POST /api/admin/forgot-password/verify
// @access  Public
const forgotPasswordReset = asyncHandler(async (req, res) => {
  const { email, otp, newPassword } = req.body;

  if (!email || !otp || !newPassword) {
    res.status(400);
    throw new Error('Email, OTP, and new password are required');
  }

  if (newPassword.length < 6) {
    res.status(400);
    throw new Error('Password must be at least 6 characters');
  }

  const otpRecord = await OTP.findOne({ email: email.toLowerCase() });
  if (!otpRecord) {
    res.status(400);
    throw new Error('OTP expired or not found. Please resend.');
  }

  const isValid = await otpRecord.compareOTP(otp);
  if (!isValid) {
    res.status(400);
    throw new Error('Invalid OTP');
  }

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  const salt = await bcrypt.genSalt(10);
  const hashed = await bcrypt.hash(newPassword, salt);
  await User.updateOne({ _id: user._id }, { password: hashed });

  await OTP.deleteMany({ email: email.toLowerCase() });

  res.json({ message: 'Password reset successfully. You can now log in.' });
});

// @desc    Check email transport health
// @route   GET /api/admin/email/health
// @access  Private/Admin
const getEmailHealth = asyncHandler(async (req, res) => {
  const health = await verifyEmailTransport();
  res.status(health.ok ? 200 : 503).json(health);
});

// @desc    Send a test email to verify delivery
// @route   POST /api/admin/email/test
// @access  Private/Admin
const sendTestEmail = asyncHandler(async (req, res) => {
  const targetEmail = (req.body?.email || req.user?.email || '').trim();

  if (!targetEmail) {
    res.status(400);
    throw new Error('Please provide a target email address');
  }

  const transportHealth = await verifyEmailTransport();
  if (!transportHealth.ok) {
    res.status(503);
    throw new Error('Email transport is not healthy. Check RESEND_API_KEY in Render.');
  }

  const otp = generateOTP();
  await sendOTPEmail(targetEmail, otp);

  res.json({
    message: `Test email sent to ${targetEmail}`,
    config: getEmailConfigSummary(),
  });
});

// @desc    Update own profile name
// @route   PUT /api/admin/profile/name
// @access  Private/Admin
const updateOwnProfileName = asyncHandler(async (req, res) => {
  const name = (req.body?.name || '').trim();

  if (!name || name.length < 2) {
    res.status(400);
    throw new Error('Please enter a valid name');
  }

  const user = await User.findById(req.user._id);
  if (!user || !['admin', 'staff'].includes(user.role)) {
    res.status(404);
    throw new Error('Admin account not found');
  }

  user.name = name;
  await user.save();

  res.json({
    message: 'Profile updated successfully',
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
  });
});

// @desc    Update own email notification preference
// @route   PUT /api/admin/profile/notifications
// @access  Private/Admin
const updateNotificationPreference = asyncHandler(async (req, res) => {
  const { receiveEmailNotifications } = req.body;

  if (typeof receiveEmailNotifications !== 'boolean') {
    res.status(400);
    throw new Error('receiveEmailNotifications must be a boolean value');
  }

  const user = await User.findById(req.user._id);
  if (!user || !['admin', 'staff'].includes(user.role)) {
    res.status(404);
    throw new Error('Admin account not found');
  }

  user.receiveEmailNotifications = receiveEmailNotifications;
  await user.save();

  res.json({
    message: `Email notifications ${receiveEmailNotifications ? 'enabled' : 'disabled'} successfully`,
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    receiveEmailNotifications: user.receiveEmailNotifications,
  });
});

// @desc    Send OTP for leaving admin/staff role
// @route   POST /api/admin/leave-role/request-otp
// @access  Private/Admin
const requestLeaveRoleOTP = asyncHandler(async (req, res) => {
  const account = await User.findById(req.user._id).select('email role');
  if (!account || !['admin', 'staff'].includes(account.role)) {
    res.status(400);
    throw new Error('Only admin or staff members can leave role');
  }

  await OTP.deleteMany({
    email: account.email.toLowerCase(),
    'userData.purpose': 'leave-role',
  });

  const otp = generateOTP();
  await OTP.create({
    email: account.email.toLowerCase(),
    otp,
    userData: {
      purpose: 'leave-role',
      actorId: String(account._id),
      role: account.role,
    },
  });

  await sendOTPEmail(account.email, otp);
  res.json({ message: 'OTP sent to your email for leave role verification' });
});

// @desc    Verify OTP and leave admin/staff role
// @route   POST /api/admin/leave-role/verify
// @access  Private/Admin
const verifyLeaveRoleOTP = asyncHandler(async (req, res) => {
  const otp = (req.body?.otp || '').trim();

  if (!otp || otp.length !== 6) {
    res.status(400);
    throw new Error('Valid 6-digit OTP is required');
  }

  const account = await User.findById(req.user._id);
  if (!account || !['admin', 'staff'].includes(account.role)) {
    res.status(400);
    throw new Error('This account is no longer an admin/staff member');
  }

  const otpRecord = await OTP.findOne({
    email: account.email.toLowerCase(),
    'userData.purpose': 'leave-role',
  });

  if (!otpRecord) {
    res.status(400);
    throw new Error('OTP expired or not found. Please request a new OTP');
  }

  const isValid = await otpRecord.compareOTP(otp);
  if (!isValid) {
    res.status(400);
    throw new Error('Invalid OTP. Please try again');
  }

  account.role = 'user';
  await account.save();

  await OTP.deleteMany({
    email: account.email.toLowerCase(),
    'userData.purpose': 'leave-role',
  });

  res.json({
    message: 'You have successfully left your role and are no longer a member of the admin system.',
  });
});

module.exports = {
  adminLogin,
  adminGoogleLogin,
  getDashboardStats,
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  getReservations,
  getAppointments,
  updateReservationStatus,
  markReservationReadyByEmail,
  updateAppointmentStatus,
  getCustomers,
  getCustomerById,
  blacklistCustomer,
  deleteCustomer,
  getDoctors,
  sendDoctorEmailOTP,
  verifyDoctorEmailOTP,
  createDoctor,
  updateDoctor,
  deleteDoctor,
  assignDoctor,
  getStoreStatus,
  updateStoreStatus,
  getStoreInfo,
  updateStoreInfo,
  getFAQs,
  getAllFAQs,
  createFAQ,
  updateFAQ,
  deleteFAQ,
  getStaffMembers,
  addStaffMember,
  verifyStaffOTP,
  removeStaffMember,
  updateStaffRole,
  resetStaffPassword,
  changePassword,
  forgotPasswordSendOTP,
  forgotPasswordReset,
  getEmailHealth,
  sendTestEmail,
  updateOwnProfileName,
  updateNotificationPreference,
  requestLeaveRoleOTP,
  verifyLeaveRoleOTP,
  requestReschedule,
  createWalkInAppointment,
};
