import { Bounds, ContactShadows, OrbitControls, useGLTF, useProgress } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Group, NeutralToneMapping, PMREMGenerator, Vector3, type Material, type Mesh, type Object3D } from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { slotForHit } from "../config/colors";
import { finishOverlayStyle } from "../config/orderScene";
import { BOOT_RING_URL, HANDBRAKES, KNOBS, styleUrlFor } from "../config/product";
import { useConfigurator } from "../features/configurator/store";
import { useStudio } from "../features/studio/store";
import { Tutorial } from "./Tutorial";
import type { KnobId, StyleId } from "../features/configurator/types";
import { applyConfiguration } from "../three/applyConfiguration";
import { grayOutKnob } from "../three/grayKnob";
import { applyHandbrakePatterns } from "../three/specialPatterns";
import { applyBootPatterns } from "../three/bootPatterns";
import { useOrder } from "../features/order/store";
import { mountHandbrake, raiseHandbrake } from "../three/handbrakeLeather";
import { mountBootRing } from "../three/mountBootRing";
import { mountFinishOverlay } from "../three/mountFinishOverlay";
import { getQuality } from "../three/quality";
import { gearOffset, GEARS, mountSoftBoot, type BootRig } from "../three/softLeather";
import { swapKnob } from "../three/swapKnob";

const quality = getQuality();

const CAMERA = {
  position: [0.28, 0.32, 0.4] as const,
  target: [0, 0.08, 0] as const,
};

const BRAKE_CAMERA = {
  position: [0.28, 0.2, 0.28] as const,
  target: [0, 0.037, 0.047] as const,
};

const VIEWS = [
  { id: "front", label: "Front", position: [0.02, 0.3, 0.48], target: [0, 0.08, 0] },
  { id: "side", label: "Side", position: [0.5, 0.24, 0.06], target: [0, 0.09, 0] },
  { id: "collar", label: "Collar", position: [0.18, 0.2, 0.2], target: [-0.01, 0.13, 0] },
] as const;

const BRAKE_VIEWS = [
  { id: "front", label: "Front", position: [0.02, 0.16, 0.42], target: [0, 0.04, 0.05] },
  { id: "side", label: "Side", position: [0.46, 0.14, 0.05], target: [0, 0.05, 0.04] },
  { id: "grip", label: "Grip", position: [0.22, 0.18, 0.26], target: [0, 0.07, 0.12] },
] as const;

type CameraGoal = { position: Vector3; target: Vector3 };

type SceneRig = BootRig & { knobSources: Record<KnobId, Object3D> };

function prepareMeshes(root: Object3D) {
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material)
      ? mesh.material.map((material) => material.clone())
      : (mesh.material as Material).clone();
    mesh.castShadow = quality.castShadow;
    mesh.receiveShadow = quality.castShadow;
  });
}

function warmStyle(url: string) {
  const run = () => useGLTF.preload(url);
  if (typeof requestIdleCallback === "function") {
    const id = requestIdleCallback(run, { timeout: 2500 });
    return () => cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 1800);
  return () => window.clearTimeout(id);
}

function BootModel({ plain }: { plain: boolean }) {
  const style = useConfigurator((state) => state.configuration.style);
  const knob = useConfigurator((state) => state.configuration.knob);
  const product = useConfigurator((state) => state.configuration.product);
  const order = useOrder();
  const layout = order.layout;
  const overlay = product === "shift" ? finishOverlayStyle(order, "shift") : null;
  const styleUrl = styleUrlFor(style, layout);
  const overlayUrl = overlay ? styleUrlFor(overlay, layout) : styleUrl;
  const knobUrl = (KNOBS.find((item) => item.id === knob) ?? KNOBS[0]).url;
  const bootGltf = useGLTF(styleUrl);
  const overlayGltf = useGLTF(overlayUrl);
  const knobGltf = useGLTF(knobUrl);
  const ringGltf = useGLTF(BOOT_RING_URL);

  useEffect(() => {
    const next: StyleId = style === "half" ? "contrast" : "half";
    return warmStyle(styleUrlFor(next, layout));
  }, [style, layout]);

  const rig = useMemo(() => {
    const scene = new Group();
    const boot = bootGltf.scene.clone(true);
    prepareMeshes(boot);
    const group = new Group();
    group.name = `style:${style}`;
    group.add(boot);
    if (overlay) mountFinishOverlay(group, overlayGltf.scene);
    scene.add(group);
    const mounted = mountSoftBoot(scene);
    mountBootRing(scene, ringGltf.scene);
    const knobSources = { [knob]: knobGltf.scene } as unknown as Record<KnobId, Object3D>;
    return { ...mounted, knobSources };
  }, [bootGltf.scene, overlayGltf.scene, knobGltf.scene, ringGltf.scene, style, knob, overlay, layout]);

  return <Boot rig={rig} plain={plain} />;
}

function HandbrakeModel({ lever }: { lever: "down" | "up" }) {
  const style = useConfigurator((state) => state.configuration.style);
  const url = (HANDBRAKES.find((item) => item.id === style) ?? HANDBRAKES[0]).url;
  const file = useGLTF(url);
  const configuration = useConfigurator((state) => state.configuration);
  const preview = useConfigurator((state) => state.preview);
  const pose = useRef(0);
  const rig = useMemo(() => {
    const root = new Group();
    root.name = "handbrake";
    const lift = { value: 0 };
    const model = file.scene.clone(true);
    prepareMeshes(model);
    const pivot = mountHandbrake(model, lift);
    const group = new Group();
    group.name = `style:${style}`;
    group.add(model);
    root.add(group);
    return {
      scene: root,
      drive(amount: number) {
        lift.value = amount;
        raiseHandbrake(pivot, amount);
      },
    };
  }, [file.scene, style]);

  useLayoutEffect(() => {
    applyConfiguration(rig.scene, configuration, preview);
    applyHandbrakePatterns(rig.scene, useOrder.getState());
    rig.scene.visible = true;
  }, [rig, configuration, preview]);

  useFrame((_, delta) => {
    const target = lever === "up" ? 1 : 0;
    const follow = 1 - Math.exp(-Math.min(delta, 0.05) * 6);
    pose.current += (target - pose.current) * follow;
    rig.drive(pose.current);
  });

  return <primitive object={rig.scene} />;
}

function IdleTurn({ children, playing }: { children: ReactNode; playing: boolean }) {
  const group = useRef<Group>(null);
  const dragging = useRef(false);
  const playingRef = useRef(playing);
  const gl = useThree((state) => state.gl);
  playingRef.current = playing;

  useEffect(() => {
    const down = () => {
      dragging.current = true;
    };
    const up = () => {
      dragging.current = false;
    };
    const element = gl.domElement;
    element.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    return () => {
      element.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
    };
  }, [gl]);

  useFrame((_, delta) => {
    if (!playingRef.current || dragging.current || !group.current) return;
    group.current.rotation.y += delta * 0.18;
  });

  return <group ref={group}>{children}</group>;
}

export function Studio() {
  const { gl, scene } = useThree();
  useLayoutEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = environment;
    return () => {
      environment.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  return (
    <>
      <ambientLight intensity={0.62} />
      <directionalLight position={[2.4, 3.4, 2]} intensity={1.25} castShadow={quality.castShadow} />
      <directionalLight position={[-1.8, 1.6, -1.2]} intensity={0.28} />
    </>
  );
}

function InvalidateOnInteract({ controls }: { controls: RefObject<OrbitControlsImpl | null> }) {
  const invalidate = useThree((state) => state.invalidate);
  const configuration = useConfigurator((state) => state.configuration);
  const orderKey = useOrder(
    (state) =>
      [
        state.leather,
        state.secondary,
        state.thread,
        state.finishing,
        state.quad,
        state.stripe,
        state.racing,
        state.piping,
        state.custom,
        state.pleats,
        state.wheelpadding,
        state.wheeltype,
      ].join("|"),
  );
  useEffect(() => {
    invalidate();
    const frame = requestAnimationFrame(() => invalidate());
    return () => cancelAnimationFrame(frame);
  }, [configuration, invalidate, orderKey]);
  useEffect(() => {
    invalidate();
    const orbit = controls.current;
    if (!orbit) return;
    const onChange = () => invalidate();
    orbit.addEventListener("change", onChange);
    return () => orbit.removeEventListener("change", onChange);
  }, [controls, invalidate]);
  return null;
}

function hitSlot(event: ThreeEvent<MouseEvent>, knob: KnobId) {
  const mesh = event.object as Mesh;
  const materials = mesh.isMesh ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
  const material = materials[event.face?.materialIndex ?? 0];
  return slotForHit(mesh.name, material?.name, knob);
}

function Boot({ rig, plain }: { rig: SceneRig; plain: boolean }) {
  const configuration = useConfigurator((state) => state.configuration);
  const colorPreview = useConfigurator((state) => state.preview);
  const gear = useConfigurator((state) => state.gear);
  const openColor = useConfigurator((state) => state.openColor);
  const pose = useRef({ x: 0, z: 0 });

  useLayoutEffect(() => {
    const source = rig.knobSources[configuration.knob];
    const boot = rig.scene.getObjectByName(`style:${configuration.style}`);
    const socket = boot?.getObjectByName("KnobSocket");
    if (boot && socket && source && socket.userData.knobId !== configuration.knob) {
      swapKnob(boot, source);
      socket.userData.knobId = configuration.knob;
    }
    rig.scene.visible = configuration.product !== "brake";
    applyConfiguration(rig.scene, configuration, colorPreview);
    if (plain) {
      grayOutKnob(rig.scene);
      return applyBootPatterns(rig.scene, useOrder.getState());
    }
  }, [rig, configuration, colorPreview, plain]);

  useFrame((_, delta) => {
    const target = plain ? { x: 0, z: 0 } : gearOffset(gear);
    const follow = 1 - Math.exp(-Math.min(delta, 0.05) * 7);
    pose.current.x += (target.x - pose.current.x) * follow;
    pose.current.z += (target.z - pose.current.z) * follow;
    rig.drive(pose.current.x, pose.current.z, delta);
  });

  const showColor = (event: ThreeEvent<PointerEvent>) => {
    const slot = hitSlot(event, configuration.knob);
    document.body.style.cursor = slot ? "pointer" : "auto";
  };

  if (plain) return <primitive object={rig.scene} />;

  return (
    <primitive
      object={rig.scene}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        if (useStudio.getState().phase === "tour" && useStudio.getState().step !== "leather") return;
        const slot = hitSlot(event, configuration.knob);
        if (!slot) return;
        const bootPart = slot === "primary" || slot === "secondary" || slot === "accent" || slot === "thread" || slot === "threadAccent";
        const hardware = slot === "grip" || slot === "metal" || slot === "button" || slot === "trim";
        if (useStudio.getState().phase === "tour" && !bootPart) return;
        event.stopPropagation();
        openColor(slot);
        const tab = slot === "thread" || slot === "threadAccent" ? "stitch" : hardware ? "knob" : "leather";
        useStudio.getState().setPanelTab(tab);
      }}
      onPointerMove={showColor}
      onPointerOut={() => {
        document.body.style.cursor = "auto";
      }}
    />
  );
}

function CameraGlide({
  goal,
  controls,
}: {
  goal: RefObject<CameraGoal | null>;
  controls: RefObject<OrbitControlsImpl | null>;
}) {
  const camera = useThree((state) => state.camera);
  useFrame(() => {
    const next = goal.current;
    const orbit = controls.current;
    if (!next || !orbit) return;
    camera.position.lerp(next.position, 0.14);
    orbit.target.lerp(next.target, 0.14);
    orbit.update();
    if (camera.position.distanceTo(next.position) < 0.004) goal.current = null;
  });
  return null;
}

function FrameMemory({ controls }: { controls: RefObject<OrbitControlsImpl | null> }) {
  const saved = useRef(false);
  useLayoutEffect(() => {
    const id = requestAnimationFrame(() => {
      if (saved.current || !controls.current) return;
      controls.current.saveState();
      saved.current = true;
    });
    return () => cancelAnimationFrame(id);
  }, [controls]);
  return null;
}

function LoadingLabel() {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <p className="absolute top-4 left-1/2 -translate-x-1/2 rounded-full bg-white/90 px-4 py-2 text-sm text-stone-700">
      Loading the boot {Math.round(progress)}%
    </p>
  );
}

export function ProductViewer({ plain = false }: { plain?: boolean }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const gear = useConfigurator((state) => state.gear);
  const setGear = useConfigurator((state) => state.setGear);
  const knob = useConfigurator((state) => state.configuration.knob);
  const setKnob = useConfigurator((state) => state.setKnob);
  const phase = useStudio((state) => state.phase);
  const step = useStudio((state) => state.step);
  const goal = useRef<CameraGoal | null>(null);
  const [orbiting, setOrbiting] = useState(false);
  const [lever, setLever] = useState<"down" | "up">("down");
  const [gearCallout, setGearCallout] = useState<string | null>(null);
  const product = useConfigurator((state) => state.configuration.product);
  const firstGear = useRef(true);
  const framed = useRef(false);

  useEffect(() => {
    if (!framed.current) {
      framed.current = true;
      return;
    }
    const shot = product === "brake" ? BRAKE_CAMERA : CAMERA;
    goal.current = {
      position: new Vector3(...shot.position),
      target: new Vector3(...shot.target),
    };
  }, [product]);

  useEffect(() => {
    if (firstGear.current) {
      firstGear.current = false;
      return;
    }
    setGearCallout(gear);
    const timer = window.setTimeout(() => setGearCallout(null), 800);
    return () => window.clearTimeout(timer);
  }, [gear]);

  return (
    <div className={`relative h-full min-h-[420px] overflow-hidden touch-none ${plain ? "bg-[#eceae6]" : "bg-[#d7d4cf]"}`}>
      <Canvas
        shadows={quality.shadows}
        dpr={quality.dpr}
        frameloop={plain ? "always" : quality.tier === "low" && !orbiting ? "demand" : "always"}
        camera={{ position: [...CAMERA.position], fov: 32, near: 0.01, far: 20 }}
        gl={{
          antialias: quality.antialias,
          powerPreference: "high-performance",
          toneMapping: NeutralToneMapping,
          toneMappingExposure: 1.12,
        }}
      >
        <color attach="background" args={[plain ? "#eceae6" : "#d7d4cf"]} />
        <Studio />
        <Suspense fallback={null}>
          <IdleTurn playing={plain ? false : orbiting}>
            <Bounds fit clip margin={1.25} observe>
              {product === "brake" ? (
                <HandbrakeModel lever={plain ? "down" : lever} />
              ) : (
                <BootModel plain={plain} />
              )}
            </Bounds>
          </IdleTurn>
        </Suspense>
        {quality.contactShadows && <ContactShadows position={[0, 0, 0]} opacity={0.35} scale={2} blur={2.4} far={1} />}
        <OrbitControls
          ref={controls}
          target={[...CAMERA.target]}
          enablePan={false}
          minDistance={0.25}
          maxDistance={1.6}
          maxPolarAngle={Math.PI / 2.05}
        />
        <InvalidateOnInteract controls={controls} />
        <FrameMemory controls={controls} />
        <CameraGlide goal={goal} controls={controls} />
      </Canvas>
      <LoadingLabel />
      {plain ? null : <div className={`absolute top-4 left-4 z-10 flex flex-col gap-3 ${product === "brake" ? "hidden" : ""} ${phase === "tour" && step !== "knob" ? "pointer-events-none opacity-40" : ""} ${phase === "tour" && step === "knob" ? "rounded-full ring-2 ring-[#14120f] ring-offset-4" : ""}`}>
        {KNOBS.map((item) => {
          const selected = item.id === knob;
          return (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              aria-pressed={selected}
              title={item.label}
              disabled={phase === "tour" && (step !== "knob" || selected)}
              onClick={() => setKnob(item.id)}
              className={`h-16 w-16 overflow-hidden rounded-full border-2 bg-[#eceae6] shadow-sm ${
                selected ? "border-stone-900" : "border-white"
              }`}
            >
              <img src={`/knobs/${item.id}.png`} alt="" className="h-full w-full object-contain" />
            </button>
          );
        })}
      </div>}
      {!plain && <div className={`absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 gap-1 rounded-full bg-white/90 p-1 shadow-sm ${product === "brake" ? "" : "hidden"}`}>
        {(["down", "up"] as const).map((item) => {
          const selected = item === lever;
          return (
            <button
              key={item}
              type="button"
              aria-pressed={selected}
              onClick={() => setLever(item)}
              className={`h-9 min-w-16 rounded-full px-4 text-sm font-medium capitalize ${
                selected ? "bg-[#cc1a1a] text-white" : "text-stone-800"
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>}
      {!plain && <div className={`absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 gap-1 rounded-full bg-white/90 p-1 shadow-sm ${product === "brake" ? "hidden" : ""} ${phase === "tour" && step !== "gear" ? "pointer-events-none opacity-40" : ""} ${phase === "tour" && step === "gear" ? "ring-2 ring-[#14120f] ring-offset-4" : ""}`}>
        {GEARS.map((item) => {
          const selected = item.id === gear;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={selected}
              disabled={phase === "tour" && (step !== "gear" || selected)}
              onClick={() => setGear(item.id)}
              className={`h-9 min-w-9 rounded-full px-2 text-sm font-medium ${
                selected ? "bg-[#cc1a1a] text-white" : "text-stone-800"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>}
      {!plain && <div className="absolute bottom-16 left-4 z-10 flex gap-1 rounded-full bg-[#14120f] p-1 text-[#f4efe4] shadow-sm">
        {(product === "brake" ? BRAKE_VIEWS : VIEWS).map((view) => (
          <button
            key={view.id}
            type="button"
            onClick={() => {
              goal.current = {
                position: new Vector3(...view.position),
                target: new Vector3(...view.target),
              };
            }}
            className="rounded-full px-3 py-1.5 text-xs font-medium hover:bg-[#cc1a1a]"
          >
            {view.label}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={orbiting}
          onClick={() => setOrbiting((value) => !value)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${
            orbiting ? "bg-[#cc1a1a]" : "hover:bg-white/10"
          }`}
        >
          {orbiting ? <Pause size={12} /> : <Play size={12} />}
          {orbiting ? "Pause" : "Start"}
        </button>
      </div>}
      {!plain && gearCallout && (
        <p className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-serif text-7xl text-[#cc1a1a]">
          {gearCallout}
        </p>
      )}
      {!plain && <button
        type="button"
        className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-2 text-sm font-medium text-stone-800 shadow-sm"
        onClick={() => {
          const orbit = controls.current;
          if (!orbit) return;
          orbit.reset();
        }}
      >
        <RotateCcw size={16} />
        Reset view
      </button>}
      {phase === "tour" && <Tutorial />}
    </div>
  );
}
