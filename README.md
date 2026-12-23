# OS-Concept-Book-3D

<p align="left">
  <img src="https://img.shields.io/badge/React-18-141414?style=flat-square&logo=react&logoColor=61DAFB" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-5.6-141414?style=flat-square&logo=typescript&logoColor=3178C6" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-5-141414?style=flat-square&logo=vite&logoColor=646CFF" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3.4-141414?style=flat-square&logo=tailwindcss&logoColor=38BDF8" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Three.js_%2F_R3F-Studio_3D-141414?style=flat-square&logo=threedotjs&logoColor=FAFAFA" alt="Three.js / React Three Fiber" />
  <img src="https://img.shields.io/badge/Framer_Motion-11-141414?style=flat-square&logo=framer&logoColor=FAFAFA" alt="Framer Motion" />
  <img src="https://img.shields.io/badge/Vitest-40_Tests_Passing-141414?style=flat-square&logo=vitest&logoColor=4ADE80" alt="Vitest" />
</p>

An interactive, precision-engineered **3D Operating Systems hardware & algorithm workbench** (**OS Lab 3D**) built with React, TypeScript, and React Three Fiber. Designed to bridge textbook operating systems theory with real-time 3D hardware visualization and deterministic step-by-step execution.

### Live Demo

> **Live Application:** _Deployment pending — Vercel production URL will be linked here immediately after deployment._

---

## Reference Textbook

All scheduling policies, memory allocation strategies, address-translation pipelines, tie-breaking rules, and built-in textbook presets in this simulator are modeled directly on:

> **Abraham Silberschatz, Peter Baer Galvin, and Greg Gagne**  
> ***Operating System Concepts*, Tenth Edition**  
> John Wiley & Sons (Wiley)

This project is an independent educational visualization companion inspired by the concepts and exercises in the 10th Edition.

---

## Implemented Modules & Algorithms

All core OS algorithms are isolated in pure, deterministic, unit-tested TypeScript modules (`src/algorithms/cpu/` and `src/algorithms/memory/`) separate from the 3D scene and React UI.

### 1. CPU Scheduling (`Chapter 5`)
- **Algorithms:**
  - **FCFS** — First-Come, First-Served (Non-Preemptive)
  - **SJF** — Shortest-Job-First (Non-Preemptive)
  - **SRTF** — Shortest-Remaining-Time-First (Preemptive)
  - **Priority Scheduling** — Toggleable Preemptive & Non-Preemptive (`lower number = higher priority`)
  - **Round Robin (RR)** — Adjustable time quantum `q`
  - **Multilevel Feedback Queue (MLFQ)** — 3-tier queue architecture (`Q0`: RR `q=8` → `Q1`: RR `q=16` → `Q2`: FCFS)
- **Interactive 3D & 2D Features:**
  - Studio-lit 3D motherboard with frosted Ready Queue rails (or 3 MLFQ tiers), a machined Silicon CPU Core socket with live burst & quantum progress rings, and a Completed Bay.
  - Process Queue editor (add, edit, delete, randomize, and 8 textbook presets including Silberschatz convoy, SJF, SRTF, Priority, RR, idle gaps, and tie-breaking cases).
  - Scrubbable **Live Gantt Chart** and real-time per-process & average metrics (**Completion Time, Turnaround Time, Waiting Time, Response Time, Context Switches, CPU Utilization**).
  - Global transport bar: **Run/Pause (`Space`), Step Back (`←`), Next Tick (`→`), Reset (`R`)**, and simulation speed rate slider.

### 2. Main Memory Management (`Chapter 9`)
- **Contiguous Allocation:**
  - **First-Fit**, **Best-Fit**, and **Worst-Fit** across both **Variable (Dynamic Splitting)** and **Fixed Partition** modes.
  - Interactive 3D modular RAM rack with animated allocation sliding, hole splitting, on-demand process release & coalescing, Waiting Bay, **Internal/External Fragmentation** telemetry, and animated **Memory Compaction**.
- **Segmentation:**
  - Editable **Segment Table** (`Segment #`, `Label`, `Limit`, `Base`) with overlap validation.
  - Logical address `<s, d>` translation animating the MMU hardware bounds check (`d < limit`): highlights the exact physical address `PA = Base + d` in the 3D RAM tower, or triggers a crimson **Trap: Addressing Error** alert when out of bounds.
- **Paging & TLB:**
  - 3D **Associative LRU TLB Cache**, **Page Table**, and **Physical RAM Frame Rack** with orthogonal hardware bus traces.
  - Step-by-step translation for `(p, d)` or flat logical addresses showing **TLB Hit**, **TLB Miss → Page Table fallback**, and demand-paging **Page Faults** drawing from the **Free-Frame List**.
  - Interactive **Effective Access Time (EAT)** calculator with sliders for TLB Hit Ratio (`α`), Memory Access Time (`MAT`), and TLB Lookup Time (`ε`), plus one-click sync with the session's observed hit ratio.

---

## Active Development & Roadmap

> **Status: Active Continuous Development**  
> `OS-Concept-Book-3D` is actively being expanded chapter by chapter to become a complete interactive 3D companion covering the core hardware and kernel subsystems of *Operating System Concepts (10th Edition)*.

- [x] **Chapter 5 — CPU Scheduling:** FCFS, SJF, SRTF, Priority, Round Robin, MLFQ, Live Gantt Chart & Metrics
- [x] **Chapter 9 — Main Memory:** Contiguous Allocation (First/Best/Worst-Fit & Compaction), Segmentation, Paging & TLB, EAT Calculator
- [ ] **Chapter 10 — Virtual Memory & Page Replacement:** Demand Paging, FIFO, Optimal, LRU, Second-Chance/Clock, Frame Allocation & Thrashing / Working-Set visualizers
- [ ] **Chapters 6 & 7 — Process Synchronization:** Critical-Section hardware locks, Mutexes, Semaphores, Producer-Consumer, Readers-Writers, and Dining Philosophers
- [ ] **Chapter 8 — Deadlocks:** Interactive Resource-Allocation Graphs (RAG), Cycle Detection, and Banker's Algorithm safety & request verifier
- [ ] **Chapter 11 — Mass-Storage & Disk Scheduling:** 3D platter/head simulator for FCFS, SSTF, SCAN, C-SCAN, LOOK, and C-LOOK
- [ ] **Chapters 13 & 14 — File-System Implementation:** Contiguous, Linked (FAT), and Indexed (Unix Inode) block allocation visualizers

---

## Local Setup

### Prerequisites
- Node.js `>= 18` and `npm`

### Installation & Commands

```bash
# 1. Clone the repository
git clone https://github.com/Felobater-Dawoud/OS-Concept-Book-3D.git
cd OS-Concept-Book-3D

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev

# 4. Run algorithm unit tests (40 Vitest assertions)
npm test

# 5. Type-check and build for production
npm run build

# 6. Preview the production bundle locally
npm run preview
```

---

## Project Structure

```text
OS-Concept-Book-3D/
├── index.html
├── package.json
├── tailwind.config.js
├── tsconfig.json
├── vercel.json                       # SPA rewrite configuration for Vercel
├── vite.config.ts                    # Vite + Vitest config & chunk splitting
├── public/
│   └── favicon.svg
└── src/
    ├── App.tsx                       # Split-screen workbench shell
    ├── main.tsx
    ├── index.css                     # Monochrome Geist/Linear design tokens
    ├── algorithms/                   # Pure, framework-free OS logic
    │   ├── cpu/                      # engine, fcfs, sjf, srtf, priority, roundRobin, mlfq, presets
    │   ├── memory/                   # contiguous, segmentation, paging
    │   └── __tests__/                # cpu.test.ts & memory.test.ts (Vitest)
    ├── store/                        # Zustand state & playback controller
    ├── hooks/                        # Playback loop & keyboard shortcuts
    ├── lib/                          # Anodized palette & formatting utilities
    └── components/
        ├── layout/                   # TopNav & global simulation transport bar
        ├── ui/                       # Framer Motion SegmentedControl
        ├── scene/                    # Studio Viewport3D (N8AO, ContactShadows, CameraRig)
        ├── cpu/                      # CpuScene, CpuDashboard, GanttChart, MetricsTable
        └── memory/                   # Contiguous, Segmentation & Paging 3D scenes & panels
```

---

## License

Built for educational and systems-visualization purposes. Feel free to fork, explore, and contribute.
