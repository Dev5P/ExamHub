import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Alert from '../components/Alert';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/api';
import { checkEmail } from '../utils/validation';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({ email: '', password: '' });
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setServerError('');

    // Client-side validation first
    const found = {
      email: checkEmail(email),
      password: password ? '' : 'Password is required',
    };
    setErrors(found);
    if (found.email || found.password) return;

    setBusy(true);
    try {
      const user = await login(email, password);
      navigate(user.role === 'ADMIN' ? '/admin' : '/student');
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Login failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Log in" subtitle="Take an exam, or manage the question bank.">
      <form onSubmit={handleSubmit} noValidate>
        <Alert type="error" message={serverError} />

        <div className="mb-4">
          <label htmlFor="email" className="label">
            Email
          </label>
          <input
            id="email"
            type="email"
            className="input"
            value={email}
            autoComplete="email"
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!errors.email}
            aria-describedby="email-error"
          />
          <p id="email-error" className="mt-1 min-h-[1rem] text-xs text-red-700 dark:text-rose-300">
            {errors.email}
          </p>
        </div>

        <div className="mb-5">
          <label htmlFor="password" className="label">
            Password
          </label>
          <input
            id="password"
            type="password"
            className="input"
            value={password}
            autoComplete="current-password"
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={!!errors.password}
            aria-describedby="password-error"
          />
          <p id="password-error" className="mt-1 min-h-[1rem] text-xs text-red-700 dark:text-rose-300">
            {errors.password}
          </p>
        </div>

        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? 'Logging in...' : 'Log in'}
        </button>

        <p className="mt-4 text-center text-sm text-ink/70">
          New student?{' '}
          <Link to="/register" className="font-semibold text-indigo-700 dark:text-indigo-300 underline">
            Create an account
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
