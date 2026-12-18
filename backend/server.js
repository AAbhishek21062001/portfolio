const express = require('express');
const helmet = require('helmet');
const path = require('node:path');
const { connect } = require('./config/db');
const { provision } = require('./controllers/authController');
const { sameOrigin } = require('./middleware/authMiddleware');
const { projectRecord, projectRoutes } = require('./routes/projectRoutes');
const authRoutes = require('./routes/authRoutes');
const contactRoutes = require('./routes/contactRoutes');
const { InputError } = require('./routes/validation');

const frontend = path.resolve(__dirname, '../frontend');

function settings(env) {
  const production = env.NODE_ENV === 'production';
  const local = env.LOCAL_PREVIEW === 'true';
  const port = Number(env.PORT || 3000);
  const origin = env.PUBLIC_ORIGIN?.trim().replace(/\/$/, '');
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.ADMIN_PASSWORD;
  if (!email || !password || password.trim().length < 14 || password.length > 128) {
    throw new Error('Set ADMIN_EMAIL and a unique ADMIN_PASSWORD of 14 to 128 characters.');
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT.');
  if (production && local) throw new Error('Disable LOCAL_PREVIEW in production.');
  if (!local && !env.MONGODB_URI) throw new Error('Set MONGODB_URI or opt in to LOCAL_PREVIEW=true for development.');
  if (production && !origin?.startsWith('https://')) throw new Error('Set PUBLIC_ORIGIN to your public HTTPS origin.');
  if (origin && new URL(origin).origin !== origin) throw new Error('PUBLIC_ORIGIN must not include a path or credentials.');
  return { production, local, port, origin, email, password, uri: env.MONGODB_URI };
}

async function seed(db) {
  if ((await db.users.get('owner')).seeded) return;
  const defaults = require('../frontend/js/catalog');
  const records = await Promise.all(defaults.map(projectRecord));
  for (const [index, record] of records.entries()) {
    // Stable IDs let an interrupted first startup resume without duplicating work.
    record._id = (index + 1).toString(16).padStart(24, '0');
    record.createdAt = new Date(Date.now() - index * 1000);
    await db.projects.insertOnce(record);
  }
  await db.users.patch('owner', { seeded: true });
}

async function createApp(env = process.env, dbFile = path.join(__dirname, '.local', 'portfolio.sqlite')) {
  const config = settings(env);
  const db = await connect({ ...config, dbFile });
  try {
    await provision(db.users, config.email, config.password);
    await seed(db);
  } catch (error) {
    await db.close();
    throw error;
  }

  const app = express();
  app.set('port', config.port);
  app.set('host', config.production ? '0.0.0.0' : '127.0.0.1');
  if (config.production && env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  Object.assign(app.locals, { db, origin: config.origin, production: config.production });
  app.use(helmet({
    strictTransportSecurity: config.production,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"], styleSrc: ["'self'"], fontSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'], frameAncestors: ["'none'"],
        upgradeInsecureRequests: config.production ? [] : null,
      },
    },
  }));
  if (!config.production) {
    app.use((req, res, next) => {
      if (!['localhost', '127.0.0.1', '[::1]'].includes(req.hostname)) return res.sendStatus(403);
      next();
    });
  }

  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  }, sameOrigin, express.json({ limit: '40kb' }));
  app.use('/api/auth', authRoutes());
  app.use('/api/projects', projectRoutes());
  app.use('/api/contact', contactRoutes());
  app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown endpoint.' }));
  app.use(express.static(frontend, { dotfiles: 'ignore' }));

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof InputError) return res.status(400).json({ error: error.message });
    if (error.status === 413) return res.status(413).json({ error: 'Request is too large.' });
    if (error.status >= 400 && error.status < 500) {
      return res.status(error.status).json({ error: 'Invalid request.' });
    }
    console.error('Portfolio request failed', error.name);
    res.status(500).json({ error: 'Unable to complete this request. Please try again.' });
  });
  return app;
}

if (require.main === module) {
  createApp().then(app => {
    const server = app.listen(app.get('port'), app.get('host'), error => {
      if (error) {
        console.error('Could not start the portfolio server', error.code);
        process.exit(1);
      }
      console.log('Portfolio running at', app.locals.origin || 'http://127.0.0.1:' + app.get('port'));
    });
    const stop = () => server.close(() => app.locals.db.close());
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  }).catch(error => {
    // Never print connection URIs or other configuration values in production logs.
    console.error('Portfolio startup failed.', error.constructor === Error ? error.message : error.name);
    process.exitCode = 1;
  });
}

module.exports = { createApp };
