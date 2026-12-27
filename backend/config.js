/**
 * ==========================================================
 * CloudWise Single Config File (Page 1 of Hackathon PDF)
 * ==========================================================
 * Change any system parameter or price right here.
 * Both the backend math and the "How we decide" page use this file.
 *
 * NOTE: All prices are fictional ABES Cloud rates (simulated only).
 */

export const PARAMS = {
  TARGET_UTILISATION: 0.7, // 70% per instance
  MIN_INSTANCES: 1, // at least 1 instance at every hour
  SCALE_UP_DELAY_HOURS: 1, // new instance serves traffic only from next hour
  HOURS_PER_DAY: 24,
  DAYS_PER_MONTH: 30,
  HOURS_PER_MONTH: 720, // 24 * 30
  RESERVED_DISCOUNT: 0.4, // 40% off on-demand price
  ON_PREM_MONTHS: 36, // spread ₹2,40,000 over 36 months
  BREAK_EVEN_MONTHS: 60, // 5-year chart
};

export const RATES = {
  iaasVms: {
    small: { id: 'small', name: 'VM Small', specs: '2 vCPU, 4 GB', pricePerHour: 4, capacity: 100 },
    medium: { id: 'medium', name: 'VM Medium', specs: '4 vCPU, 8 GB', pricePerHour: 8, capacity: 200 },
    large: { id: 'large', name: 'VM Large', specs: '8 vCPU, 16 GB', pricePerHour: 16, capacity: 400 },
  },
  paas: { name: 'PaaS App Instance', pricePerHour: 6, capacity: 150 },
  saas: { name: 'SaaS Subscription', pricePerUserMonth: 150 },
  onPrem: {
    name: 'On-Premise Server (= VM Large)',
    oneTimeCost: 240000, // ₹2,40,000 one-time per server
    upkeepPerMonth: 3000, // ₹3,000/month power & upkeep per server
    capacity: 400, // req/s
  },
  storagePerGbMonth: 2, // ₹2 per GB-month
  dataOutPerGb: 5, // ₹5 per GB
};

// Simple preset workloads for demo & testing
export const TEMPLATES = [
  {
    id: 'startup',
    name: 'Small Startup',
    workload: {
      name: 'ABES Startup MVP',
      users: 12,
      hourlyTraffic: [3, 2, 2, 2, 3, 5, 10, 18, 28, 36, 42, 45, 40, 38, 41, 44, 36, 26, 20, 15, 12, 8, 6, 4],
      storageGB: 25,
      dataOutGB: 50,
      needsOsControl: false,
      dataOnCampus: false,
      communityShared: false,
      budget: 5000,
      vmSize: 'auto',
    },
  },
  {
    id: 'college-erp',
    name: 'College ERP',
    workload: {
      name: 'College ERP Portal',
      users: 800,
      hourlyTraffic: [10, 8, 6, 5, 8, 15, 35, 90, 260, 320, 290, 250, 180, 270, 310, 240, 190, 140, 110, 95, 70, 45, 25, 15],
      storageGB: 250,
      dataOutGB: 600,
      needsOsControl: false,
      dataOnCampus: true,
      communityShared: false,
      budget: 35000,
      vmSize: 'auto',
    },
  },
  {
    id: 'food-delivery',
    name: 'Food Delivery',
    workload: {
      name: 'CampusBites Delivery',
      users: 1500,
      hourlyTraffic: [25, 15, 10, 8, 10, 20, 45, 90, 140, 180, 240, 480, 620, 540, 260, 190, 220, 360, 580, 740, 690, 460, 210, 70],
      storageGB: 400,
      dataOutGB: 1200,
      needsOsControl: false,
      dataOnCampus: false,
      communityShared: false,
      budget: 45000,
      vmSize: 'auto',
    },
  },
  {
    id: 'enterprise',
    name: 'Enterprise App',
    workload: {
      name: 'High-Traffic Enterprise',
      users: 4000,
      hourlyTraffic: [380, 350, 340, 360, 420, 560, 740, 920, 1150, 1320, 1410, 1480, 1390, 1420, 1460, 1490, 1350, 1180, 980, 840, 710, 590, 490, 410],
      storageGB: 2000,
      dataOutGB: 5000,
      needsOsControl: true,
      dataOnCampus: false,
      communityShared: false,
      budget: 120000,
      vmSize: 'auto',
    },
  },
];
