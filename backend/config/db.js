const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    // Don't exit process - let nodemon keep running so the server
    // auto-recovers when Atlas IP is fixed without a manual restart
    setTimeout(connectDB, 5000); // retry after 5 seconds
  }
};

module.exports = connectDB;
