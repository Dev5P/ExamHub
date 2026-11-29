const { test } = require('node:test');
const assert = require('node:assert');
const errors = require('../../src/errors/AppError');
const { errorHandler, notFound } = require('../../src/middleware/errorHandler');

test('every error class is an AppError and an Error with the right status', () => {
  const cases = [
    [errors.BadRequestError, 400],
    [errors.UnauthorizedError, 401],
    [errors.ForbiddenError, 403],
    [errors.NotFoundError, 404],
    [errors.ConflictError, 409],
    [errors.TooManyRequestsError, 429],
  ];
  for (const [ErrorClass, status] of cases) {
    const err = new ErrorClass('message');
    assert.ok(err instanceof errors.AppError);
    assert.ok(err instanceof Error);
    assert.strictEqual(err.status, status);
    assert.strictEqual(err.name, ErrorClass.name);
  }
});

// A tiny fake response object that remembers what was sent
function fakeResponse() {
  return {
    code: null,
    body: null,
    status(code) {
      this.code = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('errorHandler: polymorphism, each AppError answers with its own status', () => {
  const res = fakeResponse();
  errorHandler(new errors.NotFoundError('Exam not found'), {}, res);
  assert.strictEqual(res.code, 404);
  assert.deepStrictEqual(res.body, { message: 'Exam not found' });
});

test('errorHandler: details are included when the error has them', () => {
  const res = fakeResponse();
  errorHandler(new errors.BadRequestError('Bad rows', [{ row: 2, message: 'x' }]), {}, res);
  assert.deepStrictEqual(res.body.details, [{ row: 2, message: 'x' }]);
});

test('errorHandler: unknown errors become a 500 without leaking the message', () => {
  const res = fakeResponse();
  const original = console.error;
  console.error = () => {}; // keep the test output clean
  errorHandler(new Error('database password is hunter2'), {}, res);
  console.error = original;
  assert.strictEqual(res.code, 500);
  assert.ok(!JSON.stringify(res.body).includes('hunter2'));
});

test('errorHandler: malformed JSON is a 400', () => {
  const res = fakeResponse();
  errorHandler({ type: 'entity.parse.failed' }, {}, res);
  assert.strictEqual(res.code, 400);
});

test('notFound answers 404', () => {
  const res = fakeResponse();
  notFound({}, res);
  assert.strictEqual(res.code, 404);
});
