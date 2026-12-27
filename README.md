# CloudWise — Intelligent Cloud Cost Advisor

---

## 1. Project Overview

- **Project Name:** CloudWise — Intelligent Cloud Cost Advisor
- **Student Name:** `[YOUR FULL NAME]`
- **University Roll Number:** `[YOUR UNIVERSITY ROLL NUMBER]`
- **Problem Chosen:** Problem 2 — CloudWise (Cloud Hackathon 2026)
- **Summary:** Simple web app comparing cloud models, costs, and elasticity using ABES Cloud rates. *(13 words)*

> All prices come from the fictional **ABES Cloud** rate card (simulated only, not real AWS/Azure/GCP pricing).

---

## 2. System Parameters

Every Page 1 system parameter and rate-card price is kept in **one single file**: **`backend/config.js`**

| Parameter | Value | Key in `backend/config.js` |
|---|---|---|
| Target utilisation | `70%` per instance | `PARAMS.TARGET_UTILISATION` (`0.7`) |
| Minimum instances | `1`, at every hour | `PARAMS.MIN_INSTANCES` (`1`) |
| Scale-up delay | `1 hour` (serves from next hour) | `PARAMS.SCALE_UP_DELAY_HOURS` (`1`) |
| Billing month | `30 days` (`720 hours`) | `PARAMS.DAYS_PER_MONTH` / `PARAMS.HOURS_PER_MONTH` |
| Reserved IaaS discount | `40% off`, billed all `720 hrs` | `PARAMS.RESERVED_DISCOUNT` (`0.4`) |
| On-premise amortisation | `36 months` | `PARAMS.ON_PREM_MONTHS` (`36`) |

**Formula:** `instancesNeeded = max(1, ceil(requests_per_second / (capacity × 0.7)))`

---

## 3. Technical Architecture

```mermaid
flowchart TB
    User["User / Evaluator (Browser)"]
    FE["Frontend: React + Vite + Recharts\nVercel Hobby (Free) · PaaS"]
    BE["Backend: Node.js + Express\nRender Free · PaaS (Stateless)"]
    CFG["backend/config.js\n(Single Config File)"]
    LOGIC["backend/logic.js\n(Validation, Math, Rules)"]
    DB[("MongoDB Atlas M0 (Free)\nDBaaS / SaaS")]

    User -->|"HTTPS"| FE
    FE -->|"REST JSON"| BE
    BE --> CFG
    BE --> LOGIC
    BE <-->|"Mongoose (MONGODB_URI)"| DB
    User -.->|"GET /health"| BE
```

| Layer | Technology | Hosting (Free) | Service Model | Why |
|---|---|---|---|---|
| Frontend | React, Vite, Recharts | Vercel Hobby | **PaaS** | Zero server setup, auto Git deploys, global CDN |
| Backend | Node.js, Express | Render Free | **PaaS** | Managed runtime, HTTPS, stateless REST API |
| Database | MongoDB (Mongoose) | MongoDB Atlas M0 | **SaaS / DBaaS** | Managed cloud database so backend stays stateless |
| Storage | Not needed | — | — | PDF export uses browser Print-to-PDF (`window.print()`) |

**Simple File Structure (Easy to Explain in Viva):**
- `backend/config.js` — All Page 1 parameters, ABES Cloud rates & preset templates
- `backend/logic.js` — Input validation, formulas, 24-hr elasticity simulator, Mixed Plan, Break-Even & `if/else` rules
- `backend/db.js` — MongoDB Atlas save/list/get/delete (with dev-only local JSON fallback)
- `backend/server.js` — All Express routes including `GET /health`
- `backend/test.js` — Automated test cases
- `frontend/src/pages/Home.jsx` — Form + interactive charts (Cost, Elasticity, Mixed Plan, Break-Even) + Print PDF
- `frontend/src/pages/Saved.jsx` — Saved scenarios list
- `frontend/src/pages/SharedScenario.jsx` — Shareable `/scenario/:id` page
- `frontend/src/pages/Compare.jsx` — Side-by-side comparison of any 2 saved scenarios
- `frontend/src/pages/Rules.jsx` — "How we decide" page (rules, parameters, formulas, rate card)

---

## 4. Proof of Zero Cost

- **Vercel Hobby** (Frontend) — free, no card required
- **Render Free** (Backend) — free, no card required
- **MongoDB Atlas M0** (Database) — 512 MB free forever, no card required
- **GitHub** (Public repo) — free

> No credit card or debit card was entered, and no paid plan was started on any platform.

---

## 5. Scaling to 800 Users

- **What works fine:** Static React files on Vercel's CDN handle 800 simultaneous users easily.
- **What fails first:** Render Free's single container (cold-start wake-up after 15 min idle + single CPU) and MongoDB Atlas M0 connection limits on heavy simultaneous writes.
- **How elasticity fixes it:** Because the backend is stateless (all saved scenarios live in MongoDB), you can run multiple backend instances behind a load balancer / serverless auto-scaling, cache `GET /api/config`, and pre-warm instances before peak hours.

---

## 6. Setup and API

```bash
# Install dependencies
npm run install:all

# Terminal 1: Backend -> http://localhost:5000
npm run dev:backend

# Terminal 2: Frontend -> http://localhost:5173
npm run dev:frontend

# Run automated tests
npm test
```

**Environment Variables (`backend/.env.example` & `frontend/.env.example`):**
- Backend: `PORT`, `NODE_ENV`, `MONGODB_URI`, `FRONTEND_URL`, `ROLL_NO`, `PROBLEM_NO`, `COMMIT_SHA`
- Frontend: `VITE_API_BASE_URL` (leave empty locally; set to Render URL on Vercel)

**API Endpoints:**
- `GET /health` — Returns `{ roll_no, problem: 2, commit, status, dbMode }`
- `GET /api/config` — System parameters, rate card, templates & rules
- `POST /api/estimate` — Takes workload JSON, returns full cost breakdown, recommendation, elasticity sim, mixed plan & break-even data
- `GET /api/scenarios` — List saved scenarios
- `POST /api/scenarios` — Save a scenario and get `/scenario/{id}`
- `GET /api/scenarios/:id` — Fetch one scenario
- `GET /api/scenarios/compare?a={id}&b={id}` — Compare two saved scenarios
- `DELETE /api/scenarios/:id` — Delete a scenario

---

## 7. Important Links

- **Live Demo:** `[VERCEL URL]`
- **Health Check:** `[RENDER URL]/health`
- **GitHub Repo:** `[GITHUB URL]`
- **Demo Video (2–3 min):** `[YOUTUBE / DRIVE URL]`
- **Architecture Diagram:** See [architecture-diagram.md](./architecture-diagram.md)

---

## 8. Declaration

This is my individual work for Cloud Hackathon 2026 (Problem 2 — CloudWise). I understand and can explain every file and live-edit parameters in `backend/config.js`.

**AI Tools Used:** `[List any AI tool used for code assistance/formatting and note that you reviewed and understand it.]`
