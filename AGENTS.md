# AGENTS.md — APODEmail-node

Guidelines for coding agents working in `gtracy/APODEmail-node`.

## Stack & Runtime
- **Runtime:** Node.js **22** (root Express app) + **Python 3.11** (`email/` Flask + Gunicorn App Engine service)
- **Cloud Platform:** Google App Engine, Cloud Datastore, Cloud Tasks (`gcloud`)
- **Logging:** Pino (structured JSON)
- **Tests:** Vitest + Supertest

## Setup & Verification Commands
```bash
npm ci                  # Install Node dependencies
npm test                # Run Vitest unit & route tests
npm run test:coverage   # Run tests with coverage
# Python email service (optional): pip install -r email/requirements.txt
```

## Deploy & Branch Rules
- **Deploys:** Triggered on a published **GitHub Release** (`release: types: [published]`) to Google App Engine (`gcloud app deploy`).
- **Branch discipline:** Always work on a feature branch and open a PR against `main`.

## Security & Code Conventions
- Validate all HTTP inputs (e.g., `validator`) and preserve `express-rate-limit` protections.
- Use structured Pino logging; never log subscriber email addresses unnecessarily or expose secrets.
- Never commit `.env` files, service account JSON keys, or API credentials.
- Always link PRs to the corresponding GitHub issue (`Closes #<n>`).
