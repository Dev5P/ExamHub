// Statistics: the admin analyses every exam, and a student analyses their own results.
const BaseController = require('./BaseController');
const { BadRequestError, NotFoundError } = require('../errors/AppError');

const PASS_PERCENTAGE = 40; // a student passes with 40% or more
const BAND_LABELS = ['0-19%', '20-39%', '40-59%', '60-79%', '80-100%'];

class AnalyticsController extends BaseController {
  constructor(analyticsRepository, examRepository) {
    super();
    this.analyticsRepository = analyticsRepository;
    this.examRepository = examRepository;
  }

  // GET /api/analytics/overview  - one line per exam
  async overview(req, res) {
    const rows = await this.analyticsRepository.overview(PASS_PERCENTAGE);
    res.json(
      rows.map((r) => ({
        exam_id: r.exam_id,
        title: r.title,
        subject_name: r.subject_name,
        attempts: r.attempts,
        average_percentage: r.attempts === 0 ? null : Number(r.average_percentage),
        pass_rate: this.percentOf(r.passed, r.attempts),
      }))
    );
  }

  // GET /api/analytics/me  - the logged-in student's own performance
  async myAnalysis(req, res) {
    const userId = req.user.id; // taken from the verified token, so a student only ever sees their own data
    const exams = await this.analyticsRepository.studentExams(userId);
    const subjects = await this.analyticsRepository.studentSubjects(userId);
    const difficultyRows = await this.analyticsRepository.studentDifficulty(userId);

    const percentages = exams.map((e) => Number(e.percentage));
    const passed = percentages.filter((p) => p >= PASS_PERCENTAGE).length;

    // Always send Easy, Medium and Hard in this order, even when the student met none of one kind
    const difficulty = ['EASY', 'MEDIUM', 'HARD'].map((level) => {
      const row = difficultyRows.find((d) => d.difficulty === level);
      const asked = row ? Number(row.asked) : 0;
      const correct = row ? Number(row.correct) : 0;
      return { difficulty: level, asked, correct, percent_correct: this.percentOf(correct, asked) };
    });

    const subjectRows = subjects.map((s) => ({
      subject_name: s.subject_name,
      attempts: s.attempts,
      average_percentage: Number(s.average_percentage),
    }));

    res.json({
      pass_percentage: PASS_PERCENTAGE,
      attempts: exams.length,
      average_percentage: exams.length === 0 ? null : Math.round(percentages.reduce((a, b) => a + b, 0) / exams.length),
      best_percentage: exams.length === 0 ? null : Math.max(...percentages),
      passed,
      // subjects are sorted best first, so the first is the strongest and the last the weakest
      strongest_subject: subjectRows.length >= 2 ? subjectRows[0].subject_name : null,
      weakest_subject: subjectRows.length >= 2 ? subjectRows[subjectRows.length - 1].subject_name : null,
      exams: exams.map((e) => ({
        attempt_id: e.attempt_id,
        title: e.title,
        subject_name: e.subject_name,
        score: e.score,
        total: e.total,
        percentage: Number(e.percentage),
        class_average: Number(e.class_average),
        rank_position: Number(e.rank_position),
        participants: Number(e.participants),
        submitted_at: e.submitted_at,
      })),
      subjects: subjectRows,
      difficulty,
    });
  }

  // GET /api/analytics/exams/:id  - full analysis of one exam
  async examAnalytics(req, res) {
    const examId = this.parseId(req.params.id);
    if (!examId) throw new BadRequestError('Invalid exam id');

    const exam = await this.examRepository.findExam(examId);
    if (!exam) throw new NotFoundError('Exam not found');

    const summary = await this.analyticsRepository.examSummary(examId, PASS_PERCENTAGE);
    const bands = await this.analyticsRepository.scoreBands(examId);
    const questions = await this.analyticsRepository.questionStats(examId);

    // Always send all 5 bands, even when nobody fell in one (count 0)
    const distribution = BAND_LABELS.map((label, index) => {
      const found = bands.find((b) => Number(b.band) === index);
      return { label, students: found ? found.students : 0 };
    });

    // Question table, hardest first (lowest percent correct)
    const questionRows = questions
      .map((q) => ({
        id: q.id,
        question_text: q.question_text,
        difficulty: q.difficulty,
        times_asked: q.times_asked,
        times_correct: Number(q.times_correct),
        times_skipped: Number(q.times_skipped),
        percent_correct: this.percentOf(Number(q.times_correct), q.times_asked),
      }))
      .sort((a, b) => a.percent_correct - b.percent_correct || a.id - b.id);

    res.json({
      exam_id: exam.id,
      exam_title: exam.title,
      subject_name: exam.subject_name,
      pass_percentage: PASS_PERCENTAGE,
      attempts: summary.attempts,
      average_percentage: summary.attempts === 0 ? null : Number(summary.average_percentage),
      highest_percentage: summary.attempts === 0 ? null : Number(summary.highest_percentage),
      lowest_percentage: summary.attempts === 0 ? null : Number(summary.lowest_percentage),
      pass_rate: this.percentOf(Number(summary.passed), summary.attempts),
      average_seconds: summary.attempts === 0 ? null : Number(summary.average_seconds),
      distribution,
      questions: questionRows,
    });
  }

  // part / whole as a whole-number percentage (0 when there is nothing to divide by)
  percentOf(part, whole) {
    return whole === 0 ? 0 : Math.round((Number(part) / Number(whole)) * 100);
  }
}

module.exports = AnalyticsController;
