import { useEffect, useRef, type ComponentRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { ViewKey } from '@/store/uiStore';

type OrbitControlsImpl = ComponentRef<typeof OrbitControls>;

interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: Record<ViewKey, CameraPreset> = {
  cpu: { position: [0.2, 5.4, 10.6], target: [0, -0.1, 0.2] },
  contiguous: { position: [5.2, 3.6, 10.2], target: [0.5, 1.0, 0] },
  segmentation: { position: [3.6, 3.2, 10.6], target: [0.0, 1.0, 0] },
  paging: { position: [0.4, 3.8, 12.2], target: [0, 0.9, 0] },
};

interface CameraRigProps {
  viewKey: ViewKey;
  resetSignal: number;
}

export function CameraRig({ viewKey, resetSignal }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const goalPos = useRef(new THREE.Vector3(...CAMERA_PRESETS[viewKey].position));
  const goalTarget = useRef(new THREE.Vector3(...CAMERA_PRESETS[viewKey].target));
  const animating = useRef(true);

  useEffect(() => {
    const preset = CAMERA_PRESETS[viewKey];
    goalPos.current.set(...preset.position);
    goalTarget.current.set(...preset.target);
    animating.current = true;
  }, [viewKey, resetSignal]);

  useFrame((_, delta) => {
    if (!animating.current || !controlsRef.current) return;
    const t = Math.min(1, delta * 5.2);
    camera.position.lerp(goalPos.current, t);
    controlsRef.current.target.lerp(goalTarget.current, t);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(goalPos.current) < 0.025 &&
      controlsRef.current.target.distanceTo(goalTarget.current) < 0.025
    ) {
      camera.position.copy(goalPos.current);
      controlsRef.current.target.copy(goalTarget.current);
      controlsRef.current.update();
      animating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.075}
      minDistance={4.8}
      maxDistance={22}
      maxPolarAngle={Math.PI * 0.475}
      onStart={() => {
        animating.current = false;
      }}
    />
  );
}
