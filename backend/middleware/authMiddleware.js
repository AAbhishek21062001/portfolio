const { sessionHash } = require('../controllers/authController');

async function requireOwner(req, res, next) {
  const digest = sessionHash(req);
  const owner = digest && await req.app.locals.db.users.get('owner');
  if (!owner || owner.sessionHash !== digest || !(new Date(owner.expiresAt).getTime() > Date.now())) {
    return res.status(401).json({ error: 'Please sign in again.' });
  }
  req.user = { email: owner.email };
  next();
}

// No permissive CORS. A foreign site cannot add this custom header without a preflight.
function sameOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('Origin');
  const expected = req.app.locals.origin || req.protocol + '://' + req.get('Host');
  if (req.get('X-Requested-With') !== 'XMLHttpRequest' || (origin && origin !== expected)) {
    return res.status(403).json({ error: 'Please submit this request from the portfolio.' });
  }
  next();
}

module.exports = { requireOwner, sameOrigin };
