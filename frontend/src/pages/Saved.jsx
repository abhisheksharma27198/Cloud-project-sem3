import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, inr } from '../api';

export default function Saved() {
  const [list, setList] = useState([]);
  const [dbMode, setDbMode] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .listScenarios()
      .then((d) => {
        setList(d.scenarios || []);
        setDbMode(d.dbMode || '');
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  async function remove(id) {
    if (!window.confirm('Delete this scenario?')) return;
    await api.deleteScenario(id);
    setList((prev) => prev.filter((item) => item.id !== id));
  }

  return (
    <div className="stack">
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2>Saved Scenarios</h2>
            <p className="muted">Storage mode: <code>{dbMode || 'loading...'}</code></p>
          </div>
          <Link to="/compare" className="btn btn-primary btn-sm">Compare Two</Link>
        </div>

        {dbMode === 'local-json' && (
          <div className="alert alert-warn">
            Using local dev JSON fallback because <code>MONGODB_URI</code> is not set. Set MongoDB Atlas URI in <code>backend/.env</code> before deploying.
          </div>
        )}

        {error && <div className="alert alert-error">{error}</div>}
        {loading && <p>Loading...</p>}

        {!loading && list.length === 0 && (
          <p className="muted">No saved scenarios yet. Go to <Link to="/">Advisor</Link> and click <strong>Save &amp; Share</strong>.</p>
        )}

        {!loading && list.length > 0 && (
          <div className="table-wrap" style={{ marginTop: 10 }}>
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Shareable URL</th>
                  <th>Recommendation</th>
                  <th className="num">Recommended / Mo</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.name}</strong></td>
                    <td><Link to={`/scenario/${s.id}`}><code>/scenario/{s.id}</code></Link></td>
                    <td>{s.result.recommendation.serviceModel} + {s.result.recommendation.deploymentModel}</td>
                    <td className="num">{inr(s.result.recommendation.recommendedCost)}</td>
                    <td>
                      <div className="btn-row">
                        <Link to={`/scenario/${s.id}`} className="btn btn-sm">Open</Link>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(s.id)}>Delete</button>
                      </div>
                    </td>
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
