// Shows an error or success message. role="alert" makes screen readers announce it.
interface Props {
  type: 'error' | 'success';
  message: string;
}

export default function Alert({ type, message }: Props) {
  if (!message) return null;
  const colours =
    type === 'error'
      ? 'border-red-200 dark:border-red-500/40 bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-rose-300'
      : 'border-emerald-200 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
  return (
    <div role="alert" className={`mb-4 rounded-lg border px-4 py-3 text-sm ${colours}`}>
      {message}
    </div>
  );
}
