# Changelog

## 2.1.1

Fixed
- A student who submitted after the time limit (for example after a dropped connection) used to get 0. Now the answers saved by autosave before the deadline are scored, and answers sent late are ignored. The submit response has a new `late` field.
- A request with no JSON body (for example a login call with no `Content-Type`) made the API answer 500. It now answers 400 with a clear message.
- `answers: [null]` on submit caused a 500. It is now a 400.

Changed
- The rank list of an exam is only visible to admins and to students who have submitted that exam.
- Login takes the same time for an unknown email and a wrong password.
- The API stops at start-up with a clear message if `JWT_SECRET`, `JWT_EXPIRES_IN` or the database settings are missing.
- Tokens are signed and checked with HS256 only, so tokens using any other algorithm (including `none`) are rejected.
- 8 more unit tests (46 unit tests in total).

## 2.1.0

Added
- Option shuffling: every student sees the answer options in their own random order. Admins can turn it off for an exam. Scoring is unchanged because the original option letter is stored. Needs a small database change, see `database/migrations/002_option_shuffling.sql`.
- Save as PDF: the result page prints as a clean light-theme report.
- 5 unit tests and 9 API tests for shuffling (38 unit and 128 API tests in total).

## 2.0.0

Added
- Autosave: every answer is saved to the server as it is chosen, and restored after a refresh or on another device.
- Mark for review, with a colour-coded answer sheet (attempted, skipped, and both kinds marked for review) and a "Next marked question" button.
- Admin: search and pagination for the question bank and the results list, CSV import of questions (all-or-nothing, with the wrong rows listed) and CSV export of results.
- Student and admin result analytics (score distribution, per-question difficulty, class comparison and rank).
- Account page to change the password.
- Security: Helmet headers, rate limiting on login and the API, CSV formula-injection protection.
- Interactive API documentation (Swagger UI at `/api/docs`).
- Docker Compose (API, web with nginx, MySQL) and a GitHub Actions pipeline (lint, unit tests, API tests, build, Docker smoke test).
- 33 unit tests and 119 API tests.

Changed
- Back end rewritten in an object-oriented style: controllers and repositories inherit from base classes, errors are classes, dependencies are injected.
- `app.js` (the Express app) is now separate from `server.js` (starting the server).

## 1.0.0

First version, built for a university mini project: registration and login with JWT, question bank, timed exams with random questions, automatic scoring, rank list and review.
