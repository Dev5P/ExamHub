import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { themeForSubject } from '../utils/colors';
import Alert from '../components/Alert';
import StudentAnalysis from '../components/StudentAnalysis';
import { api, ApiError } from '../services/api';
import { Exam, MyResult } from '../types';

export default function StudentDashboard() {
  const navigate = useNavigate();
  const [exams, setExams] = useState<Exam[]>([]);
  const [results, setResults] = useState<MyResult[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api<Exam[]>('GET', '/exams'), api<MyResult[]>('GET', '/attempts/mine')])
      .then(([examList, resultList]) => {
        setExams(examList);
        setResults(resultList);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load data'))
      .finally(() => setLoading(false));
  }, []);

  function renderAction(exam: Exam) {
    if (exam.attempt_status === 'SUBMITTED') {
      return (
        <Link to={`/result/${exam.attempt_id}`} className="btn-secondary">
          View result
        </Link>
      );
    }
    const label = exam.attempt_status === 'IN_PROGRESS' ? 'Resume exam' : 'Start exam';
    return (
      <button className="btn-primary" onClick={() => navigate(`/exam/${exam.id}`)}>
        {label}
      </button>
    );
  }

  return (
    <div>
      <section className="mb-8 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-500 p-6 text-white shadow-lg shadow-indigo-900/20 sm:p-8">
        <h1 className="text-4xl font-bold">Your exams</h1>
        <p className="mt-1 text-white/90">Each exam can be attempted once. The timer starts as soon as you begin.</p>
      </section>

      <Alert type="error" message={error} />
      {loading && <p className="text-ink/70">Loading exams...</p>}
      {!loading && exams.length === 0 && (
        <p className="rounded-lg border border-dashed border-indigo-300 bg-surface p-6 text-ink/70">
          No exams yet. Your admin will schedule one soon.
        </p>
      )}

      {exams.length > 0 && (
        <ul className="space-y-3">
          {exams.map((exam) => {
            const theme = themeForSubject(exam.subject_id);
            return (
              <li
                key={exam.id}
                className={`flex flex-wrap items-center justify-between gap-4 rounded-lg border border-l-8 border-indigo-100 dark:border-white/10 bg-surface p-5 shadow-md shadow-indigo-900/5 ${theme.stripe}`}
              >
                <div>
                  <span className={`rounded-full px-3 py-0.5 text-sm font-semibold ${theme.chip}`}>
                    {exam.subject_name}
                  </span>
                  <h2 className="mt-2 text-2xl font-bold">{exam.title}</h2>
                  <p className="mt-1 text-sm text-ink/70">
                    {exam.num_questions} questions, {exam.duration_minutes} minutes
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {exam.attempt_status === 'IN_PROGRESS' && (
                    <span className="rounded-full bg-mark px-3 text-night py-1 text-sm font-semibold">In progress</span>
                  )}
                  {exam.attempt_status === 'SUBMITTED' && (
                    <span className="rounded-full bg-emerald-100 dark:bg-emerald-500/20 px-3 py-1 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                      Submitted
                    </span>
                  )}
                  {renderAction(exam)}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="mb-3 mt-12 text-2xl font-bold">My results</h2>
      {results.length === 0 ? (
        <p className="text-sm text-ink/70">You have not completed any exam yet.</p>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-gradient-to-r from-indigo-700 to-violet-600 text-white">
              <tr>
                <th className="px-4 py-3 font-medium">Exam</th>
                <th className="px-4 py-3 font-medium">Subject</th>
                <th className="px-4 py-3 font-medium">Score</th>
                <th className="px-4 py-3 font-medium">Submitted</th>
                <th className="px-4 py-3">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="px-4 py-3 font-medium">{r.title}</td>
                  <td className="px-4 py-3">{r.subject_name}</td>
                  <td className="px-4 py-3 font-display text-lg font-bold">
                    {r.score} / {r.total}
                  </td>
                  <td className="px-4 py-3">{new Date(r.submitted_at).toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/result/${r.id}`}
                      className="font-semibold text-indigo-700 dark:text-indigo-300 underline"
                    >
                      Details
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <StudentAnalysis />
    </div>
  );
}
