import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import { useCpuStore } from '@/store/cpuStore';
import { colorForPid } from '@/lib/colors';
import type { Process, TickSnapshot } from '@/algorithms/cpu';

type ProcPhase = 'incoming' | 'ready' | 'running' | 'completed';

interface CubeTarget {
  pos: [number, number, number];
  scale: number;
  phase: ProcPhase;
  remaining: number;
  queueLevel?: number;
}

function ProcessBlock({
  proc,
  color,
  target,
  sliceText,
}: {
  proc: Process;
  color: string;
  target: CubeTarget;
  sliceText?: string;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const goalPos = useMemo(() => new THREE.Vector3(...target.pos), [target.pos]);
  const goalScale = useMemo(() => new THREE.Vector3(target.scale, target.scale, target.scale), [target.scale]);

  useFrame((state, delta) => {
    const g = groupRef.current;
    const b = bodyRef.current;
    if (!g || !b) return;
    const t = Math.min(1, delta * 7.5);
    g.position.lerp(goalPos, t);
    g.scale.lerp(goalScale, t);

    if (target.phase === 'running') {
      b.position.y = THREE.MathUtils.lerp(b.position.y, 0.08 + Math.sin(state.clock.elapsedTime * 2.4) * 0.03, t);
      b.rotation.y = THREE.MathUtils.lerp(b.rotation.y, Math.sin(state.clock.elapsedTime * 0.9) * 0.12, t);
    } else {
      b.position.y = THREE.MathUtils.lerp(b.position.y, hovered ? 0.06 : 0, t);
      b.rotation.y = THREE.MathUtils.lerp(b.rotation.y, 0, t);
    }
  });

  const isRunning = target.phase === 'running';
  const isIncoming = target.phase === 'incoming';
  const isDone = target.phase === 'completed';

  return (
    <group ref={groupRef} position={target.pos}>
      <group
        ref={bodyRef}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Main anodized aluminum beveled block */}
        <RoundedBox args={[0.84, 0.72, 0.84]} radius={0.08} smoothness={5} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={color}
            metalness={0.34}
            roughness={isRunning ? 0.3 : 0.46}
            clearcoat={isRunning || hovered ? 0.35 : 0.1}
            clearcoatRoughness={0.3}
            transparent={isIncoming}
            opacity={isIncoming ? 0.42 : isDone ? 0.82 : 1}
          />
        </RoundedBox>

        {/* Precision machined dark chamfered cap */}
        <RoundedBox args={[0.68, 0.06, 0.68]} radius={0.02} smoothness={3} position={[0, 0.36, 0]}>
          <meshPhysicalMaterial
            color="#151518"
            metalness={0.78}
            roughness={0.32}
            transparent={isIncoming}
            opacity={isIncoming ? 0.5 : 1}
          />
        </RoundedBox>

        {/* Surface-engraved PID on top face */}
        <Text
          position={[0, 0.395, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.22}
          color={isIncoming ? '#A1A1AA' : '#FAFAFA'}
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.04}
        >
          {proc.pid}
        </Text>

        {/* Surface-engraved status on front face */}
        <Text
          position={[0, 0.02, 0.425]}
          fontSize={0.145}
          color="#FAFAFA"
          fillOpacity={isIncoming ? 0.55 : 0.92}
          anchorX="center"
          anchorY="middle"
        >
          {isDone ? 'DONE' : isIncoming ? `AT ${proc.arrival}` : `REM ${target.remaining}`}
        </Text>

        {/* Hover-only monochrome Geist tooltip */}
        {hovered && (
          <Html position={[0, 0.82, 0]} center distanceFactor={10} zIndexRange={[20, 0]}>
            <div className="tooltip3d flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5 font-semibold">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                <span>{proc.pid}</span>
                <span className="text-[#71717A]">·</span>
                <span className="uppercase text-[#A1A1AA]">{target.phase}</span>
              </div>
              <div className="text-[10px] text-[#A1A1AA]">
                AT {proc.arrival} · BT {proc.burst} · Rem {target.remaining} · Prio {proc.priority}
                {sliceText ? ` · ${sliceText}` : ''}
              </div>
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}

function SiliconCoreSocket({
  runningPid,
  progress,
  sliceProgress,
  statusText,
}: {
  runningPid: string | null;
  progress: number;
  sliceProgress: number | null;
  statusText: string;
}) {
  const clampedProg = Math.max(0.001, Math.min(1, progress));
  const clampedSlice = sliceProgress !== null ? Math.max(0.001, Math.min(1, sliceProgress)) : null;

  return (
    <group position={[0, -0.78, 0]}>
      {/* Outer machined dark brushed-metal retention housing */}
      <RoundedBox args={[3.15, 0.34, 3.15]} radius={0.09} smoothness={5} position={[0, -0.05, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#18181B" metalness={0.88} roughness={0.28} clearcoat={0.18} clearcoatRoughness={0.3} />
      </RoundedBox>

      {/* Recessed silicon package substrate */}
      <RoundedBox args={[2.52, 0.14, 2.52]} radius={0.05} smoothness={4} position={[0, 0.12, 0]} receiveShadow>
        <meshPhysicalMaterial color="#111114" metalness={0.62} roughness={0.45} />
      </RoundedBox>

      {/* Brushed titanium IHS (integrated heat spreader) pad */}
      <RoundedBox args={[1.65, 0.08, 1.65]} radius={0.04} smoothness={4} position={[0, 0.18, 0]} receiveShadow>
        <meshPhysicalMaterial
          color={runningPid ? '#26262B' : '#1B1B1F'}
          metalness={0.92}
          roughness={0.22}
          clearcoat={0.22}
          clearcoatRoughness={0.25}
        />
      </RoundedBox>

      {/* Precision SMD micro-capacitors along socket rim */}
      {[-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].map((offset) => (
        <group key={offset}>
          <mesh position={[offset, 0.17, 1.08]}>
            <boxGeometry args={[0.1, 0.05, 0.06]} />
            <meshStandardMaterial color="#52525B" metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[offset, 0.17, -1.08]}>
            <boxGeometry args={[0.1, 0.05, 0.06]} />
            <meshStandardMaterial color="#52525B" metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[1.08, 0.17, offset]}>
            <boxGeometry args={[0.06, 0.05, 0.1]} />
            <meshStandardMaterial color="#52525B" metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[-1.08, 0.17, offset]}>
            <boxGeometry args={[0.06, 0.05, 0.1]} />
            <meshStandardMaterial color="#52525B" metalness={0.85} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* Recessed Progress Track */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.226, 0]}>
        <ringGeometry args={[0.96, 1.04, 64]} />
        <meshBasicMaterial color="#27272A" side={THREE.DoubleSide} />
      </mesh>

      {/* Crisp White Machined Burst Progress Ring */}
      {runningPid && (
        <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[0, 0.229, 0]}>
          <ringGeometry args={[0.96, 1.04, 64, 1, 0, Math.PI * 2 * clampedProg]} />
          <meshBasicMaterial color="#FAFAFA" side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Inner Quantum Progress Ring (RR / MLFQ) */}
      {runningPid && clampedSlice !== null && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.226, 0]}>
            <ringGeometry args={[0.84, 0.89, 64]} />
            <meshBasicMaterial color="#202024" side={THREE.DoubleSide} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[0, 0.23, 0]}>
            <ringGeometry args={[0.84, 0.89, 64, 1, 0, Math.PI * 2 * clampedSlice]} />
            <meshBasicMaterial color="#A1A1AA" side={THREE.DoubleSide} />
          </mesh>
        </>
      )}

      {/* Surface-engraved Core silkscreen label */}
      <Text
        position={[0, 0.125, 1.38]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.14}
        color="#71717A"
        letterSpacing={0.14}
        anchorX="center"
        anchorY="middle"
      >
        {`CPU CORE · ${statusText}`}
      </Text>
    </group>
  );
}

export function CpuScene() {
  const processes = useCpuStore((s) => s.processes);
  const algorithm = useCpuStore((s) => s.algorithm);
  const result = useCpuStore((s) => s.result);
  const time = useCpuStore((s) => s.time);

  const pids = useMemo(() => processes.map((p) => p.pid), [processes]);
  const isMlfq = algorithm === 'MLFQ';

  const { targets, runningPid, progress, sliceProgress, statusText, sliceText } = useMemo(() => {
    const map = new Map<string, CubeTarget>();

    if (!result) {
      processes.forEach((p, idx) => {
        map.set(p.pid, {
          pos: [-4.4 - (idx % 3) * 1.05, -0.3, -1.1 + Math.floor(idx / 3) * 1.15],
          scale: 0.85,
          phase: 'incoming',
          remaining: p.burst,
        });
      });
      return {
        targets: map,
        runningPid: null,
        progress: 0,
        sliceProgress: null,
        statusText: 'INVALID',
        sliceText: undefined,
      };
    }

    let running: string | null = null;
    let ready: string[] = [];
    let queues: string[][] | undefined = isMlfq ? [[], [], []] : undefined;
    let notArrived: string[] = [];
    let completed: string[] = [];
    const remaining: Record<string, number> = {};
    let sliceUsed = 0;
    let sliceLimit: number | undefined;
    let runningQueue: number | undefined;

    if (time === 0) {
      processes.forEach((p) => {
        remaining[p.pid] = p.burst;
        if (p.arrival === 0) {
          ready.push(p.pid);
          if (queues) queues[0].push(p.pid);
        } else {
          notArrived.push(p.pid);
        }
      });
    } else if (time >= result.makespan) {
      completed = result.completionOrder;
      processes.forEach((p) => {
        remaining[p.pid] = 0;
      });
    } else {
      const snap: TickSnapshot = result.ticks[time - 1];
      running = snap.running;
      ready = snap.ready;
      queues = snap.queues;
      notArrived = snap.notArrived;
      completed = snap.completed;
      sliceUsed = snap.sliceUsed;
      sliceLimit = snap.sliceLimit;
      runningQueue = snap.runningQueue;
      for (const p of processes) {
        const before = snap.remaining[p.pid] ?? 0;
        remaining[p.pid] = p.pid === running ? Math.max(0, before - 1) : before;
      }
    }

    if (isMlfq && queues) {
      const tierZ = [-1.35, 0, 1.35];
      queues.forEach((q, level) => {
        q.forEach((pid, idx) => {
          map.set(pid, {
            pos: [-2.85 - idx * 1.02, -0.35, tierZ[level]],
            scale: 0.82,
            phase: 'ready',
            remaining: remaining[pid] ?? 0,
            queueLevel: level,
          });
        });
      });
    } else {
      ready.forEach((pid, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        map.set(pid, {
          pos: [-2.85 - col * 1.06, -0.35, -0.6 + row * 1.15],
          scale: 0.86,
          phase: 'ready',
          remaining: remaining[pid] ?? 0,
        });
      });
    }

    notArrived.forEach((pid, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      map.set(pid, {
        pos: [-3.1 - col * 0.96, -0.45, 2.55 + row * 0.96],
        scale: 0.72,
        phase: 'incoming',
        remaining: remaining[pid] ?? 0,
      });
    });

    let prog = 0;
    let sProg: number | null = null;
    let sText: string | undefined;
    if (running) {
      const proc = processes.find((p) => p.pid === running);
      if (proc) {
        prog = (proc.burst - (remaining[running] ?? 0)) / proc.burst;
      }
      if (sliceLimit && Number.isFinite(sliceLimit)) {
        sProg = sliceUsed / sliceLimit;
        sText = runningQueue !== undefined ? `Q${runningQueue} ${sliceUsed}/${sliceLimit}` : `q ${sliceUsed}/${sliceLimit}`;
      } else if (runningQueue !== undefined) {
        sText = `Q${runningQueue} FCFS`;
      }
      map.set(running, {
        pos: [0, -0.1, 0],
        scale: 1.12,
        phase: 'running',
        remaining: remaining[running] ?? 0,
        queueLevel: runningQueue,
      });
    }

    completed.forEach((pid, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      map.set(pid, {
        pos: [3.15 + col * 1.02, -0.35, -1.05 + row * 1.08],
        scale: 0.82,
        phase: 'completed',
        remaining: 0,
      });
    });

    const status =
      time === 0
        ? 'STANDBY'
        : time >= result.makespan
          ? 'COMPLETE'
          : running
            ? `${running} ${Math.round(prog * 100)}%`
            : 'IDLE';

    return {
      targets: map,
      runningPid: running,
      progress: prog,
      sliceProgress: sProg,
      statusText: status,
      sliceText: sText,
    };
  }, [processes, result, time, isMlfq]);

  return (
    <group position={[0, -0.65, 0]}>
      {/* Precision Matte Anodized Motherboard Plate */}
      <RoundedBox args={[14.2, 0.24, 7.6]} radius={0.12} smoothness={5} position={[0, -1.08, 0.35]} receiveShadow castShadow>
        <meshPhysicalMaterial color="#121215" metalness={0.76} roughness={0.42} clearcoat={0.08} clearcoatRoughness={0.45} />
      </RoundedBox>

      {/* Four Corner Machined Aluminum Stand-off Screws */}
      {[
        [-6.65, -3.0],
        [6.65, -3.0],
        [-6.65, 3.7],
        [6.65, 3.7],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, -0.94, z]}>
          <cylinderGeometry args={[0.14, 0.14, 0.05, 24]} />
          <meshPhysicalMaterial color="#52525B" metalness={0.92} roughness={0.22} />
        </mesh>
      ))}

      {/* Subtle Brushed Bus Traces */}
      {[-0.22, 0, 0.22].map((z) => (
        <group key={z}>
          <mesh position={[-1.95, -0.955, z]}>
            <boxGeometry args={[0.8, 0.015, 0.04]} />
            <meshStandardMaterial color="#3F3F46" metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[1.95, -0.955, z]}>
            <boxGeometry args={[0.8, 0.015, 0.04]} />
            <meshStandardMaterial color="#3F3F46" metalness={0.85} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* LEFT ZONE: Frosted Acrylic Queue Rail(s) */}
      {isMlfq ? (
        <group>
          {[
            { z: -1.35, label: 'Q0 · RR q=8' },
            { z: 0, label: 'Q1 · RR q=16' },
            { z: 1.35, label: 'Q2 · FCFS' },
          ].map((tier) => (
            <group key={tier.label} position={[-4.45, -0.84, tier.z]}>
              <RoundedBox args={[4.4, 0.16, 1.02]} radius={0.05} smoothness={4} receiveShadow>
                <meshPhysicalMaterial
                  color="#1B1B1F"
                  metalness={0.18}
                  roughness={0.24}
                  clearcoat={0.55}
                  clearcoatRoughness={0.2}
                  transparent
                  opacity={0.82}
                />
              </RoundedBox>
              <Text
                position={[-2.15, 0.09, -0.36]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.13}
                color="#A1A1AA"
                anchorX="left"
                anchorY="middle"
                letterSpacing={0.08}
              >
                {tier.label}
              </Text>
            </group>
          ))}
        </group>
      ) : (
        <group position={[-4.45, -0.84, 0]}>
          <RoundedBox args={[4.5, 0.18, 3.25]} radius={0.07} smoothness={4} receiveShadow>
            <meshPhysicalMaterial
              color="#1B1B1F"
              metalness={0.18}
              roughness={0.24}
              clearcoat={0.55}
              clearcoatRoughness={0.2}
              transparent
              opacity={0.8}
            />
          </RoundedBox>
          <Text
            position={[-2.05, 0.1, -1.38]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.15}
            color="#71717A"
            anchorX="left"
            anchorY="middle"
            letterSpacing={0.16}
          >
            READY QUEUE
          </Text>
        </group>
      )}

      {/* Incoming Staging Pad */}
      <group position={[-4.45, -0.89, 2.75]}>
        <RoundedBox args={[4.5, 0.1, 1.4]} radius={0.05} smoothness={4} receiveShadow>
          <meshPhysicalMaterial color="#161619" metalness={0.5} roughness={0.55} />
        </RoundedBox>
        <Text
          position={[-2.05, 0.06, 0.52]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.13}
          color="#52525B"
          anchorX="left"
          anchorY="middle"
          letterSpacing={0.16}
        >
          INCOMING
        </Text>
      </group>

      {/* CENTER ZONE: Precision Silicon CPU Core */}
      <SiliconCoreSocket
        runningPid={runningPid}
        progress={progress}
        sliceProgress={sliceProgress}
        statusText={statusText}
      />

      {/* RIGHT ZONE: Completed Hardware Bay */}
      <group position={[4.15, -0.84, 0]}>
        <RoundedBox args={[3.8, 0.18, 3.65]} radius={0.07} smoothness={4} receiveShadow>
          <meshPhysicalMaterial
            color="#1A1A1E"
            metalness={0.2}
            roughness={0.24}
            clearcoat={0.55}
            clearcoatRoughness={0.2}
            transparent
            opacity={0.8}
          />
        </RoundedBox>
        <Text
          position={[-1.7, 0.1, -1.58]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.15}
          color="#71717A"
          anchorX="left"
          anchorY="middle"
          letterSpacing={0.16}
        >
          COMPLETED BAY
        </Text>
      </group>

      {/* Process Cubes */}
      {processes.map((proc) => {
        const target = targets.get(proc.pid);
        if (!target) return null;
        return (
          <ProcessBlock
            key={proc.pid}
            proc={proc}
            color={colorForPid(proc.pid, pids)}
            target={target}
            sliceText={proc.pid === runningPid ? sliceText : undefined}
          />
        );
      })}
    </group>
  );
}
