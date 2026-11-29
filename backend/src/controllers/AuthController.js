// Register, login and "who am I" endpoints.
const bcrypt = require('bcryptjs');
const BaseController = require('./BaseController');
const { ConflictError, UnauthorizedError, BadRequestError } = require('../errors/AppError');
const { validateName, validateEmail, validatePassword } = require('../utils/validate');

// A real bcrypt hash of a random string. Compared against when the email is unknown, so a wrong
// email and a wrong password take the same time and do not show which emails are registered.
const DUMMY_HASH = '$2b$10$MLssce75bD4c6jAYloTrcOYB6mgXdqlSkQVudvsBBbkQl/Qv0BE7a';

class AuthController extends BaseController {
  constructor(userRepository, tokenService) {
    super();
    this.userRepository = userRepository;
    this.tokenService = tokenService;
  }

  // POST /api/auth/register  (always creates a STUDENT; admins are created by the seed script)
  async register(req, res) {
    const { name, email, password } = req.body;
    this.failIf(validateName(name) || validateEmail(email) || validatePassword(password));

    const cleanEmail = email.trim().toLowerCase();
    if (await this.userRepository.findByEmail(cleanEmail)) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, 10); // never store the plain password
    const id = await this.userRepository.create(name.trim(), cleanEmail, passwordHash, 'STUDENT');
    const user = { id, name: name.trim(), role: 'STUDENT' };

    res.status(201).json({ token: this.tokenService.sign(user), user });
  }

  // POST /api/auth/login
  async login(req, res) {
    const { email, password } = req.body;
    if (validateEmail(email) || typeof password !== 'string' || password === '') {
      throw new BadRequestError('Email and password are required');
    }

    const user = await this.userRepository.findByEmail(email.trim().toLowerCase());
    const passwordOk = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !passwordOk) {
      // Same message for both cases so attackers cannot find out which emails exist
      throw new UnauthorizedError('Invalid email or password');
    }

    const safeUser = { id: user.id, name: user.name, role: user.role };
    res.json({ token: this.tokenService.sign(safeUser), user: safeUser });
  }

  // PUT /api/auth/password   body: { current_password, new_password }
  async changePassword(req, res) {
    const { current_password: current, new_password: next } = req.body;
    if (typeof current !== 'string' || current === '') throw new BadRequestError('Enter your current password');
    this.failIf(validatePassword(next));

    const user = await this.userRepository.findWithHashById(req.user.id);
    if (!user) throw new UnauthorizedError('Account no longer exists');
    if (!(await bcrypt.compare(current, user.password_hash))) {
      throw new BadRequestError('Current password is not correct');
    }
    if (current === next) throw new BadRequestError('The new password must be different from the current one');

    await this.userRepository.updatePassword(user.id, await bcrypt.hash(next, 10));
    res.json({ message: 'Password changed' });
  }

  // GET /api/auth/me
  async me(req, res) {
    const user = await this.userRepository.findById(req.user.id);
    if (!user) throw new UnauthorizedError('Account no longer exists');
    res.json(user);
  }
}

module.exports = AuthController;
