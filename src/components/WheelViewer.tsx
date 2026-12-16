import { Bounds, ContactShadows, OrbitControls } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { Group, Mesh, NeutralToneMapping, type Material } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useOrder } from "../features/order/store";
import { getQuality } from "../three/quality";
import { createWheel } from "../three/wheelCover";
import { Studio } from "./ProductViewer";

const quality = getQuality();

type WheelProps = { spokes: 3 | 4; audi: boolean };

function WheelModel({ spokes, audi }: WheelProps) {
  const parent = useRef<Group>(null);
  const invalidate = useThree((state) => state.invalidate);
  const leather = useOrder((state) => state.leather);
  const secondary = useOrder((state) => state.secondary);
  const thread = useOrder((state) => state.thread);
  const finishing = useOrder((state) => state.finishing);
  const quad = useOrder((state) => state.quad);
  const stripe = useOrder((state) => state.stripe);
  const racing = useOrder((state) => state.racing);
  const piping = useOrder((state) => state.piping);
  const custom = useOrder((state) => state.custom);
  const pleats = useOrder((state) => state.pleats);
  const wheelpadding = useOrder((state) => state.wheelpadding);
  const wheeltype = useOrder((state) => state.wheeltype);

  useLayoutEffect(() => {
    const order = useOrder.getState();
    const wheel = createWheel(order, spokes, audi);
    parent.current!.add(wheel);
    invalidate();
    const frame = requestAnimationFrame(() => invalidate());
    return () => {
      cancelAnimationFrame(frame);
      wheel.removeFromParent();
      const materials = new Set<Material>();
      wheel.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        node.geometry.dispose();
        materials.add(node.material);
      });
      materials.forEach((material) => material.dispose());
    };
  }, [
    audi,
    custom,
    finishing,
    invalidate,
    leather,
    piping,
    pleats,
    quad,
    racing,
    secondary,
    spokes,
    stripe,
    thread,
    wheelpadding,
    wheeltype,
  ]);

  return <group ref={parent} scale={0.001} />;
}

function InvalidateOnOrbit({ controls }: { controls: RefObject<OrbitControlsImpl | null> }) {
  const invalidate = useThree((state) => state.invalidate);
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

export function WheelViewer(props: WheelProps) {
  const controls = useRef<OrbitControlsImpl>(null);
  return (
    <Canvas
      className="h-full w-full touch-none"
      dpr={quality.dpr}
      frameloop="always"
      camera={{ position: [0.08, 0.04, 0.68], fov: 32, near: 0.01, far: 8 }}
      gl={{
        antialias: quality.antialias,
        powerPreference: "high-performance",
        toneMapping: NeutralToneMapping,
        toneMappingExposure: 1.05,
      }}
    >
      <color attach="background" args={["#eceae6"]} />
      <Studio />
      <Bounds fit clip observe margin={1.2}>
        <WheelModel {...props} />
      </Bounds>
      {quality.contactShadows && <ContactShadows position={[0, -0.2, 0]} opacity={0.28} scale={0.95} blur={2.5} far={0.4} />}
      <OrbitControls ref={controls} makeDefault enablePan={false} minDistance={0.3} maxDistance={1.4} />
      <InvalidateOnOrbit controls={controls} />
    </Canvas>
  );
}
