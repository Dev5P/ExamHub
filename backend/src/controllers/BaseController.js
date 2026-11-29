// Parent class of every controller: shared helpers so each child only holds its own endpoints.
const { BadRequestError } = require('../errors/AppError');

class BaseController {
  // Wraps a controller method for Express. Any error thrown inside (an AppError we threw
  // on purpose, or an unexpected one) goes to the central errorHandler through next().
  handle(methodName) {
    return async (req, res, next) => {
      try {
        // Express 5 leaves req.body undefined when there is no JSON body, so give controllers an empty object
        if (req.body === undefined) req.body = {};
        await this[methodName](req, res);
      } catch (err) {
        next(err);
      }
    };
  }

  // Turns "abc" or "-5" into null so we can reply 400 instead of querying the database
  parseId(value) {
    const n = Number(value);
    return Number.isInteger(n) && n > 0 ? n : null;
  }

  // Reads ?page= and ?limit= from the URL. Defaults: page 1, 10 per page, at most 100.
  parsePaging(query) {
    const page = query.page === undefined ? 1 : this.parseId(query.page);
    const limit = query.limit === undefined ? 10 : this.parseId(query.limit);
    if (!page || !limit || limit > 100) {
      throw new BadRequestError('page must be 1 or more and limit must be between 1 and 100');
    }
    return { page, limit };
  }

  // Wraps a page of rows with the numbers the front end needs for its Previous / Next buttons
  pageOf(items, total, { page, limit }) {
    return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  }

  // Our validators return an error message or null. If there is a message, reply 400.
  failIf(message) {
    if (message) throw new BadRequestError(message);
  }
}

module.exports = BaseController;
