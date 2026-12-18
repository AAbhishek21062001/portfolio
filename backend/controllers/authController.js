const { randomBytes, scrypt, timingSafeEqual, createHash } = require('node:crypto');
const derive = require('node:util').promisify(scrypt);
const { User } = require('../config/db');

const sessionMs = 8 * 60 * 60 * 1000;

function hash(password, salt) {
  return derive(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
}

async function provision(users, email, password) {
  const previous = await users.get('owner');
  const salt = previous?.salt ?? randomBytes(16).toString('hex');
  const passwordHash = (await hash(password, salt)).toString('hex');
  const account = new User({ _id: 'owner', email, salt, passwordHash });
  await account.validate();
  if (!previous) {
    await users.insertOnce(account.toObject());
  } else if (previous.email !== email || previous.passwordHash !== passwordHash) {
    // Changing the environment credentials immediately retires an existing session.
    await users.patch('owner', { email, salt, passwordHash, sessionHash: null, expiresAt: null });
  }
}

function cookieOptions(req) {
  return { httpOnly: true, sameSite: 'strict', secure: req.app.locals.production, path: '/' };
}

function cookieName(req) {
  return req.app.locals.production ? '__Host-portfolio' : 'portfolio';
}

function digest(raw) {
  return createHash('sha256').update(raw).digest('hex');
}

function sessionHash(req) {
  const prefix = cookieName(req) + '=';
  const cookie = req.headers.cookie?.split(';').map(s => s.trim()).find(s => s.startsWith(prefix));
  return cookie ? digest(cookie.slice(prefix.length)) : null;
}

async function login(req, res) {
  const { email, password } = req.body ?? {};
  const denied = () => res.status(401).json({ error: 'Incorrect email or password.' });
  if (typeof email !== 'string' || typeof password !== 'string' || email.length > 254 || password.length > 128) {
    return denied();
  }
  const { users } = req.app.locals.db;
  const user = await users.get('owner');
  if (!user) return denied();
  const valid = timingSafeEqual(await hash(password, user.salt), Buffer.from(user.passwordHash, 'hex'));
  if (!valid || email.trim().toLowerCase() !== user.email) return denied();

  // Single-owner site. Each successful login replaces any previous session.
  const raw = randomBytes(32).toString('hex');
  const current = await users.patch('owner', {
    sessionHash: digest(raw), expiresAt: new Date(Date.now() + sessionMs),
  }, { passwordHash: user.passwordHash, email: user.email });
  if (!current) return denied();
  res.cookie(cookieName(req), raw, { ...cookieOptions(req), maxAge: sessionMs });
  res.json({ user: { email: user.email } });
}

async function logout(req, res) {
  const current = sessionHash(req);
  if (current) {
    await req.app.locals.db.users.patch('owner', { sessionHash: null, expiresAt: null }, { sessionHash: current });
  }
  res.clearCookie(cookieName(req), cookieOptions(req));
  res.sendStatus(204);
}

module.exports = { provision, login, logout, sessionHash };
