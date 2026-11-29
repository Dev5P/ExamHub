// Exam configuration (admin) and the student exam flow: start -> answer -> submit -> result.
const BaseController = require('./BaseController');
const { BadRequestError, ForbiddenError, NotFoundError, ConflictError } = require('../errors/AppError');
const { validateText, validateIntInRange } = require('../utils/validate');
const CsvFile = require('../utils/CsvFile');
const OptionShuffler = require('../utils/OptionShuffler');

class ExamController extends BaseController {
  constructor(examRepository, questionRepository, attemptRepository) {
    super();
    this.examRepository = examRepository;
    this.questionRepository = questionRepository;
    this.attemptRepository = attemptRepository;
  }

  // ---------- Admin: manage exams ----------

  async listExams(req, res) {
    res.json(await this.examRepository.listExams(req.user.id));
  }

  async createExam(req, res) {
    const { title, subject_id, duration_minutes, num_questions, shuffle_options = true } = req.body;
    this.failIf(
      validateText(title, 3, 100, 'Title') ||
        validateIntInRange(subject_id, 1, 1000000, 'Subject') ||
        validateIntInRange(duration_minutes, 1, 180, 'Duration (minutes)') ||
        validateIntInRange(num_questions, 1, 50, 'Number of questions')
    );

    if (typeof shuffle_options !== 'boolean') throw new BadRequestError('shuffle_options must be true or false');

    if (!(await this.questionRepository.findSubject(subject_id))) {
      throw new BadRequestError('Selected subject does not exist');
    }
    const available = await this.questionRepository.countBySubject(subject_id);
    if (available < Number(num_questions)) {
      throw new BadRequestError(
        `Only ${available} question(s) available in this subject. Add more questions or reduce the count`
      );
    }

    const id = await this.examRepository.createExam(
      {
        title,
        subject_id: Number(subject_id),
        duration_minutes: Number(duration_minutes),
        num_questions: Number(num_questions),
        shuffle_options,
      },
      req.user.id
    );
    res.status(201).json({ id });
  }

  async deleteExam(req, res) {
    const id = this.parseId(req.params.id);
    if (!id) throw new BadRequestError('Invalid exam id');
    const changed = await this.examRepository.deleteExam(id);
    if (!changed) throw new NotFoundError('Exam not found');
    res.status(204).send();
  }

  // ---------- Student: take an exam ----------

  // Turns a database row into what the browser needs: the options as a list in the order THIS
  // student sees them. Each option keeps its original letter in `key`, and that letter is what
  // the browser sends back as the answer.
  toClientQuestion(row) {
    const { option_a, option_b, option_c, option_d, option_order, ...rest } = row;
    return { ...rest, options: OptionShuffler.toOptions(row, option_order) };
  }

  // Builds the response used by the exam page (no correct answers inside)
  async buildExamPayload(attemptId) {
    const attempt = await this.attemptRepository.findAttemptWithExam(attemptId);
    const questions = await this.attemptRepository.getQuestionsForExam(attemptId);
    return {
      attempt_id: attempt.id,
      title: attempt.title,
      remaining_seconds: Math.max(0, attempt.remaining_seconds),
      questions: questions.map((row) => this.toClientQuestion(row)),
    };
  }

  // POST /api/exams/:id/start  - starts a new attempt, or resumes one still in progress
  async startExam(req, res) {
    const examId = this.parseId(req.params.id);
    if (!examId) throw new BadRequestError('Invalid exam id');

    const exam = await this.examRepository.findExam(examId);
    if (!exam) throw new NotFoundError('Exam not found');

    const existing = await this.attemptRepository.findByUserAndExam(req.user.id, examId);
    if (existing) {
      if (existing.submitted_at) throw new ConflictError('You have already attempted this exam');
      return res.json(await this.buildExamPayload(existing.id)); // resume
    }

    try {
      const attemptId = await this.attemptRepository.startAttempt(req.user.id, exam);
      res.status(201).json(await this.buildExamPayload(attemptId));
    } catch (err) {
      // Two start requests arrived at the same time (e.g. double click). The unique key
      // allowed only one attempt, so we simply resume the attempt that won.
      if (err.code !== 'ER_DUP_ENTRY') throw err;
      const winner = await this.attemptRepository.findByUserAndExam(req.user.id, examId);
      if (winner && !winner.submitted_at) return res.json(await this.buildExamPayload(winner.id));
      throw new ConflictError('You have already attempted this exam');
    }
  }

  // POST /api/attempts/:id/submit   body: { answers: [{ question_id, selected_option }] }
  async submitAttempt(req, res) {
    const attemptId = this.parseId(req.params.id);
    if (!attemptId) throw new BadRequestError('Invalid attempt id');

    const { answers } = req.body;
    if (!Array.isArray(answers) || answers.length > 50) {
      throw new BadRequestError('answers must be a list of at most 50 items');
    }
    for (const a of answers) {
      if (!a || !this.parseId(a.question_id) || !['A', 'B', 'C', 'D'].includes(a.selected_option)) {
        throw new BadRequestError('Each answer needs a question_id and an option from A to D');
      }
    }

    const result = await this.attemptRepository.submitAttempt(attemptId, req.user.id, answers);
    res.json({ attempt_id: attemptId, score: result.score, total: result.total, late: result.late });
  }

  // PUT /api/attempts/:id/answers/:questionId   body: { selected_option }   (autosave)
  async saveAnswer(req, res) {
    const attemptId = this.parseId(req.params.id);
    const questionId = this.parseId(req.params.questionId);
    if (!attemptId || !questionId) throw new BadRequestError('Invalid attempt or question id');
    if (!['A', 'B', 'C', 'D'].includes(req.body.selected_option)) {
      throw new BadRequestError('selected_option must be A, B, C or D');
    }
    await this.attemptRepository.saveAnswer(attemptId, req.user.id, questionId, req.body.selected_option);
    res.json({ saved: true });
  }

  // GET /api/attempts/:id  - used to resume the exam page after a refresh
  async getAttempt(req, res) {
    const attemptId = this.parseId(req.params.id);
    if (!attemptId) throw new BadRequestError('Invalid attempt id');
    const attempt = await this.attemptRepository.findAttemptWithExam(attemptId);
    if (!attempt) throw new NotFoundError('Attempt not found');
    if (attempt.user_id !== req.user.id) throw new ForbiddenError('This attempt belongs to another student');
    if (attempt.submitted_at) throw new ConflictError('This exam has already been submitted');
    res.json(await this.buildExamPayload(attemptId));
  }

  // GET /api/attempts/:id/result  - owner or admin
  async getResult(req, res) {
    const attemptId = this.parseId(req.params.id);
    if (!attemptId) throw new BadRequestError('Invalid attempt id');
    const attempt = await this.attemptRepository.findAttemptWithExam(attemptId);
    if (!attempt) throw new NotFoundError('Attempt not found');
    if (attempt.user_id !== req.user.id && req.user.role !== 'ADMIN') {
      throw new ForbiddenError('You cannot view this result');
    }
    if (!attempt.submitted_at) throw new ConflictError('This exam has not been submitted yet');

    res.json({
      attempt_id: attempt.id,
      exam_id: attempt.exam_id,
      title: attempt.title,
      score: attempt.score,
      total: attempt.total,
      percentage: Math.round((attempt.score / attempt.total) * 100),
      review: (await this.attemptRepository.getResultDetails(attemptId)).map((row) => this.toClientQuestion(row)),
    });
  }

  async myResults(req, res) {
    res.json(await this.attemptRepository.listByUser(req.user.id));
  }

  // Reads the filters shared by the results list and the CSV export
  resultFilters(query) {
    const examId = query.exam_id ? this.parseId(query.exam_id) : null;
    if (query.exam_id && !examId) throw new BadRequestError('exam_id must be a positive number');
    const search = typeof query.search === 'string' ? query.search.trim().slice(0, 100) : '';
    return { examId, search };
  }

  // GET /api/attempts?exam_id=&search=&page=&limit=   (admin)
  async allResults(req, res) {
    const paging = this.parsePaging(req.query);
    const { items, total } = await this.attemptRepository.listSubmitted({
      ...this.resultFilters(req.query),
      ...paging,
    });
    res.json(this.pageOf(items, total, paging));
  }

  // GET /api/attempts/export?exam_id=&search=   (admin) - downloads every matching result as CSV
  async exportResults(req, res) {
    const { items } = await this.attemptRepository.listSubmitted(this.resultFilters(req.query));
    const columns = [
      { key: 'student_name', label: 'Student' },
      { key: 'email', label: 'Email' },
      { key: 'title', label: 'Exam' },
      { key: 'score', label: 'Score' },
      { key: 'total', label: 'Total' },
      { key: 'percentage', label: 'Percentage' },
      { key: 'submitted_at', label: 'Submitted at' },
    ];
    const rows = items.map((r) => ({ ...r, submitted_at: new Date(r.submitted_at).toISOString() }));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="exam-results.csv"');
    res.send(CsvFile.stringify(columns, rows));
  }

  async rankList(req, res) {
    const examId = this.parseId(req.params.id);
    if (!examId) throw new BadRequestError('Invalid exam id');
    const exam = await this.examRepository.findExam(examId);
    if (!exam) throw new NotFoundError('Exam not found');

    // Names and scores of other students: only admins and students who have submitted this exam
    if (req.user.role !== 'ADMIN') {
      const mine = await this.attemptRepository.findByUserAndExam(req.user.id, examId);
      if (!mine || !mine.submitted_at) throw new ForbiddenError('Submit this exam to see its rank list');
    }
    res.json({ exam_title: exam.title, rows: await this.attemptRepository.rankList(examId) });
  }
}

module.exports = ExamController;
