// Entry point: starts the app from app.js on the configured port.
const app = require('./app');

// Stop at start-up with a clear message, instead of failing on the first login
for (const name of ['JWT_SECRET', 'JWT_EXPIRES_IN', 'DB_HOST', 'DB_USER', 'DB_NAME']) {
  if (!process.env[name]) {
    console.error(`Missing ${name}. Copy .env.example to .env and fill it in.`);
    process.exit(1);
  }
}

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
