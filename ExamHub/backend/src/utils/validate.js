// Small validation helpers. Each returns an error message string, or null if valid.

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateName(name) {
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 50) {
    return 'Name must be between 2 and 50 characters';
  }
  return null;
}

function validateEmail(email) {
  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim()) || email.length > 100) {
    return 'Please enter a valid email address';
  }
  return null;
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 64) {
    return 'Password must be 8 to 64 characters long';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must contain at least one letter and one digit';
  }
  return null;
}

// Whole number inside [min, max]
function validateIntInRange(value, min, max, label) {
  const n = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isInteger(n) || n < min || n > max) {
    return `${label} must be a whole number between ${min} and ${max}`;
  }
  return null;
}

function validateText(value, min, max, label) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) {
    return `${label} must be between ${min} and ${max} characters`;
  }
  return null;
}

function validateQuestion(body) {
  const checks = [
    validateIntInRange(body.subject_id, 1, 1000000, 'Subject'),
    validateText(body.question_text, 5, 500, 'Question text'),
    validateText(body.option_a, 1, 200, 'Option A'),
    validateText(body.option_b, 1, 200, 'Option B'),
    validateText(body.option_c, 1, 200, 'Option C'),
    validateText(body.option_d, 1, 200, 'Option D'),
  ];
  for (const message of checks) {
    if (message) return message;
  }
  if (!['A', 'B', 'C', 'D'].includes(body.correct_option)) {
    return 'Correct option must be A, B, C or D';
  }
  if (!['EASY', 'MEDIUM', 'HARD'].includes(body.difficulty)) {
    return 'Difficulty must be EASY, MEDIUM or HARD';
  }
  return null;
}

module.exports = {
  validateName,
  validateEmail,
  validatePassword,
  validateIntInRange,
  validateText,
  validateQuestion,
};
