import { FormEvent, useEffect, useState } from 'react';
import Alert from '../Alert';
import { api, ApiError } from '../../services/api';
import { Exam, Subject } from '../../types';

export default function ExamsTab() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [form, setForm] = useState({
    title: '',
    subject_id: '',
    duration_minutes: '30',
    num_questions: '10',
    shuffle_options: true,
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadData() {
    try {
      const [examList, subjectList] = await Promise.all([
        api<Exam[]>('GET', '/exams'),
        api<Subject[]>('GET', '/subjects'),
      ]);
      setExams(examList);
      setSubjects(subjectList);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load data');
    }
  }
  useEffect(() => {
    loadData();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');

    // Client-side checks (the server repeats them)
    if (form.title.trim().length < 3) return setError('Title must be at least 3 characters');
    if (!form.subject_id) return setError('Please select a subject');
    const duration = Number(form.duration_minutes);
    const count = Number(form.num_questions);
    if (!Number.isInteger(duration) || duration < 1 || duration > 180)
      return setError('Duration must be a whole number between 1 and 180');
    if (!Number.isInteger(count) || count < 1 || count > 50)
      return setError('Number of questions must be a whole number between 1 and 50');

    try {
      await api('POST', '/exams', {
        title: form.title,
        subject_id: Number(form.subject_id),
        duration_minutes: duration,
        num_questions: count,
        shuffle_options: form.shuffle_options,
      });
      setSuccess('Exam created. Students can now see it');
      setForm({ ...form, title: '' });
      loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create the exam');
    }
  }

  async function handleDelete(id: number) {
    try {
      await api('DELETE', `/exams/${id}`);
      setSuccess('Exam deleted');
      loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete the exam');
    }
    setConfirmDeleteId(null);
  }

  return (
    <div className="space-y-6">
      <Alert type="error" message={error} />
      <Alert type="success" message={success} />

      <section className="card">
        <h2 className="mb-4 font-semibold">Schedule a new exam</h2>
        <form onSubmit={handleCreate} noValidate className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="e-title" className="label">
              Exam title
            </label>
            <input
              id="e-title"
              className="input"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="e-subject" className="label">
              Subject
            </label>
            <select
              id="e-subject"
              className="input"
              value={form.subject_id}
              onChange={(e) => setForm({ ...form, subject_id: e.target.value })}
            >
              <option value="">Select subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.question_count} questions)
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="e-duration" className="label">
                Duration (min)
              </label>
              <input
                id="e-duration"
                type="number"
                className="input"
                value={form.duration_minutes}
                onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="e-count" className="label">
                Questions
              </label>
              <input
                id="e-count"
                type="number"
                className="input"
                value={form.num_questions}
                onChange={(e) => setForm({ ...form, num_questions: e.target.value })}
              />
            </div>
          </div>
          <div className="flex items-center gap-2 sm:col-span-2">
            <input
              id="e-shuffle"
              type="checkbox"
              checked={form.shuffle_options}
              onChange={(e) => setForm({ ...form, shuffle_options: e.target.checked })}
              className="h-4 w-4"
            />
            <label htmlFor="e-shuffle" className="text-sm">
              Shuffle the answer options for each student (the correct answer is still scored the same way)
            </label>
          </div>
          <div>
            <button type="submit" className="btn-primary">
              Create exam
            </button>
          </div>
        </form>
      </section>

      <section>
        <h2 className="mb-3 font-semibold">Scheduled exams ({exams.length})</h2>
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-gradient-to-r from-indigo-700 to-violet-600 text-white">
              <tr>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Subject</th>
                <th className="px-4 py-3 font-medium">Duration</th>
                <th className="px-4 py-3 font-medium">Questions</th>
                <th className="px-4 py-3 font-medium">Options</th>
                <th className="px-4 py-3 font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {exams.map((exam) => (
                <tr key={exam.id} className="border-t border-rule">
                  <td className="px-4 py-3 font-medium">{exam.title}</td>
                  <td className="px-4 py-3">{exam.subject_name}</td>
                  <td className="px-4 py-3">{exam.duration_minutes} min</td>
                  <td className="px-4 py-3">{exam.num_questions}</td>
                  <td className="px-4 py-3">{exam.shuffle_options ? 'Shuffled' : 'In order'}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {confirmDeleteId === exam.id ? (
                      <>
                        <button
                          className="mr-2 text-red-600 dark:text-rose-300 hover:underline"
                          onClick={() => handleDelete(exam.id)}
                        >
                          Confirm delete
                        </button>
                        <button className="text-ink/65 hover:underline" onClick={() => setConfirmDeleteId(null)}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        className="text-red-600 dark:text-rose-300 hover:underline"
                        onClick={() => setConfirmDeleteId(exam.id)}
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
