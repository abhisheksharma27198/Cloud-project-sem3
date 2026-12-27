# CloudWise — Simple System Architecture Diagram

Paste the code below into [mermaid.live](https://mermaid.live) to export a PNG or PDF for your hackathon submission form.

```mermaid
flowchart TB
    User["User / Evaluator\n(Browser)"]
    FE["Frontend: React + Vite + Recharts\nVercel Hobby (Free) · PaaS"]
    BE["Backend: Node.js + Express\nRender Free · PaaS (Stateless)"]
    CFG["backend/config.js\n(Single Config File:\n70% util, min 1, 1h delay, ABES rates)"]
    LOGIC["backend/logic.js\n(Validation, Formulas,\nElasticity, Mixed Plan, Break-Even, Rules)"]
    DB[("MongoDB Atlas M0 (Free)\nDBaaS / SaaS")]

    User -->|"HTTPS"| FE
    FE -->|"REST JSON"| BE
    BE --> CFG
    BE --> LOGIC
    BE <-->|"Mongoose (MONGODB_URI)"| DB
    User -.->|"GET /health"| BE
```
