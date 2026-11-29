// Shapes of the JSON returned by the REST API.

export type Role = 'ADMIN' | 'STUDENT';

export interface User {
  id: number;
  name: string;
  role: Role;
}

export interface Subject {
  id: number;
  name: string;
  question_count: number;
}

export interface Question {
  id: number;
  subject_id: number;
  subject_name: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: 'A' | 'B' | 'C' | 'D';
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
}

export interface Exam {
  id: number;
  title: string;
  subject_id: number;
  subject_name: string;
  duration_minutes: number;
  num_questions: number;
  attempt_id: number | null;
  attempt_status: 'NOT_STARTED' | 'IN_PROGRESS' | 'SUBMITTED';
  shuffle_options: 0 | 1;
}

// A question as shown during the exam (no correct answer included)
export interface ExamQuestion {
  id: number;
  question_text: string;
  // The options in the order THIS student sees them. `key` is the original letter and is what
  // the browser sends back as the answer, so shuffling never changes how an answer is scored.
  options: { key: 'A' | 'B' | 'C' | 'D'; text: string }[];
  selected_option?: 'A' | 'B' | 'C' | 'D' | null; // the autosaved answer, if there is one
}

export interface ExamSession {
  attempt_id: number;
  title: string;
  remaining_seconds: number;
  questions: ExamQuestion[];
}

export interface ReviewItem extends ExamQuestion {
  correct_option: 'A' | 'B' | 'C' | 'D';
  selected_option: 'A' | 'B' | 'C' | 'D' | null;
}

export interface ResultDetails {
  attempt_id: number;
  exam_id: number;
  title: string;
  score: number;
  total: number;
  percentage: number;
  review: ReviewItem[];
}

export interface MyResult {
  id: number;
  title: string;
  subject_name: string;
  score: number;
  total: number;
  submitted_at: string;
}

export interface AdminResult {
  id: number;
  student_name: string;
  email: string;
  title: string;
  score: number;
  total: number;
  percentage: number;
  submitted_at: string;
}

export interface RankRow {
  position: number;
  user_id: number;
  student_name: string;
  score: number;
  total: number;
  seconds_taken: number;
}

// ---- Analytics (admin) ----
export interface ExamOverview {
  exam_id: number;
  title: string;
  subject_name: string;
  attempts: number;
  average_percentage: number | null;
  pass_rate: number;
}

export interface ScoreBand {
  label: string;
  students: number;
}

export interface QuestionStat {
  id: number;
  question_text: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  times_asked: number;
  times_correct: number;
  times_skipped: number;
  percent_correct: number;
}

export interface ExamAnalytics {
  exam_id: number;
  exam_title: string;
  subject_name: string;
  pass_percentage: number;
  attempts: number;
  average_percentage: number | null;
  highest_percentage: number | null;
  lowest_percentage: number | null;
  pass_rate: number;
  average_seconds: number | null;
  distribution: ScoreBand[];
  questions: QuestionStat[];
}

// ---- Analytics (student) ----
export interface StudentExamStat {
  attempt_id: number;
  title: string;
  subject_name: string;
  score: number;
  total: number;
  percentage: number;
  class_average: number;
  rank_position: number;
  participants: number;
  submitted_at: string;
}

export interface SubjectStat {
  subject_name: string;
  attempts: number;
  average_percentage: number;
}

export interface DifficultyStat {
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  asked: number;
  correct: number;
  percent_correct: number;
}

export interface StudentAnalysis {
  pass_percentage: number;
  attempts: number;
  average_percentage: number | null;
  best_percentage: number | null;
  passed: number;
  strongest_subject: string | null;
  weakest_subject: string | null;
  exams: StudentExamStat[];
  subjects: SubjectStat[];
  difficulty: DifficultyStat[];
}

// One page of a searchable list (question bank, results)
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface ImportErrorRow {
  row: number;
  message: string;
}
