/**
 * Simple Scenario Storage:
 * - Uses MongoDB Atlas (Mongoose) when MONGODB_URI is set (stateless cloud mode).
 * - On Vercel (serverless), MONGODB_URI is REQUIRED (never uses local-json).
 * - Locally without MONGODB_URI, falls back to data/scenarios.json for dev testing.
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_FILE = path.join(__dirname, 'data', 'scenarios.json');

const scenarioSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    workload: { type: mongoose.Schema.Types.Mixed, required: true },
    result: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

const Scenario = mongoose.models.Scenario || mongoose.model('Scenario', scenarioSchema);

let mode = process.env.VERCEL ? 'unconfigured' : 'local-json';
let connectPromise = null;

export async function connectDB() {
  const uri = process.env.MONGODB_URI?.trim();

  // Reuse existing active connection on warm serverless invocations
  if (mongoose.connection.readyState === 1) {
    mode = 'mongodb';
    return mode;
  }

  if (uri) {
    try {
      if (!connectPromise) {
        connectPromise = mongoose.connect(uri, {
          serverSelectionTimeoutMS: 8000,
        });
      }
      await connectPromise;
      mode = 'mongodb';
      return mode;
    } catch (err) {
      connectPromise = null;
      console.error('MongoDB connection failed:', err.message);
      if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
        mode = 'mongodb-error';
        throw new Error(`MongoDB connection failed: ${err.message}`);
      }
    }
  }

  // On Vercel, NEVER fall back silently to ephemeral local disk
  if (process.env.VERCEL) {
    mode = 'missing-mongodb-uri';
    throw new Error('MONGODB_URI is not set in Vercel Environment Variables.');
  }

  // Local development fallback
  fs.mkdirSync(path.dirname(LOCAL_FILE), { recursive: true });
  if (!fs.existsSync(LOCAL_FILE)) fs.writeFileSync(LOCAL_FILE, '[]');
  mode = 'local-json';
  return mode;
}

export function getDbMode() {
  if (mongoose.connection.readyState === 1) return 'mongodb';
  return mode;
}

function readLocal() {
  try {
    return JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function writeLocal(list) {
  fs.writeFileSync(LOCAL_FILE, JSON.stringify(list, null, 2));
}

export async function saveScenario(name, workload, result) {
  await connectDB();
  const id = 'cw-' + crypto.randomBytes(3).toString('hex');
  if (mode === 'mongodb') {
    const doc = await Scenario.create({ id, name, workload, result });
    return { id: doc.id, name: doc.name, workload: doc.workload, result: doc.result, createdAt: doc.createdAt };
  }
  const item = { id, name, workload, result, createdAt: new Date().toISOString() };
  const all = readLocal();
  all.unshift(item);
  writeLocal(all);
  return item;
}

export async function listScenarios() {
  await connectDB();
  if (mode === 'mongodb') {
    const docs = await Scenario.find().sort({ createdAt: -1 }).lean();
    return docs.map((d) => ({ id: d.id, name: d.name, workload: d.workload, result: d.result, createdAt: d.createdAt }));
  }
  return readLocal();
}

export async function getScenario(id) {
  await connectDB();
  if (mode === 'mongodb') {
    const d = await Scenario.findOne({ id }).lean();
    return d ? { id: d.id, name: d.name, workload: d.workload, result: d.result, createdAt: d.createdAt } : null;
  }
  return readLocal().find((item) => item.id === id) || null;
}

export async function deleteScenario(id) {
  await connectDB();
  if (mode === 'mongodb') {
    const res = await Scenario.deleteOne({ id });
    return res.deletedCount > 0;
  }
  const all = readLocal();
  const next = all.filter((item) => item.id !== id);
  if (next.length === all.length) return false;
  writeLocal(next);
  return true;
}
