// SQL for subjects and the question bank.
const BaseRepository = require('./BaseRepository');
const { ConflictError } = require('../errors/AppError');

class QuestionRepository extends BaseRepository {
  listSubjects() {
    return this.findRows(
      `SELECT s.id, s.name, COUNT(q.id) AS question_count
         FROM subjects s
         LEFT JOIN questions q ON q.subject_id = s.id
        GROUP BY s.id, s.name
        ORDER BY s.name`
    );
  }

  async createSubject(name) {
    try {
      const result = await this.run('INSERT INTO subjects (name) VALUES (?)', [name]);
      return result.insertId;
    } catch (err) {
      // The UNIQUE key on subjects.name rejected a duplicate
      if (err.code === 'ER_DUP_ENTRY') throw new ConflictError('This subject already exists');
      throw err;
    }
  }

  findSubject(id) {
    return this.findOne('SELECT * FROM subjects WHERE id = ?', [id]);
  }

  // One page of the question bank. Filters: subjectId, search text (question or any option).
  async listQuestions({ subjectId, search, page, limit }) {
    const where = [];
    const params = [];
    if (subjectId) {
      where.push('q.subject_id = ?');
      params.push(subjectId);
    }
    if (search) {
      where.push(
        '(q.question_text LIKE ? OR q.option_a LIKE ? OR q.option_b LIKE ? OR q.option_c LIKE ? OR q.option_d LIKE ?)'
      );
      params.push(...Array(5).fill(`%${search}%`));
    }
    const whereSql = where.length ? ` WHERE ${where.join(' AND ')}` : '';

    const count = await this.findOne(`SELECT COUNT(*) AS total FROM questions q${whereSql}`, params);
    const items = await this.findRows(
      `SELECT q.*, s.name AS subject_name
         FROM questions q JOIN subjects s ON s.id = q.subject_id${whereSql}
        ORDER BY q.id DESC LIMIT ? OFFSET ?`,
      [...params, limit, (page - 1) * limit]
    );
    return { items, total: count.total };
  }

  findQuestion(id) {
    return this.findOne('SELECT * FROM questions WHERE id = ?', [id]);
  }

  async createQuestion(q) {
    const result = await this.run(
      `INSERT INTO questions
         (subject_id, question_text, option_a, option_b, option_c, option_d, correct_option, difficulty)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        q.subject_id,
        q.question_text.trim(),
        q.option_a.trim(),
        q.option_b.trim(),
        q.option_c.trim(),
        q.option_d.trim(),
        q.correct_option,
        q.difficulty,
      ]
    );
    return result.insertId;
  }

  // Inserts many questions in ONE transaction: if any row fails, none are saved.
  createMany(subjectId, questions) {
    return this.inTransaction(async (conn) => {
      for (const q of questions) {
        await conn.query(
          `INSERT INTO questions
             (subject_id, question_text, option_a, option_b, option_c, option_d, correct_option, difficulty)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [subjectId, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.correct_option, q.difficulty]
        );
      }
      return questions.length;
    });
  }

  async updateQuestion(id, q) {
    const result = await this.run(
      `UPDATE questions
          SET subject_id = ?, question_text = ?, option_a = ?, option_b = ?, option_c = ?,
              option_d = ?, correct_option = ?, difficulty = ?
        WHERE id = ?`,
      [
        q.subject_id,
        q.question_text.trim(),
        q.option_a.trim(),
        q.option_b.trim(),
        q.option_c.trim(),
        q.option_d.trim(),
        q.correct_option,
        q.difficulty,
        id,
      ]
    );
    return result.affectedRows;
  }

  async deleteQuestion(id) {
    try {
      const result = await this.run('DELETE FROM questions WHERE id = ?', [id]);
      return result.affectedRows;
    } catch (err) {
      // The foreign key blocks deleting a question that students have already answered
      if (err.code === 'ER_ROW_IS_REFERENCED_2') {
        throw new ConflictError('This question was used in an exam attempt and cannot be deleted');
      }
      throw err;
    }
  }

  async countBySubject(subjectId) {
    const row = await this.findOne('SELECT COUNT(*) AS total FROM questions WHERE subject_id = ?', [subjectId]);
    return row.total;
  }
}

module.exports = QuestionRepository;
