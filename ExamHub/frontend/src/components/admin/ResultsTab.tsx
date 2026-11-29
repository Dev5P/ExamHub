import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '../Alert';
import Pagination from '../Pagination';
import { useDebounced } from '../useDebounced';
import { api, ApiError, downloadFile } from '../../services/api';
import { AdminResult, Exam, Page } from '../../types';

const PAGE_SIZE = 10;

export default function ResultsTab() {
  const [data, setData] = useState<Page<AdminResult> | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [search, setSearch] = useState('');
  const [examId, setExamId] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const debouncedSearch = useDebounced(search);

  // The filters shared by the list and the CSV export
  function filterQuery() {
    const params = new URLSearchParams();
    if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
    if (examId) params.set('exam_id', examId);
    return params;
  }

  useEffect(() => {
    api<Exam[]>('GET', '/exams')
      .then(setExams)
      .catch(() => setExams([]));
  }, []);

  useEffect(() => {
    const params = filterQuery();
    params.set('page', String(page));
    params.set('limit', String(PAGE_SIZE));
    api<Page<AdminResult>>('GET', `/attempts?${params}`)
      .then((result) => {
        setData(result);
        setError('');
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load results'));
  }, [page, debouncedSearch, examId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleExport() {
    try {
      await downloadFile(`/attempts/export?${filterQuery()}`, 'exam-results.csv');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not download the file');
    }
  }

  const results = data?.items ?? [];

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-semibold">Submitted attempts ({data?.total ?? 0})</h2>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-56">
            <label htmlFor="result-search" className="sr-only">
              Search by student or exam
            </label>
            <input
              id="result-search"
              type="search"
              className="input"
              placeholder="Search student or exam"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="w-56">
            <label htmlFor="result-exam" className="sr-only">
              Filter by exam
            </label>
            <select
              id="result-exam"
              className="input"
              value={examId}
              onChange={(e) => {
                setExamId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All exams</option>
              {exams.map((exam) => (
                <option key={exam.id} value={exam.id}>
                  {exam.title}
                </option>
              ))}
            </select>
          </div>
          <button className="btn-secondary" onClick={handleExport} disabled={!data || data.total === 0}>
            Export CSV
          </button>
        </div>
      </div>
      <Alert type="error" message={error} />
      {data && results.length === 0 && !error && (
        <p className="text-sm text-ink/65">
          {debouncedSearch || examId ? 'No results match these filters.' : 'No student has submitted an exam yet.'}
        </p>
      )}
      {results.length > 0 && (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-gradient-to-r from-indigo-700 to-violet-600 text-white">
              <tr>
                <th className="px-4 py-3 font-medium">Student</th>
                <th className="px-4 py-3 font-medium">Exam</th>
                <th className="px-4 py-3 font-medium">Score</th>
                <th className="px-4 py-3 font-medium">Percentage</th>
                <th className="px-4 py-3 font-medium">Submitted</th>
                <th className="px-4 py-3 font-medium">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="px-4 py-3">
                    <div className="font-medium">{r.student_name}</div>
                    <div className="text-xs text-ink/65">{r.email}</div>
                  </td>
                  <td className="px-4 py-3">{r.title}</td>
                  <td className="px-4 py-3">
                    {r.score} / {r.total}
                  </td>
                  <td className="px-4 py-3">{r.percentage}%</td>
                  <td className="px-4 py-3">{new Date(r.submitted_at).toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <Link to={`/result/${r.id}`} className="text-indigo-600 dark:text-indigo-300 hover:underline">
                      Review
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && data.total > 0 && (
        <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
      )}
    </section>
  );
}
