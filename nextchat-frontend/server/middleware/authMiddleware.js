const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Protect REST routes
const protect = async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = await User.findById(decoded.id).select('-password');
      if (!req.user) {
        return res.status(401).json({ message: 'User not found. Please log in again.' });
      }
      return next();
    } catch (err) {
      const msg = err.name === 'TokenExpiredError' ? 'Session expired. Please log in again.' : 'Not authorized, token invalid';
      return res.status(401).json({ message: msg });
    }
  }
  return res.status(401).json({ message: 'Not authorized, no token' });
};

module.exports = { protect };
