import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Alert from '../components/Alert';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../services/api';
import { RankRow, ResultDetails } from '../types';

export default function ResultPage() {
  const { attemptId } = useParams();
  const { user } = useAuth();
  const [result, setResult] = useState<ResultDetails | null>(null);
  const [ranks, setRanks] = useState<RankRow[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api<ResultDetails>('GET', `/attempts/${attemptId}/result`)
      .then((data) => {
        setResult(data);
        return api<{ rows: RankRow[] }>('GET', `/exams/${data.exam_id}/ranklist`);
      })
      .then((data) => setRanks(data.rows))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load the result'));
  }, [attemptId]);

  // The app is dark. For printing (and "Save as PDF") switch to the light colours, then switch
  // back. The browser sends these events for Ctrl+P and for the button below.
  useEffect(() => {
    const html = document.documentElement;
    const beforePrint = () => html.classList.remove('dark');
    const afterPrint = () => html.classList.add('dark');
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);
    return () => {
      window.removeEventListener('beforeprint', beforePrint);
      window.removeEventListener('afterprint', afterPrint);
      afterPrint();
    };
  }, []);

  // Opens the print dialog; choosing "Save as PDF" there gives the PDF. The page title becomes
  // the suggested file name.
  function handleSavePdf() {
    if (!result) return;
    const oldTitle = document.title;
    document.title = `ExamHub result - ${result.title}`;
    window.print();
    document.title = oldTitle;
  }

  if (error) {
    return (
      <div className="mx-auto mt-10 max-w-lg text-center">
        <Alert type="error" message={error} />
        <Link to="/" className="btn-secondary">
          Back to home
        </Link>
      </div>
    );
  }
  if (!result) return <p className="p-8 text-center text-ink/65">Loading result...</p>;

  const passed = result.percentage >= 40;
  const letters = ['A', 'B', 'C', 'D'] as const;

  return (
    <div className="space-y-8">
      {/* Only visible on paper / in the PDF */}
      <div className="hidden print:block">
        <p className="font-display text-2xl font-bold">ExamHub result report</p>
        <p className="text-sm">
          {user?.name}, printed on {new Date().toLocaleDateString()}
        </p>
      </div>

      <div className="flex justify-end print:hidden">
        <button className="btn-secondary" onClick={handleSavePdf}>
          Save as PDF
        </button>
      </div>

      {/* Score summary */}
      <section
        className={`grid gap-6 rounded-xl p-6 text-white shadow-lg sm:grid-cols-[1fr_auto] sm:items-end sm:p-8 ${passed ? 'bg-gradient-to-br from-emerald-500 via-teal-500 to-sky-500' : 'bg-gradient-to-br from-rose-500 via-orange-500 to-amber-500'}`}
      >
        <div>
          <h1 className="sr-only">
            You scored {result.score} out of {result.total}
          </h1>
          <p className="text-white/90">{result.title}</p>
          <p className="font-display text-7xl font-extrabold leading-none tabular-nums" aria-hidden="true">
            {result.score}
            <span className="text-white/60">/{result.total}</span>
          </p>
          <p className="mt-3 text-sm text-white/90">Pass mark is 40%</p>
        </div>
        <div className="rounded-lg bg-surface px-6 py-3 text-center text-ink shadow">
          <div className="font-display text-3xl font-bold">{result.percentage}%</div>
          <div
            className={`text-sm font-semibold ${passed ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-rose-300'}`}
          >
            {passed ? 'Passed' : 'Not passed'}
          </div>
        </div>
      </section>

      {/* Rank list */}
      <section>
        <h2 className="mb-3 text-2xl font-bold">Rank list</h2>
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-gradient-to-r from-indigo-700 to-violet-600 text-white">
              <tr>
                <th className="px-4 py-3 font-medium">Rank</th>
                <th className="px-4 py-3 font-medium">Student</th>
                <th className="px-4 py-3 font-medium">Score</th>
                <th className="px-4 py-3 font-medium">Time taken</th>
              </tr>
            </thead>
            <tbody>
              {ranks.map((row) => (
                <tr
                  key={row.user_id}
                  className={`border-t border-rule ${row.user_id === user?.id ? 'bg-amber-100 font-semibold dark:bg-violet-500/25' : ''}`}
                >
                  <td className="px-4 py-3 font-display text-lg font-bold">{row.position}</td>
                  <td className="px-4 py-3">
                    {row.student_name}
                    {row.user_id === user?.id && ' (you)'}
                  </td>
                  <td className="px-4 py-3">
                    {row.score} / {row.total}
                  </td>
                  <td className="px-4 py-3">
                    {Math.floor(row.seconds_taken / 60)}m {row.seconds_taken % 60}s
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Answer review */}
      <section>
        <h2 className="mb-3 text-2xl font-bold">Answer review</h2>
        <div className="space-y-4">
          {result.review.map((item, index) => {
            const correct = item.selected_option === item.correct_option;
            return (
              <article key={item.id} className="card break-inside-avoid">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-sans text-base font-semibold">
                    <span className="mr-2 text-indigo-700 dark:text-indigo-300">Q{index + 1}.</span>
                    {item.question_text}
                  </h3>
                  <span
                    className={`shrink-0 rounded-full px-3 py-0.5 text-sm font-semibold ${item.selected_option === null ? 'bg-ink/10 text-ink/70' : correct ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300' : 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-rose-300'}`}
                  >
                    {item.selected_option === null ? 'Not answered' : correct ? 'Correct' : 'Wrong'}
                  </span>
                </div>
                <ul className="mt-3 space-y-1 text-sm">
                  {item.options.map((option, position) => {
                    const letter = letters[position];
                    const isCorrect = option.key === item.correct_option;
                    const isChosen = option.key === item.selected_option;
                    return (
                      <li
                        key={option.key}
                        className={`flex items-center gap-3 rounded-md px-3 py-2 ${isCorrect ? 'bg-emerald-50 dark:bg-emerald-500/15' : isChosen ? 'bg-red-50 dark:bg-red-500/15' : ''}`}
                      >
                        <span
                          className={`bubble h-7 w-7 text-xs ${isCorrect ? 'border-emerald-700 bg-emerald-700 text-white' : isChosen ? 'border-red-700 bg-red-700 text-white' : ''}`}
                        >
                          {letter}
                        </span>
                        <span>{option.text}</span>
                        {isCorrect && (
                          <span className="ml-auto text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                            Correct answer
                          </span>
                        )}
                        {isChosen && !isCorrect && (
                          <span className="ml-auto text-xs font-semibold text-red-700 dark:text-rose-300">
                            Your answer
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      <Link to="/" className="btn-secondary print:hidden">
        Back to dashboard
      </Link>
    </div>
  );
}
