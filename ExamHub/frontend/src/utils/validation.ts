// Same rules as the backend, so users get instant feedback before sending the request.
// Each function returns an error message or an empty string when valid.

export function checkName(name: string): string {
  const n = name.trim();
  return n.length >= 2 && n.length <= 50 ? '' : 'Name must be between 2 and 50 characters';
}

export function checkEmail(email: string): string {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? '' : 'Please enter a valid email address';
}

export function checkPassword(password: string): string {
  if (password.length < 8 || password.length > 64) return 'Password must be 8 to 64 characters long';
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must contain at least one letter and one digit';
  }
  return '';
}

export function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
