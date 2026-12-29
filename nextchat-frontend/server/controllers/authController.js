const bcrypt = require('bcryptjs');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');

const normalizeEmail = (email = '') => String(email).trim().toLowerCase();

// POST /api/auth/register
const registerUser = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');

    if (!name || name.length < 2) return res.status(400).json({ message: 'Name must be at least 2 characters' });
    if (!email) return res.status(400).json({ message: 'Valid email is required' });
    if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });

    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ message: 'An account with this email already exists. Please log in.' });

    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash(password, salt);

    const user = await User.create({ name, email, password: hashed });

    return res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      bio: user.bio,
      token: generateToken(user._id)
    });
  } catch (err) {
    // Duplicate key (race condition / existing unique index)
    if (err && err.code === 11000) {
      return res.status(400).json({ message: 'An account with this email already exists. Please log in.' });
    }
    console.error('Register error:', err.message);
    return res.status(500).json({ message: 'Registration failed. Please try again.' });
  }
};

// POST /api/auth/login
const loginUser = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'No account found with this email. Please register first.' });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    return res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      bio: user.bio,
      token: generateToken(user._id)
    });
  } catch (err) {
    console.error('Login error:', err.message);
    return res.status(500).json({ message: 'Login failed. Please try again.' });
  }
};

// GET /api/auth/me
const getMe = async (req, res) => {
  return res.json(req.user);
};

// PUT /api/auth/profile
const updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const name = String(req.body.name ?? user.name).trim();
    if (name.length < 2) return res.status(400).json({ message: 'Name must be at least 2 characters' });

    user.name = name;
    user.bio = String(req.body.bio ?? user.bio).slice(0, 200);
    // avatar can be a URL or a small data URL (kept simple; in production use file storage)
    if (req.body.avatar !== undefined) user.avatar = String(req.body.avatar);

    const updated = await user.save();
    return res.json({
      _id: updated._id,
      name: updated.name,
      email: updated.email,
      avatar: updated.avatar,
      bio: updated.bio
    });
  } catch (err) {
    console.error('Profile update error:', err.message);
    return res.status(500).json({ message: 'Failed to update profile' });
  }
};

module.exports = { registerUser, loginUser, getMe, updateProfile };
