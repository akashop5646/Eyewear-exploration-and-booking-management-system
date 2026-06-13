const mongoose = require('mongoose');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');

dotenv.config();

const connectDB = require('./config/db');
const Product = require('./models/Product');
const Reservation = require('./models/Reservation');
const Appointment = require('./models/Appointment');
const OTP = require('./models/OTP');
const User = require('./models/User');

const clearAndSeed = async () => {
  try {
    await connectDB();

    // Clear all collections except users
    console.log('Clearing database...');
    await Product.deleteMany();
    await Reservation.deleteMany();
    await Appointment.deleteMany();
    await OTP.deleteMany();
    console.log('✓ Cleared Products, Reservations, Appointments, OTPs');

    // Check if admin exists
    const adminExists = await User.findOne({ email: 'admin@prashantopticals.com' });
    
    if (!adminExists) {
      // Create admin user - let mongoose pre-save hook hash the password
      const admin = await User.create({
        name: 'Admin',
        email: 'admin@prashantopticals.com',
        password: 'admin123', // Plain password - will be hashed by pre-save hook
        role: 'admin',
      });
      
      console.log('✓ Created admin user:');
      console.log('  Email: admin@prashantopticals.com');
      console.log('  Password: admin123');
    } else {
      // Update existing admin role and reset password
      adminExists.role = 'admin';
      adminExists.password = 'admin123'; // Will be re-hashed by pre-save hook
      await adminExists.save();
      console.log('✓ Admin user updated with new password');
    }

    console.log('\n✅ Database ready for admin!');
    process.exit();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
};

clearAndSeed();

