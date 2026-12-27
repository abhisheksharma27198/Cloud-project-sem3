import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, inr } from '../api';

const EMPTY = {
  name: '',
  users: 100,
  hourlyTraffic: Array(24).fill(20),
  storageGB: 50,
  dataOutGB: 100,
  needsOsControl: false,
  dataOnCampus: false,
  communityShared: false,
  budget: 20000,
  vmSize: 'auto',
};

export function ResultView({ data, onSave, saveMsg, showSave = true }) {
  const [tab, setTab] = useState('cost');
  const [simMode, setSimMode] = useState('iaas');

  const sim = simMode === 'iaas' ? data.iaasSim : data.paasSim;
  const rec = data.recommendation;

  const costBars = data.options.map((o) => ({
    name: o.shortName,
    Compute: Math.round(o.compute),
    Storage: Math.round(o.storage),
    Transfer: Math.round(o.transfer),
  }));

  const mixBars = data.mixedPlan.mixes.map((m) => ({
    name: `${m.reserved}R+${m.maxOnDemand}OD`,
    Reserved: Math.round(m.reservedCost),
    OnDemand: Math.round(m.onDemandCost),
    isBest: m.reserved === data.mixedPlan.best.reserved,
  }));

  return (
    <div className="stack">
      {/* Recommendation Summary */}
      <div className="card highlight-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2>{data.workload.name}</h2>
            <p className="muted" style={{ margin: 0 }}>
              Recommended using ABES Cloud fictional rate card (30 days / 720 hours)
            </p>
          </div>
          <div className="btn-row no-print">
            {showSave && (
              <button type="button" className="btn btn-primary btn-sm" onClick={onSave}>
                Save &amp; Share
              </button>
            )}
            <button type="button" className="btn btn-sm" onClick={() => window.print()}>
              Export PDF
            </button>
          </div>
        </div>

        <div className="grid-2" style={{ marginTop: 12 }}>
          <div className="stat">
            <div className="stat-label">Service Model (Rule {rec.serviceRule})</div>
            <div className="stat-val" style={{ color: '#1d4ed8' }}>{rec.serviceModel}</div>
            <div style={{ fontSize: '0.84rem', marginTop: 4 }}>{rec.serviceReason}</div>
          </div>
          <div className="stat">
            <div className="stat-label">Deployment Model (Rule {rec.deploymentRule})</div>
            <div className="stat-val" style={{ color: '#1d4ed8' }}>{rec.deploymentModel}</div>
            <div style={{ fontSize: '0.84rem', marginTop: 4 }}>{rec.deploymentReason}</div>
          </div>
        </div>

        <div className={`alert ${rec.budgetStatus === 'over' ? 'alert-warn' : rec.budgetStatus === 'ok' ? 'alert-ok' : 'alert-info'}`}>
          <strong>Budget Check:</strong> {rec.budgetMessage}
        </div>

        {saveMsg && (
          <div className="alert alert-ok">
            Saved! Shareable link:{' '}
            <Link to={saveMsg.path}>
              <strong>{window.location.origin}{saveMsg.path}</strong>
            </Link>
          </div>
        )}
      </div>

      {/* Key Numbers */}
      <div className="grid-4">
        <div className="stat">
          <div className="stat-label">Recommended / Mo</div>
          <div className="stat-val">{inr(rec.recommendedCost)}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Cheapest Option</div>
          <div className="stat-val" style={{ color: '#15803d' }}>{inr(data.cheapest.total)}</div>
          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{data.cheapest.shortName}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Waste vs Fixed Peak</div>
          <div className="stat-val" style={{ color: '#b45309' }}>{data.iaasSim.wastePct}%</div>
        </div>
        <div className="stat">
          <div className="stat-label">SLA Breaches</div>
          <div className="stat-val" style={{ color: data.iaasSim.breaches.length > 0 ? '#b91c1c' : '#15803d' }}>
            {data.iaasSim.breaches.length} / 24 hr
          </div>
        </div>
      </div>

      {/* Interactive Tabs */}
      <div className="card">
        <div className="tabs no-print">
          <button type="button" className={`tab ${tab === 'cost' ? 'active' : ''}`} onClick={() => setTab('cost')}>
            1. Cost Comparison
          </button>
          <button type="button" className={`tab ${tab === 'elasticity' ? 'active' : ''}`} onClick={() => setTab('elasticity')}>
            2. Elasticity Simulator
          </button>
          <button type="button" className={`tab ${tab === 'mixed' ? 'active' : ''}`} onClick={() => setTab('mixed')}>
            3. Mixed Plan (Bonus)
          </button>
          <button type="button" className={`tab ${tab === 'breakeven' ? 'active' : ''}`} onClick={() => setTab('breakeven')}>
            4. Break-Even (Bonus)
          </button>
        </div>

        {/* TAB 1: COST COMPARISON */}
        {tab === 'cost' && (
          <div className="stack">
            <p className="muted">
              Compute, storage (₹2/GB-month), and data out (₹5/GB) shown separately. VM used: <strong>{data.selectedVm.name}</strong> ({data.selectedVm.specs}).
            </p>
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer>
                <BarChart data={costBars}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                  <Tooltip formatter={(v) => inr(v)} />
                  <Legend />
                  <Bar dataKey="Compute" stackId="a" fill="#2563eb" />
                  <Bar dataKey="Storage" stackId="a" fill="#0ea5e9" />
                  <Bar dataKey="Transfer" stackId="a" fill="#64748b" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Option</th>
                    <th className="num">Compute</th>
                    <th className="num">Storage</th>
                    <th className="num">Data Out</th>
                    <th className="num">Total / Mo</th>
                  </tr>
                </thead>
                <tbody>
                  {data.options.map((o) => (
                    <tr key={o.key} className={o.key === data.cheapest.key ? 'cheapest' : ''}>
                      <td>
                        {o.name}{' '}
                        {o.key === data.cheapest.key && <span className="badge badge-green">Lowest</span>}
                      </td>
                      <td className="num">{inr(o.compute)}</td>
                      <td className="num">{inr(o.storage)}</td>
                      <td className="num">{inr(o.transfer)}</td>
                      <td className="num"><strong>{inr(o.total)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: ELASTICITY SIMULATOR */}
        {tab === 'elasticity' && (
          <div className="stack">
            <div className="btn-row no-print">
              <button type="button" className={`btn-pill ${simMode === 'iaas' ? 'active' : ''}`} onClick={() => setSimMode('iaas')}>
                IaaS ({data.selectedVm.name})
              </button>
              <button type="button" className={`btn-pill ${simMode === 'paas' ? 'active' : ''}`} onClick={() => setSimMode('paas')}>
                PaaS (150 req/s)
              </button>
            </div>

            <div className="grid-3">
              <div className="stat">
                <div className="stat-label">Over-Provisioning Waste</div>
                <div className="stat-val" style={{ color: '#b45309' }}>{sim.wastePct}%</div>
                <small>{sim.fixedHoursPerDay - sim.elasticHoursPerDay} idle inst-hrs/day</small>
              </div>
              <div className="stat">
                <div className="stat-label">Money Saved / Month</div>
                <div className="stat-val" style={{ color: '#15803d' }}>{inr(sim.monthlySaved)}</div>
                <small>vs {inr(sim.monthlyFixedCost)} fixed peak</small>
              </div>
              <div className="stat">
                <div className="stat-label">SLA Breach Hours</div>
                <div className="stat-val" style={{ color: sim.breaches.length > 0 ? '#b91c1c' : '#15803d' }}>
                  {sim.breaches.length} hr
                </div>
                <small>Due to 1-hr scale-up delay</small>
              </div>
            </div>

            <div style={{ width: '100%', height: 290 }}>
              <ResponsiveContainer>
                <LineChart data={sim.hourly}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={1} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Line type="stepAfter" dataKey="fixedPeak" name="Fixed for Peak" stroke="#d97706" strokeDasharray="5 4" strokeWidth={2} dot={false} />
                  <Line type="stepAfter" dataKey="needed" name="Needed (Elastic)" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 2 }} />
                  <Line type="stepAfter" dataKey="serving" name="Serving (1h delay)" stroke="#0891b2" strokeWidth={2} dot={false} />
                  {sim.hourly
                    .filter((h) => h.isBreach)
                    .map((h) => (
                      <ReferenceDot key={h.hour} x={h.label} y={h.serving} r={5} fill="#dc2626" stroke="#fff" />
                    ))}
                </LineChart>
              </ResponsiveContainer>
            </div>

            {sim.breaches.length === 0 ? (
              <div className="alert alert-ok">Zero SLA breaches! No sudden scale-up jump exceeded warm capacity.</div>
            ) : (
              <div>
                <strong>SLA Breach Hours (red dots on chart):</strong>
                <div className="breach-list">
                  {sim.breaches.map((b) => (
                    <span key={b.label} className="breach-tag">
                      <strong>{b.label}</strong>: {b.rps} req/s (need {b.needed}, serving {b.serving})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MIXED PLAN (BONUS) */}
        {tab === 'mixed' && (
          <div className="stack">
            <p className="muted">
              Cheapest mix on <strong>{data.mixedPlan.vmName}</strong>:{' '}
              <strong>{data.mixedPlan.best.reserved} Reserved</strong> (40% off, 720 hrs) + up to{' '}
              <strong>{data.mixedPlan.best.maxOnDemand} On-Demand</strong> for peaks ={' '}
              <strong>{inr(data.mixedPlan.totalWithShared)}/mo</strong> (saves{' '}
              {inr(data.mixedPlan.savedVsOnDemand)} vs pure on-demand,{' '}
              {inr(data.mixedPlan.savedVsReserved)} vs pure reserved).
            </p>
            <div style={{ width: '100%', height: 270 }}>
              <ResponsiveContainer>
                <BarChart data={mixBars}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                  <Tooltip formatter={(v) => inr(v)} />
                  <Legend />
                  <Bar dataKey="Reserved" stackId="m" fill="#6366f1">
                    {mixBars.map((e, i) => (
                      <Cell key={i} fill={e.isBest ? '#16a34a' : '#6366f1'} />
                    ))}
                  </Bar>
                  <Bar dataKey="OnDemand" stackId="m" fill="#3b82f6">
                    {mixBars.map((e, i) => (
                      <Cell key={i} fill={e.isBest ? '#4ade80' : '#3b82f6'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <small className="muted">Green bar = mathematically cheapest combination.</small>
          </div>
        )}

        {/* TAB 4: BREAK-EVEN (BONUS) */}
        {tab === 'breakeven' && (
          <div className="stack">
            <p className="muted">
              On-premise upfront cost: <strong>{inr(data.breakEven.upfront)}</strong> ({data.breakEven.servers} server(s)) +{' '}
              <strong>{inr(data.breakEven.ongoing)}/mo</strong> ongoing upkeep, storage &amp; transfer.
            </p>
            <div style={{ width: '100%', height: 290 }}>
              <ResponsiveContainer>
                <LineChart data={data.breakEven.series}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" interval={5} tick={{ fontSize: 10 }} />
                  <YAxis tickFormatter={(v) => `₹${(v / 100000).toFixed(1)}L`} />
                  <Tooltip formatter={(v) => inr(v)} />
                  <Legend />
                  <Line type="monotone" dataKey="onPrem" name="On-Premise" stroke="#d97706" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="iaasOnDemand" name="On-Demand IaaS" stroke="#2563eb" dot={false} />
                  <Line type="monotone" dataKey="iaasReserved" name="Reserved IaaS" stroke="#0891b2" dot={false} />
                  <Line type="monotone" dataKey="paas" name="PaaS" stroke="#7c3aed" dot={false} />
                  <Line type="monotone" dataKey="saas" name="SaaS" stroke="#16a34a" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Cloud Option</th>
                  <th>On-Premise Becomes Cheaper At</th>
                </tr>
              </thead>
              <tbody>
                {data.breakEven.months.map((m) => (
                  <tr key={m.name}>
                    <td>{m.name}</td>
                    <td>{m.month ? `Month ${m.month} (${(m.month / 12).toFixed(1)} yrs)` : 'Never (Cloud stays cheaper)'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Home() {
  const [templates, setTemplates] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [saveMsg, setSaveMsg] = useState(null);

  useEffect(() => {
    api
      .getConfig()
      .then((cfg) => {
        setTemplates(cfg.templates || []);
        const first = cfg.templates?.find((t) => t.id === 'college-erp') || cfg.templates?.[0];
        if (first) {
          setForm({ ...first.workload, hourlyTraffic: [...first.workload.hourlyTraffic] });
          return api.estimate(first.workload).then(setResult);
        }
      })
      .catch((e) => setError({ message: 'Backend API not reachable: ' + e.message, details: [] }));
  }, []);

  async function calculate(target = form) {
    setLoading(true);
    setError(null);
    setSaveMsg(null);
    try {
      const res = await api.estimate(target);
      setResult(res);
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setLoading(false);
    }
  }

  function applyTemplate(tpl) {
    const copy = { ...tpl.workload, hourlyTraffic: [...tpl.workload.hourlyTraffic] };
    setForm(copy);
    calculate(copy);
  }

  function updateHour(i, val) {
    const next = [...form.hourlyTraffic];
    next[i] = val === '' ? '' : Number(val);
    setForm({ ...form, hourlyTraffic: next });
  }

  function handleReset() {
    setForm({ ...EMPTY, hourlyTraffic: Array(24).fill(0) });
    setResult(null);
    setError(null);
    setSaveMsg(null);
  }

  async function handleSave() {
    const name = window.prompt('Enter a name for this scenario:', form.name || 'My Scenario');
    if (!name) return;
    try {
      const saved = await api.saveScenario(name, result.workload);
      setSaveMsg({ path: saved.sharePath });
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div className="layout">
      {/* LEFT: WORKLOAD FORM */}
      <form
        className="card no-print"
        onSubmit={(e) => {
          e.preventDefault();
          calculate();
        }}
      >
        <h2>Workload Input</h2>
        <p className="muted">Enter requirements or click a quick template.</p>

        <div className="btn-row" style={{ marginBottom: 10 }}>
          {templates.map((t) => (
            <button key={t.id} type="button" className="btn-pill" onClick={() => applyTemplate(t)}>
              {t.name}
            </button>
          ))}
        </div>

        <div className="field">
          <label>Project Name</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. College ERP" />
        </div>

        <div className="grid-2">
          <div className="field">
            <label>Users</label>
            <input type="number" value={form.users} onChange={(e) => setForm({ ...form, users: e.target.value })} />
          </div>
          <div className="field">
            <label>Budget (₹/mo)</label>
            <input type="number" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} />
          </div>
          <div className="field">
            <label>Storage (GB)</label>
            <input type="number" value={form.storageGB} onChange={(e) => setForm({ ...form, storageGB: e.target.value })} />
          </div>
          <div className="field">
            <label>Data Out (GB/mo)</label>
            <input type="number" value={form.dataOutGB} onChange={(e) => setForm({ ...form, dataOutGB: e.target.value })} />
          </div>
        </div>

        <div className="field">
          <label>IaaS VM Size</label>
          <select value={form.vmSize} onChange={(e) => setForm({ ...form, vmSize: e.target.value })}>
            <option value="auto">Auto-pick cheapest</option>
            <option value="small">Small (₹4/hr, 100 req/s)</option>
            <option value="medium">Medium (₹8/hr, 200 req/s)</option>
            <option value="large">Large (₹16/hr, 400 req/s)</option>
          </select>
        </div>

        <label className="check-row">
          <input type="checkbox" checked={form.needsOsControl} onChange={(e) => setForm({ ...form, needsOsControl: e.target.checked })} />
          Needs OS-level control (IaaS)
        </label>
        <label className="check-row">
          <input type="checkbox" checked={form.dataOnCampus} onChange={(e) => setForm({ ...form, dataOnCampus: e.target.checked })} />
          Data must stay on campus (Private / Hybrid)
        </label>
        <label className="check-row">
          <input type="checkbox" checked={form.communityShared} onChange={(e) => setForm({ ...form, communityShared: e.target.checked })} />
          Shared with partner colleges (Community)
        </label>

        <div style={{ marginTop: 10 }}>
          <strong style={{ fontSize: '0.82rem' }}>24-Hour Traffic (req/s for hours 00–23)</strong>
          <div className="hours-grid">
            {form.hourlyTraffic.map((val, i) => (
              <div className="hour-box" key={i}>
                {String(i).padStart(2, '0')}h
                <input type="number" value={val} onChange={(e) => updateHour(i, e.target.value)} />
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div className="alert alert-error">
            <strong>{error.message}</strong>
            {error.details.length > 0 && (
              <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
                {error.details.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="btn-row" style={{ marginTop: 12 }}>
          <button type="submit" className="btn btn-primary" disabled={loading} style={{ flex: 1 }}>
            {loading ? 'Calculating...' : 'Calculate'}
          </button>
          <button type="button" className="btn" onClick={handleReset}>
            Reset
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const sample = templates.find((t) => t.id === 'food-delivery') || templates[0];
              if (sample) applyTemplate(sample);
            }}
          >
            Sample
          </button>
        </div>
      </form>

      {/* RIGHT: RESULTS */}
      <div>
        {result ? (
          <ResultView data={result} onSave={handleSave} saveMsg={saveMsg} />
        ) : (
          <div className="card">
            <h3>No results yet</h3>
            <p className="muted">Enter workload values on the left and click Calculate, or click Sample.</p>
          </div>
        )}
      </div>
    </div>
  );
}
