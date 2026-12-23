import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import { useContiguousStore } from '@/store/contiguousStore';
import { totalSize, type MemBlock } from '@/algorithms/memory';
import { COLORS, colorForPid } from '@/lib/colors';

const TOWER_HEIGHT = 6.0;
const TOWER_BASE_Y = -2.0;
const TOWER_WIDTH = 2.5;
const TOWER_DEPTH = 1.5;

function MemoryModule({
  block,
  total,
  color,
  isNew,
  isExamined,
}: {
  block: MemBlock;
  total: number;
  color: string;
  isNew: boolean;
  isExamined: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const firstMount = useRef(true);
  const [hovered, setHovered] = useState(false);

  const targetH = Math.max(0.18, (block.size / total) * TOWER_HEIGHT - 0.045);
  const targetY = TOWER_BASE_Y + ((block.start + block.size / 2) / total) * TOWER_HEIGHT;
  const targetPos = useMemo(() => new THREE.Vector3(0, targetY, 0), [targetY]);
  const initialX = block.kind === 'allocated' && isNew ? 3.0 : 0;

  useFrame((_, delta) => {
    const g = groupRef.current;
    const m = meshRef.current;
    if (!g || !m) return;
    if (firstMount.current) {
      g.position.set(initialX, targetY, 0);
      m.scale.set(1, targetH, 1);
      firstMount.current = false;
      return;
    }
    const t = Math.min(1, delta * 7.5);
    g.position.lerp(targetPos, t);
    m.scale.y = THREE.MathUtils.lerp(m.scale.y, targetH, t);
  });

  const isFree = block.kind === 'free';
  const usedBytes = block.used ?? block.size;
  const internalWaste = !isFree ? Math.max(0, block.size - usedBytes) : 0;
  const usedRatio = !isFree && block.size > 0 ? usedBytes / block.size : 1;

  return (
    <group
      ref={groupRef}
      position={[initialX, targetY, 0]}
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
      {isFree ? (
        <mesh ref={meshRef} scale={[1, targetH, 1]} receiveShadow>
          <boxGeometry args={[TOWER_WIDTH - 0.16, 1, TOWER_DEPTH - 0.16]} />
          <meshPhysicalMaterial
            color={isExamined ? '#3A3222' : '#1A1A1E'}
            metalness={0.18}
            roughness={0.28}
            clearcoat={0.45}
            clearcoatRoughness={0.25}
            transparent
            opacity={hovered ? 0.55 : isExamined ? 0.45 : 0.28}
          />
        </mesh>
      ) : (
        <group>
          <mesh ref={meshRef} scale={[1, targetH, 1]} castShadow receiveShadow>
            <boxGeometry args={[TOWER_WIDTH - 0.14, 1, TOWER_DEPTH - 0.14]} />
            <meshPhysicalMaterial
              color={color}
              metalness={0.35}
              roughness={hovered || isNew ? 0.3 : 0.46}
              clearcoat={hovered || isNew ? 0.35 : 0.12}
              clearcoatRoughness={0.28}
            />
          </mesh>

          {/* Fixed-partition internal waste cap */}
          {internalWaste > 0 && (
            <mesh position={[0, (targetH * usedRatio) / 2, 0.015]}>
              <boxGeometry args={[TOWER_WIDTH - 0.1, Math.max(0.05, targetH * (1 - usedRatio)), TOWER_DEPTH - 0.1]} />
              <meshPhysicalMaterial color="#7F1D1D" metalness={0.3} roughness={0.5} transparent opacity={0.85} />
            </mesh>
          )}
        </group>
      )}

      {/* Surface-engraved front silkscreen label (no overlapping floating pills) */}
      {targetH >= 0.28 && (
        <Text
          position={[0, 0, TOWER_DEPTH / 2 - 0.055]}
          fontSize={Math.min(0.18, targetH * 0.42)}
          color={isFree ? '#71717A' : '#FAFAFA'}
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.04}
        >
          {isFree ? `FREE · ${block.size}K` : `${block.pid} · ${usedBytes}K`}
        </Text>
      )}

      {/* Hover-only Geist Tooltip */}
      {hovered && (
        <Html position={[TOWER_WIDTH / 2 + 0.35, 0, 0]} center={false} distanceFactor={10} zIndexRange={[20, 0]}>
          <div className="tooltip3d -translate-y-1/2">
            <div className="flex items-center gap-1.5 font-semibold">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: isFree ? COLORS.muted : color }}
              />
              <span>{isFree ? 'Free Hole' : block.pid}</span>
              <span className="text-[#71717A]">·</span>
              <span>{block.size} KB</span>
            </div>
            <div className="mt-0.5 text-[10px] text-[#A1A1AA]">
              Addr {block.start} – {block.start + block.size} KB
              {internalWaste > 0 ? ` · Internal waste: ${internalWaste} KB` : ''}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}

function WaitingCartridge({
  pid,
  size,
  color,
  y,
}: {
  pid: string;
  size: number;
  color: string;
  y: number;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <group
      position={[0, y, 0]}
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
      <RoundedBox args={[1.42, 0.66, 0.96]} radius={0.07} smoothness={4} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={color}
          metalness={0.35}
          roughness={0.44}
          clearcoat={hovered ? 0.35 : 0.12}
        />
      </RoundedBox>
      <Text
        position={[0, 0, 0.49]}
        fontSize={0.15}
        color="#FAFAFA"
        anchorX="center"
        anchorY="middle"
      >
        {`${pid} · ${size}K`}
      </Text>
      {hovered && (
        <Html position={[0, 0.55, 0]} center distanceFactor={10} zIndexRange={[20, 0]}>
          <div className="tooltip3d">
            {pid} ({size} KB) — Waiting for contiguous hole
          </div>
        </Html>
      )}
    </group>
  );
}

export function ContiguousScene() {
  const frames = useContiguousStore((s) => s.frames);
  const frameIdx = useContiguousStore((s) => s.frame);
  const processes = useContiguousStore((s) => s.processes);

  const pids = useMemo(() => processes.map((p) => p.pid), [processes]);
  const current = frames[frameIdx];

  if (!current) return null;

  const total = Math.max(1, totalSize(current.blocks));
  const examinedSet = new Set(current.examined ?? []);

  const rulerSteps = 4;
  const ticks = Array.from({ length: rulerSteps + 1 }, (_, i) => Math.round((total * i) / rulerSteps));

  return (
    <group position={[-0.4, 0, 0]}>
      {/* Machined Anodized Rack Base */}
      <RoundedBox args={[3.2, 0.24, 2.25]} radius={0.08} smoothness={5} position={[0, TOWER_BASE_Y - 0.14, 0]} receiveShadow castShadow>
        <meshPhysicalMaterial color="#161619" metalness={0.86} roughness={0.3} clearcoat={0.14} />
      </RoundedBox>

      {/* Four Brushed Titanium Vertical Frame Rails */}
      {[
        [-TOWER_WIDTH / 2, -TOWER_DEPTH / 2],
        [TOWER_WIDTH / 2, -TOWER_DEPTH / 2],
        [-TOWER_WIDTH / 2, TOWER_DEPTH / 2],
        [TOWER_WIDTH / 2, TOWER_DEPTH / 2],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, TOWER_BASE_Y + TOWER_HEIGHT / 2, z]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, TOWER_HEIGHT + 0.14, 16]} />
          <meshPhysicalMaterial color="#52525B" metalness={0.92} roughness={0.22} />
        </mesh>
      ))}

      {/* Top Anodized Cap */}
      <RoundedBox args={[TOWER_WIDTH + 0.22, 0.14, TOWER_DEPTH + 0.22]} radius={0.05} smoothness={4} position={[0, TOWER_BASE_Y + TOWER_HEIGHT + 0.08, 0]} castShadow>
        <meshPhysicalMaterial color="#1C1C20" metalness={0.88} roughness={0.26} />
      </RoundedBox>
      <Text
        position={[0, TOWER_BASE_Y + TOWER_HEIGHT + 0.34, 0]}
        fontSize={0.17}
        color="#A1A1AA"
        letterSpacing={0.14}
        anchorX="center"
        anchorY="middle"
      >
        {`PHYSICAL RAM · ${total} KB`}
      </Text>

      {/* Left Engraved Address Scale */}
      {ticks.map((addr, i) => {
        const y = TOWER_BASE_Y + (i / rulerSteps) * TOWER_HEIGHT;
        return (
          <group key={i} position={[-TOWER_WIDTH / 2 - 0.14, y, 0]}>
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[0.14, 0.015, 0.02]} />
              <meshStandardMaterial color="#52525B" />
            </mesh>
            <Text
              position={[-0.14, 0, 0]}
              fontSize={0.13}
              color="#71717A"
              anchorX="right"
              anchorY="middle"
            >
              {`${addr}K`}
            </Text>
          </group>
        );
      })}

      {/* Modular Memory Blocks */}
      {current.blocks.map((block) => (
        <MemoryModule
          key={block.id}
          block={block}
          total={total}
          color={colorForPid(block.pid, pids)}
          isNew={current.kind === 'alloc' && current.pid === block.pid}
          isExamined={examinedSet.has(block.id)}
        />
      ))}

      {/* Right Waiting Bay */}
      <group position={[3.8, TOWER_BASE_Y - 0.04, 0]}>
        <RoundedBox args={[2.0, 0.18, 1.75]} radius={0.07} smoothness={4} receiveShadow castShadow>
          <meshPhysicalMaterial color="#161619" metalness={0.82} roughness={0.34} />
        </RoundedBox>
        <Text
          position={[0, 0.1, 0.68]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.13}
          color={current.waiting.length ? '#EAB308' : '#71717A'}
          letterSpacing={0.14}
          anchorX="center"
          anchorY="middle"
        >
          {`WAITING (${current.waiting.length})`}
        </Text>

        {current.waiting.map((proc, idx) => (
          <WaitingCartridge
            key={proc.pid}
            pid={proc.pid}
            size={proc.size}
            color={colorForPid(proc.pid, pids)}
            y={0.48 + idx * 0.78}
          />
        ))}
      </group>
    </group>
  );
}
