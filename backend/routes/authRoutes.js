const express = require('express');
const router = express.Router();
const { register, login, updateProfile, completeProfile, sendOTP, verifyOTP, googleAuth, forgotPasswordSendOTP, forgotPasswordReset } = require('../controllers/authController');
const { userProtect } = require('../middleware/userMiddleware');

router.post('/register', register);
router.post('/login', login);
router.put('/profile', updateProfile);
router.put('/complete-profile', userProtect, completeProfile);
router.post('/send-otp', sendOTP);
router.post('/verify-otp', verifyOTP);
router.post('/google', googleAuth);
router.post('/forgot-password', forgotPasswordSendOTP);
router.post('/forgot-password/verify', forgotPasswordReset);
module.exports = router;

