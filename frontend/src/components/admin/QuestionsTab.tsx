import { FormEvent, useEffect, useState } from 'react';
import Alert from '../Alert';
import Pagination from '../Pagination';
import { useDebounced } from '../useDebounced';
import { api, ApiError } from '../../services/api';
import { ImportErrorRow, Page, Question, Subject } from '../../types';

const PAGE_SIZE = 10;
const CSV_EXAMPLE = 'question,option_a,option_b,option_c,option_d,correct,difficulty';

// Values shown in the add/edit form
interface FormState {
  subject_id: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: string;
  difficulty: string;
}

const emptyForm: FormState = {
  subject_id: '',
  question_text: '',
  option_a: '',
  option_b: '',
  option_c: '',
  option_d: '',
  correct_option: 'A',
  difficulty: 'EASY',
};

// Checks the form and returns an error message, or '' when everything is valid
function validateForm(f: FormState): string {
  if (!f.subject_id) return 'Please select a subject';
  if (f.question_text.trim().length < 5 || f.question_text.trim().length > 500)
    return 'Question text must be between 5 and 500 characters';
  const options = [f.option_a, f.option_b, f.option_c, f.option_d];
  if (options.some((o) => o.trim().length === 0 || o.trim().length > 200))
    return 'Each option must be filled in (maximum 200 characters)';
  return '';
}

export default function QuestionsTab() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [data, setData] = useState<Page<Question> | null>(null);
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [importSubject, setImportSubject] = useState('');
  const [importErrors, setImportErrors] = useState<ImportErrorRow[]>([]);
  const debouncedSearch = useDebounced(search);
  const questions = data?.items ?? [];
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newSubject, setNewSubject] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Loads the subject chips and the current page of questions (with the search and subject filter)
  async function loadData() {
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
    if (filter) params.set('subject_id', filter);
    if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
    try {
      const [subjectList, questionPage] = await Promise.all([
        api<Subject[]>('GET', '/subjects'),
        api<Page<Question>>('GET', `/questions?${params}`),
      ]);
      setSubjects(subjectList);
      setData(questionPage);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load data');
    }
  }

  useEffect(() => {
    loadData();
  }, [page, filter, debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reads the chosen .csv file in the browser and sends its text to the server
  async function handleImport(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const file = (e.currentTarget.elements.namedItem('csv-file') as HTMLInputElement).files?.[0];
    if (!importSubject) return showMessage('error', 'Choose a subject for the imported questions');
    if (!file) return showMessage('error', 'Choose a .csv file first');
    setImportErrors([]);
    try {
      const result = await api<{ imported: number }>('POST', '/questions/import', {
        subject_id: Number(importSubject),
        csv: await file.text(),
      });
      showMessage('success', `${result.imported} questions imported`);
      e.currentTarget.reset();
      setPage(1);
      loadData();
    } catch (err) {
      showMessage('error', err instanceof ApiError ? err.message : 'Import failed');
      if (err instanceof ApiError && err.details) setImportErrors(err.details);
    }
  }

  function showMessage(kind: 'error' | 'success', text: string) {
    setError(kind === 'error' ? text : '');
    setSuccess(kind === 'success' ? text : '');
  }

  async function handleAddSubject(e: FormEvent) {
    e.preventDefault();
    try {
      await api('POST', '/subjects', { name: newSubject });
      setNewSubject('');
      showMessage('success', 'Subject added');
      loadData();
    } catch (err) {
      showMessage('error', err instanceof ApiError ? err.message : 'Could not add subject');
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    const problem = validateForm(form);
    if (problem) return showMessage('error', problem);

    const payload = { ...form, subject_id: Number(form.subject_id) };
    try {
      if (editingId) {
        await api('PUT', `/questions/${editingId}`, payload);
        showMessage('success', 'Question updated');
      } else {
        await api('POST', '/questions', payload);
        showMessage('success', 'Question added to the bank');
      }
      setForm(emptyForm);
      setEditingId(null);
      loadData();
    } catch (err) {
      showMessage('error', err instanceof ApiError ? err.message : 'Could not save the question');
    }
  }

  function startEdit(q: Question) {
    setEditingId(q.id);
    setForm({
      subject_id: String(q.subject_id),
      question_text: q.question_text,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      correct_option: q.correct_option,
      difficulty: q.difficulty,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleDelete(id: number) {
    try {
      await api('DELETE', `/questions/${id}`);
      showMessage('success', 'Question deleted');
      loadData();
    } catch (err) {
      showMessage('error', err instanceof ApiError ? err.message : 'Could not delete the question');
    }
    setConfirmDeleteId(null);
  }

  function setField(field: keyof FormState, value: string) {
    setForm({ ...form, [field]: value });
  }

  return (
    <div className="space-y-6">
      <Alert type="error" message={error} />
      <Alert type="success" message={success} />

      {/* Subjects */}
      <section className="card">
        <h2 className="mb-3 font-semibold">Subjects</h2>
        <div className="mb-4 flex flex-wrap gap-2">
          {subjects.map((s) => (
            <span
              key={s.id}
              className="rounded-full bg-indigo-50 dark:bg-indigo-500/15 px-3 py-1 text-sm text-indigo-700 dark:text-indigo-300"
            >
              {s.name} <span className="text-indigo-400">({s.question_count})</span>
            </span>
          ))}
        </div>
        <form onSubmit={handleAddSubject} className="flex max-w-md gap-2">
          <label htmlFor="new-subject" className="sr-only">
            New subject name
          </label>
          <input
            id="new-subject"
            className="input"
            placeholder="New subject name"
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
          />
          <button className="btn-primary shrink-0" type="submit">
            Add subject
          </button>
        </form>
      </section>

      {/* Add / edit form */}
      <section className="card">
        <h2 className="mb-4 font-semibold">{editingId ? `Edit question #${editingId}` : 'Add a question'}</h2>
        <form onSubmit={handleSave} noValidate className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="q-subject" className="label">
              Subject
            </label>
            <select
              id="q-subject"
              className="input"
              value={form.subject_id}
              onChange={(e) => setField('subject_id', e.target.value)}
            >
              <option value="">Select subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="q-difficulty" className="label">
              Difficulty
            </label>
            <select
              id="q-difficulty"
              className="input"
              value={form.difficulty}
              onChange={(e) => setField('difficulty', e.target.value)}
            >
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="q-text" className="label">
              Question
            </label>
            <textarea
              id="q-text"
              rows={2}
              className="input"
              value={form.question_text}
              onChange={(e) => setField('question_text', e.target.value)}
            />
          </div>
          {(['a', 'b', 'c', 'd'] as const).map((letter) => (
            <div key={letter}>
              <label htmlFor={`q-${letter}`} className="label">
                Option {letter.toUpperCase()}
              </label>
              <input
                id={`q-${letter}`}
                className="input"
                value={form[`option_${letter}`]}
                onChange={(e) => setField(`option_${letter}`, e.target.value)}
              />
            </div>
          ))}
          <div>
            <label htmlFor="q-correct" className="label">
              Correct option
            </label>
            <select
              id="q-correct"
              className="input"
              value={form.correct_option}
              onChange={(e) => setField('correct_option', e.target.value)}
            >
              {['A', 'B', 'C', 'D'].map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <button type="submit" className="btn-primary">
              {editingId ? 'Save changes' : 'Add question'}
            </button>
            {editingId && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setEditingId(null);
                  setForm(emptyForm);
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      {/* CSV import */}
      <section className="card">
        <h2 className="mb-1 font-semibold">Import questions from a CSV file</h2>
        <p className="mb-3 text-sm text-ink/70">
          First line: <code className="break-all">{CSV_EXAMPLE}</code>. Use A, B, C or D for the correct option. If one
          row is wrong, nothing is imported and the wrong rows are listed.
        </p>
        <form onSubmit={handleImport} className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="import-subject" className="label">
              Subject
            </label>
            <select
              id="import-subject"
              className="input"
              value={importSubject}
              onChange={(e) => setImportSubject(e.target.value)}
            >
              <option value="">Select subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="csv-file" className="label">
              CSV file
            </label>
            <input id="csv-file" name="csv-file" type="file" accept=".csv,text/csv" className="input" />
          </div>
          <button type="submit" className="btn-primary">
            Import
          </button>
        </form>
        {importErrors.length > 0 && (
          <ul className="mt-3 list-disc pl-5 text-sm text-red-600 dark:text-rose-300">
            {importErrors.map((item) => (
              <li key={item.row}>
                Line {item.row}: {item.message}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Question list */}
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Questions ({data?.total ?? 0})</h2>
          <div className="flex flex-wrap gap-2">
            <div className="w-56">
              <label htmlFor="question-search" className="sr-only">
                Search questions
              </label>
              <input
                id="question-search"
                type="search"
                className="input"
                placeholder="Search questions"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div className="w-48">
              <label htmlFor="filter" className="sr-only">
                Filter by subject
              </label>
              <select
                id="filter"
                className="input"
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
        {data && questions.length === 0 && <p className="mb-3 text-sm text-ink/65">No questions match.</p>}
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-gradient-to-r from-indigo-700 to-violet-600 text-white">
              <tr>
                <th className="px-4 py-3 font-medium">Question</th>
                <th className="px-4 py-3 font-medium">Subject</th>
                <th className="px-4 py-3 font-medium">Level</th>
                <th className="px-4 py-3 font-medium">Answer</th>
                <th className="px-4 py-3 font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {questions.map((q) => (
                <tr key={q.id} className="border-t border-rule align-top">
                  <td className="max-w-md px-4 py-3">{q.question_text}</td>
                  <td className="px-4 py-3">{q.subject_name}</td>
                  <td className="px-4 py-3">{q.difficulty}</td>
                  <td className="px-4 py-3 font-medium">{q.correct_option}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {confirmDeleteId === q.id ? (
                      <>
                        <button
                          className="mr-2 text-red-600 dark:text-rose-300 hover:underline"
                          onClick={() => handleDelete(q.id)}
                        >
                          Confirm delete
                        </button>
                        <button className="text-ink/65 hover:underline" onClick={() => setConfirmDeleteId(null)}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          className="mr-3 text-indigo-600 dark:text-indigo-300 hover:underline"
                          onClick={() => startEdit(q)}
                        >
                          Edit
                        </button>
                        <button
                          className="text-red-600 dark:text-rose-300 hover:underline"
                          onClick={() => setConfirmDeleteId(q.id)}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && data.total > 0 && (
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        )}
      </section>
    </div>
  );
}
