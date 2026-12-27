import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, inr } from '../api';

export default function Compare() {
  const [list, setList] = useState([]);
  const [aId, setAId] = useState('');
  const [bId, setBId] = useState('');
  const [pair, setPair] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.listScenarios().then((d) => {
      const items = d.scenarios || [];
      setList(items);
      if (items.length >= 2) {
        setAId(items[0].id);
        setBId(items[1].id);
      }
    });
  }, []);

  async function runCompare() {
    setError('');
    try {
      const data = await api.compareScenarios(aId, bId);
      setPair(data);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    if (aId && bId && aId !== bId) runCompare();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aId, bId]);

  const chartData = pair
    ? pair.a.result.options.map((optA, i) => ({
        name: optA.shortName,
        [pair.a.name]: Math.round(optA.total),
        [pair.b.name]: Math.round(pair.b.result.options[i].total),
      }))
    : [];

  return (
    <div className="stack">
      <div className="card">
        <h2>Side-by-Side Comparison</h2>
        {list.length < 2 ? (
          <p className="muted">
            Please save at least 2 scenarios on the <Link to="/">Advisor</Link> page first.
          </p>
        ) : (
          <div className="grid-3" style={{ alignItems: 'end' }}>
            <div className="field" style={{ margin: 0 }}>
              <label>Scenario A</label>
              <select value={aId} onChange={(e) => setAId(e.target.value)}>
                {list.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.id})</option>
                ))}
              </select>
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label>Scenario B</label>
              <select value={bId} onChange={(e) => setBId(e.target.value)}>
                {list.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.id})</option>
                ))}
              </select>
            </div>
            <button type="button" className="btn btn-primary" onClick={runCompare}>
              Compare
            </button>
          </div>
        )}
        {error && <div className="alert alert-error">{error}</div>}
      </div>

      {pair && (
        <>
          <div className="card">
            <h3>Monthly Cost Chart</h3>
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                  <Tooltip formatter={(v) => inr(v)} />
                  <Legend />
                  <Bar dataKey={pair.a.name} fill="#2563eb" />
                  <Bar dataKey={pair.b.name} fill="#0891b2" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card">
            <h3>Details Table</h3>
            <table>
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>{pair.a.name}</th>
                  <th>{pair.b.name}</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>Service Model</td><td>{pair.a.result.recommendation.serviceModel}</td><td>{pair.b.result.recommendation.serviceModel}</td></tr>
                <tr><td>Deployment Model</td><td>{pair.a.result.recommendation.deploymentModel}</td><td>{pair.b.result.recommendation.deploymentModel}</td></tr>
                <tr><td>Recommended / Mo</td><td><strong>{inr(pair.a.result.recommendation.recommendedCost)}</strong></td><td><strong>{inr(pair.b.result.recommendation.recommendedCost)}</strong></td></tr>
                <tr><td>Users / Peak RPS</td><td>{pair.a.workload.users} / {pair.a.result.iaasSim.peakRps}</td><td>{pair.b.workload.users} / {pair.b.result.iaasSim.peakRps}</td></tr>
                <tr><td>Waste vs Fixed Peak</td><td>{pair.a.result.iaasSim.wastePct}%</td><td>{pair.b.result.iaasSim.wastePct}%</td></tr>
                <tr><td>SLA Breach Hours</td><td>{pair.a.result.iaasSim.breaches.length} hr</td><td>{pair.b.result.iaasSim.breaches.length} hr</td></tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
