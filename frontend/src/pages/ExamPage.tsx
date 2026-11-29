import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Alert from '../components/Alert';
import { api, ApiError } from '../services/api';
import { ExamSession } from '../types';
import { optionThemes } from '../utils/colors';
import { formatTime } from '../utils/validation';

type Answers = Record<number, string>; // question id -> 'A' | 'B' | 'C' | 'D'
type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
type Flags = Record<number, boolean>; // question id -> true (used for "marked" and "visited")

export default function ExamPage() {
  const { examId } = useParams();
  const navigate = useNavigate();

  const [session, setSession] = useState<ExamSession | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [marked, setMarked] = useState<Flags>({}); // questions marked for review
  const [visited, setVisited] = useState<Flags>({}); // questions the student has opened
  const [current, setCurrent] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fatal, setFatal] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');

  // 1. Start the exam (or resume it after a refresh)
  useEffect(() => {
    let ignore = false; // ignore the response if the page was left or the effect re-ran
    api<ExamSession>('POST', `/exams/${examId}/start`)
      .then((data) => {
        if (ignore) return;
        setSession(data);
        setSecondsLeft(data.remaining_seconds);
        // Answers saved in this browser tab (in case an autosave failed) ...
        const saved = sessionStorage.getItem(`answers_${data.attempt_id}`);
        const fromBrowser: Answers = saved ? JSON.parse(saved) : {};
        // ... and answers autosaved on the server. The server copy wins, so the exam can
        // even be continued on another device.
        const fromServer: Answers = {};
        for (const q of data.questions) {
          if (q.selected_option) fromServer[q.id] = q.selected_option;
        }
        setAnswers({ ...fromBrowser, ...fromServer });
        const savedFlags = sessionStorage.getItem(`flags_${data.attempt_id}`);
        if (savedFlags) {
          const flags = JSON.parse(savedFlags);
          setMarked(flags.marked || {});
          setVisited(flags.visited || {});
        }
      })
      .catch((err) => {
        if (ignore) return;
        setError(err instanceof ApiError ? err.message : 'Could not start the exam');
        setFatal(true);
      });
    return () => {
      ignore = true;
    };
  }, [examId]);

  // 2. Count down every second; submit automatically when time is over
  useEffect(() => {
    if (!session || submitting) return;
    if (secondsLeft <= 0) {
      submitExam();
      return;
    }
    const timer = setTimeout(() => setSecondsLeft(secondsLeft - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft, session]); // eslint-disable-line react-hooks/exhaustive-deps

  // 3. Remember that the student has opened the question they are looking at
  useEffect(() => {
    if (!session) return;
    const id = session.questions[current].id;
    if (visited[id]) return;
    const updated = { ...visited, [id]: true };
    setVisited(updated);
    saveFlags(marked, updated);
  }, [current, session]); // eslint-disable-line react-hooks/exhaustive-deps

  function saveFlags(markedNow: Flags, visitedNow: Flags) {
    if (session)
      sessionStorage.setItem(`flags_${session.attempt_id}`, JSON.stringify({ marked: markedNow, visited: visitedNow }));
  }

  function toggleMark(questionId: number) {
    const updated = { ...marked, [questionId]: !marked[questionId] };
    setMarked(updated);
    saveFlags(updated, visited);
  }

  // The colour of one bubble in the answer sheet
  function bubbleColour(questionId: number) {
    const isMarked = marked[questionId];
    const isAnswered = answers[questionId];
    if (isMarked && isAnswered) return 'border-amber-500 bg-amber-500 text-black'; // attempted + marked for review
    if (isMarked) return 'border-purple-500 bg-purple-600 text-white'; // skipped + marked for review
    if (isAnswered) return 'border-teal-500 bg-teal-500 text-white'; // attempted
    if (visited[questionId] && session && questionId !== session.questions[current].id)
      return 'border-red-500 bg-red-600 text-white'; // skipped
    return ''; // not opened yet
  }

  // Jump to the next marked question after the current one (wraps round to the start)
  function goToNextMarked() {
    if (!session) return;
    const total = session.questions.length;
    for (let step = 1; step <= total; step++) {
      const index = (current + step) % total;
      if (marked[session.questions[index].id]) {
        setCurrent(index);
        return;
      }
    }
  }

  function chooseOption(questionId: number, option: string) {
    const updated = { ...answers, [questionId]: option };
    setAnswers(updated);
    if (!session) return;
    sessionStorage.setItem(`answers_${session.attempt_id}`, JSON.stringify(updated));

    // Autosave this one answer on the server. If it fails the answer is still kept in the
    // browser and is sent again when the exam is submitted, so nothing is lost.
    setSaveStatus('saving');
    api('PUT', `/attempts/${session.attempt_id}/answers/${questionId}`, { selected_option: option })
      .then(() => setSaveStatus('saved'))
      .catch(() => setSaveStatus('error'));
  }

  async function submitExam() {
    if (!session || submitting) return;
    setSubmitting(true);
    setConfirming(false);
    const list = Object.entries(answers).map(([id, option]) => ({ question_id: Number(id), selected_option: option }));
    try {
      await api('POST', `/attempts/${session.attempt_id}/submit`, { answers: list });
      sessionStorage.removeItem(`answers_${session.attempt_id}`);
      sessionStorage.removeItem(`flags_${session.attempt_id}`);
      navigate(`/result/${session.attempt_id}`, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Submission failed');
      setFatal(true);
      setSubmitting(false);
    }
  }

  if (fatal) {
    return (
      <div className="mx-auto mt-10 max-w-lg text-center">
        <Alert type="error" message={error} />
        <Link to="/student" className="btn-secondary">
          Back to dashboard
        </Link>
      </div>
    );
  }
  if (!session) return <p className="p-8 text-center text-ink/65">Preparing your exam...</p>;

  const question = session.questions[current];
  const answeredCount = Object.keys(answers).length;
  const markedCount = session.questions.filter((q) => marked[q.id]).length;
  const skippedCount = session.questions.filter(
    (q) => visited[q.id] && !answers[q.id] && !marked[q.id] && q.id !== question.id
  ).length;
  const displayLetters = ['A', 'B', 'C', 'D']; // labels by position; the answer sent is option.key

  return (
    <div>
      {/* Header with timer */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b-2 border-indigo-200 pb-4">
        <div>
          <h1 className="text-3xl font-bold">{session.title}</h1>
          <p className="text-sm text-ink/70">
            {answeredCount} of {session.questions.length} answered
            <span className="ml-3" role="status" aria-live="polite">
              {saveStatus === 'saving' && 'Saving...'}
              {saveStatus === 'saved' && 'All changes saved'}
              {saveStatus === 'error' && (
                <span className="text-amber-600 dark:text-amber-300">
                  Could not save. Your answers will be sent when you submit
                </span>
              )}
            </span>
          </p>
        </div>
        <div
          className={`rounded-md border-2 px-4 py-1 font-display text-4xl font-bold tabular-nums ${secondsLeft <= 60 ? 'border-red-700 bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-rose-300' : 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'}`}
          role="timer"
          aria-label="Time remaining"
        >
          {formatTime(secondsLeft)}
        </div>
      </div>

      <Alert type="error" message={error} />

      <div className="grid gap-5 md:grid-cols-[1fr_240px]">
        {/* Question */}
        <section className="card p-6">
          <fieldset>
            <legend className="mb-5">
              <span className="block text-sm font-medium text-indigo-700 dark:text-indigo-300">
                Question {current + 1} of {session.questions.length}
              </span>
              <span className="mt-1 block font-sans text-xl font-semibold leading-snug">{question.question_text}</span>
            </legend>
            <div className="space-y-3">
              {question.options.map((option, position) => {
                const letter = displayLetters[position];
                const selected = answers[question.id] === option.key;
                const theme = optionThemes[letter];
                return (
                  <label
                    key={option.key}
                    className={`flex cursor-pointer items-center gap-4 rounded-md border-2 px-4 py-3 transition-colors ${selected ? theme.row : 'border-indigo-100 dark:border-white/10 hover:border-indigo-300'}`}
                  >
                    <input
                      type="radio"
                      name={`q${question.id}`}
                      value={option.key}
                      checked={selected}
                      onChange={() => chooseOption(question.id, option.key)}
                      className="peer sr-only"
                    />
                    <span
                      className={`bubble peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-600 ${selected ? theme.chosen : theme.idle}`}
                    >
                      {letter}
                    </span>
                    <span>{option.text}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <button
            className="btn-secondary mt-5"
            aria-pressed={!!marked[question.id]}
            onClick={() => toggleMark(question.id)}
          >
            {marked[question.id] ? 'Remove review mark' : 'Mark for review'}
          </button>

          <div className="mt-6 flex justify-between">
            <button className="btn-secondary" disabled={current === 0} onClick={() => setCurrent(current - 1)}>
              Previous
            </button>
            {current < session.questions.length - 1 ? (
              <button className="btn-primary" onClick={() => setCurrent(current + 1)}>
                Next
              </button>
            ) : (
              <button className="btn-primary" onClick={() => setConfirming(true)}>
                Finish exam
              </button>
            )}
          </div>
        </section>

        {/* Answer sheet: one bubble per question, filled once answered */}
        <aside className="card h-fit">
          <h2 className="text-lg font-bold">Answer sheet</h2>
          <p className="mb-3 text-sm text-ink/70">Tap a number to jump to that question.</p>
          <div className="grid grid-cols-5 gap-2">
            {session.questions.map((q, index) => (
              <button
                key={q.id}
                onClick={() => setCurrent(index)}
                aria-label={`Go to question ${index + 1}`}
                aria-current={index === current ? 'true' : undefined}
                className={`bubble ${bubbleColour(q.id)} ${index === current ? 'ring-4 ring-mark' : ''}`}
              >
                {index + 1}
              </button>
            ))}
          </div>
          <ul className="mt-4 space-y-1 text-sm text-ink/80">
            <li className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-teal-500" /> Attempted
            </li>
            <li className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-red-600" /> Skipped
            </li>
            <li className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-purple-600" /> Skipped, marked for review
            </li>
            <li className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-amber-500" /> Attempted, marked for review
            </li>
            <li className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full border-2 border-ink/60" /> Not opened yet
            </li>
          </ul>
          <button className="btn-secondary mt-4 w-full" disabled={markedCount === 0} onClick={goToNextMarked}>
            Next marked question{markedCount > 0 ? ` (${markedCount})` : ''}
          </button>
          <button className="btn-primary mt-3 w-full" onClick={() => setConfirming(true)}>
            Submit exam
          </button>
        </aside>
      </div>

      {/* Confirmation dialog */}
      {confirming && (
        <div
          className="fixed inset-0 z-10 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
        >
          <div className="card w-full max-w-sm">
            <h2 id="confirm-title" className="text-xl font-bold">
              Submit your exam?
            </h2>
            <p className="mt-2 text-sm text-ink/80">
              You answered {answeredCount} of {session.questions.length} questions.
              {answeredCount < session.questions.length && ' Unanswered questions will score zero.'}
              {markedCount > 0 && ` ${markedCount} still marked for review.`}
              {skippedCount > 0 && ` ${skippedCount} skipped.`} You cannot change answers after submitting.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-secondary" onClick={() => setConfirming(false)}>
                Keep working
              </button>
              <button className="btn-primary" onClick={submitExam} disabled={submitting}>
                Yes, submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
