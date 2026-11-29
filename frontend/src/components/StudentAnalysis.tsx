import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { StudentAnalysis as Analysis } from '../types';

// Colour of a bar: red below 40%, amber below 70%, green from 70% up
function barColour(percent: number): string {
  if (percent < 40) return 'bg-rose-500';
  if (percent < 70) return 'bg-amber-400';
  return 'bg-emerald-500';
}

// A horizontal bar with a label on the left and the value on the right
function BarRow({ label, percent, note }: { label: string; percent: number; note: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-ink/70">{note}</span>
      </div>
      <div className="h-3 overflow-hidden rounded bg-ink/15">
        <div className={`h-full ${barColour(percent)}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function StatCard({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="card relative overflow-hidden">
      <div className={`absolute inset-x-0 top-0 h-1 ${accent}`} />
      <div className="text-sm text-ink/65">{label}</div>
      <div className="mt-1 font-display text-2xl font-semibold">{value}</div>
    </div>
  );
}

export default function StudentAnalysis() {
  const [data, setData] = useState<Analysis | null>(null);

  // If this request fails the section stays hidden; the rest of the dashboard still works
  useEffect(() => {
    api<Analysis>('GET', '/analytics/me')
      .then(setData)
      .catch(() => setData(null));
  }, []);

  if (!data || data.attempts === 0) return null;

  return (
    <section className="mt-12">
      <h2 className="mb-1 text-2xl font-bold">My performance</h2>
      <p className="mb-4 text-sm text-ink/70">
        Based on your {data.attempts} submitted exam{data.attempts === 1 ? '' : 's'}. You pass an exam with{' '}
        {data.pass_percentage}% or more.
      </p>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Exams taken" value={String(data.attempts)} accent="bg-indigo-500" />
        <StatCard label="Average score" value={`${data.average_percentage}%`} accent="bg-sky-500" />
        <StatCard label="Best score" value={`${data.best_percentage}%`} accent="bg-amber-400" />
        <StatCard label="Exams passed" value={`${data.passed} of ${data.attempts}`} accent="bg-emerald-500" />
      </div>

      {data.strongest_subject && data.weakest_subject && (
        <p className="mb-6 rounded-lg border border-violet-500/30 bg-violet-500/10 p-4 text-sm">
          Your strongest subject is <strong>{data.strongest_subject}</strong>. The one to practise most is{' '}
          <strong>{data.weakest_subject}</strong>.
        </p>
      )}

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        {/* Score of each exam, oldest first, so you can see if you are improving */}
        <div className="card">
          <h3 className="mb-4 font-semibold">Score in each exam (oldest first)</h3>
          <div className="flex h-40 items-end gap-3">
            {data.exams.map((exam) => (
              <div
                key={exam.attempt_id}
                className="flex h-full flex-1 flex-col justify-end text-center"
                aria-label={`${exam.title}: ${exam.percentage}%`}
              >
                <div className="mb-1 text-sm font-semibold">{exam.percentage}%</div>
                <div
                  className={`rounded-t ${barColour(exam.percentage)}`}
                  style={{ height: `${exam.percentage}%`, minHeight: '4px' }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-3">
            {data.exams.map((exam) => (
              <div key={exam.attempt_id} className="flex-1 truncate text-center text-xs text-ink/65" title={exam.title}>
                {exam.title.split(' - ')[0]}
              </div>
            ))}
          </div>
        </div>

        {/* Easy, medium and hard questions */}
        <div className="card">
          <h3 className="mb-4 font-semibold">Accuracy by question difficulty</h3>
          <div className="space-y-4">
            {data.difficulty.map((d) => (
              <BarRow
                key={d.difficulty}
                label={d.difficulty.charAt(0) + d.difficulty.slice(1).toLowerCase()}
                percent={d.percent_correct}
                note={d.asked === 0 ? 'none yet' : `${d.correct} of ${d.asked} correct (${d.percent_correct}%)`}
              />
            ))}
          </div>
          {data.subjects.length > 0 && (
            <>
              <h3 className="mb-4 mt-6 font-semibold">Average by subject</h3>
              <div className="space-y-4">
                {data.subjects.map((s) => (
                  <BarRow
                    key={s.subject_name}
                    label={s.subject_name}
                    percent={s.average_percentage}
                    note={`${s.average_percentage}%`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* You against the class, with your rank */}
      <h3 className="mb-3 font-semibold">You compared with the class</h3>
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-gradient-to-r from-indigo-700 to-violet-600 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Exam</th>
              <th className="px-4 py-3 font-medium">Your score</th>
              <th className="px-4 py-3 font-medium">Class average</th>
              <th className="px-4 py-3 font-medium">Rank</th>
              <th className="px-4 py-3">
                <span className="sr-only">Action</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.exams.map((exam) => {
              const difference = exam.percentage - exam.class_average;
              return (
                <tr key={exam.attempt_id} className="border-t border-rule">
                  <td className="px-4 py-3 font-medium">{exam.title}</td>
                  <td className="px-4 py-3">
                    {exam.percentage}%{' '}
                    <span className={difference >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                      ({difference >= 0 ? '+' : ''}
                      {difference} vs class)
                    </span>
                  </td>
                  <td className="px-4 py-3">{exam.class_average}%</td>
                  <td className="px-4 py-3">
                    {exam.rank_position} of {exam.participants}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/result/${exam.attempt_id}`}
                      className="font-semibold text-indigo-700 underline dark:text-indigo-300"
                    >
                      Review
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
