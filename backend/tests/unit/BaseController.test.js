const { test } = require('node:test');
const assert = require('node:assert');
const BaseController = require('../../src/controllers/BaseController');
const { BadRequestError, NotFoundError } = require('../../src/errors/AppError');

// A small child class to test the behaviour that every controller inherits
class DemoController extends BaseController {
  async works(req, res) {
    res.sent = 'ok';
  }
  async fails() {
    throw new NotFoundError('missing');
  }
}
const controller = new DemoController();

test('handle: a normal method runs and next is not called', async () => {
  const res = {};
  let nextCalled = false;
  await controller.handle('works')({}, res, () => {
    nextCalled = true;
  });
  assert.strictEqual(res.sent, 'ok');
  assert.strictEqual(nextCalled, false);
});

test('handle: a thrown error is passed to next()', async () => {
  let received;
  await controller.handle('fails')({}, {}, (err) => {
    received = err;
  });
  assert.ok(received instanceof NotFoundError);
});

test('parseId: accepts positive whole numbers only', () => {
  assert.strictEqual(controller.parseId('12'), 12);
  for (const bad of ['abc', '-5', '0', '1.5', '', undefined]) {
    assert.strictEqual(controller.parseId(bad), null, `parseId(${bad})`);
  }
});

test('failIf: throws only when there is a message', () => {
  assert.doesNotThrow(() => controller.failIf(null));
  assert.throws(() => controller.failIf('Bad'), BadRequestError);
});

test('parsePaging: defaults and limits', () => {
  assert.deepStrictEqual(controller.parsePaging({}), { page: 1, limit: 10 });
  assert.deepStrictEqual(controller.parsePaging({ page: '3', limit: '100' }), { page: 3, limit: 100 });
  assert.throws(() => controller.parsePaging({ limit: '101' }), BadRequestError);
  assert.throws(() => controller.parsePaging({ page: '0' }), BadRequestError);
});

test('pageOf: counts the pages and never returns fewer than one', () => {
  assert.strictEqual(controller.pageOf([], 0, { page: 1, limit: 10 }).pages, 1);
  assert.strictEqual(controller.pageOf([], 25, { page: 1, limit: 10 }).pages, 3);
});

test('handle: a request with no body gets an empty object instead of undefined', async () => {
  class BodyController extends BaseController {
    async read(req, res) {
      res.body = req.body;
    }
  }
  const req = {}; // Express 5 leaves req.body undefined when no JSON was sent
  const res = {};
  await new BodyController().handle('read')(req, res, () => {});
  assert.deepStrictEqual(res.body, {});
});
