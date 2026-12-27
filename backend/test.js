import assert from 'assert';
import { TEMPLATES } from './config.js';
import { calculateAll, instancesNeeded, validateWorkload } from './logic.js';

let pass = 0;
function check(name, fn) {
  fn();
  console.log('PASS:', name);
  pass++;
}

// Formula check
check('Page 1 formula', () => {
  assert.strictEqual(instancesNeeded(0, 100), 1);
  assert.strictEqual(instancesNeeded(70, 100), 1);
  assert.strictEqual(instancesNeeded(71, 100), 2);
  assert.strictEqual(instancesNeeded(281, 200), 3);
});

// Startup
check('Small startup -> SaaS + Public', () => {
  const r = calculateAll(TEMPLATES.find((t) => t.id === 'startup').workload);
  assert.strictEqual(r.recommendation.serviceModel, 'SaaS');
  assert.strictEqual(r.recommendation.deploymentModel, 'Public Cloud');
});

// College ERP
check('College ERP -> Private/Hybrid + breaches', () => {
  const r = calculateAll(TEMPLATES.find((t) => t.id === 'college-erp').workload);
  assert.ok(['Private Cloud', 'Hybrid Cloud'].includes(r.recommendation.deploymentModel));
  assert.ok(r.iaasSim.breaches.length > 0);
});

// Food Delivery
check('Food Delivery -> savings & Mixed Plan optimal', () => {
  const r = calculateAll(TEMPLATES.find((t) => t.id === 'food-delivery').workload);
  assert.ok(r.iaasSim.monthlySaved > 0);
  assert.ok(r.mixedPlan.best.totalCompute <= r.mixedPlan.pureOnDemand);
  assert.ok(r.mixedPlan.best.totalCompute <= r.mixedPlan.pureReserved);
});

// Enterprise
check('Enterprise -> IaaS + break-even 61 points', () => {
  const r = calculateAll(TEMPLATES.find((t) => t.id === 'enterprise').workload);
  assert.strictEqual(r.recommendation.serviceModel, 'IaaS');
  assert.strictEqual(r.breakEven.series.length, 61);
});

// Community
check('Community cloud rule', () => {
  const base = { ...TEMPLATES[0].workload, communityShared: true };
  assert.strictEqual(calculateAll(base).recommendation.deploymentModel, 'Community Cloud');
});

// Invalid input
check('Rejects invalid/empty inputs', () => {
  assert.strictEqual(validateWorkload({}).ok, false);
  assert.strictEqual(validateWorkload({ users: -5, hourlyTraffic: [1, 2], storageGB: -1, dataOutGB: -1 }).ok, false);
});

// Low & high budget
check('Low & high budgets', () => {
  const erp = TEMPLATES.find((t) => t.id === 'college-erp').workload;
  assert.strictEqual(calculateAll({ ...erp, budget: 1000 }).recommendation.budgetStatus, 'over');
  assert.strictEqual(calculateAll({ ...erp, budget: 500000 }).recommendation.budgetStatus, 'ok');
});

// Separate cost accounting
check('Compute + storage + transfer === total', () => {
  const r = calculateAll(TEMPLATES.find((t) => t.id === 'food-delivery').workload);
  for (const o of r.options) {
    assert.strictEqual(o.total, Math.round((o.compute + o.storage + o.transfer) * 100) / 100);
  }
});

console.log(`\nAll ${pass} tests passed!\n`);
