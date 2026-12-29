const User = require('../models/User');

// GET /api/users?search=...
const getUsers = async (req, res, next) => {
  try {
    const search = (req.query.search || '').trim();
    const query = { _id: { $ne: req.user._id } };
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    const users = await User.find(query).select('-password').limit(30);
    res.json(users);
  } catch (err) {
    next(err);
  }
};

module.exports = { getUsers };
