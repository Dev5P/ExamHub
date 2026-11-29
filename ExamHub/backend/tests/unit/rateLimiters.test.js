const { test } = require('node:test');
const assert = require('node:assert');
const express = require('express');

test('the auth limiter answers 429 after too many requests', async () => {
  process.env.AUTH_RATE_LIMIT_MAX = '3'; // set BEFORE the module is loaded
  const { authLimiter } = require('../../src/middleware/rateLimiters');
  const { errorHandler } = require('../../src/middleware/errorHandler');

  const app = express();
  app.use(authLimiter);
  app.get('/', (req, res) => res.json({ ok: true }));
  app.use(errorHandler);

  const server = app.listen(0);
  const url = `http://localhost:${server.address().port}/`;
  try {
    const statuses = [];
    for (let i = 0; i < 5; i++) statuses.push((await fetch(url)).status);
    assert.deepStrictEqual(statuses, [200, 200, 200, 429, 429]);
  } finally {
    server.close();
  }
});
