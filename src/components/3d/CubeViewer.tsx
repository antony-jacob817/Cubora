import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, ContactShadows } from '@react-three/drei';
import { AnimatedCube } from './AnimatedCube';
import { useTheme } from '@/context/ThemeContext';
import { useSolver } from '@/context/SolverContext';
import type { PlaybackAction } from '@/hooks/useSolvePlayback';
import * as THREE from 'three';

interface CubeViewerProps {
  className?: string;
  action?: PlaybackAction | null;
  speed: number;
  currentTimelineIndex?: number;
  cameraPosition?: [number, number, number];
  cameraFov?: number;
  initialScramble?: string[];
}

function AmbientParticles({ isDarkMode }: { isDarkMode: boolean }) {
  const count = 40;
  const pointsRef = useRef<THREE.Points>(null);
  const [positions, speeds] = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const spd = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 6;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 6;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 6;
      spd[i] = 0.15 + Math.random() * 0.25;
    }
    return [pos, spd];
  }, []);

  useFrame((state) => {
    if (!pointsRef.current) return;
    const time = state.clock.getElapsedTime();
    const posAttr = pointsRef.current.geometry.attributes.position;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      arr[idx + 1] += Math.sin(time * speeds[i]) * 0.0015;
      arr[idx] += Math.cos(time * speeds[i] * 0.5) * 0.0008;
      arr[idx + 2] += Math.sin(time * speeds[i] * 0.7) * 0.0008;
    }
    posAttr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
      <pointsMaterial
        size={0.045}
        color={isDarkMode ? "#F5F7FA" : "#64748B"}
        transparent
        opacity={isDarkMode ? 0.35 : 0.25}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}

// Reusable scratch vectors to avoid per-frame/per-resize GC allocations
const _baseVec = new THREE.Vector3();
const _dirVec = new THREE.Vector3();

/** Smoothly keeps the cube centered & properly framed across portrait/landscape rotations */
function CameraFramingSync({ basePosition, baseFov }: { basePosition: [number, number, number]; baseFov: number }) {
  const { camera, size } = useThree();
  const prevAspectRef = useRef<number | null>(null);

  useEffect(() => {
    if (size.width <= 0 || size.height <= 0) return;
    const aspect = size.width / size.height;
    _baseVec.set(basePosition[0], basePosition[1], basePosition[2]);

    // Pull camera back slightly on narrow portrait or very short landscape panes
    const scale = aspect < 0.85 ? 1.18 : aspect > 2.0 ? 1.12 : 1.0;
    const currentDist = camera.position.length();
    const desiredDist = _baseVec.length() * scale;

    if (prevAspectRef.current === null || Math.abs(aspect - prevAspectRef.current) > 0.15 || Math.abs(currentDist - desiredDist) > 1.2) {
      if (prevAspectRef.current === null) {
        _dirVec.copy(_baseVec).normalize();
      } else {
        _dirVec.copy(camera.position).normalize();
      }
      if (_dirVec.lengthSq() === 0) _dirVec.copy(_baseVec).normalize();
      camera.position.copy(_dirVec.multiplyScalar(desiredDist));
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = aspect < 0.85 ? Math.max(baseFov, 33) : baseFov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(0, 0, 0);
      prevAspectRef.current = aspect;
    }
  }, [camera, size.width, size.height, basePosition, baseFov]);

  return null;
}

export function CubeViewer({ className, action, speed, currentTimelineIndex, cameraPosition, cameraFov, initialScramble }: CubeViewerProps) {
  const { accent, isDarkMode } = useTheme();
  const { solution } = useSolver();
  const [controlsEnabled, setControlsEnabled] = useState(true);
  const [isVisible, setIsVisible] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  // Pause continuous WebGL ticks whenever canvas scrolls outside viewport
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some(entry => entry.isIntersecting);
        setIsVisible(visible);
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const rimColor = useMemo(() => {
    switch (accent) {
      case 'blue': return '#5B7CFA';
      case 'purple': return '#A78BFA';
      case 'matte-black': return '#9CA3AF';
      default: return '#FFFFFF';
    }
  }, [accent]);

  const solverScramble = useMemo(() => {
    if (!solution?.steps) return [];
    const allMoves = solution.steps.flatMap(s => s.moves.split(' ')).filter(Boolean);
    const invert = (m: string) => m.includes("'") ? m.replace("'", "") : m.includes("2") ? m : m + "'";
    return allMoves.reverse().map(invert);
  }, [solution]);

  const activeScramble = initialScramble !== undefined ? initialScramble : solverScramble;
  const basePos = cameraPosition || [5.6, 4.4, 7.2];
  const baseFov = cameraFov || 30;

  return (
    <div ref={containerRef} className={`w-full h-full relative cursor-grab active:cursor-grabbing touch-none ${className || ''}`}>
      <Canvas
        camera={{ position: basePos, fov: baseFov }}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: true, stencil: false }}
        dpr={[1, 1.5]}
        shadows={false}
        frameloop={isVisible ? 'always' : 'demand'}
      >
        <CameraFramingSync basePosition={basePos} baseFov={baseFov} />

        {/* Balanced lightweight lighting (real-time shadow maps disabled for locked 60 FPS) */}
        <directionalLight position={[10, 15, 10]} intensity={isDarkMode ? 3.2 : 2.8} color="#FFF6E9" />
        <directionalLight position={[-12, 8, -12]} intensity={isDarkMode ? 2.5 : 2.0} color={rimColor} />
        <ambientLight intensity={isDarkMode ? 1.0 : 1.05} color={isDarkMode ? "#94A3B8" : "#CBD5E1"} />

        {/* Hemisphere Light adapts ground reflection for dark vs light stage */}
        <hemisphereLight color="#ffffff" groundColor={isDarkMode ? "#0B0F19" : "#94A3B8"} intensity={isDarkMode ? 0.6 : 0.65} />

        <AmbientParticles isDarkMode={isDarkMode} />
        <Suspense fallback={null}>
          <AnimatedCube
            action={action}
            speed={speed}
            currentTimelineIndex={currentTimelineIndex}
            setControlsEnabled={setControlsEnabled}
            isLocked={true}
            initialScramble={activeScramble}
          />
        </Suspense>

        {/* Soft baked contact shadow on stage floor (frames=1 computes once) */}
        <ContactShadows
          position={[0, -1.8, 0]}
          opacity={isDarkMode ? 0.65 : 0.45}
          scale={8}
          blur={2.0}
          far={3}
          color={isDarkMode ? "#0B0F19" : "#334155"}
          frames={1}
          resolution={128}
        />

        <OrbitControls
          makeDefault
          enableZoom={false}
          enablePan={false}
          enableRotate={true}
          dampingFactor={0.08}
          autoRotate={isVisible && !action && controlsEnabled}
          autoRotateSpeed={0.4}
          enabled={controlsEnabled}
          target={[0, 0, 0]}
        />
      </Canvas>
    </div>
  );
}
