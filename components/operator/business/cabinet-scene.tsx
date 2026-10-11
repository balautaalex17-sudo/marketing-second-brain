"use client";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  BoxGeometry,
  CanvasTexture,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
  type Object3D,
  OrthographicCamera,
  PCFShadowMap,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { CabinetProps, CabinetRecord } from "./business-cabinet";
import type { BusinessSection } from "@/lib/operator/business-sections";

type SceneProps = CabinetProps & {
  active: boolean;
  reduceMotion: boolean;
  onReady: () => void;
  hovered: BusinessSection | null;
  onHover: (section: BusinessSection | null) => void;
};
const sections = new Set([
  "customers",
  "offers",
  "market",
  "economics",
  "goals",
  "operations",
  "brand",
  "journey",
]);

function recordCard(record: CabinetRecord, index: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext("2d")!;
  context.fillStyle = record.draft ? "#f3edfc" : "#f6f9fc";
  context.fillRect(0, 0, 512, 256);
  context.fillStyle = "#9e8abc";
  context.fillRect(25, 25, 4, 206);
  context.fillStyle = "#7c8d9d";
  context.font = "20px sans-serif";
  context.fillText(
    record.statusLabel?.toUpperCase() ?? (record.draft ? "LOCAL DRAFT" : "BUSINESS RECORD"),
    49,
    60,
  );
  context.fillStyle = "#314254";
  context.font = "28px sans-serif";
  const title = record.title.length > 25 ? record.title.slice(0, 24) + "…" : record.title;
  context.fillText(title, 49, 121);
  context.font = "21px sans-serif";
  context.fillStyle = "#768ba0";
  context.fillText(record.summary.slice(0, 34), 49, 177);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const paper = new MeshStandardMaterial({ color: "#eef2f6", roughness: 0.85 });
  const printed = new MeshStandardMaterial({ map: texture, roughness: 0.85 });
  const geometry = new BoxGeometry(1.52, 0.026, 0.76);
  const mesh = new Mesh(geometry, [paper, paper, printed, paper, paper, paper]);
  mesh.position.set(index * 0.035, index * 0.044 + 0.035, 0.03 + index * 0.025);
  mesh.rotation.y = index * -0.035;
  mesh.name = "Record_" + record.id;
  mesh.userData.recordId = record.id;
  mesh.castShadow = true;
  return {
    mesh,
    dispose: () => {
      geometry.dispose();
      paper.dispose();
      printed.dispose();
      texture.dispose();
    },
  };
}

function CabinetModel({
  selected,
  records,
  onSection,
  onRecord,
  reduceMotion,
  active,
  onReady,
  hovered,
  onHover,
}: SceneProps) {
  const gltf = useLoader(GLTFLoader, "/models/business-cabinet.glb");
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene]);
  const { invalidate, camera, size } = useThree();
  const motions = useRef<Record<string, number>>({});
  const drawers = useRef<Array<{ id: string; object: Object3D }>>([]);
  const paperCards = useRef<Array<{ mesh: Mesh; section: string; index: number }>>([]);
  const cameraRef = useRef<OrthographicCamera | null>(null);
  useEffect(() => {
    cameraRef.current = camera as OrthographicCamera;
    cameraRef.current.position.set(5.2, 5.3, 10);
    cameraRef.current.lookAt(0, 1.7, 0);
    cameraRef.current.zoom = Math.min(size.width / 5.55, size.height / 4.65);
    cameraRef.current.updateProjectionMatrix();
    invalidate();
  }, [camera, size, invalidate]);
  useEffect(() => {
    drawers.current = [...sections].map((id) => ({
      id,
      object: scene.getObjectByName("Drawer_" + id)!,
    }));
    const cards: ReturnType<typeof recordCard>[] = [];
    paperCards.current = [];
    for (const id of sections) {
      const anchor = scene.getObjectByName("Records_" + id);
      if (!anchor) continue;
      records
        .filter((r) => r.section === id)
        .slice(0, 3)
        .forEach((record, index) => {
          const card = recordCard(record, index);
          anchor.add(card.mesh);
          cards.push(card);
          paperCards.current.push({ mesh: card.mesh, section: id, index });
        });
    }
    scene.traverse((obj) => {
      if (obj instanceof Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    onReady();
    invalidate();
    return () => {
      for (const card of cards) {
        card.mesh.removeFromParent();
        card.dispose();
      }
      paperCards.current = [];
    };
  }, [scene, records, invalidate, onReady]);
  useEffect(() => {
    invalidate();
  }, [selected, hovered, reduceMotion, active, invalidate]);
  useFrame((_, delta) => {
    let moving = false;
    for (const { id, object } of drawers.current) {
      const target = selected === id ? 0.92 : hovered === id ? 0.15 : 0;
      const current = motions.current[id] ?? 0;
      const next =
        reduceMotion || Math.abs(target - current) < 0.001
          ? target
          : current + (target - current) * (1 - Math.exp(-Math.min(delta, 0.04) * 11));
      object.position.setZ(next);
      motions.current[id] = next;
      if (Math.abs(target - next) > 0.001) moving = true;
    }
    for (const { mesh, section, index } of paperCards.current) {
      const open = Math.min((motions.current[section] ?? 0) / 0.92, 1);
      mesh.position.setY(index * 0.044 + 0.035 + open * 0.48);
      mesh.rotation.set(open * 0.8, index * -0.035, 0);
    }
    if (moving) invalidate();
  });
  function hit(event: ThreeEvent<PointerEvent | MouseEvent>) {
    let obj: Object3D | null = event.object;
    let record: string | undefined;
    while (obj) {
      record ??= obj.userData.recordId;
      if (obj.name.startsWith("Drawer_")) {
        const id = obj.name.slice(7);
        if (sections.has(id)) return { section: id as BusinessSection, record };
      }
      obj = obj.parent;
    }
    return null;
  }
  return (
    <group>
      <primitive
        object={scene}
        dispose={null}
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          const target = hit(e);
          onHover(target?.section ?? null);
        }}
        onPointerLeave={() => onHover(null)}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          const target = hit(e);
          if (!target) return;
          e.stopPropagation();
          if (target.record && selected === target.section) onRecord(target.record);
          else onSection(target.section);
        }}
      />
      <SoftShadow />
    </group>
  );
}

function SoftShadow() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const context = canvas.getContext("2d")!;
    const gradient = context.createRadialGradient(64, 64, 8, 64, 64, 64);
    gradient.addColorStop(0, "rgba(65,81,105,.32)");
    gradient.addColorStop(0.5, "rgba(65,81,105,.16)");
    gradient.addColorStop(1, "rgba(65,81,105,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.025, 0]}>
      <planeGeometry args={[6, 3.1]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  );
}

export default function CabinetScene(props: SceneProps) {
  return (
    <Canvas
      orthographic
      shadows={{ type: PCFShadowMap }}
      dpr={[1, 1.5]}
      frameloop={props.active ? "demand" : "never"}
      camera={{ position: [5.2, 5.3, 10], near: 0.1, far: 40, zoom: 60 }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      fallback={<div className="bc-unavailable">Choose a section to continue.</div>}
      onCreated={({ gl }) => {
        gl.domElement.setAttribute(
          "aria-label",
          "3D cabinet. Select a labelled drawer, or use the adjacent section links.",
        );
      }}
    >
      <ambientLight intensity={1.4} />
      <directionalLight
        position={[-3, 7, 6]}
        intensity={2.1}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={6}
        shadow-camera-bottom={-3}
        shadow-normalBias={0.025}
      />
      <directionalLight position={[5, 3, -2]} intensity={1.2} color="#e1e6ff" />
      <Suspense fallback={null}>
        <CabinetModel {...props} />
      </Suspense>
    </Canvas>
  );
}
