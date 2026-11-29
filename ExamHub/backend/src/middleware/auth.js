// Authentication (who are you?) and authorisation (are you allowed?) middleware.
const { UnauthorizedError, ForbiddenError } = require('../errors/AppError');

class AuthMiddleware {
  constructor(tokenService) {
    this.tokenService = tokenService;
  }

  // Reads "Authorization: Bearer <token>", verifies it and puts the user on req.user
  authenticate = (req, res, next) => {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return next(new UnauthorizedError('Login required'));
    }
    try {
      req.user = this.tokenService.verify(token); // { id, role, name }
      next();
    } catch (err) {
      next(new UnauthorizedError('Session expired or invalid. Please login again'));
    }
  };

  // Usage: auth.requireRole('ADMIN')
  requireRole(role) {
    return (req, res, next) => {
      if (req.user.role !== role) {
        return next(new ForbiddenError('You do not have permission to do this'));
      }
      next();
    };
  }
}

module.exports = AuthMiddleware;
