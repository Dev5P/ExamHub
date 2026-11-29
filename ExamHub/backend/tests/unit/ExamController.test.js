const { test } = require('node:test');
const assert = require('node:assert');
const ExamController = require('../../src/controllers/ExamController');
const AuthController = require('../../src/controllers/AuthController');
const { ForbiddenError, UnauthorizedError } = require('../../src/errors/AppError');

// Small fake repositories, so no database is needed
function examController({ attempt }) {
  const exams = { findExam: async () => ({ id: 1, title: 'Demo' }) };
  const attempts = {
    findByUserAndExam: async () => attempt,
    rankList: async () => [{ position: 1, student_name: 'Asha', score: 5, total: 5 }],
  };
  return new ExamController(exams, {}, attempts);
}

function run(controller, method, req) {
  return new Promise((resolve) => {
    const res = { json: (body) => resolve({ body }) };
    controller.handle(method)(req, res, (err) => resolve({ err }));
  });
}

test('rank list: a student who has not started the exam cannot see it', async () => {
  const out = await run(examController({ attempt: null }), 'rankList', {
    params: { id: '1' },
    user: { id: 5, role: 'STUDENT' },
  });
  assert.ok(out.err instanceof ForbiddenError);
});

test('rank list: a student with an unsubmitted attempt cannot see it', async () => {
  const out = await run(examController({ attempt: { submitted_at: null } }), 'rankList', {
    params: { id: '1' },
    user: { id: 5, role: 'STUDENT' },
  });
  assert.ok(out.err instanceof ForbiddenError);
});

test('rank list: a student who has submitted can see it', async () => {
  const out = await run(examController({ attempt: { submitted_at: new Date() } }), 'rankList', {
    params: { id: '1' },
    user: { id: 5, role: 'STUDENT' },
  });
  assert.strictEqual(out.body.rows.length, 1);
});

test('rank list: an admin can always see it', async () => {
  const out = await run(examController({ attempt: null }), 'rankList', {
    params: { id: '1' },
    user: { id: 1, role: 'ADMIN' },
  });
  assert.strictEqual(out.body.exam_title, 'Demo');
});

test('login: an unknown email gets the same 401 as a wrong password', async () => {
  const controller = new AuthController({ findByEmail: async () => null }, {});
  const out = await run(controller, 'login', { body: { email: 'nobody@example.com', password: 'Whatever1' } });
  assert.ok(out.err instanceof UnauthorizedError);
  assert.strictEqual(out.err.message, 'Invalid email or password');
});
