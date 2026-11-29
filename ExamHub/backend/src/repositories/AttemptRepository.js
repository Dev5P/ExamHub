// SQL for exam attempts. startAttempt and submitAttempt use TRANSACTIONS (inTransaction in
// the parent class) so that either every step succeeds or nothing is saved.
const BaseRepository = require('./BaseRepository');
const OptionShuffler = require('../utils/OptionShuffler');
const { BadRequestError, ForbiddenError, NotFoundError, ConflictError } = require('../errors/AppError');

const GRACE_SECONDS = 15; // allowance for network delay when submitting

// Seconds left for an attempt, calculated by the DATABASE clock (cannot be faked by the browser)
const REMAINING_SQL = `(e.duration_minutes * 60 - TIMESTAMPDIFF(SECOND, a.started_at, NOW()))`;

class AttemptRepository extends BaseRepository {
  // The shuffler is injected, so a test can give it a predictable random function
  constructor(pool, optionShuffler = new OptionShuffler()) {
    super(pool);
    this.optionShuffler = optionShuffler;
  }

  findAttemptWithExam(attemptId) {
    return this.findOne(
      `SELECT a.*, e.title, e.duration_minutes, ${REMAINING_SQL} AS remaining_seconds
         FROM attempts a JOIN exams e ON e.id = a.exam_id
        WHERE a.id = ?`,
      [attemptId]
    );
  }

  findByUserAndExam(userId, examId) {
    return this.findOne(
      `SELECT a.*, ${REMAINING_SQL} AS remaining_seconds
         FROM attempts a JOIN exams e ON e.id = a.exam_id
        WHERE a.user_id = ? AND a.exam_id = ?`,
      [userId, examId]
    );
  }

  // Questions of an attempt WITHOUT the correct answer (used while the exam is running)
  getQuestionsForExam(attemptId) {
    return this.findRows(
      `SELECT q.id, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d,
              aa.selected_option, aa.option_order
         FROM attempt_answers aa JOIN questions q ON q.id = aa.question_id
        WHERE aa.attempt_id = ?
        ORDER BY aa.id`,
      [attemptId]
    );
  }

  // Creates a new attempt with random questions and returns its id.
  startAttempt(userId, exam) {
    return this.inTransaction(async (conn) => {
      const [questions] = await conn.query('SELECT id FROM questions WHERE subject_id = ? ORDER BY RAND() LIMIT ?', [
        exam.subject_id,
        exam.num_questions,
      ]);
      if (questions.length < exam.num_questions) {
        throw new BadRequestError('Not enough questions in the question bank for this exam'); // rolls back
      }

      const [attempt] = await conn.query('INSERT INTO attempts (user_id, exam_id, total) VALUES (?, ?, ?)', [
        userId,
        exam.id,
        questions.length,
      ]);
      for (const q of questions) {
        // Every student gets their own option order for every question (if the exam allows it)
        const order = exam.shuffle_options ? this.optionShuffler.shuffledOrder() : OptionShuffler.DEFAULT_ORDER;
        await conn.query('INSERT INTO attempt_answers (attempt_id, question_id, option_order) VALUES (?, ?, ?)', [
          attempt.insertId,
          q.id,
          order,
        ]);
      }
      return attempt.insertId;
    });
  }

  // Autosave: stores ONE answer while the exam is running, so a refresh or a crash loses nothing.
  async saveAnswer(attemptId, userId, questionId, option) {
    const attempt = await this.findAttemptWithExam(attemptId);
    if (!attempt) throw new NotFoundError('Attempt not found');
    if (attempt.user_id !== userId) throw new ForbiddenError('This attempt belongs to another student');
    if (attempt.submitted_at) throw new ConflictError('This exam has already been submitted');
    if (attempt.remaining_seconds < -GRACE_SECONDS) throw new ForbiddenError('Time limit exceeded');

    const result = await this.run(
      'UPDATE attempt_answers SET selected_option = ? WHERE attempt_id = ? AND question_id = ?',
      [option, attemptId, questionId]
    );
    if (result.affectedRows === 0) throw new NotFoundError('This question is not part of your exam');
  }

  // Saves answers and calculates the score. Returns { score, total, late }.
  async submitAttempt(attemptId, userId, answers) {
    const outcome = await this.inTransaction(async (conn) => {
      // Lock the row so two simultaneous submits cannot both be accepted
      const [rows] = await conn.query(
        `SELECT a.*, ${REMAINING_SQL} AS remaining_seconds
           FROM attempts a JOIN exams e ON e.id = a.exam_id
          WHERE a.id = ? FOR UPDATE`,
        [attemptId]
      );
      const attempt = rows[0];

      if (!attempt) throw new NotFoundError('Attempt not found');
      if (attempt.user_id !== userId) throw new ForbiddenError('This attempt belongs to another student');
      if (attempt.submitted_at) throw new ConflictError('This exam has already been submitted');

      // Time over: the answers sent now are ignored, but the ones autosaved before the deadline
      // still count. (A student whose connection dropped at the end is not given 0.)
      const late = attempt.remaining_seconds < -GRACE_SECONDS;

      if (!late) {
        for (const ans of answers) {
          await conn.query('UPDATE attempt_answers SET selected_option = ? WHERE attempt_id = ? AND question_id = ?', [
            ans.selected_option,
            attemptId,
            ans.question_id,
          ]);
        }
      }

      // Score = number of rows where the chosen option equals the correct option (JOIN)
      await conn.query(
        `UPDATE attempts
            SET submitted_at = NOW(),
                score = (SELECT COUNT(*)
                           FROM attempt_answers aa
                           JOIN questions q ON q.id = aa.question_id
                          WHERE aa.attempt_id = ? AND aa.selected_option = q.correct_option)
          WHERE id = ?`,
        [attemptId, attemptId]
      );

      const [result] = await conn.query('SELECT score, total FROM attempts WHERE id = ?', [attemptId]);
      return { score: result[0].score, total: result[0].total, late };
    });

    return outcome;
  }

  // Full review of a submitted attempt (includes correct answers)
  getResultDetails(attemptId) {
    return this.findRows(
      `SELECT q.id, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d,
              q.correct_option, aa.selected_option, aa.option_order
         FROM attempt_answers aa JOIN questions q ON q.id = aa.question_id
        WHERE aa.attempt_id = ?
        ORDER BY aa.id`,
      [attemptId]
    );
  }

  listByUser(userId) {
    return this.findRows(
      `SELECT a.id, a.score, a.total, a.submitted_at, e.title, s.name AS subject_name
         FROM attempts a
         JOIN exams e ON e.id = a.exam_id
         JOIN subjects s ON s.id = e.subject_id
        WHERE a.user_id = ? AND a.submitted_at IS NOT NULL
        ORDER BY a.submitted_at DESC`,
      [userId]
    );
  }

  // Submitted attempts for the admin. Filters: search (student name, email or exam title) and examId.
  // Without a limit it returns every matching row (used by the CSV export).
  async listSubmitted({ search, examId, page, limit }) {
    const where = ['a.submitted_at IS NOT NULL'];
    const params = [];
    if (examId) {
      where.push('a.exam_id = ?');
      params.push(examId);
    }
    if (search) {
      where.push('(u.name LIKE ? OR u.email LIKE ? OR e.title LIKE ?)');
      params.push(...Array(3).fill(`%${search}%`));
    }
    const from = `FROM attempts a
         JOIN users u ON u.id = a.user_id
         JOIN exams e ON e.id = a.exam_id
        WHERE ${where.join(' AND ')}`;

    const count = await this.findOne(`SELECT COUNT(*) AS total ${from}`, params);
    let sql = `SELECT a.id, a.score, a.total, a.submitted_at, u.name AS student_name, u.email,
                      e.title, ROUND(a.score / a.total * 100) AS percentage
                 ${from}
                ORDER BY a.submitted_at DESC, a.id DESC`;
    const pageParams = [...params];
    if (limit) {
      sql += ' LIMIT ? OFFSET ?';
      pageParams.push(limit, (page - 1) * limit);
    }
    return { items: await this.findRows(sql, pageParams), total: count.total };
  }

  // Rank list: highest score first; ties are broken by the shorter time taken.
  rankList(examId) {
    return this.findRows(
      `SELECT RANK() OVER (ORDER BY a.score DESC,
                           TIMESTAMPDIFF(SECOND, a.started_at, a.submitted_at) ASC) AS position,
              u.id AS user_id, u.name AS student_name, a.score, a.total,
              TIMESTAMPDIFF(SECOND, a.started_at, a.submitted_at) AS seconds_taken
         FROM attempts a JOIN users u ON u.id = a.user_id
        WHERE a.exam_id = ? AND a.submitted_at IS NOT NULL
        ORDER BY position, u.name`,
      [examId]
    );
  }
}

module.exports = AttemptRepository;
