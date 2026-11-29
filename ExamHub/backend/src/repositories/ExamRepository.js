// SQL for exams.
const BaseRepository = require('./BaseRepository');

class ExamRepository extends BaseRepository {
  // Exams list. For a student we also show whether they already attempted each exam.
  listExams(userId) {
    return this.findRows(
      `SELECT e.id, e.title, e.duration_minutes, e.num_questions, e.shuffle_options,
              e.subject_id, s.name AS subject_name,
              a.id AS attempt_id,
              CASE WHEN a.id IS NULL THEN 'NOT_STARTED'
                   WHEN a.submitted_at IS NULL THEN 'IN_PROGRESS'
                   ELSE 'SUBMITTED' END AS attempt_status
         FROM exams e
         JOIN subjects s ON s.id = e.subject_id
         LEFT JOIN attempts a ON a.exam_id = e.id AND a.user_id = ?
        ORDER BY e.id DESC`,
      [userId]
    );
  }

  findExam(id) {
    return this.findOne(
      `SELECT e.*, s.name AS subject_name
         FROM exams e JOIN subjects s ON s.id = e.subject_id WHERE e.id = ?`,
      [id]
    );
  }

  async createExam(exam, adminId) {
    const result = await this.run(
      `INSERT INTO exams (title, subject_id, duration_minutes, num_questions, shuffle_options, created_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [exam.title.trim(), exam.subject_id, exam.duration_minutes, exam.num_questions, exam.shuffle_options, adminId]
    );
    return result.insertId;
  }

  async deleteExam(id) {
    const result = await this.run('DELETE FROM exams WHERE id = ?', [id]);
    return result.affectedRows;
  }
}

module.exports = ExamRepository;
