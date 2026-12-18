// First-run helper for a private preview. Never write to an existing environment file.
const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const { createApp } = require('./server');
const file = path.join(__dirname, '.env');

async function preview() {
  if (process.env.NODE_ENV === 'production') throw new Error('Use npm start in production.');
  if (!fs.existsSync(file)) {
    const template = fs.readFileSync(path.join(__dirname, '.env.example'), 'utf8');
    const contents = template.replace('ADMIN_EMAIL=', 'ADMIN_EMAIL=owner@portfolio.test')
      .replace('ADMIN_PASSWORD=', 'ADMIN_PASSWORD=' + randomBytes(24).toString('base64url'));
    fs.writeFileSync(file, contents, { flag: 'wx', mode: 0o600 });
    console.log('Generated a local login in backend/.env. Keep this file private.');
  }
  const settings = require('node:util').parseEnv(fs.readFileSync(file, 'utf8'));
  if (settings.NODE_ENV === 'production' || settings.LOCAL_PREVIEW !== 'true') {
    throw new Error('This .env is configured for a hosted database. Use npm start.');
  }
  const app = await createApp({ ...settings, NODE_ENV:'development', PUBLIC_ORIGIN:'' });
  const server = app.listen(app.get('port'), '127.0.0.1', error => {
    if (error) {
      console.error('Could not bind to the preview port.', error.code);
      app.locals.db.close();
      process.exitCode = 1;
      return;
    }
    const base = 'http://127.0.0.1:' + app.get('port');
    console.log('Portfolio  ' + base);
    console.log('Dashboard  ' + base + '/login.html');
    console.log('For the owner login, open backend/.env on your computer.');
  });
  const stop = () => server.close(() => app.locals.db.close());
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}

preview().catch(error => {
  console.error('Failed to start the local preview.', error.constructor === Error ? error.message : error.name);
  process.exitCode = 1;
});
