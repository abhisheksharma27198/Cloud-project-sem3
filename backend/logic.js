/**
 * ==========================================================
 * CloudWise Core Logic (Easy to read & explain in Viva)
 * ==========================================================
 * 1. validateWorkload()    - Checks form inputs and returns friendly errors
 * 2. instancesNeeded()     - Exact Page 1 formula
 * 3. simulateElasticity()  - 24-hour scaling, waste %, savings, SLA breaches
 * 4. calculateCosts()      - All 5 options + Mixed Plan + Break-Even
 * 5. recommend()           - Simple if/else rules for Service + Deployment model
 */

import { PARAMS, RATES } from './config.js';

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

// Rules shown directly on the "How we decide" page
export const SERVICE_RULES = [
  { id: 'S1', model: 'IaaS', rule: 'IF needsOsControl is true → IaaS (custom OS/kernel access needed).' },
  { id: 'S2', model: 'SaaS', rule: 'IF users ≤ 100 AND peak ≤ 80 req/s AND storage ≤ 50 GB AND SaaS ≤ 1.15× cheapest cloud → SaaS (zero ops for small teams).' },
  { id: 'S3', model: 'PaaS', rule: 'IF traffic is spiky (peak/avg ≥ 1.5) AND PaaS ≤ SaaS → PaaS (auto-scales without OS patching).' },
  { id: 'S4', model: 'SaaS', rule: 'IF SaaS is cheaper than both PaaS and IaaS → SaaS (lowest cost, no server management).' },
  { id: 'S5', model: 'PaaS', rule: 'Otherwise → PaaS (best balance of simplicity and pay-as-you-go cost).' },
];

export const DEPLOYMENT_RULES = [
  { id: 'D1', model: 'Hybrid Cloud', rule: 'IF dataOnCampus is true AND (peak ≥ 400 req/s OR avg/peak < 0.35) → Hybrid (keep data on campus, burst peaks to cloud).' },
  { id: 'D2', model: 'Private Cloud', rule: 'IF dataOnCampus is true (steady traffic) → Private (keep everything inside campus).' },
  { id: 'D3', model: 'Community Cloud', rule: 'IF shared with partner colleges/orgs → Community (share cost & policies).' },
  { id: 'D4', model: 'Public Cloud', rule: 'Otherwise → Public (zero upfront hardware, pay-as-you-go).' },
];

// ---------- 1. INPUT VALIDATION ----------
export function validateWorkload(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { ok: false, errors: ['Please send a valid JSON workload object.'] };
  }

  const users = Number(input.users);
  if (input.users === '' || input.users == null || !Number.isInteger(users) || users < 1) {
    errors.push('Users must be a whole number of at least 1.');
  }

  const storageGB = Number(input.storageGB);
  if (input.storageGB === '' || input.storageGB == null || Number.isNaN(storageGB) || storageGB < 0) {
    errors.push('Storage (GB) must be 0 or more.');
  }

  const dataOutGB = Number(input.dataOutGB);
  if (input.dataOutGB === '' || input.dataOutGB == null || Number.isNaN(dataOutGB) || dataOutGB < 0) {
    errors.push('Data transfer out (GB) must be 0 or more.');
  }

  const budget = input.budget === '' || input.budget == null ? 0 : Number(input.budget);
  if (Number.isNaN(budget) || budget < 0) {
    errors.push('Budget must be 0 or more.');
  }

  if (!Array.isArray(input.hourlyTraffic) || input.hourlyTraffic.length !== 24) {
    errors.push('Traffic curve must have exactly 24 hourly values (00 to 23).');
  } else {
    input.hourlyTraffic.forEach((v, h) => {
      if (v === '' || v == null || Number.isNaN(Number(v)) || Number(v) < 0) {
        errors.push(`Hour ${String(h).padStart(2, '0')}:00 traffic must be 0 or more.`);
      }
    });
  }

  if (errors.length > 0) return { ok: false, errors };

  const allowedVms = ['auto', 'small', 'medium', 'large'];
  return {
    ok: true,
    workload: {
      name: (input.name || 'Custom Workload').trim().slice(0, 100),
      users,
      hourlyTraffic: input.hourlyTraffic.map((v) => Number(v)),
      storageGB,
      dataOutGB,
      needsOsControl: Boolean(input.needsOsControl),
      dataOnCampus: Boolean(input.dataOnCampus),
      communityShared: Boolean(input.communityShared),
      budget,
      vmSize: allowedVms.includes(input.vmSize) ? input.vmSize : 'auto',
    },
  };
}

// ---------- 2. PAGE 1 INSTANCE FORMULA ----------
export function instancesNeeded(rps, capacity) {
  const effectiveCap = capacity * PARAMS.TARGET_UTILISATION; // capacity * 0.70
  const count = Math.ceil(Math.max(0, rps) / effectiveCap);
  return Math.max(PARAMS.MIN_INSTANCES, count);
}

// ---------- 3. 24-HOUR ELASTICITY SIMULATOR ----------
export function simulateElasticity(hourlyTraffic, capacity, pricePerHour) {
  const neededList = hourlyTraffic.map((rps) => instancesNeeded(rps, capacity));
  const peakInstances = Math.max(...neededList);
  const peakRps = Math.max(...hourlyTraffic);
  const avgRps = round2(hourlyTraffic.reduce((s, v) => s + v, 0) / 24);

  const hourly = [];
  const breaches = [];

  // Assume hour 0 starts warmed up at needed[0]
  let running = neededList[0];
  const readyQueue = new Array(24 + PARAMS.SCALE_UP_DELAY_HOURS + 1).fill(0);

  for (let hour = 0; hour < 24; hour++) {
    // Any new instances finished booting? Add them now!
    running += readyQueue[hour];

    const needed = neededList[hour];
    // Scale-down is instant; scale-up waits SCALE_UP_DELAY_HOURS (1 hr)
    const serving = Math.min(running, needed);
    const toBoot = Math.max(0, needed - running);

    if (toBoot > 0) {
      if (PARAMS.SCALE_UP_DELAY_HOURS === 0) {
        running += toBoot;
      } else {
        readyQueue[hour + PARAMS.SCALE_UP_DELAY_HOURS] += toBoot;
      }
    }
    if (needed < running) running = needed;

    const actualServing = PARAMS.SCALE_UP_DELAY_HOURS === 0 ? needed : serving;
    const isBreach = actualServing < needed;
    const label = `${String(hour).padStart(2, '0')}:00`;

    hourly.push({
      hour,
      label,
      rps: hourlyTraffic[hour],
      needed,
      serving: actualServing,
      fixedPeak: peakInstances,
      isBreach,
    });

    if (isBreach) {
      breaches.push({
        label,
        rps: hourlyTraffic[hour],
        needed,
        serving: actualServing,
        shortBy: needed - actualServing,
      });
    }
  }

  const elasticHours = neededList.reduce((s, n) => s + n, 0);
  const fixedHours = peakInstances * 24;
  const wastedHours = fixedHours - elasticHours;
  const wastePct = fixedHours > 0 ? round2((wastedHours / fixedHours) * 100) : 0;

  const monthlyElasticCost = round2(elasticHours * PARAMS.DAYS_PER_MONTH * pricePerHour);
  const monthlyFixedCost = round2(fixedHours * PARAMS.DAYS_PER_MONTH * pricePerHour);
  const monthlySaved = round2(monthlyFixedCost - monthlyElasticCost);

  return {
    peakRps,
    avgRps,
    peakToAvg: avgRps > 0 ? round2(peakRps / avgRps) : 1,
    peakInstances,
    elasticHoursPerDay: elasticHours,
    fixedHoursPerDay: fixedHours,
    wastePct,
    monthlyElasticCost,
    monthlyFixedCost,
    monthlySaved,
    breaches,
    hourly,
  };
}

// ---------- 4. BONUS: MIXED PLAN (RESERVED + ON-DEMAND) ----------
function findBestMixedPlan(hourlyTraffic, vm) {
  const neededList = hourlyTraffic.map((rps) => instancesNeeded(rps, vm.capacity));
  const peak = Math.max(...neededList);
  const reservedRate = vm.pricePerHour * (1 - PARAMS.RESERVED_DISCOUNT);

  const mixes = [];
  let best = null;

  // Try every possible number of reserved instances from 0 to peak
  for (let r = 0; r <= peak; r++) {
    const reservedCost = round2(r * PARAMS.HOURS_PER_MONTH * reservedRate);
    const burstHoursPerDay = neededList.reduce((s, n) => s + Math.max(0, n - r), 0);
    const onDemandCost = round2(burstHoursPerDay * PARAMS.DAYS_PER_MONTH * vm.pricePerHour);
    const totalCompute = round2(reservedCost + onDemandCost);

    const item = {
      reserved: r,
      maxOnDemand: peak - r,
      reservedCost,
      onDemandCost,
      totalCompute,
    };
    mixes.push(item);
    if (!best || item.totalCompute < best.totalCompute) best = item;
  }

  return {
    vmName: vm.name,
    best,
    pureOnDemand: mixes[0].totalCompute,
    pureReserved: mixes[mixes.length - 1].totalCompute,
    savedVsOnDemand: round2(mixes[0].totalCompute - best.totalCompute),
    savedVsReserved: round2(mixes[mixes.length - 1].totalCompute - best.totalCompute),
    mixes,
  };
}

// ---------- 5. FULL COST CALCULATION ----------
export function calculateAll(workload) {
  const storageCost = round2(workload.storageGB * RATES.storagePerGbMonth);
  const transferCost = round2(workload.dataOutGB * RATES.dataOutPerGb);

  // Evaluate Small, Medium, Large VMs and pick cheapest (or user's choice)
  const vmList = Object.values(RATES.iaasVms);
  const vmResults = vmList.map((vm) => ({
    vm,
    sim: simulateElasticity(workload.hourlyTraffic, vm.capacity, vm.pricePerHour),
  }));

  const autoBest = [...vmResults].sort(
    (a, b) => a.sim.monthlyElasticCost - b.sim.monthlyElasticCost
  )[0];

  const chosen =
    workload.vmSize !== 'auto'
      ? vmResults.find((x) => x.vm.id === workload.vmSize) || autoBest
      : autoBest;

  const vm = chosen.vm;
  const iaasSim = chosen.sim;
  const reservedRate = round2(vm.pricePerHour * (1 - PARAMS.RESERVED_DISCOUNT));

  // Option 1: On-Demand IaaS
  const iaasOdCompute = iaasSim.monthlyElasticCost;
  // Option 2: Reserved IaaS (40% off, billed all 720 hours)
  const iaasResCompute = round2(iaasSim.peakInstances * PARAMS.HOURS_PER_MONTH * reservedRate);
  // Option 3: PaaS App Instance
  const paasSim = simulateElasticity(workload.hourlyTraffic, RATES.paas.capacity, RATES.paas.pricePerHour);
  const paasCompute = paasSim.monthlyElasticCost;
  // Option 4: SaaS Subscription
  const saasCompute = round2(workload.users * RATES.saas.pricePerUserMonth);
  // Option 5: On-Premise Server (= VM Large)
  const onPremServers = instancesNeeded(iaasSim.peakRps, RATES.onPrem.capacity);
  const onPremUpfront = onPremServers * RATES.onPrem.oneTimeCost;
  const onPremCompute = round2(
    onPremServers * (RATES.onPrem.oneTimeCost / PARAMS.ON_PREM_MONTHS + RATES.onPrem.upkeepPerMonth)
  );

  const options = [
    {
      key: 'iaasOnDemand',
      name: `On-Demand IaaS (${vm.name})`,
      shortName: 'On-Demand IaaS',
      compute: iaasOdCompute,
      storage: storageCost,
      transfer: transferCost,
      total: round2(iaasOdCompute + storageCost + transferCost),
    },
    {
      key: 'iaasReserved',
      name: `Reserved IaaS (${vm.name})`,
      shortName: 'Reserved IaaS',
      compute: iaasResCompute,
      storage: storageCost,
      transfer: transferCost,
      total: round2(iaasResCompute + storageCost + transferCost),
    },
    {
      key: 'paas',
      name: 'PaaS App Instance',
      shortName: 'PaaS',
      compute: paasCompute,
      storage: storageCost,
      transfer: transferCost,
      total: round2(paasCompute + storageCost + transferCost),
    },
    {
      key: 'saas',
      name: 'SaaS Subscription',
      shortName: 'SaaS',
      compute: saasCompute,
      storage: storageCost,
      transfer: transferCost,
      total: round2(saasCompute + storageCost + transferCost),
    },
    {
      key: 'onPrem',
      name: `On-Premise (${onPremServers}× server)`,
      shortName: 'On-Premise',
      compute: onPremCompute,
      storage: storageCost,
      transfer: transferCost,
      total: round2(onPremCompute + storageCost + transferCost),
    },
  ];

  const cheapest = [...options].sort((a, b) => a.total - b.total)[0];

  // Bonus: Mixed Plan
  const mixedRaw = findBestMixedPlan(workload.hourlyTraffic, vm);
  const mixedPlan = {
    ...mixedRaw,
    totalWithShared: round2(mixedRaw.best.totalCompute + storageCost + transferCost),
  };

  // Bonus: Break-even chart (0 to 60 months cumulative cash outflow)
  const onPremOngoing = round2(onPremServers * RATES.onPrem.upkeepPerMonth + storageCost + transferCost);
  const cloudOpts = options.filter((o) => o.key !== 'onPrem');

  const breakEvenSeries = [];
  for (let m = 0; m <= PARAMS.BREAK_EVEN_MONTHS; m++) {
    const row = { month: `M${m}`, onPrem: round2(onPremUpfront + m * onPremOngoing) };
    cloudOpts.forEach((o) => {
      row[o.key] = round2(m * o.total);
    });
    breakEvenSeries.push(row);
  }

  const breakEvenMonths = cloudOpts.map((o) => {
    const diff = o.total - onPremOngoing;
    return {
      name: o.shortName,
      month: diff > 0 ? Math.ceil(onPremUpfront / diff) : null,
    };
  });

  // ---------- 6. RULE-BASED RECOMMENDATION ----------
  const byKey = Object.fromEntries(options.map((o) => [o.key, o]));
  const burstRatio = iaasSim.peakRps > 0 ? iaasSim.avgRps / iaasSim.peakRps : 1;

  // Deployment model (D1 - D4)
  let deploymentModel, deploymentRule, deploymentReason;
  if (workload.dataOnCampus && (iaasSim.peakRps >= 400 || burstRatio < 0.35)) {
    deploymentModel = 'Hybrid Cloud';
    deploymentRule = 'D1';
    deploymentReason = `Data must stay on campus and traffic is spiky/high (avg ${iaasSim.avgRps} vs peak ${iaasSim.peakRps} req/s). Keep sensitive data private and burst peaks to public cloud.`;
  } else if (workload.dataOnCampus) {
    deploymentModel = 'Private Cloud';
    deploymentRule = 'D2';
    deploymentReason = `Data must stay on campus with relatively steady traffic. A Private Cloud keeps all data inside campus boundaries.`;
  } else if (workload.communityShared) {
    deploymentModel = 'Community Cloud';
    deploymentRule = 'D3';
    deploymentReason = `Workload is shared across partner colleges/orgs, so Community Cloud splits infrastructure cost and policies.`;
  } else {
    deploymentModel = 'Public Cloud';
    deploymentRule = 'D4';
    deploymentReason = `No campus residency requirement — Public Cloud offers zero upfront hardware cost and pay-as-you-go elasticity.`;
  }

  // Service model (S1 - S5)
  const cheapestCloud = Math.min(...cloudOpts.map((o) => o.total));
  let serviceModel, serviceRule, serviceReason, recommendedCost;

  if (workload.needsOsControl) {
    serviceModel = 'IaaS';
    serviceRule = 'S1';
    recommendedCost = Math.min(byKey.iaasOnDemand.total, byKey.iaasReserved.total, mixedPlan.totalWithShared);
    serviceReason = `OS-level control is required, so IaaS is the right model (using ${vm.name} with best pricing mix at ₹${recommendedCost.toLocaleString('en-IN')}/mo).`;
  } else if (
    workload.users <= 100 &&
    iaasSim.peakRps <= 80 &&
    workload.storageGB <= 50 &&
    byKey.saas.total <= cheapestCloud * 1.15
  ) {
    serviceModel = 'SaaS';
    serviceRule = 'S2';
    recommendedCost = byKey.saas.total;
    serviceReason = `Small team (${workload.users} users) with light load (peak ${iaasSim.peakRps} req/s). SaaS avoids all server management at ₹${recommendedCost.toLocaleString('en-IN')}/mo.`;
  } else if (iaasSim.peakToAvg >= 1.5 && byKey.paas.total <= byKey.saas.total) {
    serviceModel = 'PaaS';
    serviceRule = 'S3';
    recommendedCost = byKey.paas.total;
    serviceReason = `No OS control needed and traffic varies (${iaasSim.peakToAvg}× peak-to-avg). PaaS auto-scales instances with zero OS patching at ₹${recommendedCost.toLocaleString('en-IN')}/mo.`;
  } else if (byKey.saas.total < byKey.paas.total && byKey.saas.total < Math.min(byKey.iaasOnDemand.total, byKey.iaasReserved.total)) {
    serviceModel = 'SaaS';
    serviceRule = 'S4';
    recommendedCost = byKey.saas.total;
    serviceReason = `SaaS is the cheapest cloud option at ₹${recommendedCost.toLocaleString('en-IN')}/mo with zero infrastructure overhead.`;
  } else {
    serviceModel = 'PaaS';
    serviceRule = 'S5';
    recommendedCost = byKey.paas.total;
    serviceReason = `Balanced choice without managing virtual machines at ₹${recommendedCost.toLocaleString('en-IN')}/mo.`;
  }

  // Budget check
  let budgetStatus = 'not-set';
  let budgetMessage = 'No budget limit entered.';
  if (workload.budget > 0) {
    if (recommendedCost <= workload.budget) {
      budgetStatus = 'ok';
      budgetMessage = `Within budget! ₹${Math.round(workload.budget - recommendedCost).toLocaleString('en-IN')} remaining.`;
    } else {
      budgetStatus = 'over';
      const fits = options.filter((o) => o.total <= workload.budget).sort((a, b) => a.total - b.total)[0];
      budgetMessage = fits
        ? `Over budget by ₹${Math.round(recommendedCost - workload.budget).toLocaleString('en-IN')}. ${fits.shortName} (₹${fits.total.toLocaleString('en-IN')}/mo) fits your budget.`
        : `Over budget by ₹${Math.round(recommendedCost - workload.budget).toLocaleString('en-IN')}. Cheapest option is ${cheapest.shortName} (₹${cheapest.total.toLocaleString('en-IN')}/mo).`;
    }
  }

  return {
    workload,
    selectedVm: vm,
    sharedCosts: { storageCost, transferCost },
    options,
    cheapest,
    iaasSim,
    paasSim,
    mixedPlan,
    breakEven: {
      upfront: onPremUpfront,
      ongoing: onPremOngoing,
      servers: onPremServers,
      months: breakEvenMonths,
      series: breakEvenSeries,
    },
    recommendation: {
      serviceModel,
      serviceRule,
      serviceReason,
      deploymentModel,
      deploymentRule,
      deploymentReason,
      recommendedCost,
      budgetStatus,
      budgetMessage,
    },
  };
}
