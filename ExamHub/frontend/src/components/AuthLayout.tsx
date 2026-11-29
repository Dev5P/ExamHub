// Shared frame for Login and Register: an ink panel with the answer sheet, and the form beside it.
import { ReactNode } from 'react';
import BubbleSheet from './BubbleSheet';

interface Props {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export default function AuthLayout({ title, subtitle, children }: Props) {
  return (
    <div className="mx-auto mt-2 grid max-w-4xl overflow-hidden rounded-xl border border-indigo-100 dark:border-white/10 bg-surface shadow-xl shadow-indigo-900/10 md:grid-cols-[5fr_6fr]">
      <div className="hidden flex-col justify-between gap-10 bg-gradient-to-br from-indigo-700 via-violet-600 to-fuchsia-500 p-8 text-white md:flex">
        <div>
          <p className="font-display text-3xl font-bold leading-tight">Timed exams, marked the moment you submit.</p>
          <p className="mt-3 text-sm leading-relaxed text-white/85">
            Random questions for every student, instant scores and a rank list for each exam.
          </p>
        </div>
        <BubbleSheet />
      </div>

      <div className="p-6 sm:p-10">
        <h1 className="font-display text-3xl font-bold">{title}</h1>
        <p className="mb-6 mt-1 text-sm text-ink/70">{subtitle}</p>
        {children}
      </div>
    </div>
  );
}
