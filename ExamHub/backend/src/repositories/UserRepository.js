// All SQL related to the users table lives here.
const BaseRepository = require('./BaseRepository');

class UserRepository extends BaseRepository {
  findByEmail(email) {
    return this.findOne('SELECT * FROM users WHERE email = ?', [email]);
  }

  findById(id) {
    return this.findOne('SELECT id, name, email, role FROM users WHERE id = ?', [id]);
  }

  // Includes the password hash (only used to check the current password)
  findWithHashById(id) {
    return this.findOne('SELECT * FROM users WHERE id = ?', [id]);
  }

  async updatePassword(id, passwordHash) {
    await this.run('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, id]);
  }

  async create(name, email, passwordHash, role) {
    const result = await this.run('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)', [
      name,
      email,
      passwordHash,
      role,
    ]);
    return result.insertId;
  }
}

module.exports = UserRepository;
