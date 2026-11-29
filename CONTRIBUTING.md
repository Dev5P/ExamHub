# Contributing

Thanks for taking a look. This is a portfolio project, but fixes and ideas are welcome.

1. Fork the repository and create a branch: `git checkout -b fix/short-description`.
2. Run the app locally (see the README), then make your change.
3. Before you push, run the checks. The same ones run in CI:
   ```bash
   cd backend  && npm run lint && npm test && npm run test:api   # the API must be running for test:api
   cd frontend && npm run lint && npm run build
   ```
4. Format your code with `npx prettier --write .` in the folder you changed.
5. Open a pull request and say what changed and why.

Style: keep the code simple and readable. Controllers extend `BaseController`, repositories extend `BaseRepository`, and errors are `AppError` subclasses, so please follow that pattern.
