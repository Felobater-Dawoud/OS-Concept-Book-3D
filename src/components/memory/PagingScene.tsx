import { useMemo, useState } from 'react';
import { Html, Line, RoundedBox, Text } from '@react-three/drei';
import { usePagingStore, usePagingView } from '@/store/pagingStore';
import { COLORS, colorAt } from '@/lib/colors';

const RAM_X = 3.25;
const PT_X = -0.35;
const TLB_X = -3.75;
const TOWER_H = 6.0;
const TOWER_BASE_Y = -2.0;

function FrameBlade({
  frameIdx,
  y,
  slotH,
  page,
  isFree,
  isOs,
  isTarget,
  pageSize,
  physicalAddr,
  showPhysical,
}: {
  frameIdx: number;
  y: number;
  slotH: number;
  page?: number;
  isFree: boolean;
  isOs: boolean;
  isTarget: boolean;
  pageSize: number;
  physicalAddr?: number;
  showPhysical: boolean;
}) {
  const [hovered, setHovered] = useState(false);

  const baseColor =
    page !== undefined
      ? colorAt(page)
      : isFree
        ? '#1F2925'
        : isOs
          ? '#27272A'
          : '#161619';

  const bladeH = Math.max(0.16, slotH - 0.045);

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
      <RoundedBox args={[2.15, bladeH, 1.35]} radius={0.03} smoothness={3} castShadow={page !== undefined || isOs} receiveShadow>
        <meshPhysicalMaterial
          color={isTarget ? COLORS.ok : baseColor}
          metalness={isFree ? 0.16 : 0.36}
          roughness={isTarget || hovered ? 0.25 : 0.45}
          clearcoat={isTarget || hovered ? 0.4 : 0.12}
          transparent={isFree || (page === undefined && !isOs)}
          opacity={page !== undefined || isOs || isTarget ? 0.96 : isFree ? 0.42 : 0.32}
        />
      </RoundedBox>

      {/* Surface-engraved front frame label */}
      <Text
        position={[0, 0, 0.685]}
        fontSize={Math.min(0.135, bladeH * 0.52)}
        color={isTarget ? '#0A0A0A' : page !== undefined ? '#FAFAFA' : isFree ? '#6EE7B7' : '#71717A'}
        anchorX="center"
        anchorY="middle"
      >
        {`F${String(frameIdx).padStart(2, '0')} · ${
          page !== undefined ? `P${page}` : isFree ? 'FREE' : isOs ? 'OS' : 'SYS'
        }`}
      </Text>

      {/* Active physical address pin */}
      {isTarget && showPhysical && physicalAddr !== undefined && (
        <Text
          position={[1.25, 0, 0]}
          fontSize={0.14}
          color={COLORS.ok}
          anchorX="left"
          anchorY="middle"
        >
          {`PA ${physicalAddr}`}
        </Text>
      )}

      {/* Hover-only Geist Tooltip */}
      {hovered && (
        <Html position={[1.35, 0, 0]} center={false} distanceFactor={10} zIndexRange={[20, 0]}>
          <div className="tooltip3d -translate-y-1/2">
            <div className="font-semibold">
              Frame {frameIdx} · {page !== undefined ? `Page ${page}` : isFree ? 'Free' : isOs ? 'OS Kernel' : 'Other Process'}
            </div>
            <div className="mt-0.5 text-[10px] text-[#A1A1AA]">
              Bytes {frameIdx * pageSize} – {(frameIdx + 1) * pageSize - 1}
              {isTarget && physicalAddr !== undefined ? ` · PA = ${physicalAddr}` : ''}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}

export function PagingScene() {
  const view = usePagingView();
  const translation = usePagingStore((s) => s.translation);
  const stepIdx = usePagingStore((s) => s.step);

  const currentStep = translation ? translation.steps[stepIdx] : null;
  const hl = currentStep?.highlight ?? {};
  const kind = currentStep?.kind;

  const frameToPage = useMemo(() => {
    const map = new Map<number, number>();
    view.pageTable.forEach((f, p) => {
      if (f !== null) map.set(f, p);
    });
    return map;
  }, [view.pageTable]);

  const freeSet = useMemo(() => new Set(view.freeFrames), [view.freeFrames]);

  const { numFrames, numPages, tlbSize, pageSize } = view.config;
  const frameSlotH = TOWER_H / numFrames;
  const ptH = 4.6;
  const ptBaseY = -1.6;
  const ptSlotH = ptH / numPages;
  const tlbH = Math.min(3.5, Math.max(2.0, tlbSize * 0.65));
  const tlbBaseY = -0.8;
  const tlbSlotH = tlbH / tlbSize;

  const isHit = kind === 'tlb-hit' || (kind === 'physical' && translation?.outcome === 'tlb-hit');
  const isMiss = kind === 'tlb-miss' || kind === 'page-table' || kind === 'page-fault' || kind === 'tlb-update';
  const isTrap = kind === 'trap';

  const targetFrameY = hl.frame !== undefined ? TOWER_BASE_Y + (hl.frame + 0.5) * frameSlotH : null;
  const targetPtY = hl.ptPage !== undefined ? ptBaseY + (numPages - 1 - hl.ptPage + 0.5) * ptSlotH : null;

  const tlbLed = isHit ? COLORS.ok : isMiss ? COLORS.warn : isTrap ? COLORS.fault : '#52525B';

  return (
    <group>
      {/* 1. LEFT: Associative TLB Hardware Cache */}
      <group position={[TLB_X, 0, 0.35]}>
        <RoundedBox args={[2.25, tlbH + 0.55, 1.05]} radius={0.08} smoothness={5} position={[0, tlbBaseY + tlbH / 2, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial color="#161619" metalness={0.86} roughness={0.3} clearcoat={0.18} />
        </RoundedBox>

        {/* Top status LED bar */}
        <mesh position={[0, tlbBaseY + tlbH + 0.2, 0.53]}>
          <boxGeometry args={[1.5, 0.045, 0.03]} />
          <meshBasicMaterial color={tlbLed} />
        </mesh>

        <Text
          position={[0, tlbBaseY + tlbH + 0.5, 0]}
          fontSize={0.15}
          color="#A1A1AA"
          letterSpacing={0.12}
          anchorX="center"
          anchorY="middle"
        >
          {`TLB CACHE (${view.tlb.length}/${tlbSize})`}
        </Text>

        {(isHit || kind === 'tlb-miss') && (
          <Text
            position={[0, tlbBaseY - 0.5, 0.4]}
            fontSize={0.15}
            color={isHit ? COLORS.ok : COLORS.warn}
            letterSpacing={0.1}
            anchorX="center"
            anchorY="middle"
          >
            {isHit ? 'TLB HIT' : 'TLB MISS'}
          </Text>
        )}

        {Array.from({ length: tlbSize }, (_, slot) => {
          const entry = view.tlb[slot];
          const y = tlbBaseY + (tlbSize - 1 - slot + 0.5) * tlbSlotH;
          const isMatched = entry && hl.tlbPage === entry.page;
          const color = entry ? colorAt(entry.page) : '#1D1D21';
          const h = Math.max(0.22, tlbSlotH - 0.09);

          return (
            <group key={slot} position={[0, y, 0.32]}>
              <RoundedBox args={[1.86, h, 0.52]} radius={0.04} smoothness={3}>
                <meshPhysicalMaterial
                  color={isMatched ? (isHit ? COLORS.ok : '#FAFAFA') : color}
                  metalness={entry ? 0.35 : 0.15}
                  roughness={0.4}
                  transparent={!entry}
                  opacity={entry ? 0.96 : 0.38}
                />
              </RoundedBox>
              <Text
                position={[0, 0, 0.27]}
                fontSize={0.13}
                color={isMatched ? '#0A0A0A' : entry ? '#FAFAFA' : '#52525B'}
                anchorX="center"
                anchorY="middle"
              >
                {entry ? `P${entry.page} → F${entry.frame}` : 'EMPTY'}
              </Text>
            </group>
          );
        })}
      </group>

      {/* 2. CENTER: Page Table Register Bank */}
      <group position={[PT_X, 0, -0.35]}>
        <RoundedBox args={[2.18, ptH + 0.45, 0.95]} radius={0.08} smoothness={5} position={[0, ptBaseY + ptH / 2, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial color="#141417" metalness={0.84} roughness={0.34} />
        </RoundedBox>
        <Text
          position={[0, ptBaseY + ptH + 0.44, 0]}
          fontSize={0.15}
          color="#A1A1AA"
          letterSpacing={0.12}
          anchorX="center"
          anchorY="middle"
        >
          PAGE TABLE
        </Text>

        {view.pageTable.map((frame, p) => {
          const y = ptBaseY + (numPages - 1 - p + 0.5) * ptSlotH;
          const isActive = hl.ptPage === p;
          const valid = frame !== null;
          const color = valid ? colorAt(p) : '#1D1D21';
          const h = Math.max(0.16, ptSlotH - 0.07);

          return (
            <group key={p} position={[0, y, 0.26]}>
              <RoundedBox args={[1.82, h, 0.48]} radius={0.03} smoothness={3}>
                <meshPhysicalMaterial
                  color={isActive ? (kind === 'page-fault' ? COLORS.warn : '#FAFAFA') : color}
                  metalness={valid ? 0.34 : 0.15}
                  roughness={0.44}
                  transparent={!valid && !isActive}
                  opacity={valid || isActive ? 0.95 : 0.38}
                />
              </RoundedBox>
              <Text
                position={[0, 0, 0.25]}
                fontSize={Math.min(0.125, h * 0.52)}
                color={isActive ? '#0A0A0A' : valid ? '#FAFAFA' : '#71717A'}
                anchorX="center"
                anchorY="middle"
              >
                {`P${p} · ${valid ? `F${frame}` : 'INV'}`}
              </Text>
            </group>
          );
        })}
      </group>

      {/* 3. RIGHT: Physical RAM Frame Rack */}
      <group position={[RAM_X, 0, 0]}>
        <RoundedBox args={[2.75, 0.24, 1.95]} radius={0.08} smoothness={5} position={[0, TOWER_BASE_Y - 0.14, 0]} receiveShadow castShadow>
          <meshPhysicalMaterial color="#161619" metalness={0.86} roughness={0.3} />
        </RoundedBox>

        <Text
          position={[0, TOWER_BASE_Y + TOWER_H + 0.34, 0]}
          fontSize={0.155}
          color="#A1A1AA"
          letterSpacing={0.12}
          anchorX="center"
          anchorY="middle"
        >
          {`PHYSICAL RAM (${numFrames}F)`}
        </Text>

        {Array.from({ length: numFrames }, (_, f) => (
          <FrameBlade
            key={f}
            frameIdx={f}
            y={TOWER_BASE_Y + (f + 0.5) * frameSlotH}
            slotH={frameSlotH}
            page={frameToPage.get(f)}
            isFree={freeSet.has(f)}
            isOs={f === 0 && !frameToPage.has(f) && !freeSet.has(f)}
            isTarget={hl.frame === f}
            pageSize={pageSize}
            physicalAddr={translation?.physical}
            showPhysical={kind === 'physical'}
          />
        ))}
      </group>

      {/* Clean Orthogonal Hardware Bus Traces */}
      {isHit && targetFrameY !== null && (
        <Line
          points={[
            [TLB_X + 1.15, tlbBaseY + tlbH * 0.55, 0.35],
            [0.2, tlbBaseY + tlbH * 0.55, 0.9],
            [0.2, targetFrameY, 0.9],
            [RAM_X - 1.15, targetFrameY, 0],
          ]}
          color={COLORS.ok}
          lineWidth={2.2}
        />
      )}

      {isMiss && (
        <Line
          points={[
            [TLB_X + 1.15, tlbBaseY + tlbH * 0.45, 0.35],
            [PT_X - 1.12, targetPtY ?? 0.4, -0.35],
          ]}
          color={COLORS.warn}
          lineWidth={2}
        />
      )}

      {!isHit && targetPtY !== null && targetFrameY !== null && (
        <Line
          points={[
            [PT_X + 1.12, targetPtY, -0.35],
            [1.45, targetPtY, 0],
            [1.45, targetFrameY, 0],
            [RAM_X - 1.15, targetFrameY, 0],
          ]}
          color={kind === 'page-fault' ? COLORS.warn : '#FAFAFA'}
          lineWidth={2}
        />
      )}
    </group>
  );
}
