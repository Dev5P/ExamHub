// Colour themes used to make the app lively. Each subject gets one theme (picked by its id),
// and each answer letter A to D has its own colour. Full class names are written out
// so that Tailwind can see them.
export const subjectThemes = [
  {
    stripe: 'border-l-rose-500 dark:border-l-rose-500',
    chip: 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300',
  },
  {
    stripe: 'border-l-teal-500 dark:border-l-teal-500',
    chip: 'bg-teal-100 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300',
  },
  {
    stripe: 'border-l-amber-500 dark:border-l-amber-500',
    chip: 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300',
  },
  {
    stripe: 'border-l-sky-500 dark:border-l-sky-500',
    chip: 'bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300',
  },
  {
    stripe: 'border-l-violet-500 dark:border-l-violet-500',
    chip: 'bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300',
  },
  {
    stripe: 'border-l-emerald-500 dark:border-l-emerald-500',
    chip: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
  },
];

export function themeForSubject(subjectId: number) {
  return subjectThemes[subjectId % subjectThemes.length];
}

export const optionThemes: Record<string, { idle: string; chosen: string; row: string }> = {
  A: {
    idle: 'border-rose-400 text-rose-600 dark:text-rose-300',
    chosen: 'border-rose-500 bg-rose-500 text-white',
    row: 'border-rose-500 bg-rose-50 dark:bg-rose-500/15',
  },
  B: {
    idle: 'border-amber-400 text-amber-700 dark:text-amber-300',
    chosen: 'border-amber-500 bg-amber-400 text-night',
    row: 'border-amber-500 bg-amber-50 dark:bg-amber-500/15',
  },
  C: {
    idle: 'border-teal-400 text-teal-600 dark:text-teal-300',
    chosen: 'border-teal-500 bg-teal-500 text-white',
    row: 'border-teal-500 bg-teal-50 dark:bg-teal-500/15',
  },
  D: {
    idle: 'border-violet-400 text-violet-600 dark:text-violet-300',
    chosen: 'border-violet-500 bg-violet-500 text-white',
    row: 'border-violet-500 bg-violet-50 dark:bg-violet-500/15',
  },
};
