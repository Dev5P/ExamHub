// Fills the app with 10 demo students who have taken exams, so the analytics pages have data to show.
// Needs the API running and the normal seed done first:   npm run seed   then   npm run seed:demo
// Every demo student logs in as  <first name>@student.com  with password  Student@123
require('dotenv').config();
const pool = require('../src/config/db');
const base = `http://localhost:${process.env.PORT || 5000}/api`;
async function call(method, url, body, token) {
  const r = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: r.status === 204 ? null : await r.json() };
}
async function main() {
  const admin = (await call('POST', '/auth/login', { email: 'admin@exam.com', password: 'Admin@123' })).body.token;
  const questions = (await call('GET', '/questions?limit=100', null, admin)).body.items;
  const correct = Object.fromEntries(questions.map((q) => [q.id, q.correct_option]));
  const names = [
    'Aarav Mehta',
    'Diya Nair',
    'Kabir Shah',
    'Meera Iyer',
    'Rohan Das',
    'Sneha Pillai',
    'Vikram Rao',
    'Ananya Roy',
    'Ishaan Gupta',
    'Tara Menon',
  ];
  // chance of answering correctly, and chance of skipping, per student
  const profile = [
    [1, 0],
    [0.9, 0],
    [0.8, 0],
    [0.7, 0.1],
    [0.6, 0],
    [0.5, 0.1],
    [0.4, 0],
    [0.3, 0.2],
    [0.2, 0],
    [0.1, 0.2],
  ];
  let seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < names.length; i++) {
    const email = `${names[i].split(' ')[0].toLowerCase()}@student.com`;
    const reg = await call('POST', '/auth/register', { name: names[i], email, password: 'Student@123' });
    const token = reg.body.token;
    for (const examId of [1, 2]) {
      if (examId === 2 && i % 3 === 2) continue; // not everyone attempts exam 2
      const start = await call('POST', `/exams/${examId}/start`, null, token);
      const answers = [];
      for (const q of start.body.questions) {
        if (rnd() < profile[i][1]) continue; // skipped
        const right = rnd() < profile[i][0];
        const wrong = ['A', 'B', 'C', 'D'].filter((o) => o !== correct[q.id]);
        answers.push({ question_id: q.id, selected_option: right ? correct[q.id] : wrong[Math.floor(rnd() * 3)] });
      }
      const sub = await call('POST', `/attempts/${start.body.attempt_id}/submit`, { answers }, token);
      console.log(names[i], 'exam', examId, sub.status, sub.body.score + '/' + sub.body.total);
    }
  }

  // The demo students submit within a second, so give every attempt a believable duration
  // (2.5 to 9.5 minutes) to make the "time taken" columns look realistic.
  await pool.query(
    'UPDATE attempts SET started_at = submitted_at - INTERVAL (150 + MOD(id * 97, 420)) SECOND WHERE submitted_at IS NOT NULL'
  );
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
