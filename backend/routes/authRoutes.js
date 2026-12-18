const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { login, logout } = require('../controllers/authController');
const { requireOwner } = require('../middleware/authMiddleware');

module.exports = function authRoutes() {
  const router = Router();
  router.post('/login', rateLimit({
    windowMs: 15 * 60 * 1000, limit: 8, skipSuccessfulRequests: true,
    standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' },
  }), login);
  router.post('/logout', logout);
  router.get('/me', requireOwner, (req, res) => res.json({ user: req.user }));
  return router;
};
