import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { ResultView } from './Home';

export default function SharedScenario() {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getScenario(id)
      .then((d) => setItem(d.scenario))
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) {
    return (
      <div className="card">
        <h2>Scenario Not Found</h2>
        <p className="muted">{error}</p>
        <Link to="/" className="btn btn-primary btn-sm">Back to Advisor</Link>
      </div>
    );
  }

  if (!item) return <div className="card">Loading scenario <code>{id}</code>...</div>;

  return (
    <div className="stack">
      <div className="card no-print" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h3 style={{ margin: 0 }}>Shared Scenario: {item.name}</h3>
          <small className="muted">URL ID: <code>{item.id}</code></small>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => navigator.clipboard?.writeText(window.location.href)}
        >
          Copy Link
        </button>
      </div>
      <ResultView data={item.result} showSave={false} />
    </div>
  );
}
