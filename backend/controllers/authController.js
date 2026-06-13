const asyncHandler = require('express-async-handler');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const OTP = require('../models/OTP');
const { generateOTP, sendOTPEmail } = require('../utils/emailService');

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '30d',
  });
};

const isStrongPassword = (value) => {
  if (typeof value !== 'string') return false;
  if (value.length < 8) return false;
  const hasUpper = /[A-Z]/.test(value);
  const hasLower = /[a-z]/.test(value);
  const hasDigit = /\d/.test(value);
  const hasSpecial = /[^A-Za-z0-9]/.test(value);
  return hasUpper && hasLower && hasDigit && hasSpecial;
};

// @desc    Send OTP for registration
// @route   POST /api/auth/send-otp
// @access  Public
const sendOTP = asyncHandler(async (req, res) => {
  const { name, email, password, phoneNumber } = req.body;

  if (!name || !email || !password || !phoneNumber) {
    res.status(400);
    throw new Error('Please provide all fields');
  }

  // Check if user already exists
  const userExists = await User.findOne({ email });
  if (userExists) {
    res.status(400);
    throw new Error('User already exists');
  }

  // Delete any existing OTP for this email
  await OTP.deleteMany({ email });

  // Generate OTP
  const otp = generateOTP();

  // Store OTP with user data (plain password - will be hashed when User is created)
  await OTP.create({
    email,
    otp,
    userData: {
      name,
      password, // Store plain password - User model will hash it
      phoneNumber,
    },
  });

  // Send OTP email
  await sendOTPEmail(email, otp);

  res.status(200).json({
    message: 'OTP sent to your email',
    email,
  });
});

// @desc    Verify OTP and complete registration
// @route   POST /api/auth/verify-otp
// @access  Public
const verifyOTP = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    res.status(400);
    throw new Error('Please provide email and OTP');
  }

  // Find OTP record
  const otpRecord = await OTP.findOne({ email });

  if (!otpRecord) {
    res.status(400);
    throw new Error('OTP expired or invalid. Please request a new one.');
  }

  // Verify OTP
  const isValid = await otpRecord.compareOTP(otp);

  if (!isValid) {
    res.status(400);
    throw new Error('Invalid OTP. Please try again.');
  }

  // Create user with stored data - User model will hash the password
  const user = await User.create({
    name: otpRecord.userData.name,
    email: email,
    password: otpRecord.userData.password, // Plain password - will be hashed by pre-save hook
    phoneNumber: otpRecord.userData.phoneNumber,
  });

  // Delete OTP record
  await OTP.deleteOne({ email });

  res.status(201).json({
    _id: user._id,
    name: user.name,
    email: user.email,
    phoneNumber: user.phoneNumber,
    phoneCountryCode: user.phoneCountryCode,
    address: user.address,
    frameSize: user.frameSize,
    eyePower: user.eyePower,
      prescription: user.prescription,
    createdAt: user.createdAt,
    token: generateToken(user._id),
  });
});

// @desc    Register new user (kept for compatibility but now deprecated)
// @route   POST /api/auth/register
// @access  Public
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    res.status(400);
    throw new Error('Please provide all fields');
  }

  // Check if user exists
  const userExists = await User.findOne({ email });

  if (userExists) {
    res.status(400);
    throw new Error('User already exists');
  }

  // Create user
  const user = await User.create({
    name,
    email,
    password,
  });

  if (user) {
    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      phoneNumber: user.phoneNumber,
      phoneCountryCode: user.phoneCountryCode,
      address: user.address,
      frameSize: user.frameSize,
      eyePower: user.eyePower,
        prescription: user.prescription,
        token: generateToken(user._id),
    });
  } else {
    res.status(400);
    throw new Error('Invalid user data');
  }
});

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400);
    throw new Error('Please provide email and password');
  }

  // Check for user email
  const user = await User.findOne({ email });

  if (user && (await user.comparePassword(password))) {
    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      phoneNumber: user.phoneNumber,
      phoneCountryCode: user.phoneCountryCode,
      address: user.address,
      frameSize: user.frameSize,
      eyePower: user.eyePower,
      prescription: user.prescription,
      createdAt: user.createdAt,
      token: generateToken(user._id),
    });
  } else {
    res.status(401);
    throw new Error('Invalid credentials');
  }
});

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = asyncHandler(async (req, res) => {
  const { userId, name, phoneNumber, phoneCountryCode, address, frameSize, eyePower, prescription } = req.body;

  const user = await User.findById(userId);

  if (user) {
    user.name = name || user.name;
    user.phoneNumber = phoneNumber !== undefined ? phoneNumber : user.phoneNumber;
    user.phoneCountryCode = phoneCountryCode || user.phoneCountryCode;
    user.address = address || user.address;
    user.frameSize = frameSize || user.frameSize;
    user.eyePower = eyePower || user.eyePower;
    if (prescription !== undefined) {
      user.prescription = prescription;
    }

    const updatedUser = await user.save();

    res.json({
      _id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      phoneNumber: updatedUser.phoneNumber,
      phoneCountryCode: updatedUser.phoneCountryCode,
      address: updatedUser.address,
      frameSize: updatedUser.frameSize,
      eyePower: updatedUser.eyePower,
      prescription: updatedUser.prescription,
      createdAt: updatedUser.createdAt,
    });
  } else {
    res.status(404);
    throw new Error('User not found');
  }
});

// @desc    Google OAuth — sign in or sign up via Google
// @route   POST /api/auth/google
// @access  Public
const googleAuth = asyncHandler(async (req, res) => {
  const { credential, accessToken } = req.body;

  if (!credential && !accessToken) {
    res.status(400);
    throw new Error('Google credential token or access token is required');
  }

  let payload;

  if (credential) {
    const { OAuth2Client } = require('google-auth-library');
    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

    // Verify ID token with Google
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    payload = ticket.getPayload();
  } else {
    // Verify OAuth access token with Google UserInfo endpoint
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

  const { sub: googleId, email, name, picture } = payload;

  // Find existing user by email
  let user = await User.findOne({ email });

  if (user) {
    // Update googleId + picture if not already set (linking accounts)
    if (!user.googleId) {
      user.googleId = googleId;
      user.picture = picture;
      await user.save();
    }
  } else {
    // New user — create account without a password
    user = await User.create({
      name,
      email,
      googleId,
      picture,
      isBlacklisted: false,
    });
  }

  if (user.isBlacklisted) {
    res.status(403);
    throw new Error('Your account has been suspended. Please contact support.');
  }

  res.status(200).json({
    _id: user._id,
    name: user.name,
    email: user.email,
    picture: user.picture,
    phoneNumber: user.phoneNumber,
    phoneCountryCode: user.phoneCountryCode,
    address: user.address,
    frameSize: user.frameSize,
    eyePower: user.eyePower,
      prescription: user.prescription,
    createdAt: user.createdAt,
    token: generateToken(user._id),
  });
});

// @desc    Complete Google OAuth profile with phone details
// @route   PUT /api/auth/complete-profile
// @access  Private
const completeProfile = asyncHandler(async (req, res) => {
  const { phoneNumber, phoneCountryCode } = req.body;

  const normalizedPhone = String(phoneNumber || '').replace(/\D/g, '');
  const normalizedCountryCode = String(phoneCountryCode || '').trim();

  if (!normalizedPhone || !normalizedCountryCode) {
    res.status(400);
    throw new Error('Phone number and country code are required');
  }

  if (!/^\d{10}$/.test(normalizedPhone)) {
    res.status(400);
    throw new Error('Phone number must be exactly 10 digits');
  }

  if (!/^\+\d{1,4}$/.test(normalizedCountryCode)) {
    res.status(400);
    throw new Error('Country code must be in +NN format');
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  user.phoneNumber = normalizedPhone;
  user.phoneCountryCode = normalizedCountryCode;

  const updatedUser = await user.save();

  res.json({
    message: 'Profile completed successfully',
    user: {
      _id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      picture: updatedUser.picture,
      phoneNumber: updatedUser.phoneNumber,
      phoneCountryCode: updatedUser.phoneCountryCode,
      address: updatedUser.address,
      frameSize: updatedUser.frameSize,
      eyePower: updatedUser.eyePower,
      prescription: updatedUser.prescription,
      createdAt: updatedUser.createdAt,
    },
  });
});

// @desc    Send OTP for forgot password (user)
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPasswordSendOTP = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    res.status(400);
    throw new Error('Email is required');
  }

  const user = await User.findOne({ email });
  if (!user || user.role !== 'user') {
    res.status(404);
    throw new Error('No user account found with this email');
  }

  await OTP.deleteMany({ email });

  const otp = generateOTP();
  await OTP.create({ email, otp });
  await sendOTPEmail(email, otp);

  res.json({ message: 'OTP sent to ' + email });
});

// @desc    Verify OTP and reset password (user)
// @route   POST /api/auth/forgot-password/verify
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

  const otpRecord = await OTP.findOne({ email });
  if (!otpRecord) {
    res.status(400);
    throw new Error('OTP expired or not found. Please resend.');
  }

  const isValid = await otpRecord.compareOTP(otp);
  if (!isValid) {
    res.status(400);
    throw new Error('Invalid OTP');
  }

  const user = await User.findOne({ email });
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  const salt = await bcrypt.genSalt(10);
  const hashed = await bcrypt.hash(newPassword, salt);
  await User.updateOne({ _id: user._id }, { password: hashed });

  await OTP.deleteMany({ email });

  res.json({ message: 'Password reset successfully. You can now log in.' });
});

module.exports = { register, login, updateProfile, completeProfile, sendOTP, verifyOTP, googleAuth, forgotPasswordSendOTP, forgotPasswordReset };
