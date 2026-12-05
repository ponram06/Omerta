"use client";
// The Omertà stage in WebGL (three.js via react-three-fiber). Event-driven:
//   glass monoliths + liquid mercury = the pact members' bonds (level = bond still held)
//   Klein-blue core + rings           = the pact (locks when all sign, breaks on conviction)
//   chartreuse rails + pulses          = the two relayers carrying the reveal
//   floating vial + chrome sphere      = the private payout to a fresh address
import { Canvas, useFrame } from "@react-three/fiber";
import { type ReactNode, type RefObject } from "react";
import {
  ContactShadows,
  Environment,
  Float,
  Grid,
  Lightformer,
  MeshDistortMaterial,
  MeshTransmissionMaterial,
  OrbitControls,
  RoundedBox,
} from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Monolith, Story } from "../lib";

const KLEIN = "#0b3dff";
const ACID = "#c8ff00";
const FLOOR = "#edf0f3";

// Spread so that, from the default camera, each monolith has its own column on screen:
// front-left, back-centre, right.
const SLOTS: [number, number, number][] = [
  [-1.12, 0, 1.22],
  [-1.06, 0, -1.26],
  [1.47, 0, -0.75],
];
const CORE_Y = 1.25;
const MONO = { w: 1.02, h: 2.7, d: 1.02 };

function useRainbow() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 64;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 512, 0);
    const stops = ["#ff4fd8", "#7a5cff", "#3fd0ff", "#7dffb0", "#e8ff4f", "#ffb347", "#ff4fd8"];
    stops.forEach((s, i) => grad.addColorStop(i / (stops.length - 1), s));
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 64);
    // fade the edges so the streak reads as light, not paint
    const fade = g.createLinearGradient(0, 0, 0, 64);
    fade.addColorStop(0, "rgba(255,255,255,1)");
    fade.addColorStop(0.5, "rgba(255,255,255,0)");
    fade.addColorStop(1, "rgba(255,255,255,1)");
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = fade;
    g.fillRect(0, 0, 512, 64);
    const fadeX = g.createLinearGradient(0, 0, 512, 0);
    fadeX.addColorStop(0, "rgba(255,255,255,1)");
    fadeX.addColorStop(0.2, "rgba(255,255,255,0)");
    fadeX.addColorStop(0.8, "rgba(255,255,255,0)");
    fadeX.addColorStop(1, "rgba(255,255,255,1)");
    g.fillStyle = fadeX;
    g.fillRect(0, 0, 512, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
}

function Caustics() {
  const tex = useRainbow();
  const streaks: { p: [number, number, number]; r: number; s: [number, number]; o: number }[] = [
    { p: [-0.4, 0.004, 2.1], r: 0.5, s: [5.2, 0.9], o: 0.55 },
    { p: [1.9, 0.004, 2.2], r: -0.35, s: [4.2, 0.7], o: 0.45 },
    { p: [-2.6, 0.004, 1.5], r: 0.95, s: [3.6, 0.6], o: 0.4 },
    { p: [2.9, 0.004, -0.6], r: -1.2, s: [3.2, 0.55], o: 0.35 },
  ];
  return (
    <group>
      {streaks.map((s, i) => (
        <mesh key={i} position={s.p} rotation={[-Math.PI / 2, 0, s.r]}>
          <planeGeometry args={s.s} />
          <meshBasicMaterial map={tex} transparent opacity={s.o} depthWrite={false} blending={THREE.NormalBlending} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Liquid mercury blob inside a monolith; its height follows the bond. */
function Mercury({ fill }: { fill: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const target = Math.max(0.06, fill);
  useFrame((_, dt) => {
    const m = ref.current;
    if (!m) return;
    const s = THREE.MathUtils.damp(m.scale.y, target, 3, dt);
    m.scale.set(1, s, 1);
    m.position.y = 0.16 + (s * 1.9) / 2;
  });
  return (
    <mesh ref={ref} position={[0, 1, 0]} scale={[1, target, 1]}>
      <capsuleGeometry args={[0.3, 1.35, 12, 32]} />
      <MeshDistortMaterial color="#f1f4f7" metalness={1} roughness={0.1} distort={0.3} speed={1.4} envMapIntensity={2.4} />
    </mesh>
  );
}

const EDGE_GEO = new THREE.EdgesGeometry(new THREE.BoxGeometry(MONO.w - 0.01, MONO.h - 0.01, MONO.d - 0.01));

function Monolith3D({ m, pos, quality }: { m?: Monolith; pos: [number, number, number]; quality: number }) {
  const fill = m ? Math.min(1, m.bond / Math.max(m.peak, 300)) : 1;
  const tint = m?.convicted ? "#ffe9ec" : m?.enforcedAgainst ? "#fff4e2" : "#ffffff";
  const atten = m?.convicted ? "#ff8a9a" : m?.enforcedAgainst ? "#ffc56b" : "#c9dcff";
  return (
    <group position={pos}>
      <RoundedBox args={[MONO.w, MONO.h, MONO.d]} radius={0.05} smoothness={4} position={[0, MONO.h / 2, 0]}>
        <MeshTransmissionMaterial
          backside
          backsideThickness={0.4}
          samples={quality > 1 ? 8 : 4}
          resolution={quality > 1 ? 768 : 384}
          transmission={1}
          roughness={0.03}
          thickness={0.9}
          ior={1.48}
          chromaticAberration={0.9}
          anisotropicBlur={0.2}
          distortion={0.08}
          distortionScale={0.4}
          temporalDistortion={0.02}
          clearcoat={1}
          attenuationDistance={m?.convicted || m?.enforcedAgainst ? 5 : 3}
          attenuationColor={atten}
          color={tint}
          background={new THREE.Color("#dde3e9")}
        />
      </RoundedBox>
      <lineSegments position={[0, MONO.h / 2, 0]} geometry={EDGE_GEO}>
        <lineBasicMaterial color={m?.convicted ? "#d9798a" : "#7187a0"} transparent opacity={0.85} />
      </lineSegments>
      <group>
        <Mercury fill={fill} />
      </group>
    </group>
  );
}

function Core({ state }: { state: "idle" | "locked" | "broken" }) {
  const g = useRef<THREE.Group>(null);
  const r1 = useRef<THREE.Mesh>(null);
  const r2 = useRef<THREE.Mesh>(null);
  const pieces = useRef<THREE.Group>(null);
  useFrame(({ clock }, dt) => {
    const t = clock.getElapsedTime();
    if (r1.current) r1.current.rotation.z = t * 0.6;
    if (r2.current) r2.current.rotation.z = -t * 0.45;
    if (g.current) g.current.position.y = CORE_Y + Math.sin(t * 1.3) * 0.03;
    if (pieces.current) {
      const spread = state === "broken" ? 1 : 0;
      pieces.current.children.forEach((c, i) => {
        const dir = [
          [1, 1, 1],
          [-1, 1, -1],
          [1, -1, -1],
          [-1, -1, 1],
        ][i]!;
        c.position.x = THREE.MathUtils.damp(c.position.x, dir[0]! * (0.17 + spread * 0.16), 2, dt);
        c.position.y = THREE.MathUtils.damp(c.position.y, dir[1]! * (0.17 + spread * 0.12), 2, dt);
        c.position.z = THREE.MathUtils.damp(c.position.z, dir[2]! * (0.17 + spread * 0.16), 2, dt);
        c.rotation.x = THREE.MathUtils.damp(c.rotation.x, spread * (i + 1) * 0.4, 2, dt);
      });
    }
  });
  const glow = state === "locked" ? 2.6 : state === "broken" ? 0.25 : 0.5;
  const ringColor = state === "broken" ? "#ff5a6a" : "#4f7dff";
  return (
    <group ref={g} position={[0, CORE_Y, 0]}>
      {state !== "broken" ? (
        <RoundedBox args={[0.68, 0.68, 0.68]} radius={0.08} smoothness={4}>
          <meshPhysicalMaterial color={KLEIN} emissive="#1c49ff" emissiveIntensity={glow} roughness={0.12} metalness={0.1} clearcoat={1} clearcoatRoughness={0.05} toneMapped={state !== "locked"} />
        </RoundedBox>
      ) : (
        <group ref={pieces}>
          {[0, 1, 2, 3].map((i) => (
            <RoundedBox key={i} args={[0.3, 0.3, 0.3]} radius={0.04}>
              <meshPhysicalMaterial color="#2a3f86" emissive="#0b2bb0" emissiveIntensity={0.25} roughness={0.3} clearcoat={1} />
            </RoundedBox>
          ))}
        </group>
      )}
      <mesh ref={r1} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.24, 0]}>
        <torusGeometry args={[0.6, 0.03, 16, 96]} />
        <meshStandardMaterial color={ringColor} emissive={ringColor} emissiveIntensity={state === "locked" ? 4 : 0.6} toneMapped={false} transparent opacity={state === "idle" ? 0.25 : 1} />
      </mesh>
      <mesh ref={r2} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.24, 0]}>
        <torusGeometry args={[0.6, 0.03, 16, 96]} />
        <meshStandardMaterial color={ringColor} emissive={ringColor} emissiveIntensity={state === "locked" ? 4 : 0.6} toneMapped={false} transparent opacity={state === "idle" ? 0.25 : 1} />
      </mesh>
      {state === "locked" && <pointLight color="#2f5bff" intensity={6} distance={3.5} />}
    </group>
  );
}

/** Dark machined clamp from a monolith to the core. */
function Clamp({ from, active }: { from: [number, number, number]; active: boolean }) {
  const v = new THREE.Vector3(from[0], 0, from[2]);
  const len = v.length();
  const dir = v.clone().normalize();
  const start = 0.36;
  const end = len - MONO.w / 2;
  const mid = dir.clone().multiplyScalar((start + end) / 2);
  const ang = Math.atan2(dir.x, dir.z);
  const metal = <meshStandardMaterial color="#1a1e23" metalness={0.85} roughness={0.28} envMapIntensity={1.2} />;
  return (
    <group position={[mid.x, CORE_Y, mid.z]} rotation={[0, ang, 0]}>
      <RoundedBox args={[0.26, 0.26, end - start]} radius={0.04}>
        {metal}
      </RoundedBox>
      <mesh position={[0, 0, (end - start) / 2 - 0.08]}>
        <boxGeometry args={[0.34, 0.34, 0.12]} />
        {metal}
      </mesh>
      <mesh position={[0, 0.14, 0.02]} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[0.045, 0.045, 0.04, 20]} />
        <meshStandardMaterial color="#8a939c" metalness={1} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0, -(end - start) / 2 + 0.02]}>
        <boxGeometry args={[0.2, 0.2, 0.04]} />
        <meshStandardMaterial color={active ? "#3d6bff" : "#30363d"} emissive={active ? "#2e5cff" : "#000"} emissiveIntensity={active ? 3 : 0} toneMapped={!active} />
      </mesh>
    </group>
  );
}

function Rails({ state }: { state: "idle" | "armed" | "settled" }) {
  const pulses = useRef<THREE.Group>(null);
  const L = 14;
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    pulses.current?.children.forEach((c, i) => {
      const speed = state === "armed" ? 4.5 : 2.2;
      c.position.z = L - ((t * speed + i * 2.4) % L);
      c.visible = state !== "idle";
    });
  });
  const glow = state === "idle" ? 1.4 : 3.2;
  return (
    <group position={[0, 0, 1.0]} rotation={[0, 0.06, 0]}>
      {[-0.17, 0.17].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.035, L / 2 + 0.3]}>
            <boxGeometry args={[0.2, 0.07, L]} />
            <meshStandardMaterial color="#20262c" metalness={0.8} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.08, L / 2 + 0.3]}>
            <boxGeometry args={[0.085, 0.03, L]} />
            <meshStandardMaterial color={ACID} emissive="#b8ff1a" emissiveIntensity={glow} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <group ref={pulses}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} position={[i % 2 ? 0.17 : -0.17, 0.1, 0]}>
            <capsuleGeometry args={[0.05, 0.5, 6, 12]} />
            <meshBasicMaterial color="#f4ffc2" toneMapped={false} />
          </mesh>
        ))}
      </group>
      {/* relay hub */}
      <RoundedBox args={[0.95, 0.24, 0.8]} radius={0.08} position={[0, 0.13, 0]}>
        <meshStandardMaterial color="#1b2026" metalness={0.75} roughness={0.3} envMapIntensity={1.3} />
      </RoundedBox>
      <mesh position={[0, 0.26, 0]}>
        <boxGeometry args={[0.6, 0.02, 0.48]} />
        <meshStandardMaterial color="#2a3036" emissive={state === "idle" ? "#000" : "#2e5cff"} emissiveIntensity={state === "idle" ? 0 : 1.6} toneMapped={state === "idle"} />
      </mesh>
    </group>
  );
}

function Vial({ payout }: { payout: Story["payout"] }) {
  return (
    <Float speed={1.4} rotationIntensity={0.25} floatIntensity={0.6}>
      <group position={[2.0, 3.55, -1.7]} rotation={[0.35, 0.2, -0.62]}>
        <mesh>
          <capsuleGeometry args={[0.36, 0.95, 16, 48]} />
          <MeshTransmissionMaterial
            backside
            samples={4}
            resolution={256}
            transmission={1}
            roughness={0.02}
            thickness={0.25}
            ior={1.4}
            chromaticAberration={0.6}
            clearcoat={1}
            color="#ffffff"
            background={new THREE.Color(FLOOR)}
          />
        </mesh>
        {payout && (
          <mesh position={[0, -0.3, 0]}>
            <sphereGeometry args={[0.25, 64, 64]} />
            <meshStandardMaterial color="#e6eaee" metalness={1} roughness={0.04} envMapIntensity={2} />
          </mesh>
        )}
        {payout?.paid && (
          <mesh position={[0, -0.62, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.3, 0.025, 12, 64]} />
            <meshStandardMaterial color={ACID} emissive={ACID} emissiveIntensity={3} toneMapped={false} />
          </mesh>
        )}
      </group>
    </Float>
  );
}

/** Projects 3D anchor points to screen pixels every frame and moves overlay DOM nodes there. */
type Anchor = { id: string; pos: [number, number, number] };
function Projector({ anchors, nodes }: { anchors: Anchor[]; nodes: RefObject<Map<string, HTMLElement>> }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    for (const a of anchors) {
      const el = nodes.current?.get(a.id);
      if (!el) continue;
      v.set(a.pos[0], a.pos[1], a.pos[2]).project(camera);
      const x = ((v.x + 1) / 2) * size.width;
      const y = ((1 - v.y) / 2) * size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      el.style.visibility = v.z < 1 ? "visible" : "hidden";
    }
  });
  return null;
}

function Overlay({ items, nodes }: { items: { id: string; node: ReactNode }[]; nodes: RefObject<Map<string, HTMLElement>> }) {
  return (
    <div className="scene-overlay" aria-hidden>
      {items.map((it) => (
        <div
          key={it.id}
          className="anchor"
          ref={(el) => {
            if (el) nodes.current?.set(it.id, el);
            else nodes.current?.delete(it.id);
          }}
        >
          {it.node}
        </div>
      ))}
    </div>
  );
}

function Ready({ onReady }: { onReady?: () => void }) {
  const n = useRef(0);
  useFrame(() => {
    n.current++;
    if (n.current === 3) onReady?.();
  });
  return null;
}

export type SceneProps = { story: Story; labels?: boolean; tags?: boolean; interactive?: boolean; onReady?: () => void; quality?: number };

export default function Scene3D({ story, labels = true, tags = true, interactive = true, onReady, quality = 2 }: SceneProps) {
  const coreState = story.pactConvicted ? "broken" : story.pactFormed ? "locked" : "idle";
  const railState = story.pactConvicted ? "settled" : story.committed ? "armed" : "idle";
  const [dpr, setDpr] = useState<[number, number]>([1, 1.75]);
  // stop rendering while the stage is scrolled off-screen or the tab is hidden
  const wrap = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([x]) => setOnScreen(!!x?.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const nodes = useRef<Map<string, HTMLElement>>(new Map());
  const anchors: Anchor[] = [];
  const items: { id: string; node: ReactNode }[] = [];
  if (tags)
    story.monoliths.forEach((m, i) => {
      anchors.push({ id: `tag${i}`, pos: [SLOTS[i]![0], MONO.h + 0.28, SLOTS[i]![2]] });
      items.push({
        id: `tag${i}`,
        node: (
          <div className="stag">
            <b>{m.name}</b>
            <span className="mono">
              {m.bond.toFixed(0)} OMT{m.slashed ? ` · −${m.slashed.toFixed(0)}` : ""}
            </span>
            <em className={m.convicted ? "red" : m.enforcedAgainst ? "amber" : m.inPact ? "blue" : ""}>{m.convicted ? "CONVICTED" : m.enforcedAgainst ? "PUNISHED" : m.inPact ? "IN PACT" : "ACTIVE"}</em>
          </div>
        ),
      });
    });
  if (labels) {
    const add = (id: string, pos: [number, number, number], side: string, node: ReactNode) => {
      anchors.push({ id, pos });
      items.push({ id, node: <div className={`callout callout-${side}`}>{node}</div> });
    };
    add("bonds", [SLOTS[0]![0] - MONO.w / 2, 1.5, SLOTS[0]![2] + MONO.d / 2], "left", <>SELLER<br />BONDS</>);
    add("core", [0.05, CORE_Y - 0.55, 0.4], "below", <>PACT CORE<small>{coreState === "broken" ? "BROKEN · CONVICTED" : coreState === "locked" ? "LOCKED · 3 SIGNATURES" : "NO PACT"}</small></>);
    add("rails", [0.3, 0.12, 3.4], "right", <>DUAL-RELAYER REVEAL<small>{railState === "settled" ? "2 DELIVERED · 1 SETTLED" : railState === "armed" ? "COMMITTED · AWAITING REVEAL" : "IDLE"}</small></>);
    add("vial", [1.55, 4.15, -1.7], "left", <>PRIVATE<br />PAYOUT<small>{story.payout ? `${story.payout.amount.toFixed(0)} OMT ${story.payout.paid ? "PULLED" : "CREDITED"}` : "EMPTY"}</small></>);
  }
  useEffect(() => {
    if (quality < 2) setDpr([1, 1.25]);
  }, [quality]);

  return (
    <div className="scene-wrap" ref={wrap}>
    <Canvas frameloop={onScreen ? "always" : "never"} dpr={dpr} camera={{ position: [10.2, 8.4, 11.9], fov: 26, near: 0.1, far: 120 }} gl={{ antialias: false, powerPreference: "high-performance" }}>
      <color attach="background" args={[FLOOR]} />
      <fog attach="fog" args={[FLOOR, 22, 40]} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[5, 9, 6]} intensity={1.6} />
      <directionalLight position={[-6, 4, -3]} intensity={0.5} color="#dfe8ff" />
      <Suspense fallback={null}>
        <Environment resolution={256} frames={1}>
          <color attach="background" args={["#7d8792"]} />
          <Lightformer form="rect" intensity={3} position={[0, 6, -8]} scale={[14, 6, 1]} />
          <Lightformer form="rect" intensity={2.2} position={[-8, 3, 2]} rotation-y={Math.PI / 2} scale={[10, 4, 1]} />
          <Lightformer form="rect" intensity={2.2} position={[8, 3, 2]} rotation-y={-Math.PI / 2} scale={[10, 4, 1]} />
          <Lightformer form="ring" intensity={2.5} position={[0, 8, 4]} scale={4} />
          <Lightformer form="rect" intensity={1.2} color="#3355ff" position={[-4, 1, 7]} scale={[4, 1, 1]} />
          <Lightformer form="rect" intensity={1} color={ACID} position={[5, 0.5, 6]} scale={[5, 0.6, 1]} />
        </Environment>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[80, 80]} />
          <meshStandardMaterial color={FLOOR} roughness={0.85} metalness={0} />
        </mesh>
        <Grid position={[0, 0.002, 0]} args={[40, 40]} cellSize={1.2} cellThickness={0.6} cellColor="#c4ccd4" sectionSize={3.6} sectionThickness={1} sectionColor="#aeb8c2" fadeDistance={24} fadeStrength={1.6} infiniteGrid />
        <ContactShadows position={[0, 0.003, 0]} opacity={0.42} scale={14} blur={2.6} far={4} resolution={1024} color="#3a4a5e" />
        <Caustics />

        <Rails state={railState} />
        {SLOTS.map((p, i) => (
          <Clamp key={i} from={p} active={coreState === "locked"} />
        ))}
        <Core state={coreState} />
        {SLOTS.map((p, i) => (
          <Monolith3D key={i} m={story.monoliths[i]} pos={p} quality={quality} />
        ))}
        <Vial payout={story.payout} />

        <Projector anchors={anchors} nodes={nodes} />
      </Suspense>

      <EffectComposer multisampling={quality > 1 ? 4 : 0}>
        <Bloom mipmapBlur intensity={0.85} luminanceThreshold={1} luminanceSmoothing={0.1} />
        <Vignette offset={0.32} darkness={0.22} />
      </EffectComposer>
      <OrbitControls enabled={interactive} enablePan={false} enableZoom={false} target={[0, 1.15, 0]} minPolarAngle={0.65} maxPolarAngle={1.2} minAzimuthAngle={0.15} maxAzimuthAngle={1.35} enableDamping dampingFactor={0.08} rotateSpeed={0.5} />
      <Ready onReady={onReady} />
    </Canvas>
    <Overlay items={items} nodes={nodes} />
    </div>
  );
}
