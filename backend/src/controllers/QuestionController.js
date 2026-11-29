// Subjects and question bank (admin only; see routes).
const BaseController = require('./BaseController');
const { BadRequestError, NotFoundError } = require('../errors/AppError');
const { validateQuestion, validateText } = require('../utils/validate');
const CsvFile = require('../utils/CsvFile');

const MAX_IMPORT_ROWS = 500;
const CSV_COLUMNS = ['question', 'option_a', 'option_b', 'option_c', 'option_d', 'correct', 'difficulty'];

class QuestionController extends BaseController {
  constructor(questionRepository) {
    super();
    this.questionRepository = questionRepository;
  }

  async listSubjects(req, res) {
    res.json(await this.questionRepository.listSubjects());
  }

  async createSubject(req, res) {
    this.failIf(validateText(req.body.name, 2, 60, 'Subject name'));
    const name = req.body.name.trim();
    const id = await this.questionRepository.createSubject(name); // throws ConflictError if it exists
    res.status(201).json({ id, name });
  }

  // GET /api/questions?subject_id=&search=&page=&limit=
  async listQuestions(req, res) {
    const subjectId = req.query.subject_id ? this.parseId(req.query.subject_id) : null;
    if (req.query.subject_id && !subjectId) {
      throw new BadRequestError('subject_id must be a positive number');
    }
    const paging = this.parsePaging(req.query);
    const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';

    const { items, total } = await this.questionRepository.listQuestions({ subjectId, search, ...paging });
    res.json(this.pageOf(items, total, paging));
  }

  // POST /api/questions/import   body: { subject_id, csv }
  // CSV columns: question,option_a,option_b,option_c,option_d,correct,difficulty
  // All rows are checked first. If any row is wrong nothing is saved and the bad rows are listed.
  async importQuestions(req, res) {
    const { subject_id: subjectId, csv } = req.body;
    if (!this.parseId(subjectId)) throw new BadRequestError('Choose a subject for the import');
    if (!(await this.questionRepository.findSubject(subjectId))) {
      throw new BadRequestError('Selected subject does not exist');
    }
    if (typeof csv !== 'string' || csv.trim() === '') throw new BadRequestError('The CSV file is empty');

    const { header, records } = CsvFile.parseWithHeader(csv);
    const missing = CSV_COLUMNS.filter((name) => !header.includes(name));
    if (missing.length > 0) {
      throw new BadRequestError(`The first line must contain these columns: ${CSV_COLUMNS.join(', ')}`);
    }
    if (records.length === 0) throw new BadRequestError('The CSV file has no questions');
    if (records.length > MAX_IMPORT_ROWS) {
      throw new BadRequestError(`A file can hold at most ${MAX_IMPORT_ROWS} questions`);
    }

    const questions = [];
    const errors = [];
    records.forEach((rec, index) => {
      const question = {
        subject_id: Number(subjectId),
        question_text: rec.question,
        option_a: rec.option_a,
        option_b: rec.option_b,
        option_c: rec.option_c,
        option_d: rec.option_d,
        correct_option: rec.correct.toUpperCase(),
        difficulty: (rec.difficulty || 'EASY').toUpperCase(),
      };
      const problem = validateQuestion(question);
      if (problem)
        errors.push({ row: index + 2, message: problem }); // +2: header is line 1
      else questions.push(question);
    });
    if (errors.length > 0) {
      throw new BadRequestError(`${errors.length} row(s) have problems. Nothing was imported`, errors.slice(0, 20));
    }

    const imported = await this.questionRepository.createMany(Number(subjectId), questions);
    res.status(201).json({ imported });
  }

  async createQuestion(req, res) {
    await this.checkQuestionBody(req.body);
    const id = await this.questionRepository.createQuestion(req.body);
    res.status(201).json({ id });
  }

  async updateQuestion(req, res) {
    const id = this.parseId(req.params.id);
    if (!id) throw new BadRequestError('Invalid question id');
    await this.checkQuestionBody(req.body);

    const changed = await this.questionRepository.updateQuestion(id, req.body);
    if (!changed) throw new NotFoundError('Question not found');
    res.json({ message: 'Question updated' });
  }

  async deleteQuestion(req, res) {
    const id = this.parseId(req.params.id);
    if (!id) throw new BadRequestError('Invalid question id');

    const changed = await this.questionRepository.deleteQuestion(id); // throws ConflictError if answered before
    if (!changed) throw new NotFoundError('Question not found');
    res.status(204).send();
  }

  // Shared by create and update: valid fields and an existing subject
  async checkQuestionBody(body) {
    this.failIf(validateQuestion(body));
    if (!(await this.questionRepository.findSubject(body.subject_id))) {
      throw new BadRequestError('Selected subject does not exist');
    }
  }
}

module.exports = QuestionController;
