# Soshyo (server)

API for Soshyo. Express, MongoDB with Mongoose, and BetterAuth.

1. Copy `.env.example` to `.env` and fill in the three required values.
2. `npm install`, then `npm run dev`. The API runs on http://localhost:5000.
3. Check it at http://localhost:5000/api/health.

Features go in `src/modules/<feature>`, each with its own route, controller, service and model.
