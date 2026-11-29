const { test } = require('node:test');
const assert = require('node:assert');

process.env.JWT_SECRET = 'unit-test-secret';
process.env.JWT_EXPIRES_IN = '1h';
const TokenService = require('../../src/services/TokenService');
const AuthMiddleware = require('../../src/middleware/auth');
const { UnauthorizedError, ForbiddenError } = require('../../src/errors/AppError');

const service = new TokenService();
const user = { id: 7, role: 'STUDENT', name: 'Asha' };

test('a signed token verifies and carries the user', () => {
  const payload = service.verify(service.sign(user));
  assert.strictEqual(payload.id, 7);
  assert.strictEqual(payload.role, 'STUDENT');
});

test('a tampered token is rejected', () => {
  const token = service.sign(user);
  assert.throws(() => service.verify(token.slice(0, -2) + 'xx'));
});

test('AuthMiddleware.authenticate: no header gives UnauthorizedError', () => {
  const middleware = new AuthMiddleware(service);
  let received;
  middleware.authenticate({ headers: {} }, {}, (err) => {
    received = err;
  });
  assert.ok(received instanceof UnauthorizedError);
});

test('AuthMiddleware.authenticate: a valid token sets req.user', () => {
  const middleware = new AuthMiddleware(service);
  const req = { headers: { authorization: `Bearer ${service.sign(user)}` } };
  let received = 'not called';
  middleware.authenticate(req, {}, (err) => {
    received = err;
  });
  assert.strictEqual(received, undefined);
  assert.strictEqual(req.user.name, 'Asha');
});

test('AuthMiddleware.authenticate: a bad token gives UnauthorizedError', () => {
  const middleware = new AuthMiddleware(service);
  let received;
  middleware.authenticate({ headers: { authorization: 'Bearer abc.def.ghi' } }, {}, (err) => {
    received = err;
  });
  assert.ok(received instanceof UnauthorizedError);
});

test('AuthMiddleware.requireRole: right role passes, wrong role is Forbidden', () => {
  const middleware = new AuthMiddleware(service);
  const adminOnly = middleware.requireRole('ADMIN');
  let received = 'not called';
  adminOnly({ user: { role: 'ADMIN' } }, {}, (err) => {
    received = err;
  });
  assert.strictEqual(received, undefined);
  adminOnly({ user: { role: 'STUDENT' } }, {}, (err) => {
    received = err;
  });
  assert.ok(received instanceof ForbiddenError);
});

test('a token that says "alg: none" is rejected', () => {
  const encode = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const forged = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ id: 1, role: 'ADMIN', name: 'x' })}.`;
  assert.throws(() => service.verify(forged));
});

test('a token signed with a different algorithm is rejected', () => {
  const jwt = require('jsonwebtoken');
  const other = jwt.sign({ id: 1, role: 'ADMIN' }, process.env.JWT_SECRET, { algorithm: 'HS512' });
  assert.throws(() => service.verify(other));
});
