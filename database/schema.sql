-- Online Examination System : MySQL schema (3NF)
-- Run:  mysql -u root -p < database/schema.sql

CREATE DATABASE IF NOT EXISTS online_exam CHARACTER SET utf8mb4;
USE online_exam;

-- Drop in reverse dependency order so the script can be re-run
DROP TABLE IF EXISTS attempt_answers;
DROP TABLE IF EXISTS attempts;
DROP TABLE IF EXISTS exams;
DROP TABLE IF EXISTS questions;
DROP TABLE IF EXISTS subjects;
DROP TABLE IF EXISTS users;

-- 1. Users (admins and students)
CREATE TABLE users (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(50)  NOT NULL,
    email         VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    role          ENUM('ADMIN','STUDENT') NOT NULL DEFAULT 'STUDENT',
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Subjects
CREATE TABLE subjects (
    id   INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(60) NOT NULL UNIQUE
);

-- 3. Question bank (MCQ)
CREATE TABLE questions (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    subject_id     INT NOT NULL,
    question_text  VARCHAR(500) NOT NULL,
    option_a       VARCHAR(200) NOT NULL,
    option_b       VARCHAR(200) NOT NULL,
    option_c       VARCHAR(200) NOT NULL,
    option_d       VARCHAR(200) NOT NULL,
    correct_option CHAR(1) NOT NULL,
    difficulty     ENUM('EASY','MEDIUM','HARD') NOT NULL DEFAULT 'EASY',
    CONSTRAINT chk_correct_option CHECK (correct_option IN ('A','B','C','D')),
    CONSTRAINT fk_questions_subject FOREIGN KEY (subject_id)
        REFERENCES subjects(id) ON DELETE RESTRICT
);

-- 4. Exams configured by the admin
CREATE TABLE exams (
    id                INT AUTO_INCREMENT PRIMARY KEY,
    title             VARCHAR(100) NOT NULL,
    subject_id        INT NOT NULL,
    duration_minutes  INT NOT NULL,
    num_questions     INT NOT NULL,
    shuffle_options   BOOLEAN NOT NULL DEFAULT TRUE,   -- show the A-D options in a random order for each student
    created_by        INT NOT NULL,
    created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_duration  CHECK (duration_minutes BETWEEN 1 AND 180),
    CONSTRAINT chk_num_q     CHECK (num_questions BETWEEN 1 AND 50),
    CONSTRAINT fk_exams_subject FOREIGN KEY (subject_id) REFERENCES subjects(id),
    CONSTRAINT fk_exams_user    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- 5. One attempt per student per exam
CREATE TABLE attempts (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    user_id      INT NOT NULL,
    exam_id      INT NOT NULL,
    started_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    submitted_at TIMESTAMP NULL DEFAULT NULL,
    score        INT NULL,
    total        INT NOT NULL,
    UNIQUE KEY uq_user_exam (user_id, exam_id),
    CONSTRAINT fk_attempts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_attempts_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
);

-- 6. The random questions picked for an attempt + the student's answers
CREATE TABLE attempt_answers (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    attempt_id      INT NOT NULL,
    question_id     INT NOT NULL,
    selected_option CHAR(1) NULL,                      -- always the ORIGINAL letter, whatever order was shown
    option_order    CHAR(4) NOT NULL DEFAULT 'ABCD',   -- the order the student saw, e.g. 'CADB'
    UNIQUE KEY uq_attempt_question (attempt_id, question_id),
    CONSTRAINT fk_aa_attempt  FOREIGN KEY (attempt_id)  REFERENCES attempts(id)  ON DELETE CASCADE,
    CONSTRAINT fk_aa_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE RESTRICT
);
