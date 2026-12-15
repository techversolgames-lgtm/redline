import { Bounds, ContactShadows, OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { Group, Mesh, NeutralToneMapping, type Material } from "three";
import { useOrder } from "../features/order/store";
import { createWheel } from "../three/wheelCover";
import { Studio } from "./ProductViewer";

type WheelProps = { spokes: 3 | 4; audi: boolean };

function WheelModel({ spokes, audi }: WheelProps) {
  const parent = useRef<Group>(null);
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
    return () => {
      wheel.removeFromParent();
      const materials = new Set<Material>();
      wheel.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        node.geometry.dispose();
        materials.add(node.material);
      });
      // Swatch maps belong to the shared texture cache.
      materials.forEach((material) => material.dispose());
    };
  }, [
    audi,
    custom,
    finishing,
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

export function WheelViewer(props: WheelProps) {
  return (
    <Canvas
      className="h-full w-full touch-none"
      camera={{ position: [0.08, 0.04, 0.68], fov: 32, near: 0.01, far: 8 }}
      gl={{ antialias: true, toneMapping: NeutralToneMapping, toneMappingExposure: 1.05 }}
    >
      <color attach="background" args={["#eceae6"]} />
      <Studio />
      <Bounds fit clip observe margin={1.2}>
        <WheelModel {...props} />
      </Bounds>
      <ContactShadows position={[0, -0.2, 0]} opacity={0.28} scale={0.95} blur={2.5} far={0.4} />
      <OrbitControls makeDefault enablePan={false} minDistance={0.3} maxDistance={1.4} />
    </Canvas>
  );
}
