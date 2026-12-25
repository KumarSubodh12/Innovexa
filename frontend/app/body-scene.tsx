"use client";

import { Canvas, useFrame, useLoader, useThree, type ThreeEvent } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import type { BodyLayer, OrganId } from "./body-atlas";
import { addHeartAccents, heartbeat } from "./heart-effects";

const path = "/models/marrow/";
const baseFiles = [
  "skin.lo.617a473af0.glb", "organs-abdomen.hi.13933a38d3.glb", "organs-thorax.hi.ee0a0563ef.glb",
  "organs-pelvis.hi.2735371e6c.glb", "vascular-thorax.hi.7c2bc8f922.glb", "nervous-head.hi.ee15daae64.glb"
].map(f => path + f);
const detailFiles = {
  muscles: "muscular.lo.1da11560a8.glb", bones: "skeletal.lo.b602e2c58d.glb",
  vessels: "vascular.lo.88057c03a7.glb", nerves: "nervous.lo.b84fc321b7.glb"
};
type Detail = keyof typeof detailFiles;
const colors: Record<OrganId, string> = {
  brain:"#a1eac2", lungs:"#5ccfaf", heart:"#a6ff80", stomach:"#80e691", intestine:"#44cc83",
  liver:"#28b773", kidneys:"#a0e69a", pancreas:"#b9e676", bladder:"#64cbaa",
  arms:"#54dc95", legs:"#54dc95", bones:"#a0e8a4", muscles:"#24bb77", vessels:"#53ffc0", nerves:"#b2ef77"
};

function region(name: string, layer: BodyLayer, center: THREE.Vector3): OrganId | null {
  if (layer === "organs") {
    if (/intestine|colon|appendix|duodenum/.test(name)) return "intestine";
    if (/kidney|ureter|adrenal/.test(name)) return "kidneys";
    if (/stomach|oesophagus/.test(name)) return "stomach";
    if (/liver|gallbladder|omentum/.test(name)) return "liver";
    if (/pancreas/.test(name)) return "pancreas";
    if (/bladder|urethra/.test(name)) return "bladder";
    if (/lung|bronchi|trachea|epiglottis/.test(name)) return "lungs";
    if (/^heart$|heart-valves/.test(name)) return "heart";
    if (center.y > 1.52 && /lob|cerebr|cerebell|brain|ganglia|hippocamp|thalam|amygdala|pons|medulla|insula/.test(name)) return "brain";
    return null;
  }
  if (layer === "vessels") return /^heart$|heart-valves/.test(name) ? "heart" : "vessels";
  if (layer === "nerves") return center.y > 1.52 && /lob|cerebr|cerebell|brain|ganglia|hippocamp|thalam|amygdala|pons|medulla|insula/.test(name) ? "brain" : "nerves";
  if (center.y < .81) return "legs";
  if (Math.abs(center.x) > .17 && center.y < 1.49) return "arms";
  return layer;
}

function Controls() {
  const { camera, gl } = useThree();
  const controls = useRef<OrbitControls | null>(null);
  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enablePan = false; c.enableDamping = true; c.minDistance = 4.4; c.maxDistance = 8;
    c.target.set(0,0,0); controls.current = c;
    return () => { c.dispose(); controls.current = null; };
  }, [camera,gl]);
  useFrame(() => controls.current?.update());
  return null;
}

type Materials = Record<OrganId, THREE.MeshPhysicalMaterial>;
function prepare(scene: THREE.Group, layer: BodyLayer, materials: Materials, only?: OrganId) {
  const copy = scene.clone(true);
  copy.updateMatrixWorld(true);
  copy.traverse(obj => {
    if (!(obj instanceof THREE.Mesh)) return;
    const center = new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3());
    const id = region(obj.name, layer, center);
    obj.userData.atlasRegion = id;
    if (!id || (only && id !== only)) { obj.visible = false; return; }
    obj.material = materials[id];
  });
  return copy;
}
function pick(e: ThreeEvent<MouseEvent>, select: (id: OrganId) => void) {
  const id = e.object.userData.atlasRegion as OrganId | undefined;
  if (id) { e.stopPropagation(); select(id); }
}

function DetailLayer({ layer, materials, select }: { layer: Detail; materials: Materials; select: (id: OrganId) => void }) {
  const gltf = useLoader(GLTFLoader, path + detailFiles[layer], loader => loader.setMeshoptDecoder(MeshoptDecoder));
  const scene = useMemo(() => prepare(gltf.scene, layer, materials), [gltf,layer,materials]);
  return <group onPointerMove={e => pick(e,select)} onClick={e => pick(e,select)}><primitive object={scene}/></group>;
}

function Model({ active, layer, select, reducedMotion }: { active: OrganId; layer: BodyLayer; select: (id: OrganId) => void; reducedMotion: boolean }) {
  const gltfs = useLoader(GLTFLoader, baseFiles, loader => loader.setMeshoptDecoder(MeshoptDecoder));
  const materials = useMemo(() => {
    const result = {} as Materials;
    for (const [id,color] of Object.entries(colors)) result[id as OrganId] = new THREE.MeshPhysicalMaterial({
      color, emissive: color, emissiveIntensity: .07, metalness: .26, roughness: .3, clearcoat: .7, side: THREE.DoubleSide
    });
    addHeartAccents(result.heart, 55);
    return result;
  }, []);
  const skin = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({ color:"#1ab96e", emissive:"#064e2c", emissiveIntensity:.2,
      metalness:.35, roughness:.23, clearcoat:1, transparent:true, opacity:.48, depthWrite:false, side:THREE.FrontSide });
    m.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
        #include <opaque_fragment>
        float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.4);
        gl_FragColor.a *= 0.28 + 1.65 * rim;
      `);
    };
    return m;
  }, []);
  const scenes = useMemo(() => {
    const surface = gltfs[0].scene.clone(true);
    surface.traverse(o => { if(o instanceof THREE.Mesh) { o.material = skin; o.renderOrder = 10; } });
    return { surface, organs: [
      prepare(gltfs[1].scene,"organs",materials), prepare(gltfs[2].scene,"organs",materials),
      prepare(gltfs[3].scene,"organs",materials), prepare(gltfs[4].scene,"organs",materials,"heart"),
      prepare(gltfs[5].scene,"organs",materials,"brain")
    ] };
  }, [gltfs,materials,skin]);
  const heartParts = useMemo(() => {
    const parts: { mesh: THREE.Mesh; position: THREE.Vector3; scale: THREE.Vector3; center: THREE.Vector3 }[] = [];
    scenes.organs[3].traverse(o => {
      if (!(o instanceof THREE.Mesh) || !o.visible || o.userData.atlasRegion !== "heart") return;
      o.geometry.computeBoundingBox();
      const center = o.geometry.boundingBox!.getCenter(new THREE.Vector3()).multiply(o.scale).applyQuaternion(o.quaternion);
      parts.push({ mesh:o, position:o.position.clone(), scale:o.scale.clone(), center });
    });
    return parts;
  }, [scenes]);
  useFrame(({clock}) => {
    if (layer !== "organs") return;
    const beat = reducedMotion ? 0 : heartbeat(clock.elapsedTime);
    const factor = 1 + beat * .045;
    for (const part of heartParts) {
      part.mesh.scale.copy(part.scale).multiplyScalar(factor);
      part.mesh.position.copy(part.position).addScaledVector(part.center, 1-factor);
    }
    materials.heart.emissiveIntensity = (active === "heart" ? .4 : .07) + beat * .13;
  });
  useEffect(() => {
    for (const [id,m] of Object.entries(materials)) m.emissiveIntensity = id === active ? .4 : .07;
  }, [active,materials]);
  const pickSkin = (e: ThreeEvent<PointerEvent>) => {
    const x = e.point.x / 2.12, y = (e.point.y + 1.84) / 2.12;
    if (y < .81) { e.stopPropagation(); select("legs"); }
    else if (Math.abs(x) > .17 && y < 1.49) { e.stopPropagation(); select("arms"); }
  };
  return <group position={[0,-1.84,0]} scale={2.12}>
    <group onPointerMove={pickSkin} onClick={pickSkin}><primitive object={scenes.surface}/></group>
    {layer === "organs" ? scenes.organs.map((scene,i) =>
      <group key={i} onPointerMove={e => pick(e,select)} onClick={e => pick(e,select)}><primitive object={scene}/></group>
    ) : <Suspense fallback={null}><DetailLayer layer={layer} materials={materials} select={select}/></Suspense>}
  </group>;
}

export default function BodyScene({ active, layer, onSelect, fallback }: {
  active: OrganId; layer: BodyLayer; onSelect: (id: OrganId) => void; fallback: ReactNode
}) {
  const [failed,setFailed] = useState(false);
  const [reducedMotion,setReducedMotion] = useState(true);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      let preference = false;
      try { preference = JSON.parse(localStorage.getItem("medisavoir-preferences") ?? localStorage.getItem("innovexa-preferences") ?? "{}").reducedMotion === true; } catch {}
      setReducedMotion(media.matches || preference);
    };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return failed ? <>{fallback}</> : <Canvas camera={{position:[0,0,5.8],fov:42}} dpr={[1,1.5]} fallback={fallback}
    onCreated={({gl}) => gl.domElement.addEventListener("webglcontextlost", () => setFailed(true), {once:true})}>
    <ambientLight intensity={1.1}/>
    <directionalLight position={[3,4,5]} color="#c0ffe1" intensity={2.2}/>
    <pointLight position={[-3,1,2]} color="#37ffa4" intensity={18}/>
    <pointLight position={[2,-2,-3]} color="#47ffb9" intensity={20}/>
    <Suspense fallback={null}><Model active={active} layer={layer} select={onSelect} reducedMotion={reducedMotion}/></Suspense>
    <Controls/>
  </Canvas>;
}
