import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '../components/Alert';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../services/api';
import { checkPassword } from '../utils/validation';

// Lets a logged-in user change their own password.
export default function AccountPage() {
  const { user } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!current) return setError('Enter your current password');
    const problem = checkPassword(next);
    if (problem) return setError(problem);
    if (next !== again) return setError('The two new passwords do not match');

    setBusy(true);
    try {
      await api('PUT', '/auth/password', { current_password: current, new_password: next });
      setSuccess('Password changed');
      setCurrent('');
      setNext('');
      setAgain('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not change the password');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl font-bold">My account</h1>
      <p className="mb-5 text-sm text-ink/70">
        {user?.name}, {user?.role === 'ADMIN' ? 'Admin' : 'Student'}
      </p>

      <form onSubmit={handleSubmit} noValidate className="card">
        <h2 className="mb-4 font-semibold">Change password</h2>
        <Alert type="error" message={error} />
        <Alert type="success" message={success} />

        <div className="mb-4">
          <label htmlFor="current-password" className="label">
            Current password
          </label>
          <input
            id="current-password"
            type="password"
            className="input"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </div>
        <div className="mb-4">
          <label htmlFor="new-password" className="label">
            New password
          </label>
          <input
            id="new-password"
            type="password"
            className="input"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
          <p className="mt-1 text-xs text-ink/65">8 to 64 characters, with at least one letter and one digit.</p>
        </div>
        <div className="mb-5">
          <label htmlFor="repeat-password" className="label">
            Repeat new password
          </label>
          <input
            id="repeat-password"
            type="password"
            className="input"
            autoComplete="new-password"
            value={again}
            onChange={(e) => setAgain(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className="btn-primary">
            Change password
          </button>
          <Link to="/" className="btn-secondary">
            Back
          </Link>
        </div>
      </form>
    </div>
  );
}
