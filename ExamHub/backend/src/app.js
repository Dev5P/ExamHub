// Builds the Express app (middleware + routes) without starting it, so tests can reuse it.
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const swaggerUi = require('swagger-ui-express');
const routes = require('./routes');
const openApiSpec = require('./docs/openapi.json');
const { authLimiter, apiLimiter } = require('./middleware/rateLimiters');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Behind nginx or a cloud load balancer the real client IP is in X-Forwarded-For
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);

// Interactive API documentation. Mounted before helmet because Swagger UI needs inline scripts.
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, { customSiteTitle: 'ExamHub API' }));

app.use(helmet()); // secure HTTP headers
app.use(cors({ origin: process.env.CORS_ORIGIN }));
app.use(express.json({ limit: '300kb' })); // large enough for a CSV import of 500 questions

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
