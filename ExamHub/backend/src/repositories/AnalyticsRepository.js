// SQL for the admin analytics page. Only SUBMITTED attempts are counted.
// Every query is a read-only aggregate (COUNT, AVG, SUM, MAX, MIN with GROUP BY).
const BaseRepository = require('./BaseRepository');

// Percentage scored in one attempt (score and total are columns of the attempts table)
const PERCENT_SQL = '(a.score / a.total * 100)';

class AnalyticsRepository extends BaseRepository {
  // One summary row for the whole system: one line per exam
  overview(passMark) {
    return this.findRows(
      `SELECT e.id AS exam_id, e.title, s.name AS subject_name,
              COUNT(a.id) AS attempts,
              ROUND(AVG(${PERCENT_SQL}), 1) AS average_percentage,
              SUM(CASE WHEN ${PERCENT_SQL} >= ? THEN 1 ELSE 0 END) AS passed
         FROM exams e
         JOIN subjects s ON s.id = e.subject_id
         LEFT JOIN attempts a ON a.exam_id = e.id AND a.submitted_at IS NOT NULL
        GROUP BY e.id, e.title, s.name
        ORDER BY e.id DESC`,
      [passMark]
    );
  }

  // Headline numbers for one exam
  examSummary(examId, passMark) {
    return this.findOne(
      `SELECT COUNT(*) AS attempts,
              ROUND(AVG(${PERCENT_SQL}), 1) AS average_percentage,
              ROUND(MAX(${PERCENT_SQL})) AS highest_percentage,
              ROUND(MIN(${PERCENT_SQL})) AS lowest_percentage,
              SUM(CASE WHEN ${PERCENT_SQL} >= ? THEN 1 ELSE 0 END) AS passed,
              ROUND(AVG(TIMESTAMPDIFF(SECOND, a.started_at, a.submitted_at))) AS average_seconds
         FROM attempts a
        WHERE a.exam_id = ? AND a.submitted_at IS NOT NULL`,
      [passMark, examId]
    );
  }

  // How many students fell in each 20% band: 0 = 0-19%, 1 = 20-39%, ... 4 = 80-100%
  scoreBands(examId) {
    return this.findRows(
      `SELECT LEAST(FLOOR(${PERCENT_SQL} / 20), 4) AS band, COUNT(*) AS students
         FROM attempts a
        WHERE a.exam_id = ? AND a.submitted_at IS NOT NULL
        GROUP BY band`,
      [examId]
    );
  }

  // For every question used in this exam: how many students got it right.
  // A skipped question (selected_option IS NULL) counts as not correct.
  questionStats(examId) {
    return this.findRows(
      `SELECT q.id, q.question_text, q.difficulty,
              COUNT(*) AS times_asked,
              SUM(CASE WHEN aa.selected_option = q.correct_option THEN 1 ELSE 0 END) AS times_correct,
              SUM(CASE WHEN aa.selected_option IS NULL THEN 1 ELSE 0 END) AS times_skipped
         FROM attempt_answers aa
         JOIN attempts a  ON a.id = aa.attempt_id
         JOIN questions q ON q.id = aa.question_id
        WHERE a.exam_id = ? AND a.submitted_at IS NOT NULL
        GROUP BY q.id, q.question_text, q.difficulty`,
      [examId]
    );
  }

  // ---------- Student's own analysis ----------

  // One row per exam the student has submitted, oldest first (so the rows form a progress trend).
  // The three sub-queries compare the student with everyone who submitted the same exam.
  studentExams(userId) {
    return this.findRows(
      `SELECT a.id AS attempt_id, e.title, s.name AS subject_name, a.score, a.total,
              ROUND(${PERCENT_SQL}) AS percentage, a.submitted_at,
              (SELECT ROUND(AVG(x.score / x.total * 100))
                 FROM attempts x
                WHERE x.exam_id = a.exam_id AND x.submitted_at IS NOT NULL) AS class_average,
              (SELECT COUNT(*)
                 FROM attempts x
                WHERE x.exam_id = a.exam_id AND x.submitted_at IS NOT NULL) AS participants,
              (SELECT COUNT(*) + 1
                 FROM attempts x
                WHERE x.exam_id = a.exam_id AND x.submitted_at IS NOT NULL
                  AND (x.score > a.score
                       OR (x.score = a.score
                           AND TIMESTAMPDIFF(SECOND, x.started_at, x.submitted_at)
                             < TIMESTAMPDIFF(SECOND, a.started_at, a.submitted_at)))) AS rank_position
         FROM attempts a
         JOIN exams e ON e.id = a.exam_id
         JOIN subjects s ON s.id = e.subject_id
        WHERE a.user_id = ? AND a.submitted_at IS NOT NULL
        ORDER BY a.submitted_at ASC, a.id ASC`,
      [userId]
    );
  }

  // Average percentage per subject (which subjects is the student strong in?)
  studentSubjects(userId) {
    return this.findRows(
      `SELECT s.name AS subject_name, COUNT(*) AS attempts,
              ROUND(AVG(${PERCENT_SQL}), 1) AS average_percentage
         FROM attempts a
         JOIN exams e ON e.id = a.exam_id
         JOIN subjects s ON s.id = e.subject_id
        WHERE a.user_id = ? AND a.submitted_at IS NOT NULL
        GROUP BY s.id, s.name
        ORDER BY average_percentage DESC`,
      [userId]
    );
  }

  // How the student did on Easy, Medium and Hard questions
  studentDifficulty(userId) {
    return this.findRows(
      `SELECT q.difficulty,
              COUNT(*) AS asked,
              SUM(CASE WHEN aa.selected_option = q.correct_option THEN 1 ELSE 0 END) AS correct
         FROM attempt_answers aa
         JOIN attempts a  ON a.id = aa.attempt_id
         JOIN questions q ON q.id = aa.question_id
        WHERE a.user_id = ? AND a.submitted_at IS NOT NULL
        GROUP BY q.difficulty`,
      [userId]
    );
  }
}

module.exports = AnalyticsRepository;
