# ExamHub

A full stack online examination platform. Admins build a question bank and schedule timed exams. Students take them, get scored automatically, review their answers and see how they compare with the class.

[![CI](https://github.com/Dev5P/ExamHub/actions/workflows/ci.yml/badge.svg)](https://github.com/Dev5P/ExamHub/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Node](https://img.shields.io/badge/node-%E2%89%A5%2020.19-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![Tests](https://img.shields.io/badge/tests-46%20unit%20%2B%20128%20API-brightgreen)

<p align="center">
  <img src="docs/screenshots/exam-answer-sheet.png" alt="Exam page with a colour-coded answer sheet" width="880">
</p>

## Features

**Students**
- Register, log in and take timed exams made of random questions from a subject.
- **Autosave**: every answer is saved to the server the moment it is chosen. A refresh, a crash or another device picks up where you stopped.
- **Mark for review** with a colour-coded answer sheet: attempted, skipped, skipped and marked, attempted and marked. A button jumps to the next marked question.
- **Shuffled answer options**: each student sees the options of every question in their own random order (admins can switch this off per exam). Scoring is not affected, because the original letter is what gets stored.
- Automatic scoring, a full answer review (your answer against the correct one, in the order you saw the options) and a rank list for each exam.
- **Save as PDF**: the result page prints as a clean light-theme report (score, rank list, answer review) through the browser's print dialog.
- **My performance**: average and best score, strongest and weakest subject, accuracy by difficulty, and a comparison with the class average and your rank.

**Admins**
- Question bank with subjects, difficulty levels, **search, filters and pagination**.
- **CSV import** of questions. The file is checked first; if one row is wrong nothing is imported and the wrong lines are listed.
- Create exams (duration, number of questions, shuffle on or off) and see every submitted result, with **search and CSV export**.
- **Analytics** for each exam: score distribution, pass rate, average time and a per-question table showing which questions students find hardest.

**Platform**
- JWT authentication, role-based access (admin and student), bcrypt password hashing, change-password page.
- Helmet security headers, rate limiting on login, CSV formula-injection protection.
- Interactive API documentation (Swagger UI) at `/api/docs`.
- Docker Compose for one-command setup, and a GitHub Actions pipeline.
- Responsive, dark interface with keyboard focus styles, labelled form fields and live status messages for screen readers.

## Screenshots

| | |
|---|---|
| ![Student dashboard](docs/screenshots/student-dashboard.png) **Student dashboard and performance** | ![Result review](docs/screenshots/result-review.png) **Result review** |
| ![Admin analytics](docs/screenshots/admin-analytics.png) **Admin analytics** | ![Admin question bank](docs/screenshots/admin-question-bank.png) **Question bank, search and CSV import** |
| ![Admin results](docs/screenshots/admin-results.png) **Results, search and export** | ![API docs](docs/screenshots/api-docs.png) **API documentation** |

<p align="center">
  <img src="docs/screenshots/mobile-exam.png" alt="Exam page on a phone" width="260">
  <img src="docs/screenshots/result-pdf.png" alt="The result saved as a PDF" width="330">
</p>

## Tech stack

| Layer | Technology |
|---|---|
| Front end | React 18, TypeScript (strict), React Router, Tailwind CSS, Vite |
| Back end | Node.js, Express 5, JWT, bcrypt, Helmet, express-rate-limit |
| Database | MySQL 8 (6 tables, third normal form, transactions, window functions) |
| API docs | OpenAPI 3 with Swagger UI |
| Quality | Node test runner (unit tests), a 128-case API test suite, ESLint, Prettier, GitHub Actions |
| Delivery | Docker, Docker Compose, nginx |

## Architecture

```mermaid
flowchart LR
    Browser["Browser<br/>React + TypeScript"] -->|"HTTP /api (JWT)"| Nginx["nginx<br/>static files + proxy"]
    Nginx --> API
    subgraph API["Express API"]
        direction TB
        MW["helmet, CORS, rate limit,<br/>AuthMiddleware"] --> Routes
        Routes --> Controllers["Controllers<br/>extend BaseController"]
        Controllers --> Repos["Repositories<br/>extend BaseRepository"]
    end
    Repos -->|"mysql2 pool"| DB[("MySQL")]
```

The back end is object-oriented and has three layers, so each class has one job:

- **Routes** (`routes/index.js`) create the objects and connect them. This is the one place where dependencies are wired together (constructor injection).
- **Controllers** (`AuthController`, `QuestionController`, `ExamController`, `AnalyticsController`) extend `BaseController`, which wraps every method in `try/catch` and offers `parseId`, `parsePaging` and `failIf`.
- **Repositories** (`UserRepository`, `QuestionRepository`, `ExamRepository`, `AttemptRepository`, `AnalyticsRepository`) extend `BaseRepository`, which holds the query helpers and `inTransaction`. All SQL lives here.
- **Errors** are classes: `AppError` has subclasses such as `NotFoundError` (404) and `ConflictError` (409). The central error handler only reads `err.status`, so adding a new error type needs no change to it.

### Database

```mermaid
erDiagram
    users ||--o{ exams : creates
    users ||--o{ attempts : takes
    subjects ||--o{ questions : contains
    subjects ||--o{ exams : "is the topic of"
    exams ||--o{ attempts : has
    attempts ||--o{ attempt_answers : holds
    questions ||--o{ attempt_answers : "is answered in"
    users {
        int id PK
        string email UK
        string password_hash
        enum role
    }
    subjects {
        int id PK
        string name UK
    }
    questions {
        int id PK
        int subject_id FK
        string question_text
        char correct_option
        enum difficulty
    }
    exams {
        int id PK
        int subject_id FK
        int duration_minutes
        int num_questions
    }
    attempts {
        int id PK
        int user_id FK
        int exam_id FK
        timestamp started_at
        timestamp submitted_at
        int score
    }
    attempt_answers {
        int id PK
        int attempt_id FK
        int question_id FK
        char selected_option
    }
```

## Getting started

### Option 1: Docker (fastest)

```bash
git clone https://github.com/Dev5P/ExamHub.git
cd ExamHub
docker compose up --build
# in a second terminal, once the containers are running:
docker compose exec api npm run seed          # admin, student, 3 subjects, 30 questions, 3 exams
docker compose exec api npm run seed:demo     # optional: 10 demo students with results
```

Open <http://localhost:8080>. The API documentation is at <http://localhost:8080/api/docs/>.

The passwords in `docker-compose.yml` are for local demos only. To use your own, copy `.env.example` to `.env` and change the values.

### Option 2: Run it locally

You need Node.js 20.19 or newer (or 22.12+) and MySQL 8.

```bash
# 1. Database
mysql -u root -p < database/schema.sql
# create a user for the app (change the password):
# CREATE USER 'examapp'@'localhost' IDENTIFIED BY 'change_me'; GRANT ALL ON online_exam.* TO 'examapp'@'localhost';

# 2. API
cd backend
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env   (then edit the values)
npm install
npm run seed
npm start                     # http://localhost:5000

# 3. Web app (new terminal)
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | admin@exam.com | Admin@123 |
| Student | student@exam.com | Student@123 |
| Demo students (after `seed:demo`) | diya@student.com, aarav@student.com, ... | Student@123 |

### Upgrading an existing database

A database created before version 2.1 needs two new columns (option shuffling). Run once:

```bash
mysql -u root -p online_exam < database/migrations/002_option_shuffling.sql
```

New databases get them from `database/schema.sql`.

## API

All endpoints are documented and can be tried in Swagger UI at `/api/docs`. A summary:

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `PUT /auth/password` |
| Question bank (admin) | `GET/POST /subjects`, `GET/POST /questions`, `PUT/DELETE /questions/:id`, `POST /questions/import` |
| Exams | `GET/POST /exams`, `DELETE /exams/:id`, `GET /exams/:id/ranklist` |
| Taking an exam (student) | `POST /exams/:id/start`, `GET /attempts/:id`, `PUT /attempts/:id/answers/:questionId`, `POST /attempts/:id/submit` |
| Results | `GET /attempts/mine`, `GET /attempts` (admin), `GET /attempts/export` (admin), `GET /attempts/:id/result` |
| Analytics | `GET /analytics/overview`, `GET /analytics/exams/:id` (admin), `GET /analytics/me` (student) |

Lists accept `?page=`, `?limit=` and `?search=`. Errors are always `{ "message": "..." }` with a suitable status code (400, 401, 403, 404, 409, 429).

## Testing

```bash
cd backend
npm run lint          # ESLint
npm test              # 46 unit tests (Node test runner): CSV parser, option shuffler, error classes, middleware, validation, rate limiter
npm start             # in another terminal
npm run test:api      # 128 end-to-end API tests against a real database

cd ../frontend
npm run lint          # strict TypeScript check (also flags unused code)
npm run build
```

The API tests cover valid, invalid and boundary inputs, access control for each role, race conditions (two start requests at once), option shuffling, the autosave flow, CSV import and export, and password changes. GitHub Actions runs all of this on every push, then builds the Docker images and checks that the site answers through nginx.

## Engineering notes

- **The clock cannot be cheated.** The remaining time is calculated by the database (`NOW()`), not the browser. If a student submits after the limit plus a 15 second grace, answers sent late are ignored, and only the answers autosaved before the deadline are scored.
- **Submit is a transaction with a row lock.** `SELECT ... FOR UPDATE` stops two simultaneous submits from both being accepted, and scoring is a single SQL `JOIN`.
- **Double clicks are safe.** A unique key on `(user_id, exam_id)` allows one attempt. If two start requests race, the loser simply resumes the winner's attempt.
- **Shuffling is safe for scoring.** The server stores the order each student saw (for example `CADB`) and the original letter of the chosen option, so scoring is one SQL comparison and the review shows exactly what the student saw. The shuffle is a Fisher-Yates shuffle in its own class with an injectable random function, which is what makes it unit-testable.
- **Autosave never loses work.** Each answer is saved on its own. If a save fails, the answer stays in the browser and is sent again on submit.
- **CSV import is all-or-nothing.** Rows are validated first, then inserted in one transaction. CSV export prefixes cells that start with `=`, `+`, `-` or `@` so a spreadsheet cannot run them as formulas.
- **Login errors do not leak information.** An unknown email and a wrong password give the same message.
- **Analytics are computed in SQL**, with `COUNT/AVG/SUM`, `GROUP BY`, `CASE`, correlated sub-queries for the class average and rank, and `RANK() OVER` for the rank list.

## Project structure

```
backend/
  src/
    app.js, server.js           Express app, and the file that starts it
    routes/index.js             wires the objects together and defines the endpoints
    controllers/                BaseController and one controller per area
    repositories/               BaseRepository and all SQL
    middleware/                 AuthMiddleware, error handler, rate limiters
    errors/AppError.js          AppError and its subclasses
    services/TokenService.js    JWT sign and verify
    utils/                      validation, CsvFile reader/writer, OptionShuffler
    docs/openapi.json           API description for Swagger UI
  scripts/                      seed, demo seed, API test suite
  tests/unit/                   unit tests
frontend/
  src/pages/                    one file per screen
  src/components/               shared and admin components
  src/services/api.ts           the only place that calls the server
database/schema.sql             tables and constraints
database/migrations/            changes for databases created by an older version
docker-compose.yml              api, web and MySQL
.github/workflows/ci.yml        the CI pipeline
```

## Roadmap

- Email-based password reset (a single-use, expiring token sent by email)
- Question images and multiple-correct questions
- Scheduled exam windows (start and end time)
- Admin user management and groups

## License

[MIT](LICENSE). Built by Dev Patel. The first version was a university mini project; this version adds the features and tooling above.
