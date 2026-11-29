// All REST endpoints in one place. Every route below /api/auth needs a valid token.
// This file also creates the objects and hands each one what it needs (its repository, etc.).
const express = require('express');
const pool = require('../config/db');

const OptionShuffler = require('../utils/OptionShuffler');
const TokenService = require('../services/TokenService');
const AuthMiddleware = require('../middleware/auth');
const UserRepository = require('../repositories/UserRepository');
const ExamRepository = require('../repositories/ExamRepository');
const QuestionRepository = require('../repositories/QuestionRepository');
const AttemptRepository = require('../repositories/AttemptRepository');
const AnalyticsRepository = require('../repositories/AnalyticsRepository');
const AuthController = require('../controllers/AuthController');
const QuestionController = require('../controllers/QuestionController');
const ExamController = require('../controllers/ExamController');
const AnalyticsController = require('../controllers/AnalyticsController');

// Create the objects
const tokenService = new TokenService();
const authMiddleware = new AuthMiddleware(tokenService);
const users = new UserRepository(pool);
const examRepo = new ExamRepository(pool);
const questionRepo = new QuestionRepository(pool);
const attemptRepo = new AttemptRepository(pool, new OptionShuffler());
const analyticsRepo = new AnalyticsRepository(pool);

const auth = new AuthController(users, tokenService);
const questions = new QuestionController(questionRepo);
const exams = new ExamController(examRepo, questionRepo, attemptRepo);
const analytics = new AnalyticsController(analyticsRepo, examRepo);

const router = express.Router();
const authenticate = authMiddleware.authenticate;
const adminOnly = authMiddleware.requireRole('ADMIN');
const studentOnly = authMiddleware.requireRole('STUDENT');

// Authentication (public)
router.post('/auth/register', auth.handle('register'));
router.post('/auth/login', auth.handle('login'));
router.get('/auth/me', authenticate, auth.handle('me'));
router.put('/auth/password', authenticate, auth.handle('changePassword'));

// Subjects
router.get('/subjects', authenticate, adminOnly, questions.handle('listSubjects'));
router.post('/subjects', authenticate, adminOnly, questions.handle('createSubject'));

// Question bank (admin)
router.get('/questions', authenticate, adminOnly, questions.handle('listQuestions'));
router.post('/questions', authenticate, adminOnly, questions.handle('createQuestion'));
router.post('/questions/import', authenticate, adminOnly, questions.handle('importQuestions'));
router.put('/questions/:id', authenticate, adminOnly, questions.handle('updateQuestion'));
router.delete('/questions/:id', authenticate, adminOnly, questions.handle('deleteQuestion'));

// Exams
router.get('/exams', authenticate, exams.handle('listExams'));
router.post('/exams', authenticate, adminOnly, exams.handle('createExam'));
router.delete('/exams/:id', authenticate, adminOnly, exams.handle('deleteExam'));
router.post('/exams/:id/start', authenticate, studentOnly, exams.handle('startExam'));
router.get('/exams/:id/ranklist', authenticate, exams.handle('rankList'));

// Attempts and results
router.get('/attempts/mine', authenticate, studentOnly, exams.handle('myResults'));
router.get('/attempts', authenticate, adminOnly, exams.handle('allResults'));
router.get('/attempts/export', authenticate, adminOnly, exams.handle('exportResults'));
router.get('/attempts/:id', authenticate, studentOnly, exams.handle('getAttempt'));
router.put('/attempts/:id/answers/:questionId', authenticate, studentOnly, exams.handle('saveAnswer'));
router.post('/attempts/:id/submit', authenticate, studentOnly, exams.handle('submitAttempt'));
router.get('/attempts/:id/result', authenticate, exams.handle('getResult'));

// Analytics: admin analyses exams, a student analyses their own results
router.get('/analytics/me', authenticate, studentOnly, analytics.handle('myAnalysis'));
router.get('/analytics/overview', authenticate, adminOnly, analytics.handle('overview'));
router.get('/analytics/exams/:id', authenticate, adminOnly, analytics.handle('examAnalytics'));

module.exports = router;
