import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Alert from '../components/Alert';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/api';
import { checkEmail, checkName, checkPassword } from '../utils/validation';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({ name: '', email: '', password: '' });
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  function update(field: 'name' | 'email' | 'password', value: string) {
    setForm({ ...form, [field]: value });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setServerError('');

    const found = {
      name: checkName(form.name),
      email: checkEmail(form.email),
      password: checkPassword(form.password),
    };
    setErrors(found);
    if (found.name || found.email || found.password) return;

    setBusy(true);
    try {
      await register(form.name, form.email, form.password);
      navigate('/student');
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Students can register here. Admin accounts are created by the institute."
    >
      <form onSubmit={handleSubmit} noValidate>
        <Alert type="error" message={serverError} />

        <div className="mb-4">
          <label htmlFor="name" className="label">
            Full name
          </label>
          <input
            id="name"
            className="input"
            value={form.name}
            autoComplete="name"
            onChange={(e) => update('name', e.target.value)}
            aria-invalid={!!errors.name}
            aria-describedby="name-error"
          />
          <p id="name-error" className="mt-1 min-h-[1rem] text-xs text-red-700 dark:text-rose-300">
            {errors.name}
          </p>
        </div>

        <div className="mb-4">
          <label htmlFor="email" className="label">
            Email
          </label>
          <input
            id="email"
            type="email"
            className="input"
            value={form.email}
            autoComplete="email"
            onChange={(e) => update('email', e.target.value)}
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
            value={form.password}
            autoComplete="new-password"
            onChange={(e) => update('password', e.target.value)}
            aria-invalid={!!errors.password}
            aria-describedby="password-error"
          />
          <p
            id="password-error"
            className={`mt-1 min-h-[1rem] text-xs ${errors.password ? 'text-red-700 dark:text-rose-300' : 'text-ink/60'}`}
          >
            {errors.password || '8+ characters with at least one letter and one digit'}
          </p>
        </div>

        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? 'Creating account...' : 'Create account'}
        </button>

        <p className="mt-4 text-center text-sm text-ink/70">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-indigo-700 dark:text-indigo-300 underline">
            Log in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
