import { useEffect, useState } from 'react';
import { api, inr } from '../api';

export default function Rules() {
  const [cfg, setCfg] = useState(null);

  useEffect(() => {
    api.getConfig().then(setCfg);
  }, []);

  if (!cfg) return <div className="card">Loading rules and rate card...</div>;

  return (
    <div className="stack">
      <div className="card">
        <h2>How We Decide</h2>
        <p className="muted">
          All parameters and prices are loaded live from one file: <code>backend/config.js</code>.
          All recommendation rules are simple <code>if / else</code> checks in <code>backend/logic.js</code>.
        </p>

        <div className="grid-4">
          <div className="stat">
            <div className="stat-label">Target Utilisation</div>
            <div className="stat-val">{cfg.params.TARGET_UTILISATION * 100}%</div>
          </div>
          <div className="stat">
            <div className="stat-label">Min Instances</div>
            <div className="stat-val">{cfg.params.MIN_INSTANCES}</div>
          </div>
          <div className="stat">
            <div className="stat-label">Scale-Up Delay</div>
            <div className="stat-val">{cfg.params.SCALE_UP_DELAY_HOURS} hr</div>
          </div>
          <div className="stat">
            <div className="stat-label">Billing Month</div>
            <div className="stat-val">{cfg.params.HOURS_PER_MONTH} hrs</div>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Service Model Rules</h3>
          {cfg.rules.service.map((r) => (
            <div key={r.id} className="formula">
              <strong>{r.id} ({r.model}):</strong> {r.rule}
            </div>
          ))}
        </div>
        <div className="card">
          <h3>Deployment Model Rules</h3>
          {cfg.rules.deployment.map((r) => (
            <div key={r.id} className="formula">
              <strong>{r.id} ({r.model}):</strong> {r.rule}
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3>Key Formulas</h3>
        <div className="formula">instancesNeeded(h) = max(1, ceil(rps(h) / (capacity × {cfg.params.TARGET_UTILISATION})))</div>
        <div className="formula">waste% = ((peakInstances × 24 − sum(needed)) / (peakInstances × 24)) × 100</div>
        <div className="formula">On-Demand / PaaS = (sum(needed) × 30 × pricePerHour) + storageCost + transferCost</div>
        <div className="formula">Reserved IaaS = (peakInstances × 720 × pricePerHour × 0.60) + storageCost + transferCost</div>
        <div className="formula">SaaS = (users × ₹150) + storageCost + transferCost</div>
        <div className="formula">On-Premise = servers × (₹2,40,000 / 36 + ₹3,000) + storageCost + transferCost</div>
      </div>

      <div className="card">
        <h3>ABES Cloud Rate Card (Simulated)</h3>
        <table>
          <thead>
            <tr>
              <th>Option</th>
              <th>Price</th>
              <th>Capacity</th>
            </tr>
          </thead>
          <tbody>
            {Object.values(cfg.rates.iaasVms).map((vm) => (
              <tr key={vm.id}>
                <td>{vm.name} ({vm.specs})</td>
                <td>{inr(vm.pricePerHour)}/hour</td>
                <td>{vm.capacity} req/s</td>
              </tr>
            ))}
            <tr><td>Reserved IaaS</td><td>40% off, billed all 720 hrs</td><td>Same as on-demand</td></tr>
            <tr><td>PaaS App Instance</td><td>{inr(cfg.rates.paas.pricePerHour)}/hour</td><td>{cfg.rates.paas.capacity} req/s</td></tr>
            <tr><td>SaaS Subscription</td><td>{inr(cfg.rates.saas.pricePerUserMonth)}/user/month</td><td>Unlimited</td></tr>
            <tr><td>On-Premise Server</td><td>₹2,40,000 over 36 mo + ₹3,000/mo</td><td>400 req/s</td></tr>
            <tr><td>Storage</td><td>₹{cfg.rates.storagePerGbMonth}/GB-month</td><td>—</td></tr>
            <tr><td>Data Transfer Out</td><td>₹{cfg.rates.dataOutPerGb}/GB</td><td>—</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
