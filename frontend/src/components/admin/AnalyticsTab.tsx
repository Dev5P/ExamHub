import { useEffect, useState } from 'react';
import Alert from '../Alert';
import { api, ApiError } from '../../services/api';
import { ExamAnalytics, ExamOverview } from '../../types';

// One colour per score band, from red (low scores) to green (high scores)
const bandColours = ['bg-rose-500', 'bg-orange-500', 'bg-amber-400', 'bg-teal-500', 'bg-emerald-500'];

// Colour of the "percent correct" bar: hard questions are red, easy ones green
function barColour(percent: number): string {
  if (percent < 40) return 'bg-rose-500';
  if (percent < 70) return 'bg-amber-400';
  return 'bg-emerald-500';
}

function formatTime(seconds: number | null): string {
  if (seconds === null) return '-';
  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}

// A small number card
function StatCard({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="card relative overflow-hidden">
      <div className={`absolute inset-x-0 top-0 h-1 ${accent}`} />
      <div className="text-sm text-ink/65">{label}</div>
      <div className="mt-1 font-display text-2xl font-semibold">{value}</div>
    </div>
  );
}

export default function AnalyticsTab() {
  const [overview, setOverview] = useState<ExamOverview[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [analytics, setAnalytics] = useState<ExamAnalytics | null>(null);
  const [error, setError] = useState('');

  // 1. Load the one-line-per-exam table and select the first exam that has submissions
  useEffect(() => {
    api<ExamOverview[]>('GET', '/analytics/overview')
      .then((rows) => {
        setOverview(rows);
        const firstWithData = rows.find((r) => r.attempts > 0) || rows[0];
        if (firstWithData) setSelectedId(firstWithData.exam_id);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load analytics'));
  }, []);

  // 2. Whenever the selected exam changes, load its full analysis
  useEffect(() => {
    if (selectedId === null) return;
    setError('');
    api<ExamAnalytics>('GET', `/analytics/exams/${selectedId}`)
      .then(setAnalytics)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load analytics'));
  }, [selectedId]);

  if (overview.length === 0 && !error) {
    return (
      <p className="text-sm text-ink/65">
        There are no exams yet. Create an exam and let students attempt it to see analytics.
      </p>
    );
  }

  const maxStudents = analytics ? Math.max(1, ...analytics.distribution.map((b) => b.students)) : 1;

  return (
    <section className="space-y-6">
      <Alert type="error" message={error} />

      {/* All exams at a glance */}
      <div>
        <h2 className="mb-3 font-semibold">All exams at a glance</h2>
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-gradient-to-r from-indigo-700 to-violet-600 text-white">
              <tr>
                <th className="px-4 py-3 font-medium">Exam</th>
                <th className="px-4 py-3 font-medium">Subject</th>
                <th className="px-4 py-3 font-medium">Attempts</th>
                <th className="px-4 py-3 font-medium">Average</th>
                <th className="px-4 py-3 font-medium">Pass rate</th>
                <th className="px-4 py-3 font-medium">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {overview.map((row) => (
                <tr
                  key={row.exam_id}
                  className={`border-t border-rule ${row.exam_id === selectedId ? 'bg-violet-500/15' : ''}`}
                >
                  <td className="px-4 py-3 font-medium">{row.title}</td>
                  <td className="px-4 py-3">{row.subject_name}</td>
                  <td className="px-4 py-3">{row.attempts}</td>
                  <td className="px-4 py-3">{row.average_percentage === null ? '-' : `${row.average_percentage}%`}</td>
                  <td className="px-4 py-3">{row.attempts === 0 ? '-' : `${row.pass_rate}%`}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => setSelectedId(row.exam_id)}
                      className="text-indigo-600 hover:underline dark:text-indigo-300"
                    >
                      Analyse
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {analytics && (
        <>
          <div>
            <h2 className="font-semibold">{analytics.exam_title}</h2>
            <p className="text-sm text-ink/65">
              {analytics.subject_name}. A student passes with {analytics.pass_percentage}% or more.
            </p>
          </div>

          {analytics.attempts === 0 ? (
            <p className="text-sm text-ink/65">
              No student has submitted this exam yet, so there is nothing to analyse.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                <StatCard label="Submitted attempts" value={String(analytics.attempts)} accent="bg-indigo-500" />
                <StatCard label="Average score" value={`${analytics.average_percentage}%`} accent="bg-sky-500" />
                <StatCard label="Pass rate" value={`${analytics.pass_rate}%`} accent="bg-emerald-500" />
                <StatCard
                  label="Highest / lowest"
                  value={`${analytics.highest_percentage}% / ${analytics.lowest_percentage}%`}
                  accent="bg-amber-400"
                />
                <StatCard
                  label="Average time taken"
                  value={formatTime(analytics.average_seconds)}
                  accent="bg-rose-500"
                />
              </div>

              {/* Score distribution: one column per 20% band */}
              <div className="card">
                <h3 className="mb-4 font-semibold">Score distribution</h3>
                <div className="flex h-44 items-end gap-3">
                  {analytics.distribution.map((band, index) => (
                    <div
                      key={band.label}
                      className="flex h-full flex-1 flex-col justify-end text-center"
                      aria-label={`${band.label}: ${band.students} students`}
                    >
                      <div className="mb-1 text-sm font-semibold">{band.students}</div>
                      <div
                        className={`rounded-t ${bandColours[index]}`}
                        style={{
                          height: `${(band.students / maxStudents) * 100}%`,
                          minHeight: band.students > 0 ? '6px' : '2px',
                        }}
                      />
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex gap-3">
                  {analytics.distribution.map((band) => (
                    <div key={band.label} className="flex-1 text-center text-xs text-ink/65">
                      {band.label}
                    </div>
                  ))}
                </div>
              </div>

              {/* Question analysis, hardest question first */}
              <div>
                <h3 className="mb-1 font-semibold">Question analysis</h3>
                <p className="mb-3 text-sm text-ink/65">
                  Hardest questions first. A question left unanswered counts as not correct.
                </p>
                <div className="card overflow-x-auto p-0">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gradient-to-r from-indigo-700 to-violet-600 text-white">
                      <tr>
                        <th className="px-4 py-3 font-medium">Question</th>
                        <th className="px-4 py-3 font-medium">Set difficulty</th>
                        <th className="px-4 py-3 font-medium">Correct</th>
                        <th className="px-4 py-3 font-medium">Skipped</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.questions.map((q) => (
                        <tr key={q.id} className="border-t border-rule">
                          <td className="max-w-md px-4 py-3">{q.question_text}</td>
                          <td className="px-4 py-3 capitalize">{q.difficulty.toLowerCase()}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="h-2 w-28 overflow-hidden rounded bg-ink/15">
                                <div
                                  className={`h-full ${barColour(q.percent_correct)}`}
                                  style={{ width: `${q.percent_correct}%` }}
                                />
                              </div>
                              <span>
                                {q.percent_correct}% ({q.times_correct}/{q.times_asked})
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3">{q.times_skipped}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
