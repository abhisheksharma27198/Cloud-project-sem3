// Simple request validation helpers (kept primitive/readable)
const isEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());

const normalizeAuthBody = (req) => {
  if (req.body && typeof req.body.email === 'string') req.body.email = req.body.email.trim().toLowerCase();
  if (req.body && typeof req.body.name === 'string') req.body.name = req.body.name.trim();
  if (req.body && typeof req.body.password === 'string') req.body.password = req.body.password;
};

const validateRegister = (req, res, next) => {
  normalizeAuthBody(req);
  const { name, email, password } = req.body || {};
  if (!name || name.trim().length < 2) return res.status(400).json({ message: 'Name must be at least 2 characters' });
  if (!isEmail(email)) return res.status(400).json({ message: 'Valid email is required' });
  if (!password || String(password).length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
  next();
};

const validateLogin = (req, res, next) => {
  normalizeAuthBody(req);
  const { email, password } = req.body || {};
  if (!isEmail(email)) return res.status(400).json({ message: 'Valid email is required' });
  if (!password) return res.status(400).json({ message: 'Password is required' });
  next();
};

const validateMessage = (req, res, next) => {
  const { content } = req.body || {};
  if (!content || !String(content).trim()) return res.status(400).json({ message: 'Message content is required' });
  if (String(content).length > 5000) return res.status(400).json({ message: 'Message is too long' });
  next();
};

module.exports = { validateRegister, validateLogin, validateMessage };
