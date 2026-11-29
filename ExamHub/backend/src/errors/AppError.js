// Base class for errors we throw on purpose. Each subclass fixes the HTTP status code,
// so a controller only writes: throw new NotFoundError('Exam not found').
// The central errorHandler turns any AppError into a JSON response.

class AppError extends Error {
  // details is optional extra information for the client (for example the bad rows of a CSV import)
  constructor(message, status, details) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
    this.details = details;
  }
}

class BadRequestError extends AppError {
  constructor(message, details) {
    super(message, 400, details);
  }
}

class UnauthorizedError extends AppError {
  constructor(message) {
    super(message, 401);
  }
}

class ForbiddenError extends AppError {
  constructor(message) {
    super(message, 403);
  }
}

class NotFoundError extends AppError {
  constructor(message) {
    super(message, 404);
  }
}

class ConflictError extends AppError {
  constructor(message) {
    super(message, 409);
  }
}

class TooManyRequestsError extends AppError {
  constructor(message) {
    super(message, 429);
  }
}

module.exports = {
  AppError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  TooManyRequestsError,
};
