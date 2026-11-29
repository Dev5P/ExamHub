// End-to-end API test runner (valid, invalid and boundary inputs).
// Start the API first (npm start), then run:  npm run test:api
// Prints a table and saves it to ../docs/api-test-results.json for the report.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const pool = require('../src/config/db');

const BASE = `http://localhost:${process.env.PORT || 5000}/api`;
const results = [];
const run = Date.now().toString().slice(-6); // makes emails/subject names unique for every run

// Sends a request and returns { status, body }
async function call(method, url, body, token, rawBody) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + url, {
    method,
    headers,
    body: rawBody !== undefined ? rawBody : body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, body: json };
}

// Records one test case
function check(id, group, description, input, expectedStatus, actual, extraOk = true) {
  const passed = actual.status === expectedStatus && Boolean(extraOk);
  const message = actual.body && actual.body.message ? actual.body.message : '';
  results.push({ id, group, description, input, expected: expectedStatus, actual: actual.status, message, passed });
  console.log(
    `${passed ? 'PASS' : 'FAIL'}  TC${String(id).padStart(2, '0')}  [${expectedStatus} -> ${actual.status}]  ${description}`
  );
}

async function registerStudent(name, email) {
  const r = await call('POST', '/auth/register', { name, email, password: 'Student@123' });
  return { token: r.body.token, id: r.body.user.id };
}

async function main() {
  let n = 0;
  const next = () => ++n;

  // ---------- Registration ----------
  const email1 = `anita.${run}@example.com`;
  let r = await call('POST', '/auth/register', { name: 'Anita Rao', email: email1, password: 'Student@123' });
  check(next(), 'Register', 'Valid registration', 'name, email, password Student@123', 201, r, r.body && r.body.token);
  const anita = { token: r.body.token, id: r.body.user.id };

  r = await call('POST', '/auth/register', { name: 'Anita Rao', email: email1, password: 'Student@123' });
  check(next(), 'Register', 'Duplicate email rejected', 'same email again', 409, r);

  r = await call('POST', '/auth/register', { name: 'Bad Mail', email: 'not-an-email', password: 'Student@123' });
  check(next(), 'Register', 'Invalid email format', 'email = not-an-email', 400, r);

  r = await call('POST', '/auth/register', {
    name: 'Short Pw',
    email: `short.${run}@example.com`,
    password: 'Abcde12',
  });
  check(next(), 'Register', 'Boundary: password of 7 characters', 'password = Abcde12 (7 chars)', 400, r);

  r = await call('POST', '/auth/register', { name: 'Edge Pw', email: `edge.${run}@example.com`, password: 'Abcdef12' });
  check(next(), 'Register', 'Boundary: password of exactly 8 characters', 'password = Abcdef12 (8 chars)', 201, r);

  r = await call('POST', '/auth/register', {
    name: 'No Digit',
    email: `nodigit.${run}@example.com`,
    password: 'Abcdefgh',
  });
  check(next(), 'Register', 'Password without a digit', 'password = Abcdefgh', 400, r);

  r = await call('POST', '/auth/register', {
    name: 'A',
    email: `oneletter.${run}@example.com`,
    password: 'Student@123',
  });
  check(next(), 'Register', 'Boundary: name of 1 character', 'name = A', 400, r);

  r = await call('POST', '/auth/register', {
    name: 'N'.repeat(51),
    email: `long.${run}@example.com`,
    password: 'Student@123',
  });
  check(next(), 'Register', 'Boundary: name of 51 characters', 'name = 51 x N', 400, r);

  r = await call('POST', '/auth/register', {});
  check(next(), 'Register', 'Empty request body', '{}', 400, r);

  // ---------- Login ----------
  r = await call('POST', '/auth/login', { email: 'admin@exam.com', password: 'Admin@123' });
  check(next(), 'Login', 'Valid admin login', 'admin@exam.com', 200, r, r.body && r.body.user.role === 'ADMIN');
  const adminToken = r.body.token;

  r = await call('POST', '/auth/login', { email: email1, password: 'Student@123' });
  check(next(), 'Login', 'Valid student login', email1, 200, r, r.body && r.body.user.role === 'STUDENT');

  r = await call('POST', '/auth/login', { email: email1, password: 'WrongPass1' });
  check(next(), 'Login', 'Wrong password', 'password = WrongPass1', 401, r);

  r = await call('POST', '/auth/login', { email: `nobody.${run}@example.com`, password: 'Student@123' });
  check(next(), 'Login', 'Unknown email (same message as wrong password)', 'unregistered email', 401, r);

  r = await call('POST', '/auth/login', { email: email1 });
  check(next(), 'Login', 'Missing password field', 'no password', 400, r);

  r = await call('POST', '/auth/login', { email: "' OR 1=1 --", password: 'x' });
  check(next(), 'Login', 'SQL injection in email field', "email = ' OR 1=1 --", 400, r);

  r = await call('POST', '/auth/login', { email: 'admin@exam.com', password: "' OR '1'='1" });
  check(next(), 'Login', 'SQL injection in password field', "password = ' OR '1'='1", 401, r);

  // ---------- Authorisation ----------
  r = await call('GET', '/exams');
  check(next(), 'Access control', 'Protected route without token', 'no Authorization header', 401, r);

  r = await call('GET', '/exams', null, 'abc.def.ghi');
  check(next(), 'Access control', 'Tampered / invalid token', 'token = abc.def.ghi', 401, r);

  r = await call('GET', '/questions', null, anita.token);
  check(next(), 'Access control', 'Student opens question bank', 'student token', 403, r);

  r = await call(
    'POST',
    '/exams',
    { title: 'Hack', subject_id: 1, duration_minutes: 5, num_questions: 1 },
    anita.token
  );
  check(next(), 'Access control', 'Student creates an exam', 'student token', 403, r);

  r = await call('POST', '/exams/1/start', null, adminToken);
  check(next(), 'Access control', 'Admin tries to attempt an exam', 'admin token', 403, r);

  // ---------- Subjects and questions (admin) ----------
  const subjectName = `Test Subject ${run}`;
  r = await call('POST', '/subjects', { name: subjectName }, adminToken);
  check(next(), 'Question bank', 'Create subject', subjectName, 201, r);
  const subjectId = r.body.id;

  r = await call('POST', '/subjects', { name: subjectName }, adminToken);
  check(next(), 'Question bank', 'Duplicate subject', subjectName, 409, r);

  r = await call('POST', '/subjects', { name: 'X' }, adminToken);
  check(next(), 'Question bank', 'Boundary: subject name of 1 character', 'name = X', 400, r);

  const baseQuestion = {
    subject_id: subjectId,
    question_text: 'What is 2 + 2?',
    option_a: '3',
    option_b: '4',
    option_c: '5',
    option_d: '6',
    correct_option: 'B',
    difficulty: 'EASY',
  };
  r = await call('POST', '/questions', baseQuestion, adminToken);
  check(next(), 'Question bank', 'Add valid question', 'MCQ with correct option B', 201, r);
  const questionId = r.body.id;

  r = await call('POST', '/questions', { ...baseQuestion, correct_option: 'E' }, adminToken);
  check(next(), 'Question bank', 'Correct option outside A-D', 'correct_option = E', 400, r);

  r = await call('POST', '/questions', { ...baseQuestion, question_text: 'Four' }, adminToken);
  check(next(), 'Question bank', 'Boundary: question text of 4 characters', 'text = Four', 400, r);

  r = await call('POST', '/questions', { ...baseQuestion, question_text: 'Five?' }, adminToken);
  check(next(), 'Question bank', 'Boundary: question text of 5 characters', 'text = Five?', 201, r);

  r = await call('POST', '/questions', { ...baseQuestion, option_c: '   ' }, adminToken);
  check(next(), 'Question bank', 'Blank option', 'option_c = spaces', 400, r);

  r = await call('POST', '/questions', { ...baseQuestion, difficulty: 'IMPOSSIBLE' }, adminToken);
  check(next(), 'Question bank', 'Invalid difficulty', 'difficulty = IMPOSSIBLE', 400, r);

  r = await call('POST', '/questions', { ...baseQuestion, subject_id: 999999 }, adminToken);
  check(next(), 'Question bank', 'Subject that does not exist', 'subject_id = 999999', 400, r);

  r = await call(
    'PUT',
    `/questions/${questionId}`,
    { ...baseQuestion, question_text: 'What is 3 + 3?', option_b: '5', option_d: '6', correct_option: 'D' },
    adminToken
  );
  check(next(), 'Question bank', 'Update question', `PUT /questions/${questionId}`, 200, r);

  r = await call('PUT', '/questions/999999', baseQuestion, adminToken);
  check(next(), 'Question bank', 'Update question that does not exist', 'id = 999999', 404, r);

  r = await call('DELETE', '/questions/abc', null, adminToken);
  check(next(), 'Question bank', 'Delete with non-numeric id', 'id = abc', 400, r);

  r = await call('DELETE', '/questions/999999', null, adminToken);
  check(next(), 'Question bank', 'Delete question that does not exist', 'id = 999999', 404, r);

  // Add enough questions (total 6 incl. the two above) so exams of 5 can be created
  for (let i = 1; i <= 4; i++) {
    await call(
      'POST',
      '/questions',
      { ...baseQuestion, question_text: `Sample question number ${i}?`, correct_option: 'A' },
      adminToken
    );
  }

  // ---------- Exam configuration ----------
  const examBody = { title: `Test Exam ${run}`, subject_id: subjectId, duration_minutes: 10, num_questions: 5 };
  r = await call('POST', '/exams', examBody, adminToken);
  check(next(), 'Exam setup', 'Create valid exam', '10 minutes, 5 questions', 201, r);
  const examId = r.body.id;

  r = await call('POST', '/exams', { ...examBody, duration_minutes: 0 }, adminToken);
  check(next(), 'Exam setup', 'Boundary: duration 0 minutes', 'duration = 0', 400, r);

  r = await call('POST', '/exams', { ...examBody, duration_minutes: 181 }, adminToken);
  check(next(), 'Exam setup', 'Boundary: duration 181 minutes', 'duration = 181', 400, r);

  r = await call('POST', '/exams', { ...examBody, title: `Max Duration ${run}`, duration_minutes: 180 }, adminToken);
  check(next(), 'Exam setup', 'Boundary: duration 180 minutes', 'duration = 180', 201, r);

  r = await call('POST', '/exams', { ...examBody, num_questions: 0 }, adminToken);
  check(next(), 'Exam setup', 'Boundary: 0 questions', 'num_questions = 0', 400, r);

  r = await call('POST', '/exams', { ...examBody, num_questions: 7 }, adminToken);
  check(next(), 'Exam setup', 'More questions than the bank holds', 'num_questions = 7, bank has 6', 400, r);

  r = await call('POST', '/exams', { ...examBody, title: 'ab' }, adminToken);
  check(next(), 'Exam setup', 'Boundary: title of 2 characters', 'title = ab', 400, r);

  // ---------- Student exam flow ----------
  r = await call('POST', `/exams/${examId}/start`, null, anita.token);
  check(
    next(),
    'Exam flow',
    'Start exam (random questions picked)',
    `exam ${examId}`,
    201,
    r,
    r.body && r.body.questions.length === 5 && r.body.questions[0].correct_option === undefined
  );
  const attempt = r.body;

  r = await call('POST', `/exams/${examId}/start`, null, anita.token);
  check(
    next(),
    'Exam flow',
    'Start again while in progress resumes same attempt',
    'second start call',
    200,
    r,
    r.body && r.body.attempt_id === attempt.attempt_id
  );

  r = await call('POST', '/exams/999999/start', null, anita.token);
  check(next(), 'Exam flow', 'Start exam that does not exist', 'exam 999999', 404, r);

  // Two start requests at the same moment (double click) must give ONE attempt, not an error
  const racer = await registerStudent('Rahul Racer', `rahul.${run}@example.com`);
  const [first, second] = await Promise.all([
    call('POST', `/exams/${examId}/start`, null, racer.token),
    call('POST', `/exams/${examId}/start`, null, racer.token),
  ]);
  const bothOk = [first.status, second.status].every((s) => s === 200 || s === 201);
  check(
    next(),
    'Exam flow',
    'Two simultaneous start requests create a single attempt',
    'parallel POST x2',
    200,
    { status: bothOk ? 200 : 500, body: null },
    bothOk && first.body.attempt_id === second.body.attempt_id
  );

  const mallory = await registerStudent('Mallory Singh', `mallory.${run}@example.com`);
  r = await call('POST', `/attempts/${attempt.attempt_id}/submit`, { answers: [] }, mallory.token);
  check(next(), 'Exam flow', "Submit another student's attempt", 'different student token', 403, r);

  r = await call(
    'POST',
    `/attempts/${attempt.attempt_id}/submit`,
    { answers: [{ question_id: attempt.questions[0].id, selected_option: 'Z' }] },
    anita.token
  );
  check(next(), 'Exam flow', 'Submit option outside A-D', 'selected_option = Z', 400, r);

  r = await call('POST', `/attempts/${attempt.attempt_id}/submit`, {}, anita.token);
  check(next(), 'Exam flow', 'Submit without answers list', '{}', 400, r);

  // Anita answers every question with 'A' (the correct option for 4 of the 6 questions)
  const anitaAnswers = attempt.questions.map((q) => ({ question_id: q.id, selected_option: 'A' }));
  const [correctRows] = await pool.query(
    `SELECT COUNT(*) AS c FROM attempt_answers aa JOIN questions q ON q.id = aa.question_id
      WHERE aa.attempt_id = ? AND q.correct_option = 'A'`,
    [attempt.attempt_id]
  );
  r = await call('POST', `/attempts/${attempt.attempt_id}/submit`, { answers: anitaAnswers }, anita.token);
  check(
    next(),
    'Exam flow',
    'Submit answers: score matches expected',
    `expected score ${correctRows[0].c}/5`,
    200,
    r,
    r.body && r.body.score === correctRows[0].c && r.body.total === 5
  );

  r = await call('POST', `/attempts/${attempt.attempt_id}/submit`, { answers: anitaAnswers }, anita.token);
  check(next(), 'Exam flow', 'Submit the same attempt twice', 'second submit', 409, r);

  r = await call('POST', `/exams/${examId}/start`, null, anita.token);
  check(next(), 'Exam flow', 'Retake after submission blocked', 'start after submit', 409, r);

  // Perfect score for one student, empty submission for another (boundaries 5/5 and 0/5)
  const perfect = await registerStudent('Priya Perfect', `priya.${run}@example.com`);
  r = await call('POST', `/exams/${examId}/start`, null, perfect.token);
  const [correctMap] = await pool.query(
    `SELECT aa.question_id, q.correct_option FROM attempt_answers aa
       JOIN questions q ON q.id = aa.question_id WHERE aa.attempt_id = ?`,
    [r.body.attempt_id]
  );
  r = await call(
    'POST',
    `/attempts/${r.body.attempt_id}/submit`,
    { answers: correctMap.map((c) => ({ question_id: c.question_id, selected_option: c.correct_option })) },
    perfect.token
  );
  check(
    next(),
    'Exam flow',
    'Boundary: all answers correct',
    'score should be 5/5',
    200,
    r,
    r.body && r.body.score === 5
  );

  r = await call('POST', `/exams/${examId}/start`, null, mallory.token);
  const malloryAttempt = r.body.attempt_id;
  r = await call('POST', `/attempts/${malloryAttempt}/submit`, { answers: [] }, mallory.token);
  check(next(), 'Exam flow', 'Boundary: no question answered', 'answers = []', 200, r, r.body && r.body.score === 0);

  // Time limit: move the start time 2 hours back, then try to submit
  const late = await registerStudent('Leo Late', `leo.${run}@example.com`);
  r = await call('POST', `/exams/${examId}/start`, null, late.token);
  const lateAttempt = r.body.attempt_id;
  await pool.query('UPDATE attempts SET started_at = NOW() - INTERVAL 2 HOUR WHERE id = ?', [lateAttempt]);
  r = await call('POST', `/attempts/${lateAttempt}/submit`, { answers: [] }, late.token);
  check(
    next(),
    'Exam flow',
    'Submit after the time limit',
    'started 2 hours ago: answers sent now are ignored, nothing was autosaved',
    200,
    r,
    r.body && r.body.late === true && r.body.score === 0
  );

  // ---------- Results ----------
  r = await call('GET', `/attempts/${attempt.attempt_id}/result`, null, anita.token);
  check(
    next(),
    'Results',
    'Student views own result with review',
    `attempt ${attempt.attempt_id}`,
    200,
    r,
    r.body && r.body.review.length === 5 && r.body.review[0].correct_option
  );

  r = await call('GET', `/attempts/${attempt.attempt_id}/result`, null, perfect.token);
  check(next(), 'Results', "Student views another student's result", 'different student token', 403, r);

  r = await call('GET', `/attempts/${attempt.attempt_id}/result`, null, adminToken);
  check(next(), 'Results', 'Admin views any result', 'admin token', 200, r);

  r = await call('GET', '/attempts/999999/result', null, adminToken);
  check(next(), 'Results', 'Result of attempt that does not exist', 'id = 999999', 404, r);

  r = await call('GET', `/exams/${examId}/ranklist`, null, anita.token);
  const sorted = r.body && r.body.rows.every((row, i, a) => i === 0 || a[i - 1].score >= row.score);
  check(
    next(),
    'Results',
    'Rank list sorted by score (highest first)',
    `exam ${examId}`,
    200,
    r,
    sorted && r.body.rows[0].student_name === 'Priya Perfect' && r.body.rows[0].position === 1
  );

  r = await call('GET', '/attempts', null, adminToken);
  check(
    next(),
    'Results',
    'Admin lists all results',
    'admin token',
    200,
    r,
    r.body && r.body.items.length >= 3 && r.body.total >= 3
  );

  r = await call('GET', '/attempts/mine', null, anita.token);
  check(next(), 'Results', 'Student lists own results', 'student token', 200, r, r.body && r.body.length === 1);

  // ---------- Analytics ----------
  r = await call('GET', '/analytics/overview', null, anita.token);
  check(next(), 'Analytics', 'Student opens analytics overview', 'student token', 403, r);

  r = await call('GET', '/analytics/overview', null, adminToken);
  check(
    next(),
    'Analytics',
    'Admin opens analytics overview (one line per exam)',
    'admin token',
    200,
    r,
    r.body && r.body.some((row) => row.exam_id === examId && row.attempts >= 3)
  );

  r = await call('GET', `/analytics/exams/${examId}`, null, adminToken);
  const bandTotal = r.body && r.body.distribution.reduce((sum, b) => sum + b.students, 0);
  check(
    next(),
    'Analytics',
    'Exam analysis: 5 score bands add up to the attempts',
    `exam ${examId}`,
    200,
    r,
    r.body && r.body.distribution.length === 5 && bandTotal === r.body.attempts
  );

  check(
    next(),
    'Analytics',
    'Exam analysis: highest score is 100% and pass rate is a percentage',
    `exam ${examId}`,
    200,
    r,
    r.body && r.body.highest_percentage === 100 && r.body.pass_rate >= 0 && r.body.pass_rate <= 100
  );

  const hardestFirst =
    r.body && r.body.questions.every((q, i, a) => i === 0 || a[i - 1].percent_correct <= q.percent_correct);
  check(
    next(),
    'Analytics',
    'Question analysis is sorted hardest first',
    `exam ${examId}`,
    200,
    r,
    r.body && r.body.questions.length > 0 && hardestFirst
  );

  // A student's own analysis
  r = await call('GET', '/analytics/me', null, anita.token);
  const mine = r.body;
  check(
    next(),
    'Analytics',
    'Student opens own analysis: totals, subjects and 3 difficulty levels',
    'student token',
    200,
    r,
    mine && mine.attempts === 1 && mine.exams.length === 1 && mine.difficulty.length === 3 && mine.subjects.length === 1
  );

  check(
    next(),
    'Analytics',
    'Student analysis: rank is between 1 and the number of participants',
    'student token',
    200,
    r,
    mine && mine.exams[0].rank_position >= 1 && mine.exams[0].rank_position <= mine.exams[0].participants
  );

  const newcomer = await registerStudent('Nina Newcomer', `nina.${run}@example.com`);
  r = await call('GET', '/analytics/me', null, newcomer.token);
  check(
    next(),
    'Analytics',
    'Student with no submitted exam gets an empty analysis',
    'new student',
    200,
    r,
    r.body && r.body.attempts === 0 && r.body.average_percentage === null && r.body.exams.length === 0
  );

  r = await call('GET', '/analytics/me', null, adminToken);
  check(next(), 'Analytics', 'Admin cannot use the student analysis endpoint', 'admin token', 403, r);

  r = await call('GET', '/analytics/me');
  check(next(), 'Analytics', 'Student analysis without a token', 'no Authorization header', 401, r);

  r = await call('GET', '/analytics/exams/abc', null, adminToken);
  check(next(), 'Analytics', 'Analysis with non-numeric exam id', 'id = abc', 400, r);

  r = await call('GET', '/analytics/exams/999999', null, adminToken);
  check(next(), 'Analytics', 'Analysis of an exam that does not exist', 'id = 999999', 404, r);

  // ---------- Option shuffling ----------
  const keysOf = (question) => question.options.map((o) => o.key).join('');
  const isPermutation = (keys) => keys.split('').sort().join('') === 'ABCD';

  const shuffleExam = await call(
    'POST',
    '/exams',
    { title: `Shuffle On ${run}`, subject_id: subjectId, duration_minutes: 10, num_questions: 5 },
    adminToken
  );
  const shuffler = await registerStudent('Sheela Shuffle', `sheela.${run}@example.com`);
  r = await call('POST', `/exams/${shuffleExam.body.id}/start`, null, shuffler.token);
  const shuffled = r.body;
  check(
    next(),
    'Shuffling',
    'Options come as a list with a letter and text; no flat option_a fields',
    'shuffle on (default)',
    201,
    r,
    shuffled.questions.every(
      (q) => isPermutation(keysOf(q)) && q.options.every((o) => o.text) && q.option_a === undefined
    )
  );
  check(
    next(),
    'Shuffling',
    'Order is really shuffled (not A B C D for every question)',
    '5 questions',
    201,
    r,
    shuffled.questions.some((q) => keysOf(q) !== 'ABCD')
  );

  r = await call('POST', `/exams/${shuffleExam.body.id}/start`, null, shuffler.token);
  check(
    next(),
    'Shuffling',
    'Resuming the exam keeps the same option order',
    'start again',
    200,
    r,
    JSON.stringify(r.body.questions.map(keysOf)) === JSON.stringify(shuffled.questions.map(keysOf))
  );

  // The question bank holds the truth: option text for a key must match what was shown
  const [[firstRow]] = await pool.query('SELECT option_a, option_b, option_c, option_d FROM questions WHERE id = ?', [
    shuffled.questions[0].id,
  ]);
  const textMatches = shuffled.questions[0].options.every((o) => o.text === firstRow[`option_${o.key.toLowerCase()}`]);
  check(
    next(),
    'Shuffling',
    'Each shuffled option keeps its own text',
    'compare with the question bank',
    200,
    { status: 200, body: null },
    textMatches
  );

  // Pick the correct ORIGINAL letter for every question: the score must be full marks
  const [shuffledCorrect] = await pool.query(
    `SELECT aa.question_id, q.correct_option FROM attempt_answers aa
       JOIN questions q ON q.id = aa.question_id WHERE aa.attempt_id = ?`,
    [shuffled.attempt_id]
  );
  r = await call(
    'POST',
    `/attempts/${shuffled.attempt_id}/submit`,
    { answers: shuffledCorrect.map((c) => ({ question_id: c.question_id, selected_option: c.correct_option })) },
    shuffler.token
  );
  check(
    next(),
    'Shuffling',
    'Scoring does not depend on the display order',
    'all correct letters on a shuffled exam',
    200,
    r,
    r.body && r.body.score === 5
  );

  r = await call('GET', `/attempts/${shuffled.attempt_id}/result`, null, shuffler.token);
  check(
    next(),
    'Shuffling',
    'Result review shows the options in the order the student saw',
    'review vs exam',
    200,
    r,
    JSON.stringify(r.body.review.map(keysOf)) === JSON.stringify(shuffled.questions.map(keysOf)) &&
      r.body.review.every((q) => q.correct_option && q.option_a === undefined)
  );

  const fixedExam = await call(
    'POST',
    '/exams',
    {
      title: `Shuffle Off ${run}`,
      subject_id: subjectId,
      duration_minutes: 10,
      num_questions: 5,
      shuffle_options: false,
    },
    adminToken
  );
  r = await call('POST', `/exams/${fixedExam.body.id}/start`, null, shuffler.token);
  check(
    next(),
    'Shuffling',
    'Exam with shuffle_options = false keeps A B C D',
    'shuffle off',
    201,
    r,
    r.body.questions.every((q) => keysOf(q) === 'ABCD')
  );

  r = await call(
    'POST',
    '/exams',
    {
      title: `Bad Shuffle ${run}`,
      subject_id: subjectId,
      duration_minutes: 10,
      num_questions: 5,
      shuffle_options: 'yes',
    },
    adminToken
  );
  check(next(), 'Shuffling', 'shuffle_options must be true or false', 'shuffle_options = "yes"', 400, r);

  r = await call('GET', '/exams', null, adminToken);
  check(
    next(),
    'Shuffling',
    'Exam list tells whether options are shuffled',
    'GET /exams',
    200,
    r,
    r.body.find((e) => e.id === fixedExam.body.id).shuffle_options === 0 &&
      r.body.find((e) => e.id === shuffleExam.body.id).shuffle_options === 1
  );

  // ---------- Autosave ----------
  const saverExam = await call(
    'POST',
    '/exams',
    { title: `Autosave Exam ${run}`, subject_id: subjectId, duration_minutes: 10, num_questions: 3 },
    adminToken
  );
  const sana = await registerStudent('Sana Saver', `sana.${run}@example.com`);
  const sanaStart = await call('POST', `/exams/${saverExam.body.id}/start`, null, sana.token);
  const sanaAttempt = sanaStart.body.attempt_id;
  const [sq1, sq2] = sanaStart.body.questions;

  r = await call('PUT', `/attempts/${sanaAttempt}/answers/${sq1.id}`, { selected_option: 'C' }, sana.token);
  check(
    next(),
    'Autosave',
    'Save one answer while the exam runs',
    'selected_option = C',
    200,
    r,
    r.body && r.body.saved === true
  );

  r = await call('POST', `/exams/${saverExam.body.id}/start`, null, sana.token);
  check(
    next(),
    'Autosave',
    'Saved answer comes back when the exam is resumed',
    'start again',
    200,
    r,
    r.body && r.body.questions.find((q) => q.id === sq1.id).selected_option === 'C'
  );

  r = await call('PUT', `/attempts/${sanaAttempt}/answers/${sq1.id}`, { selected_option: 'E' }, sana.token);
  check(next(), 'Autosave', 'Invalid option letter', 'selected_option = E', 400, r);

  r = await call('PUT', `/attempts/${sanaAttempt}/answers/abc`, { selected_option: 'A' }, sana.token);
  check(next(), 'Autosave', 'Invalid question id', 'questionId = abc', 400, r);

  r = await call('PUT', `/attempts/${sanaAttempt}/answers/999999`, { selected_option: 'A' }, sana.token);
  check(next(), 'Autosave', 'Question that is not part of the exam', 'questionId = 999999', 404, r);

  r = await call('PUT', `/attempts/${sanaAttempt}/answers/${sq1.id}`, { selected_option: 'A' }, racer.token);
  check(next(), 'Autosave', 'Another student cannot save into this attempt', 'other student token', 403, r);

  r = await call('PUT', `/attempts/${sanaAttempt}/answers/${sq1.id}`, { selected_option: 'A' }, adminToken);
  check(next(), 'Autosave', 'Admin cannot autosave', 'admin token', 403, r);

  r = await call('PUT', `/attempts/${sanaAttempt}/answers/${sq1.id}`, { selected_option: 'A' });
  check(next(), 'Autosave', 'Autosave without token', 'no token', 401, r);

  await call('PUT', `/attempts/${sanaAttempt}/answers/${sq2.id}`, { selected_option: 'B' }, sana.token);
  r = await call('POST', `/attempts/${sanaAttempt}/submit`, { answers: [] }, sana.token);
  check(next(), 'Autosave', 'Submit uses the autosaved answers', 'answers = []', 200, r, r.body && r.body.total === 3);

  r = await call('PUT', `/attempts/${sanaAttempt}/answers/${sq1.id}`, { selected_option: 'A' }, sana.token);
  check(next(), 'Autosave', 'Cannot autosave after submitting', 'attempt already submitted', 409, r);

  // ---------- Search, paging and export ----------
  r = await call('GET', '/questions?page=1&limit=2', null, adminToken);
  check(
    next(),
    'Paging',
    'Question bank: first page of 2',
    'page=1&limit=2',
    200,
    r,
    r.body && r.body.items.length === 2 && r.body.total >= 30 && r.body.pages >= 15
  );

  r = await call('GET', '/questions?limit=0', null, adminToken);
  check(next(), 'Paging', 'Boundary: limit 0', 'limit=0', 400, r);

  r = await call('GET', '/questions?limit=101', null, adminToken);
  check(next(), 'Paging', 'Boundary: limit 101', 'limit=101', 400, r);

  r = await call('GET', '/questions?page=abc', null, adminToken);
  check(next(), 'Paging', 'Page is not a number', 'page=abc', 400, r);

  r = await call('GET', `/questions?search=${encodeURIComponent('Sample question number 3')}`, null, adminToken);
  check(
    next(),
    'Paging',
    'Search the question bank',
    'search=Sample question number 3',
    200,
    r,
    r.body && r.body.total >= 1 && r.body.items.every((q) => q.question_text.includes('number 3'))
  );

  r = await call('GET', '/questions?search=zzzz-no-such-text', null, adminToken);
  check(
    next(),
    'Paging',
    'Search with no match',
    'search=zzzz-no-such-text',
    200,
    r,
    r.body && r.body.total === 0 && r.body.pages === 1
  );

  r = await call('GET', `/questions?subject_id=${subjectId}&limit=100`, null, adminToken);
  check(
    next(),
    'Paging',
    'Filter by subject',
    `subject_id=${subjectId}`,
    200,
    r,
    r.body && r.body.items.length > 0 && r.body.items.every((q) => q.subject_id === subjectId)
  );

  r = await call('GET', '/attempts?limit=1', null, adminToken);
  check(
    next(),
    'Paging',
    'Results: one per page',
    'limit=1',
    200,
    r,
    r.body && r.body.items.length === 1 && r.body.total >= 4
  );

  r = await call('GET', '/attempts?search=Sana%20Saver', null, adminToken);
  check(
    next(),
    'Paging',
    'Results: search by student name',
    'search=Sana Saver',
    200,
    r,
    r.body && r.body.total >= 1 && r.body.items.every((a) => a.student_name === 'Sana Saver')
  );

  r = await call('GET', `/attempts?exam_id=${saverExam.body.id}`, null, adminToken);
  check(
    next(),
    'Paging',
    'Results: filter by exam',
    `exam_id=${saverExam.body.id}`,
    200,
    r,
    r.body && r.body.total === 1
  );

  r = await call('GET', '/attempts?exam_id=abc', null, adminToken);
  check(next(), 'Paging', 'Results: bad exam id', 'exam_id=abc', 400, r);

  const exportRes = await fetch(`${BASE}/attempts/export?search=Sana`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const exportText = await exportRes.text();
  check(
    next(),
    'Export',
    'Admin downloads results as CSV',
    'GET /attempts/export?search=Sana',
    200,
    { status: exportRes.status, body: null },
    (exportRes.headers.get('content-type') || '').includes('text/csv') &&
      exportText.startsWith('Student,Email,Exam,Score,Total,Percentage,Submitted at') &&
      exportText.includes('Sana Saver')
  );

  r = await call('GET', '/attempts/export', null, sana.token);
  check(next(), 'Export', 'Student cannot export', 'student token', 403, r);

  // ---------- CSV import ----------
  const header = 'question,option_a,option_b,option_c,option_d,correct,difficulty';
  const goodCsv = `${header}\r\n"Which symbol, in SQL, selects every column?",*,#,%,&,A,easy\r\nWhat does HTTP stand for?,HyperText Transfer Protocol,High Transfer Text Process,Host Text Transport Package,None,A,MEDIUM\r\n`;
  r = await call('POST', '/questions/import', { subject_id: subjectId, csv: goodCsv }, adminToken);
  check(
    next(),
    'CSV import',
    'Import 2 valid questions (quoted comma, lower-case difficulty)',
    '2 rows',
    201,
    r,
    r.body && r.body.imported === 2
  );

  r = await call('GET', `/questions?search=${encodeURIComponent('in SQL, selects')}`, null, adminToken);
  check(
    next(),
    'CSV import',
    'Imported question keeps the comma inside quotes',
    'search',
    200,
    r,
    r.body && r.body.total === 1 && r.body.items[0].difficulty === 'EASY'
  );

  const badCsv = `${header}\nGood question here?,a,b,c,d,A,EASY\nBad one?,a,b,c,d,Z,EASY\n`;
  const beforeBad = await call('GET', `/questions?subject_id=${subjectId}&limit=1`, null, adminToken);
  r = await call('POST', '/questions/import', { subject_id: subjectId, csv: badCsv }, adminToken);
  check(
    next(),
    'CSV import',
    'One bad row rejects the whole file and names the row',
    'correct = Z on line 3',
    400,
    r,
    r.body && r.body.details && r.body.details[0].row === 3
  );
  const afterBad = await call('GET', `/questions?subject_id=${subjectId}&limit=1`, null, adminToken);
  check(
    next(),
    'CSV import',
    'Nothing was saved from the rejected file',
    'count before = after',
    200,
    afterBad,
    afterBad.body.total === beforeBad.body.total
  );

  r = await call('POST', '/questions/import', { subject_id: subjectId, csv: 'question,option_a\nQ?,a' }, adminToken);
  check(next(), 'CSV import', 'Missing columns', 'header has 2 of 7 columns', 400, r);

  r = await call('POST', '/questions/import', { subject_id: subjectId, csv: '   ' }, adminToken);
  check(next(), 'CSV import', 'Empty file', 'csv = spaces', 400, r);

  r = await call('POST', '/questions/import', { subject_id: subjectId, csv: header }, adminToken);
  check(next(), 'CSV import', 'Header only, no questions', 'header line only', 400, r);

  r = await call('POST', '/questions/import', { subject_id: 999999, csv: goodCsv }, adminToken);
  check(next(), 'CSV import', 'Unknown subject', 'subject 999999', 400, r);

  r = await call('POST', '/questions/import', { subject_id: subjectId, csv: goodCsv }, anita.token);
  check(next(), 'CSV import', 'Student cannot import', 'student token', 403, r);

  // ---------- Change password ----------
  const pwUser = await registerStudent('Pooja Password', `pooja.${run}@example.com`);
  r = await call('PUT', '/auth/password', { current_password: 'Wrong@123', new_password: 'Newpass12' }, pwUser.token);
  check(next(), 'Account', 'Wrong current password', 'current = Wrong@123', 400, r);

  r = await call('PUT', '/auth/password', { current_password: 'Student@123', new_password: 'short1' }, pwUser.token);
  check(next(), 'Account', 'New password too weak', 'new = short1', 400, r);

  r = await call(
    'PUT',
    '/auth/password',
    { current_password: 'Student@123', new_password: 'Student@123' },
    pwUser.token
  );
  check(next(), 'Account', 'New password same as the old one', 'new = current', 400, r);

  r = await call('PUT', '/auth/password', { current_password: 'Student@123', new_password: 'Newpass12' });
  check(next(), 'Account', 'Change password without token', 'no token', 401, r);

  r = await call('PUT', '/auth/password', { current_password: 'Student@123', new_password: 'Newpass12' }, pwUser.token);
  check(next(), 'Account', 'Change password', 'Student@123 -> Newpass12', 200, r);

  r = await call('POST', '/auth/login', { email: `pooja.${run}@example.com`, password: 'Student@123' });
  check(next(), 'Account', 'Old password no longer works', 'login with old password', 401, r);

  r = await call('POST', '/auth/login', { email: `pooja.${run}@example.com`, password: 'Newpass12' });
  check(next(), 'Account', 'New password works', 'login with new password', 200, r, r.body && r.body.token);

  // ---------- Security headers and API docs ----------
  const healthRes = await fetch(`${BASE}/health`);
  check(
    next(),
    'Security',
    'Helmet security headers are sent',
    'GET /health',
    200,
    { status: healthRes.status, body: null },
    healthRes.headers.get('x-content-type-options') === 'nosniff' && !healthRes.headers.get('x-powered-by')
  );

  const docsRes = await fetch(`${BASE}/docs/`);
  check(
    next(),
    'Security',
    'Swagger UI is served',
    'GET /api/docs/',
    200,
    { status: docsRes.status, body: null },
    (docsRes.headers.get('content-type') || '').includes('text/html')
  );

  // ---------- Integrity ----------
  const usedQuestion = attempt.questions[0].id;
  r = await call('DELETE', `/questions/${usedQuestion}`, null, adminToken);
  check(next(), 'Integrity', 'Delete a question already used in an attempt', 'foreign key protection', 409, r);

  r = await call('POST', '/auth/login', null, null, '{bad json');
  check(next(), 'Integrity', 'Malformed JSON body', '{bad json', 400, r);

  r = await call('GET', '/does-not-exist', null, adminToken);
  check(next(), 'Integrity', 'Unknown route', 'GET /does-not-exist', 404, r);

  const [[hashRow]] = await pool.query('SELECT password_hash FROM users WHERE email = ?', [email1]);
  const hashed = hashRow.password_hash.startsWith('$2') && !hashRow.password_hash.includes('Student@123');
  results.push({
    id: ++n,
    group: 'Integrity',
    description: 'Password is stored as a bcrypt hash',
    input: 'users.password_hash',
    expected: 'bcrypt hash',
    actual: hashRow.password_hash.slice(0, 20) + '...',
    message: '',
    passed: Boolean(hashed),
  });
  console.log(`${hashed ? 'PASS' : 'FAIL'}  TC${String(n).padStart(2, '0')}  Password stored as bcrypt hash`);

  const passed = results.filter((t) => t.passed).length;
  console.log(`\n${passed} of ${results.length} test cases passed`);

  fs.writeFileSync(path.join(__dirname, '../../docs/api-test-results.json'), JSON.stringify(results, null, 2));
  await pool.end();
  process.exit(passed === results.length ? 0 : 1);
}

main().catch((err) => {
  console.error('Test run crashed:', err);
  process.exit(1);
});
