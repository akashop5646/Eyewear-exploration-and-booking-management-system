const jwt = require('jsonwebtoken');
const User = require('../models/User');

const userProtect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');

      if (!user) {
        res.status(401);
        throw new Error('Not authorized');
      }

      req.user = user;
      next();
      return;
    } catch (error) {
      res.status(401);
      throw new Error('Not authorized');
    }
  }

  res.status(401);
  throw new Error('Not authorized, no token');
};

module.exports = { userProtect };