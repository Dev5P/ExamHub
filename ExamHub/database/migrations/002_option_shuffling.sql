-- For a database created with the 1.x / 2.0 schema. New databases already get these columns from schema.sql.
-- Run once:  mysql -u root -p online_exam < database/migrations/002_option_shuffling.sql
ALTER TABLE exams
    ADD COLUMN shuffle_options BOOLEAN NOT NULL DEFAULT TRUE AFTER num_questions;

ALTER TABLE attempt_answers
    ADD COLUMN option_order CHAR(4) NOT NULL DEFAULT 'ABCD' AFTER selected_option;
