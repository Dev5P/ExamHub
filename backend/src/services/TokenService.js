// Creates and checks JWT login tokens. Used by the login controller and the auth middleware.
const jwt = require('jsonwebtoken');

class TokenService {
  // user = { id, role, name }
  sign(user) {
    return jwt.sign({ id: user.id, role: user.role, name: user.name }, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: process.env.JWT_EXPIRES_IN,
    });
  }

  // Returns the payload, or throws if the token is expired or tampered with
  verify(token) {
    return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  }
}

module.exports = TokenService;
