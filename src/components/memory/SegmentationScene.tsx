import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, Line, RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import { useSegStore } from '@/store/segStore';
import { physicalMemorySize, type Segment } from '@/algorithms/memory';
import { COLORS, colorAt } from '@/lib/colors';

const TOWER_H = 6.0;
const TOWER_BASE_Y = -2.0;
const TOWER_X = 2.0;
const TOWER_W = 2.35;
const TOWER_D = 1.45;

function SegmentBlock({
  seg,
  memSize,
  color,
  isTarget,
  isTrap,
}: {
  seg: Segment;
  memSize: number;
  color: string;
  isTarget: boolean;
  isTrap: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const h = Math.max(0.22, (seg.limit / memSize) * TOWER_H);
  const y = TOWER_BASE_Y + ((seg.base + seg.limit / 2) / memSize) * TOWER_H;
  const fillColor = isTarget && isTrap ? COLORS.fault : color;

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
      <RoundedBox args={[TOWER_W - 0.14, h, TOWER_D - 0.14]} radius={0.05} smoothness={4} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={fillColor}
          metalness={0.34}
          roughness={isTarget || hovered ? 0.28 : 0.46}
          clearcoat={isTarget || hovered ? 0.35 : 0.12}
          clearcoatRoughness={0.28}
        />
      </RoundedBox>

      {/* Surface-engraved Segment label proud of the glass shell */}
      <Text
        position={[0, 0, TOWER_D / 2 + 0.018]}
        fontSize={Math.min(0.17, h * 0.42)}
        color="#FAFAFA"
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.04}
      >
        {`SEG ${seg.segment}${seg.name && h >= 0.48 ? ` · ${seg.name}` : ''}`}
      </Text>

      {/* Hover-only Geist Tooltip */}
      {hovered && (
        <Html position={[TOWER_W / 2 + 0.35, 0, 0]} center={false} distanceFactor={10} zIndexRange={[20, 0]}>
          <div className="tooltip3d -translate-y-1/2">
            <div className="flex items-center gap-1.5 font-semibold">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: fillColor }} />
              <span>
                Segment {seg.segment} {seg.name ? `(${seg.name})` : ''}
              </span>
            </div>
            <div className="mt-0.5 text-[10px] text-[#A1A1AA]">
              Base {seg.base} · Limit {seg.limit} · Range [{seg.base}..{seg.base + seg.limit}]
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}

export function SegmentationScene() {
  const segments = useSegStore((s) => s.segments);
  const sInput = useSegStore((s) => s.s);
  const dInput = useSegStore((s) => s.d);
  const translation = useSegStore((s) => s.translation);
  const stepIdx = useSegStore((s) => s.step);

  const mmuRef = useRef<THREE.Group>(null);

  const memSize = useMemo(() => physicalMemorySize(segments), [segments]);
  const currentStep = translation ? translation.steps[stepIdx] : null;
  const isTrap = currentStep ? !currentStep.ok : false;
  const showPhysical = Boolean(
    translation?.valid && currentStep?.kind === 'result' && translation.physical !== undefined,
  );
  const activeSegNum = translation && stepIdx >= 2 && translation.segment ? translation.segment.segment : null;

  const physicalY =
    showPhysical && translation?.physical !== undefined
      ? TOWER_BASE_Y + (translation.physical / memSize) * TOWER_H
      : null;

  useFrame((state) => {
    if (!mmuRef.current) return;
    if (isTrap) {
      mmuRef.current.position.x = -2.35 + Math.sin(state.clock.elapsedTime * 32) * 0.055;
    } else {
      mmuRef.current.position.x = THREE.MathUtils.lerp(mmuRef.current.position.x, -2.35, 0.16);
    }
  });

  const ledColor = isTrap ? COLORS.fault : showPhysical ? COLORS.ok : '#FAFAFA';

  return (
    <group>
      {/* LEFT: Precision Anodized MMU Bounds Comparator */}
      <group ref={mmuRef} position={[-2.35, 0.45, 0]}>
        <RoundedBox args={[2.8, 2.2, 1.3]} radius={0.1} smoothness={5} castShadow receiveShadow>
          <meshPhysicalMaterial
            color="#161619"
            metalness={0.84}
            roughness={0.3}
            clearcoat={0.2}
            clearcoatRoughness={0.28}
          />
        </RoundedBox>

        {/* Recessed dark glass faceplate */}
        <RoundedBox args={[2.46, 1.65, 0.06]} radius={0.04} smoothness={3} position={[0, -0.04, 0.64]}>
          <meshPhysicalMaterial color="#0A0A0C" metalness={0.15} roughness={0.18} clearcoat={0.8} />
        </RoundedBox>

        {/* Precision status indicator bar */}
        <mesh position={[0, 0.9, 0.65]}>
          <boxGeometry args={[1.4, 0.045, 0.04]} />
          <meshBasicMaterial color={ledColor} />
        </mesh>

        {/* Engraved hardware display readouts */}
        <Text
          position={[0, 0.48, 0.68]}
          fontSize={0.125}
          color="#71717A"
          letterSpacing={0.14}
          anchorX="center"
          anchorY="middle"
        >
          MMU BOUNDS CHECK
        </Text>
        <Text
          position={[0, 0.06, 0.68]}
          fontSize={0.2}
          color="#FAFAFA"
          anchorX="center"
          anchorY="middle"
        >
          {`<s=${translation?.s ?? sInput}, d=${translation?.d ?? dInput}>`}
        </Text>
        <Text
          position={[0, -0.44, 0.68]}
          fontSize={0.145}
          color={isTrap ? COLORS.fault : showPhysical ? COLORS.ok : '#A1A1AA'}
          anchorX="center"
          anchorY="middle"
        >
          {isTrap
            ? 'TRAP: ADDRESSING ERROR'
            : showPhysical
              ? `PA = ${translation!.physical}`
              : currentStep
                ? currentStep.title.toUpperCase()
                : 'CHECK: d < LIMIT'}
        </Text>
      </group>

      {/* RIGHT: Physical RAM Tower */}
      <group position={[TOWER_X, 0, 0]}>
        <RoundedBox args={[3.0, 0.24, 2.1]} radius={0.08} smoothness={5} position={[0, TOWER_BASE_Y - 0.14, 0]} receiveShadow castShadow>
          <meshPhysicalMaterial color="#161619" metalness={0.86} roughness={0.3} />
        </RoundedBox>

        {/* Smoked glass chassis body */}
        <mesh position={[0, TOWER_BASE_Y + TOWER_H / 2, 0]}>
          <boxGeometry args={[TOWER_W, TOWER_H, TOWER_D]} />
          <meshPhysicalMaterial color="#121215" metalness={0.15} roughness={0.28} transparent opacity={0.22} />
        </mesh>

        {/* Four brushed rails */}
        {[
          [-TOWER_W / 2, -TOWER_D / 2],
          [TOWER_W / 2, -TOWER_D / 2],
          [-TOWER_W / 2, TOWER_D / 2],
          [TOWER_W / 2, TOWER_D / 2],
        ].map(([x, z], i) => (
          <mesh key={i} position={[x, TOWER_BASE_Y + TOWER_H / 2, z]}>
            <cylinderGeometry args={[0.036, 0.036, TOWER_H + 0.12, 16]} />
            <meshPhysicalMaterial color="#52525B" metalness={0.92} roughness={0.22} />
          </mesh>
        ))}

        <RoundedBox args={[TOWER_W + 0.2, 0.12, TOWER_D + 0.2]} radius={0.04} smoothness={4} position={[0, TOWER_BASE_Y + TOWER_H + 0.07, 0]}>
          <meshPhysicalMaterial color="#1C1C20" metalness={0.88} roughness={0.26} />
        </RoundedBox>

        <Text
          position={[0, TOWER_BASE_Y + TOWER_HEIGHT_LABEL_Y, 0]}
          fontSize={0.16}
          color="#A1A1AA"
          letterSpacing={0.14}
          anchorX="center"
          anchorY="middle"
        >
          {`PHYSICAL RAM (0–${memSize})`}
        </Text>

        {/* Segments */}
        {segments.map((seg, idx) => (
          <SegmentBlock
            key={seg.segment}
            seg={seg}
            memSize={memSize}
            color={colorAt(idx)}
            isTarget={activeSegNum === seg.segment}
            isTrap={isTrap}
          />
        ))}

        {/* Exact Physical Address Precision Slice */}
        {physicalY !== null && translation?.physical !== undefined && (
          <group position={[0, physicalY, 0]}>
            <mesh>
              <boxGeometry args={[TOWER_W + 0.18, 0.075, TOWER_D + 0.18]} />
              <meshBasicMaterial color={COLORS.ok} />
            </mesh>
            <Text
              position={[-TOWER_W / 2 - 0.24, 0, 0]}
              fontSize={0.15}
              color={COLORS.ok}
              anchorX="right"
              anchorY="middle"
            >
              {`PA ${translation.physical}`}
            </Text>
          </group>
        )}
      </group>

      {/* Precision Hardware Signal Trace: MMU → Physical Address */}
      {physicalY !== null && (
        <Line
          points={[
            [-0.92, 0.45, 0],
            [0.1, 0.45, 0],
            [0.1, physicalY, 0],
            [TOWER_X - TOWER_W / 2 - 0.1, physicalY, 0],
          ]}
          color={COLORS.ok}
          lineWidth={2}
        />
      )}
    </group>
  );
}

const TOWER_HEIGHT_LABEL_Y = TOWER_H + 0.34;
