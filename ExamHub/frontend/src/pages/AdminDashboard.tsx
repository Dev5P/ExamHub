import { useState } from 'react';
import QuestionsTab from '../components/admin/QuestionsTab';
import ExamsTab from '../components/admin/ExamsTab';
import ResultsTab from '../components/admin/ResultsTab';
import AnalyticsTab from '../components/admin/AnalyticsTab';

type Tab = 'questions' | 'exams' | 'results' | 'analytics';

const tabs: { id: Tab; label: string }[] = [
  { id: 'questions', label: 'Question bank' },
  { id: 'exams', label: 'Exams' },
  { id: 'results', label: 'Results' },
  { id: 'analytics', label: 'Analytics' },
];

export default function AdminDashboard() {
  const [active, setActive] = useState<Tab>('questions');

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold">Admin dashboard</h1>
      <p className="mb-5 text-sm text-ink/65">
        Manage subjects, questions and exams, see every result, and analyse how students performed.
      </p>

      <div role="tablist" aria-label="Admin sections" className="mb-6 flex gap-1 border-b border-rule">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={active === tab.id}
            onClick={() => setActive(tab.id)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400
              ${active === tab.id ? 'border-indigo-600 text-indigo-700 dark:text-indigo-300' : 'border-transparent text-ink/65 hover:text-ink'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {active === 'questions' && <QuestionsTab />}
      {active === 'exams' && <ExamsTab />}
      {active === 'results' && <ResultsTab />}
      {active === 'analytics' && <AnalyticsTab />}
    </div>
  );
}
