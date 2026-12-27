// Simple API helper for talking to the Express backend

const BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function call(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || 'Request failed');
    err.details = data.details || [];
    throw err;
  }
  return data;
}

export const api = {
  getConfig: () => call('/api/config'),
  estimate: (workload) => call('/api/estimate', { method: 'POST', body: JSON.stringify(workload) }),
  listScenarios: () => call('/api/scenarios'),
  saveScenario: (name, workload) =>
    call('/api/scenarios', { method: 'POST', body: JSON.stringify({ name, workload }) }),
  getScenario: (id) => call(`/api/scenarios/${encodeURIComponent(id)}`),
  compareScenarios: (a, b) =>
    call(`/api/scenarios/compare?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`),
  deleteScenario: (id) => call(`/api/scenarios/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

export function inr(val) {
  return `₹${Math.round(Number(val) || 0).toLocaleString('en-IN')}`;
}
