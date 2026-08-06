# 🛡️ AegisGrid-AI (AI Digital Nation Twin)
### *Next-Generation Autonomous Mission Control for Critical Infrastructure Resilience*

[![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi)](https://fastapi.tiangolo.com/)
[![NetworkX](https://img.shields.io/badge/NetworkX-3.2-blue?style=for-the-badge)](https://networkx.org/)
[![WebSockets](https://img.shields.io/badge/WebSockets-Live_SCADA-3ED6D0?style=for-the-badge)](https://developer.mozilla.org/)
[![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

---

## 🌐 Overview

**AegisGrid-AI** is a real-time **AI Digital Nation Twin** and high-tech **Mission Control Platform** designed to model, simulate, and defend interdependent national critical infrastructure sectors against catastrophic cascading collapses.

By combining **NetworkX graph algorithms**, **real-time synthetic SCADA telemetry streams over WebSockets**, **Monte Carlo stochastic resilience modeling**, and a **Persona-based Multi-Agent AI Copilot**, AegisGrid empowers government operators, utility engineers, and emergency commanders to anticipate bottlenecks, simulate "What-If" crisis events, and trigger automated containment protocols in seconds.

---

## ⚡ Key Highlights & Core Capabilities

```
                           ┌────────────────────────────────────────┐
                           │      AEGISGRID-AI MISSION CONTROL      │
                           └───────────────────┬────────────────────┘
                                               │
               ┌───────────────────────────────┼───────────────────────────────┐
               ▼                               ▼                               ▼
  ┌─────────────────────────┐     ┌─────────────────────────┐     ┌─────────────────────────┐
  │   LIVE SCADA TELEMETRY  │     │   CASCADING PROPAGATOR  │     │   MULTI-AGENT COPILOT   │
  │ • Real-time WebSockets  │     │ • NetworkX Graph Model  │     │ • Persona Specialist AI │
  │ • Synthetic Waveforms   │     │ • Cross-domain Cascade  │     │ • Tactical Voice Briefs │
  │ • Grid Frequency / Flow │     │ • Counterfactual Studio │     │ • 1-Click Action Plans  │
  └─────────────────────────┘     └─────────────────────────┘     └─────────────────────────┘
```

### 1. 🛰️ Live SCADA Telemetry Streaming
- **Continuous WebSocket Stream (`ws://localhost:8000/ws/telemetry`)**: Broadcasts real-time grid frequency jitter (50Hz / 60Hz), reservoir capacities, fiber packet loss, and traffic velocity.
- **Sparkline Waveforms & Gauges**: Canvas-based real-time telemetry waveforms and sector status bars.

### 2. 🗺️ Interactive 2D/Canvas Digital Twin Map
- **Cross-Domain Topology**: Visualizes Power, Water, Telecom, and Transport networks with interdependency links.
- **Dynamic Particle Flows**: Directional signal and power flows pulsing along active edges.
- **Tactical Radar Sweep**: Sweeping radar radar visualization with dark-mode Palantir/Bloomberg aesthetics.
- **Live Failure Injection**: Click any substation, pump, or fiber node to inject immediate crisis faults.

### 3. 🧪 Cascading Propagation & Resilience Studio
- **Dynamic Cascade Replay**: Scrubbable timeline with audio tick cues revealing step-by-step collapse propagation.
- **What-If Counterfactual Comparison**: Side-by-side comparative deltas between *Unmitigated Collapse* vs *Automated Containment*, detailing economic savings ($M) and population protected.
- **Monte Carlo Resilience Engine**: Runs $N$ stochastic iterations across multi-point failures to calculate Systemic Cascade Probability (%) and isolate single-point-of-failure (SPOF) bottlenecks.

### 4. 🤖 Multi-Agent AI Infrastructure Copilot
- **Persona Specialist Switching**: Toggle between *Energy Grid Strategist*, *Hydraulic Utility Engineer*, *Core Fiber Dispatcher*, *Transit Corridor Chief*, or *Unified Command General*.
- **Voice Briefing Engine (Web Speech API)**: Tactical audio readouts of emergency summaries and containment strategies.
- **Interactive Action Protocol**: Synthesizes step-by-step mitigation checklists with 1-click execution.

### 5. 📄 Incident Reporting & Post-Mortem Synthesis
- Automated executive incident reports with LLM root-cause summaries, timeline breakdowns, and exportable data.

---

## 🏛️ System Architecture

```
AegisGrid-AI/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI application & lifespan
│   │   ├── config.py            # System configuration & JWT settings
│   │   ├── models.py            # Pydantic v2 domain schemas
│   │   ├── graph.py             # NetworkX national infrastructure topology
│   │   ├── simulation.py        # Cascading failure & Monte Carlo engines
│   │   ├── copilot.py           # Multi-agent persona reasoning & action synthesis
│   │   ├── telemetry.py         # Real-time SCADA simulation generator
│   │   └── routers/
│   │       ├── graph.py         # Graph querying & failure injection
│   │       ├── simulate.py      # Cascades, Counterfactuals & Monte Carlo
│   │       ├── copilot.py       # Copilot Q&A & Voice briefings
│   │       ├── reports.py       # Post-mortem incident generation
│   │       ├── auth.py          # RBAC Authentication
│   │       └── websocket.py     # Live SCADA telemetry broadcast
│   └── requirements.txt
│
└── frontend/
    ├── app/
    │   ├── dashboard/page.tsx   # Executive overview & SCADA waveforms
    │   ├── map/page.tsx         # Interactive Digital Twin canvas
    │   ├── simulation/page.tsx  # Cascade, Counterfactual & Monte Carlo Studio
    │   ├── copilot/page.tsx     # Multi-Agent tactical chat & Voice briefings
    │   └── reports/page.tsx     # Incident post-mortem generator
    ├── components/
    │   ├── MapView.tsx          # Canvas radar & particle flow renderer
    │   ├── DashboardCharts.tsx  # Real-time SCADA waveform sparklines
    │   ├── Navbar.tsx           # Global status & RBAC role switcher
    │   └── Sidebar.tsx          # Tactical navigation dock
    └── lib/
        ├── api.ts               # REST API & WebSocket clients
        ├── audio.ts             # Web Audio API SFX & Speech Synthesis
        └── useTelemetryWS.ts    # Reactive WebSocket telemetry hook
```

---

## 🚀 Quickstart Guide

### Prerequisites
- **Python 3.10+**
- **Node.js 18+** and **npm**

---

### 1. Backend Setup

```bash
# Clone the repository
git clone https://github.com/Kathirvel005/AegisGrid-AI.git
cd AegisGrid-AI/backend

# Create and activate virtual environment
python -m venv .venv
# On Windows:
.venv\Scripts\activate
# On Linux/macOS:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start FastAPI server
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
*API docs will be live at: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)*

---

### 2. Frontend Setup

```bash
# Navigate to frontend directory
cd ../frontend

# Install dependencies
npm install

# Start Next.js development server
npm run dev
```
*Mission Control dashboard will be live at: [http://localhost:3000](http://localhost:3000)*

---

## 🧪 Running Verification Tests

```bash
cd backend
pytest tests/ -v
```

---

## 🛡️ Default RBAC Credentials

| Role | Username | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `admin123` | Full control, Failure injection, Auto-mitigation |
| **Power Operator** | `power_operator` | `power123` | Power sector controls |
| **Water Operator** | `water_operator` | `water123` | Water sector controls |
| **Viewer** | `viewer` | `viewer123` | Read-only telemetry |

---

## 📜 License
Distributed under the MIT License. See `LICENSE` for more information.

---

<p align="center">
  <b>Built with ⚡ for Critical Infrastructure Resilience & Digital Nation Twins</b>
</p>
