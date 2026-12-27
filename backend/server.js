/**
 * CloudWise Express Server (works BOTH locally AND as a Vercel Serverless Function)
 */

import { execSync } from 'child_process';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { PARAMS, RATES, TEMPLATES } from './config.js';
import {
  connectDB,
  deleteScenario,
  getDbMode,
  getScenario,
  listScenarios,
  saveScenario,
} from './db.js';
import {
  DEPLOYMENT_RULES,
  SERVICE_RULES,
  calculateAll,
  validateWorkload,
} from './logic.js';

dotenv.config();
const app = express();
const PORT = process.env.PORT || 5000;

// Allow configured FRONTEND_URL (comma-separated allowed) + local dev
const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes('*')) {
        return callback(null, true);
      }
      const cleanOrigin = origin.replace(/\/$/, '');
      if (allowedOrigins.includes(cleanOrigin) || cleanOrigin.startsWith('http://localhost:')) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked origin: ${origin}`));
    },
  })
);
app.use(express.json());

// Auto-read git commit for mandatory /health response (first 7 chars)
function resolveCommit() {
  if (process.env.VERCEL_GIT_COMMIT_SHA) {
    return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7);
  }
  if (process.env.COMMIT_SHA) {
    return process.env.COMMIT_SHA.slice(0, 7);
  }
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
      .slice(0, 7);
  } catch {
    return 'local';
  }
}

// 0. Root welcome route
app.get('/', (req, res) => {
  res.json({
    app: 'CloudWise API',
    status: 'ok',
    health: '/health',
    config: '/api/config',
    estimate: 'POST /api/estimate',
  });
});

// 1. Mandatory evaluator health check (Page 2 of PDF)
app.get('/health', async (req, res) => {
  if (process.env.MONGODB_URI?.trim()) {
    try {
      await connectDB();
    } catch {
      // dbMode will reflect 'mongodb-error'
    }
  } else if (process.env.VERCEL) {
    try {
      await connectDB();
    } catch {
      // dbMode will reflect 'missing-mongodb-uri'
    }
  }

  res.json({
    roll_no: process.env.ROLL_NO || 'YOUR_ROLL_NO',
    problem: 2,
    commit: resolveCommit(),
    status: 'ok',
    dbMode: getDbMode(),
  });
});

// 2. Single source-of-truth config + templates + rules for the frontend
app.get('/api/config', (req, res) => {
  res.json({
    params: PARAMS,
    rates: RATES,
    templates: TEMPLATES,
    rules: { service: SERVICE_RULES, deployment: DEPLOYMENT_RULES },
    dbMode: getDbMode(),
  });
});

// 3. Mandatory REST API: POST /api/estimate
app.post('/api/estimate', (req, res) => {
  const check = validateWorkload(req.body);
  if (!check.ok) {
    return res.status(400).json({ error: 'Invalid input', details: check.errors });
  }
  res.json(calculateAll(check.workload));
});

// 4. Saved Scenarios (list, save, compare, get one, delete)
app.get('/api/scenarios', async (req, res) => {
  try {
    const items = await listScenarios();
    res.json({ dbMode: getDbMode(), scenarios: items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/scenarios', async (req, res) => {
  const body = req.body.workload || req.body;
  const check = validateWorkload(body);
  if (!check.ok) {
    return res.status(400).json({ error: 'Invalid input', details: check.errors });
  }
  try {
    const result = calculateAll(check.workload);
    const saved = await saveScenario(req.body.name || check.workload.name, check.workload, result);
    res.status(201).json({ ...saved, sharePath: `/scenario/${saved.id}`, dbMode: getDbMode() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/scenarios/compare', async (req, res) => {
  const { a, b } = req.query;
  if (!a || !b || a === b) {
    return res.status(400).json({ error: 'Please pick two different scenario IDs.' });
  }
  try {
    const [first, second] = await Promise.all([getScenario(a), getScenario(b)]);
    if (!first || !second) return res.status(404).json({ error: 'Scenario not found.' });
    res.json({ a: first, b: second });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/scenarios/:id', async (req, res) => {
  try {
    const item = await getScenario(req.params.id);
    if (!item) return res.status(404).json({ error: 'Scenario not found.' });
    res.json({ scenario: item, dbMode: getDbMode() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/scenarios/:id', async (req, res) => {
  try {
    const ok = await deleteScenario(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Scenario not found.' });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Export Express app for Vercel Serverless Function
export default app;

// Only start HTTP listener when running locally (not inside Vercel serverless)
if (!process.env.VERCEL) {
  connectDB()
    .catch((err) => console.error('DB init warning:', err.message))
    .finally(() => {
      app.listen(PORT, () => console.log(`CloudWise API running at http://localhost:${PORT}`));
    });
}
