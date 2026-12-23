# OS-Concept-Book-3D (OS Lab 3D)

Interactive 3D Operating Systems hardware and algorithm workbench built with React, TypeScript, and React Three Fiber, translating textbook kernel theory into deterministic, step-by-step 3D hardware visualization.

- **Live Application:** [os-concept-book-3d.vercel.app](https://os-concept-book-3d.vercel.app)
- **Repository:** [Felobater-Dawoud/OS-Concept-Book-3D](https://github.com/Felobater-Dawoud/OS-Concept-Book-3D)

### Technology Stack

| Layer | Technologies | Role |
| --- | --- | --- |
| Application Shell | React 18, TypeScript 5.6, Vite 5 | Split-screen workbench, strict static typing, Rollup manual chunk splitting (`three`, `r3f`, `motion`, `icons`) |
| 3D Hardware Engine | Three.js 0.169, React Three Fiber (`@react-three/fiber`, `@react-three/drei`), `@react-three/postprocessing` | Studio-lit 3D CPU Execution Die, physical RAM glass rack, TLB/Page Table bus traces, N8AO and contact shadows |
| State & Motion | Zustand 4.5, Framer Motion 11, Tailwind CSS 3.4, Lucide React | Decoupled simulation stores (`cpuStore`, `contiguousStore`, `segStore`, `pagingStore`, `uiStore`), playback loop, segmented controls |
| Verification & Hosting | Vitest 2.1, Vercel (`vercel.json`) | Deterministic algorithm test suite (`34` test cases / `86` assertions) and SPA production deployment |

---

## 1. Overview & Problem Solved

Operating systems concepts such as preemptive CPU scheduling, external memory fragmentation, segment bounds checking, and associative TLB address translation are typically taught through static textbook diagrams. Students and engineers often struggle to connect discrete tick-level state transitions with the underlying hardware pipelines.

`OS-Concept-Book-3D` solves this by pairing a **pure, framework-free TypeScript simulation engine** (`src/algorithms/`) with a synchronized **split-screen workbench**: a studio-lit 3D hardware viewport on the left (`55%`) and live telemetry, scrubbable timelines, and parameter controls on the right (`45%`).

### Reference Textbook

All scheduling policies, memory allocation strategies, address-translation pipelines, tie-breaking rules, and built-in presets are modeled directly on:

> **Abraham Silberschatz, Peter Baer Galvin, and Greg Gagne**  
> *Operating System Concepts*, Tenth Edition — John Wiley & Sons (Wiley)

---

## 2. Application Preview

### CPU Scheduling Workbench (Chapter 5)

![OS Lab 3D CPU Scheduling view showing the 3D CPU Execution Die with process P2 running on the silicon core, live SRTF Gantt timeline, and performance metrics table](docs/screenshots/cpu-scheduling.png)

- **3D Hardware Scene:** Studio-lit motherboard housing frosted Ready Queue rails (or 3-tier MLFQ lanes), a machined Silicon CPU Core socket with live burst and quantum progress rings, and a Completed Bay.
- **2D Telemetry Workbench:** Scheduling policy selector, scrubbable Live Gantt Timeline (`t = 4 / 26`), per-process and aggregate metrics table (AT, BT, CT, TAT, WT, RT, Context Switches, CPU Utilization), and an editable Process Queue with 8 textbook presets.

### Main Memory Management Workbench (Chapter 9)

![OS Lab 3D Main Memory view showing the 3D Physical RAM rack with allocated blocks P1 and P2, dynamic hole splitting, and fragmentation telemetry](docs/screenshots/main-memory.png)

- **3D Physical RAM Rack:** Glass-framed 1,700 KB physical memory rack rendering live block placement, dynamic hole splitting (`600 KB -> 417 KB + 183 KB free`), on-demand block release and coalescing, and animated Memory Compaction.
- **Subsystem Switching:** Instant switching between **Contiguous Allocation**, **Segmentation**, and **Paging & TLB** with synchronized 3D scenes and live fragmentation or address-translation diagnostics.

---

## 3. Key Features & Technical Deep Dive

All kernel logic is strictly isolated from React and Three.js inside pure TypeScript modules under `src/algorithms/`, enabling deterministic replay, scrubbing, and fast headless unit testing.

### Chapter 5 — CPU Scheduling (`src/algorithms/cpu/`)

| Policy | Preemption | Implementation Highlights |
| --- | --- | --- |
| **FCFS** (`fcfs.ts`) | Non-preemptive | Arrival-ordered FIFO dispatch; demonstrates the textbook convoy effect |
| **SJF** (`sjf.ts`) | Non-preemptive | Selects minimum burst time among arrived processes with deterministic PID tie-breaking |
| **SRTF** (`srtf.ts`) | Preemptive | Re-evaluates remaining burst time at every tick and preempts immediately on shorter arrivals |
| **Priority** (`priority.ts`) | Toggleable | Supports both preemptive and non-preemptive priority scheduling (`lower integer = higher priority`) |
| **Round Robin** (`roundRobin.ts`) | Preemptive (quantum `q`) | Configurable time quantum slider with cyclic ready-queue rotation and context-switch accounting |
| **MLFQ** (`mlfq.ts`) | Preemptive (3-tier) | Multi-level feedback queues (`Q0`: RR `q=8` -> `Q1`: RR `q=16` -> `Q2`: FCFS) with quantum demotion and higher-tier preemption |

- **Built-in Textbook Presets (`presets.ts`):** 8 curated scenarios — *Textbook mix (staggered arrivals)*, *FCFS convoy effect*, *SJF classic*, *Priority classic*, *Round Robin (q = 4)*, *MLFQ demotion & preemption*, *CPU idle gaps*, and *Tie-breaking (same arrival & burst)*.
- **Global Transport Controls (`TopNav.tsx`, `usePlaybackLoop.ts`):** Play/Pause (`Space`), Step Back (`←`), Next Tick (`→`), Reset (`R`), and continuous speed rate scaling (`0.25x` to `6x`).

### Chapter 9 — Main Memory Management (`src/algorithms/memory/`)

- **Contiguous Allocation (`contiguous.ts`):** Implements **First-Fit**, **Best-Fit**, and **Worst-Fit** across both **Variable (Dynamic Splitting)** and **Fixed Partition** modes, tracking Utilization, Free Space, Largest Hole, Internal/External Fragmentation, and Fragmentation Index, with one-click block release, adjacent hole coalescing, and Memory Compaction.
- **Segmentation (`segmentation.ts`):** Editable Segment Table (`Segment #`, `Label`, `Limit`, `Base`) with overlap validation. Logical `<s, d>` translation animates the MMU hardware bounds check (`d < limit`), highlighting `PA = Base + d` in the 3D RAM tower or raising a `Trap: Addressing Error` alert on bounds violation.
- **Paging & TLB (`paging.ts`):** Synchronized 3D Associative LRU TLB Cache, Page Table, and Physical RAM Frame Rack. Visualizes **TLB Hit**, **TLB Miss -> Page Table fallback**, and demand-paging **Page Faults** allocating from the Free-Frame List, paired with an interactive **Effective Access Time (EAT)** calculator (`alpha`, `MAT`, `epsilon`) with live session hit-ratio sync.

### Unit Test Verification (`src/algorithms/__tests__/`)

- `cpu.test.ts`: **17 test cases (46 assertions)** verifying FCFS, SJF, SRTF, Priority, Round Robin, MLFQ, and simulation engine invariants.
- `memory.test.ts`: **17 test cases (40 assertions)** verifying textbook contiguous allocation exercises, segmentation bounds trapping, and paging/TLB translation behavior.

---

## 4. Active Development Roadmap

`OS-Concept-Book-3D` is actively expanded chapter by chapter to cover the core subsystems of *Operating System Concepts (10th Edition)*:

- [x] **Chapter 5 — CPU Scheduling:** FCFS, SJF, SRTF, Priority, Round Robin, MLFQ, Live Gantt Chart & Metrics
- [x] **Chapter 9 — Main Memory:** Contiguous Allocation (First/Best/Worst-Fit & Compaction), Segmentation, Paging & TLB, EAT Calculator
- [ ] **Chapter 10 — Virtual Memory & Page Replacement:** Demand Paging, FIFO, Optimal, LRU, Second-Chance/Clock, Frame Allocation & Thrashing / Working-Set
- [ ] **Chapters 6 & 7 — Process Synchronization:** Hardware Locks, Mutexes, Semaphores, Producer-Consumer, Readers-Writers, Dining Philosophers
- [ ] **Chapter 8 — Deadlocks:** Resource-Allocation Graphs (RAG), Cycle Detection, Banker's Algorithm safety & request verifier
- [ ] **Chapter 11 — Mass-Storage & Disk Scheduling:** 3D platter/head simulator for FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK
- [ ] **Chapters 13 & 14 — File-System Implementation:** Contiguous, Linked (FAT), and Indexed (Unix Inode) block allocation

---

## 5. Repository Structure

```text
OS-Concept-Book-3D/
├── index.html
├── package.json
├── tailwind.config.js
├── tsconfig.json
├── vercel.json                       # Production SPA rewrite configuration
├── vite.config.ts                    # Vite + Vitest config and manual Rollup chunks
├── docs/
│   └── screenshots/                  # 1440x900 live workbench screenshots
│       ├── cpu-scheduling.png
│       └── main-memory.png
├── public/
│   └── favicon.svg
└── src/
    ├── App.tsx                       # 55%/45% split-screen workbench shell
    ├── main.tsx
    ├── index.css                     # Monochrome design tokens and scrollbars
    ├── algorithms/                   # Pure, deterministic OS simulation engine
    │   ├── cpu/                      # engine, fcfs, sjf, srtf, priority, roundRobin, mlfq, presets, types
    │   ├── memory/                   # contiguous, segmentation, paging
    │   └── __tests__/                # cpu.test.ts & memory.test.ts (34 Vitest cases)
    ├── store/                        # Zustand state & playback controller
    ├── hooks/                        # usePlaybackLoop & keyboard bindings
    ├── lib/                          # Anodized color palette & formatting helpers
    └── components/
        ├── layout/                   # TopNav & global simulation transport bar
        ├── ui/                       # Framer Motion SegmentedControl
        ├── scene/                    # Viewport3D, CameraRig, SceneErrorBoundary
        ├── cpu/                      # CpuScene, CpuDashboard, GanttChart, MetricsTable
        └── memory/                   # Contiguous, Segmentation & Paging 3D scenes & panels
```

---

## 6. Local Setup & Usage

### Prerequisites

- Node.js `>= 18` and `npm`

### Install, Test, and Run

```bash
git clone https://github.com/Felobater-Dawoud/OS-Concept-Book-3D.git
cd OS-Concept-Book-3D

npm install

# Start the development server
npm run dev

# Run the algorithm unit test suite (34 Vitest cases)
npm test

# Type-check and compile the production bundle
npm run build

# Preview the production bundle locally
npm run preview
```

---

## License

Built for educational and operating-systems visualization purposes.
