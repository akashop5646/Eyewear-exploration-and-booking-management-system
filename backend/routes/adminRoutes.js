const express = require('express');
const router = express.Router();
const { adminProtect } = require('../middleware/adminMiddleware');
const upload = require('../middleware/uploadMiddleware');
const { uploadDoctorPhoto } = require('../middleware/uploadMiddleware');
const { uploadStoreImages } = require('../middleware/uploadMiddleware');
const {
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
  updateOwnProfileName,
  updateNotificationPreference,
  requestLeaveRoleOTP,
  verifyLeaveRoleOTP,
  getEmailHealth,
  sendTestEmail,
  requestReschedule,
  createWalkInAppointment,
} = require('../controllers/adminController');
const { getBrands, createBrand, updateBrand, deleteBrand } = require('../controllers/brandController');
const { collectReservation } = require('../controllers/reservationController');

// Public routes
router.post('/login', adminLogin);
router.post('/google', adminGoogleLogin);
router.post('/forgot-password', forgotPasswordSendOTP);
router.post('/forgot-password/verify', forgotPasswordReset);
router.get('/store-status', getStoreStatus);
router.get('/doctors/public', getDoctors);   // public — for home page
router.get('/store-info', getStoreInfo);      // public — About Us section
router.get('/faqs/public', getFAQs);           // public — FAQ section
router.get('/stats/public', async (req, res) => {
  // Lightweight public stats for the home page countup — no auth needed
  const User = require('../models/User');
  const Reservation = require('../models/Reservation');
  const Appointment = require('../models/Appointment');
  const [users, reservations, appointments] = await Promise.all([
    User.countDocuments({ role: 'user' }),
    Reservation.countDocuments(),
    Appointment.countDocuments(),
  ]);
  res.json({ users, reservations, appointments });
});

// Protected routes
router.get('/stats', adminProtect, getDashboardStats);
router.get('/products', adminProtect, getProducts);
router.post('/products', adminProtect, createProduct);
router.put('/products/:id', adminProtect, updateProduct);
router.delete('/products/:id', adminProtect, deleteProduct);
router.get('/reservations', adminProtect, getReservations);
router.put('/reservations/:id', adminProtect, updateReservationStatus);
router.put('/reservations/:id/ready-email', adminProtect, markReservationReadyByEmail);
router.put('/reservations/:id/collect', adminProtect, collectReservation);
// Manual trigger: admin can force-run the overdue cancellation check immediately
router.post('/reservations/cancel-overdue', adminProtect, async (req, res) => {
  const Reservation = require('../models/Reservation');
  const { sendOrderCancelledEmail } = require('../utils/emailService');
  const now = new Date();
  const overdue = await Reservation.find({
    status: { $in: ['Pending', 'Ready for Pickup'] },
    $or: [
      { expiresAt: { $lt: now } },
      { expiresAt: { $exists: false }, pickupDate: { $lt: new Date(now.getTime() - 24 * 60 * 60 * 1000) } },
    ],
  }).populate('userId', 'name email');
  let cancelled = 0;
  for (const reservation of overdue) {
    reservation.status = 'Expired';
    await reservation.save();
    const user = reservation.userId;
    if (user && user.email) {
      const emailItems = reservation.items?.length > 0
        ? reservation.items
        : [{ name: 'Reserved Item', price: reservation.totalAmount || 0 }];
      sendOrderCancelledEmail(user.email, {
        orderId: reservation._id.toString(),
        customerName: user.name,
        items: emailItems,
        totalAmount: reservation.totalAmount || emailItems.reduce((s, i) => s + i.price, 0),
        pickupDate: reservation.pickupDate,
      }).catch(() => {});
    }
    cancelled++;
  }
  res.json({ message: `Expired ${cancelled} overdue reservation(s)`, expired: cancelled });
});
router.get('/appointments', adminProtect, getAppointments);
router.post('/appointments/walk-in', adminProtect, createWalkInAppointment);
router.put('/appointments/:id', adminProtect, updateAppointmentStatus);
router.put('/appointments/:id/assign', adminProtect, assignDoctor);
router.post('/appointments/:id/reschedule', adminProtect, requestReschedule);

// Customer routes
router.get('/customers', adminProtect, getCustomers);
router.get('/customers/:id', adminProtect, getCustomerById);
router.put('/customers/:id/blacklist', adminProtect, blacklistCustomer);
router.delete('/customers/:id', adminProtect, deleteCustomer);

// Brand routes
router.get('/brands', adminProtect, getBrands);
router.post('/brands', adminProtect, createBrand);
router.put('/brands/:id', adminProtect, updateBrand);
router.delete('/brands/:id', adminProtect, deleteBrand);

// Doctor routes
router.get('/doctors', adminProtect, getDoctors);
router.post('/doctors/email-otp', adminProtect, sendDoctorEmailOTP);
router.post('/doctors/email-otp/verify', adminProtect, verifyDoctorEmailOTP);
router.post('/doctors', adminProtect, uploadDoctorPhoto.fields([{ name: 'photo', maxCount: 1 }, { name: 'bannerImage', maxCount: 1 }]), createDoctor);
router.put('/doctors/:id', adminProtect, uploadDoctorPhoto.fields([{ name: 'photo', maxCount: 1 }, { name: 'bannerImage', maxCount: 1 }]), updateDoctor);
router.delete('/doctors/:id', adminProtect, deleteDoctor);

// Store info
router.put('/store-status', adminProtect, updateStoreStatus);
router.put(
  '/store-info',
  adminProtect,
  uploadStoreImages.fields([
    { name: 'ownerImage', maxCount: 1 },
    { name: 'storeImage', maxCount: 1 },
    { name: 'galleryImages', maxCount: 10 },
  ]),
  updateStoreInfo
);

// FAQ routes
router.get('/faqs', adminProtect, getAllFAQs);
router.post('/faqs', adminProtect, createFAQ);
router.put('/faqs/:id', adminProtect, updateFAQ);
router.delete('/faqs/:id', adminProtect, deleteFAQ);

// Staff management routes
router.get('/staff', adminProtect, getStaffMembers);
router.post('/staff', adminProtect, addStaffMember);
router.post('/staff/verify', adminProtect, verifyStaffOTP);
router.delete('/staff/:id', adminProtect, removeStaffMember);
router.put('/staff/:id/role', adminProtect, updateStaffRole);
router.put('/staff/:id/password', adminProtect, resetStaffPassword);

// Change password
router.put('/change-password', adminProtect, changePassword);
router.put('/profile/name', adminProtect, updateOwnProfileName);
router.put('/profile/notifications', adminProtect, updateNotificationPreference);
router.post('/leave-role/request-otp', adminProtect, requestLeaveRoleOTP);
router.post('/leave-role/verify', adminProtect, verifyLeaveRoleOTP);

// Email diagnostics
router.get('/email/health', adminProtect, getEmailHealth);
router.post('/email/test', adminProtect, sendTestEmail);

module.exports = router;
