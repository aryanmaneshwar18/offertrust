"use client";

import * as React from "react";
import { useMemo, useRef, useSyncExternalStore } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

type NodeCategory = "emerald" | "cyan" | "amber" | "coral";

interface SphereNode {
  id: number;
  position: [number, number, number];
  color: string;
  category: NodeCategory;
  radius: number;
}

const NODE_COLORS: Record<NodeCategory, string> = {
  emerald: "#32D583",
  cyan: "#18D5E5",
  amber: "#F5B942",
  coral: "#F36B72",
};

// 40 nodes: 20 emerald (50%), 10 cyan (25%), 6 amber (15%), 4 coral (10%)
const CATEGORY_DISTRIBUTION: NodeCategory[] = [
  ...Array<NodeCategory>(20).fill("emerald"),
  ...Array<NodeCategory>(10).fill("cyan"),
  ...Array<NodeCategory>(6).fill("amber"),
  ...Array<NodeCategory>(4).fill("coral"),
];

function seededFraction(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function buildSphereData() {
  const count = CATEGORY_DISTRIBUTION.length;
  const sphereRadius = 2.05;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  // Deterministic permutation of categories so colors distribute across the sphere
  const categories = [...CATEGORY_DISTRIBUTION];
  for (let i = categories.length - 1; i > 0; i--) {
    const j = Math.floor(seededFraction(i + 17) * (i + 1));
    const tmp = categories[i];
    categories[i] = categories[j];
    categories[j] = tmp;
  }

  const nodes: SphereNode[] = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;

    const jitter = 0.94 + seededFraction(i * 3 + 5) * 0.14;
    const x = Math.cos(theta) * r * sphereRadius * jitter;
    const yPos = y * sphereRadius * jitter;
    const z = Math.sin(theta) * r * sphereRadius * jitter;

    const category = categories[i];
    const nodeRadius =
      category === "emerald"
        ? 0.068
        : category === "cyan"
          ? 0.062
          : category === "amber"
            ? 0.056
            : 0.064;

    nodes.push({
      id: i,
      position: [x, yPos, z],
      color: NODE_COLORS[category],
      category,
      radius: nodeRadius,
    });
  }

  // Connect nearby nodes
  const linePositions: number[] = [];
  const lineColors: number[] = [];
  const maxDist = 1.48;
  const cA = new THREE.Color();
  const cB = new THREE.Color();

  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i].position;
      const b = nodes[j].position;
      const dx = a[0] - b[0];
      const dy = a[1] - b[1];
      const dz = a[2] - b[2];
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

      if (dist <= maxDist) {
        linePositions.push(a[0], a[1], a[2], b[0], b[1], b[2]);
        cA.set(nodes[i].color);
        cB.set(nodes[j].color);
        lineColors.push(cA.r, cA.g, cA.b, cB.r, cB.g, cB.b);
      }
    }
  }

  // Ambient floating particles
  const particleCount = 90;
  const particlePositions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    const phi = seededFraction(i * 7 + 1) * Math.PI * 2;
    const cosTheta = seededFraction(i * 11 + 3) * 2 - 1;
    const sinTheta = Math.sqrt(Math.max(0, 1 - cosTheta * cosTheta));
    const dist = 2.6 + seededFraction(i * 19 + 9) * 1.45;

    particlePositions[i * 3] = dist * sinTheta * Math.cos(phi);
    particlePositions[i * 3 + 1] = dist * cosTheta;
    particlePositions[i * 3 + 2] = dist * sinTheta * Math.sin(phi);
  }

  return {
    nodes,
    linePositions: new Float32Array(linePositions),
    lineColors: new Float32Array(lineColors),
    particlePositions,
  };
}

function TrustNetworkMesh() {
  const groupRef = useRef<THREE.Group>(null);
  const particlesRef = useRef<THREE.Points>(null);

  const { nodes, linePositions, lineColors, particlePositions } = useMemo(
    () => buildSphereData(),
    []
  );

  const lineGeometry = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(linePositions, 3));
    geom.setAttribute("color", new THREE.BufferAttribute(lineColors, 3));
    return geom;
  }, [linePositions, lineColors]);

  const particleGeometry = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
    return geom;
  }, [particlePositions]);

  useFrame((state, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.12;
      const targetX = state.pointer.y * 0.18;
      const targetZ = -state.pointer.x * 0.14;
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        targetX,
        0.04
      );
      groupRef.current.rotation.z = THREE.MathUtils.lerp(
        groupRef.current.rotation.z,
        targetZ,
        0.04
      );
    }

    if (particlesRef.current) {
      particlesRef.current.rotation.y -= delta * 0.04;
      particlesRef.current.rotation.x += delta * 0.015;
    }
  });

  return (
    <>
      <ambientLight intensity={0.75} />
      <pointLight position={[5, 5, 5]} intensity={1.4} color="#18D5E5" />
      <pointLight position={[-5, -4, -3]} intensity={0.9} color="#32D583" />

      <Float speed={1.4} rotationIntensity={0.18} floatIntensity={0.35}>
        <group ref={groupRef}>
          {/* Subtle inner geodesic core */}
          <mesh>
            <icosahedronGeometry args={[1.42, 2]} />
            <meshBasicMaterial
              color="#18D5E5"
              wireframe
              transparent
              opacity={0.07}
            />
          </mesh>

          {/* Outer orbital ring */}
          <mesh rotation={[Math.PI / 2.6, 0.25, 0]}>
            <torusGeometry args={[2.38, 0.008, 12, 96]} />
            <meshBasicMaterial color="#18D5E5" transparent opacity={0.18} />
          </mesh>

          {/* Connecting edges */}
          <lineSegments geometry={lineGeometry}>
            <lineBasicMaterial
              vertexColors
              transparent
              opacity={0.34}
              depthWrite={false}
            />
          </lineSegments>

          {/* Trust nodes */}
          {nodes.map((node) => (
            <group key={node.id} position={node.position}>
              <mesh>
                <sphereGeometry args={[node.radius, 16, 16]} />
                <meshStandardMaterial
                  color={node.color}
                  emissive={node.color}
                  emissiveIntensity={0.85}
                  roughness={0.25}
                  metalness={0.15}
                />
              </mesh>
              <mesh>
                <sphereGeometry args={[node.radius * 1.75, 12, 12]} />
                <meshBasicMaterial
                  color={node.color}
                  transparent
                  opacity={0.14}
                  depthWrite={false}
                />
              </mesh>
            </group>
          ))}
        </group>
      </Float>

      {/* Floating ambient particles */}
      <points ref={particlesRef} geometry={particleGeometry}>
        <pointsMaterial
          color="#EAF0F8"
          size={0.028}
          transparent
          opacity={0.45}
          sizeAttenuation
          depthWrite={false}
        />
      </points>

      <OrbitControls
        enableZoom={false}
        enablePan={false}
        enableDamping
        dampingFactor={0.06}
        rotateSpeed={0.55}
      />
    </>
  );
}

function StaticTrustNetworkFallback() {
  const staticNodes = [
    { cx: 200, cy: 195, r: 9, color: "#18D5E5" },
    { cx: 145, cy: 112, r: 7, color: "#32D583" },
    { cx: 262, cy: 118, r: 7, color: "#32D583" },
    { cx: 298, cy: 198, r: 6.5, color: "#32D583" },
    { cx: 248, cy: 278, r: 7, color: "#18D5E5" },
    { cx: 148, cy: 274, r: 6.5, color: "#32D583" },
    { cx: 102, cy: 195, r: 6.5, color: "#F5B942" },
    { cx: 198, cy: 76, r: 6, color: "#32D583" },
    { cx: 316, cy: 142, r: 5.5, color: "#18D5E5" },
    { cx: 292, cy: 256, r: 5.5, color: "#F36B72" },
    { cx: 198, cy: 318, r: 6, color: "#32D583" },
    { cx: 104, cy: 252, r: 5.5, color: "#32D583" },
    { cx: 92, cy: 136, r: 5.5, color: "#18D5E5" },
    { cx: 236, cy: 168, r: 5.5, color: "#32D583" },
    { cx: 165, cy: 224, r: 5.5, color: "#F5B942" },
  ];

  const edges: [number, number][] = [
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 13], [0, 14],
    [1, 7], [1, 12], [1, 2], [2, 7], [2, 8], [2, 13],
    [3, 8], [3, 9], [3, 13], [4, 9], [4, 10], [4, 14],
    [5, 10], [5, 11], [5, 14], [6, 11], [6, 12], [6, 14],
  ];

  return (
    <div className="relative flex h-full w-full items-center justify-center">
      <svg
        viewBox="0 0 400 400"
        className="h-full w-full max-h-[420px] max-w-[420px]"
        role="img"
        aria-label="Trust network sphere visualization showing verified companies, active verifications, pending reviews, and flagged signals"
      >
        <defs>
          <radialGradient id="sphereGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#18D5E5" stopOpacity="0.18" />
            <stop offset="65%" stopColor="#101B2D" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#080D18" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="200" cy="198" r="158" fill="url(#sphereGlow)" />
        <circle
          cx="200"
          cy="198"
          r="134"
          fill="none"
          stroke="#18D5E5"
          strokeOpacity="0.18"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <ellipse
          cx="200"
          cy="198"
          rx="148"
          ry="56"
          transform="rotate(-18 200 198)"
          fill="none"
          stroke="#18D5E5"
          strokeOpacity="0.16"
          strokeWidth="1"
        />
        {edges.map(([aIdx, bIdx], idx) => {
          const a = staticNodes[aIdx];
          const b = staticNodes[bIdx];
          return (
            <line
              key={idx}
              x1={a.cx}
              y1={a.cy}
              x2={b.cx}
              y2={b.cy}
              stroke="#18D5E5"
              strokeOpacity="0.28"
              strokeWidth="1.2"
            />
          );
        })}
        {staticNodes.map((n, idx) => (
          <g key={idx}>
            <circle cx={n.cx} cy={n.cy} r={n.r * 2} fill={n.color} fillOpacity="0.16" />
            <circle cx={n.cx} cy={n.cy} r={n.r} fill={n.color} />
          </g>
        ))}
      </svg>
    </div>
  );
}

function subscribeToReducedMotion(callback: () => void) {
  const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

function subscribeNoop() {
  return () => {};
}

function checkWebGLSupport(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

function getWebGLServerSnapshot(): boolean {
  return false;
}

export function TrustSphere() {
  const prefersReducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

  const webglAvailable = useSyncExternalStore(
    subscribeNoop,
    checkWebGLSupport,
    getWebGLServerSnapshot
  );

  const shouldRender3D = webglAvailable && !prefersReducedMotion;

  return (
    <div className="relative h-[380px] w-full sm:h-[440px] lg:h-[500px]">
      {/* Ambient radial backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-6 rounded-full bg-[radial-gradient(circle,rgba(24,213,229,0.16)_0%,rgba(50,213,131,0.06)_45%,transparent_72%)] blur-2xl"
      />

      {shouldRender3D ? (
        <Canvas
          camera={{ position: [0, 0, 5.4], fov: 44 }}
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
          className="h-full w-full cursor-grab active:cursor-grabbing"
          aria-label="Interactive 3D OfferTrust intelligence sphere"
        >
          <TrustNetworkMesh />
        </Canvas>
      ) : (
        <StaticTrustNetworkFallback />
      )}

      {/* Telemetry Legend Pill */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 flex-wrap items-center justify-center gap-x-4 gap-y-1.5 rounded-full border border-[#19283C] bg-[#080D18]/85 px-4 py-1.5 backdrop-blur-md">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#EAF0F8]/80">
          <span className="h-2 w-2 rounded-full bg-[#32D583]" />
          Verified
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#EAF0F8]/80">
          <span className="h-2 w-2 rounded-full bg-[#18D5E5]" />
          Analyzing
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#EAF0F8]/80">
          <span className="h-2 w-2 rounded-full bg-[#F5B942]" />
          Review
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#EAF0F8]/80">
          <span className="h-2 w-2 rounded-full bg-[#F36B72]" />
          Flagged
        </span>
      </div>
    </div>
  );
}

export default TrustSphere;
