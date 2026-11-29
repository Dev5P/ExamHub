// One place that talks to the backend. Every page uses these functions.
const TOKEN_KEY = 'exam_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}
export function saveToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}
export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

// Error that carries the HTTP status and the friendly message sent by the server
export class ApiError extends Error {
  status: number;
  details?: { row: number; message: string }[];
  constructor(status: number, message: string, details?: { row: number; message: string }[]) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function api<T>(method: string, url: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`/api${url}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Please check your connection');
  }

  if (response.status === 204) return undefined as T;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, data?.message || 'Something went wrong', data?.details);
  }
  return data as T;
}

// Downloads a file from a protected endpoint (a plain link cannot send the login token)
export async function downloadFile(url: string, filename: string) {
  const token = getToken();
  const response = await fetch(`/api${url}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(response.status, data?.message || 'Download failed');
  }
  const blob = await response.blob();
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}
