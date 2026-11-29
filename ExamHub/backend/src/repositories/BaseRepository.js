// Parent class of every repository. It owns the shared database code so the
// child classes only contain their own SQL (inheritance avoids repeating it).

class BaseRepository {
  constructor(pool) {
    this.pool = pool;
  }

  // SELECT that returns an array of rows
  async findRows(sql, params = []) {
    const [rows] = await this.pool.query(sql, params);
    return rows;
  }

  // SELECT that returns only the first row (or undefined)
  async findOne(sql, params = []) {
    const rows = await this.findRows(sql, params);
    return rows[0];
  }

  // INSERT / UPDATE / DELETE: returns { insertId, affectedRows }
  async run(sql, params = []) {
    const [result] = await this.pool.query(sql, params);
    return result;
  }

  // Runs work(connection) as one transaction: commit if it finishes, rollback if it throws.
  async inTransaction(work) {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await work(conn);
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }
}

module.exports = BaseRepository;
