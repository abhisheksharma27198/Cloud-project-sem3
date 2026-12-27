/**
 * Simple Scenario Storage:
 * - Uses MongoDB Atlas (Mongoose) when MONGODB_URI is set (stateless cloud mode).
 * - Falls back to local data/scenarios.json ONLY during local testing without MONGODB_URI.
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

let mode = 'local-json';

export async function connectDB() {
  const uri = process.env.MONGODB_URI?.trim();
  if (uri) {
    try {
      await mongoose.connect(uri);
      mode = 'mongodb';
      console.log('DB connected: MongoDB Atlas (stateless)');
      return;
    } catch (err) {
      console.error('MongoDB connection failed:', err.message);
      if (process.env.NODE_ENV === 'production') throw err;
    }
  }
  fs.mkdirSync(path.dirname(LOCAL_FILE), { recursive: true });
  if (!fs.existsSync(LOCAL_FILE)) fs.writeFileSync(LOCAL_FILE, '[]');
  mode = 'local-json';
  console.log('DB mode: local JSON fallback (set MONGODB_URI in .env for MongoDB Atlas)');
}

export function getDbMode() {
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
  if (mode === 'mongodb') {
    const docs = await Scenario.find().sort({ createdAt: -1 }).lean();
    return docs.map((d) => ({ id: d.id, name: d.name, workload: d.workload, result: d.result, createdAt: d.createdAt }));
  }
  return readLocal();
}

export async function getScenario(id) {
  if (mode === 'mongodb') {
    const d = await Scenario.findOne({ id }).lean();
    return d ? { id: d.id, name: d.name, workload: d.workload, result: d.result, createdAt: d.createdAt } : null;
  }
  return readLocal().find((item) => item.id === id) || null;
}

export async function deleteScenario(id) {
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
