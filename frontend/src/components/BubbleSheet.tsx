// Decorative answer sheet shown on the login and register pages.
// Each row has bubbles A to D with one "filled in" with the highlighter colour.
const fills: Record<string, string> = {
  A: 'border-rose-300 bg-rose-400 text-white',
  B: 'border-amber-200 bg-amber-300 text-night',
  C: 'border-teal-200 bg-teal-300 text-night',
  D: 'border-sky-200 bg-sky-300 text-night',
};
const filledAnswers = ['B', 'D', 'A', 'C', 'B', 'A'];

export default function BubbleSheet() {
  return (
    <div aria-hidden="true" className="space-y-3">
      {filledAnswers.map((answer, index) => (
        <div key={index} className="flex items-center gap-3">
          <span className="w-4 text-right text-sm text-white/50">{index + 1}</span>
          {['A', 'B', 'C', 'D'].map((letter) => (
            <span
              key={letter}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-semibold ${
                letter === answer ? fills[letter] : 'border-white/50 text-white/80'
              }`}
            >
              {letter}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
