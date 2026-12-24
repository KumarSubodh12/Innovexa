"use client";

import { Canvas, useFrame, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

function AnatomicalModel({ready}:{ready:()=>void}) {
  const gltf=useLoader(GLTFLoader,"/models/anatomical-heart.glb");
  const group=useRef<THREE.Group>(null);
  const model=useMemo(()=>{
    const scene=gltf.scene.clone(true);
    const meshes:THREE.Mesh[]=[];
    scene.traverse(object=>{
      if(!(object instanceof THREE.Mesh))return;
      meshes.push(object);
      const original=Array.isArray(object.material)?object.material[0]:object.material;
      const normal=original instanceof THREE.MeshStandardMaterial?original.normalMap:null;
      const material=new THREE.MeshPhysicalMaterial({
        color:original instanceof THREE.MeshStandardMaterial&&original.map?"#ffffff":"#087d47",
        map:original instanceof THREE.MeshStandardMaterial?original.map:null,
        metalness:.4, roughness:.3, clearcoat:.8,
        clearcoatRoughness:.25, normalMap:normal,
        emissive:"#00341d", emissiveIntensity:.16
      });
      material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
          #include <map_fragment>
          float luminance = dot(diffuseColor.rgb, vec3(0.25,0.60,0.15));
          diffuseColor.rgb = vec3(0.008,0.34,0.105) * (0.38 + luminance * 1.35);
        `);
      };
      object.material=material;
    });
    const rim=new THREE.ShaderMaterial({
      uniforms:{},
      vertexShader:`
        varying vec3 n;
        varying vec3 v;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.0);
          n=normalize(normalMatrix*normal);
          v=normalize(-p.xyz);
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        varying vec3 n;
        varying vec3 v;
        void main(){
          float f=pow(1.0-abs(dot(normalize(n),normalize(v))),2.4);
          gl_FragColor=vec4(0.16,1.0,0.60,f*0.76);
        }`,
      transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
      polygonOffset:true,polygonOffsetFactor:-1
    });
    for(const mesh of meshes){
      mesh.add(new THREE.Mesh(mesh.geometry,rim));
      mesh.add(new THREE.Mesh(mesh.geometry,new THREE.MeshBasicMaterial({
        color:"#62ffc2",wireframe:true,transparent:true,opacity:.035,depthWrite:false
      })));
    }
    const box=new THREE.Box3().setFromObject(scene);
    const center=box.getCenter(new THREE.Vector3());
    const size=box.getSize(new THREE.Vector3());
    const scale=2.75/Math.max(size.x,size.y,size.z);
    return {scene,center,scale};
  },[gltf]);
  useEffect(()=>{ready();},[ready]);
  useFrame(({clock,pointer})=>{
    if(!group.current)return;
    const t=clock.elapsedTime;
    group.current.rotation.y=t*.22+pointer.x*.12;
    group.current.rotation.z=-.06+pointer.y*.025;
    group.current.scale.setScalar(1+Math.sin(t*2.5)*.009);
  });
  return <group ref={group}>
    <group scale={model.scale} position={model.center.clone().multiplyScalar(-model.scale).toArray()}>
      <primitive object={model.scene}/>
    </group>
  </group>;
}

function Rings(){
  return <group rotation={[.9,0,-.22]}>
    {[1.46,1.72,1.98].map((r,i)=><mesh key={r}>
      <torusGeometry args={[r,.005,6,120]}/>
      <meshBasicMaterial color="#72ffb8" transparent opacity={.34-i*.08}/>
    </mesh>)}
  </group>;
}

function Helix(){
  const group=useRef<THREE.Group>(null);
  const geometry=useMemo(()=>{
    const strand=(phase:number)=>Array.from({length:100},(_,i)=>{
      const t=i/99*Math.PI*5+phase;
      return new THREE.Vector3(Math.cos(t)*.23,(i/99-.5)*3.1,Math.sin(t)*.23);
    });
    return [0,Math.PI].map(p=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strand(p)),100,.023,8,false));
  },[]);
  useFrame(({clock})=>{if(group.current)group.current.rotation.y=clock.elapsedTime*.35;});
  return <group position={[2.12,0,-.5]} rotation={[0,0,-.24]}>
    <group ref={group}>
      {geometry.map((g,i)=><mesh key={i} geometry={g}><meshBasicMaterial color={i?"#3beeb7":"#42cfe7"} transparent opacity={.65}/></mesh>)}
      {Array.from({length:25},(_,i)=>{
        const t=i/24*Math.PI*5,y=(i/24-.5)*3.1;
        return <mesh key={i} position={[0,y,0]} rotation={[0,-t,Math.PI/2]}>
          <cylinderGeometry args={[.008,.008,.46,6]}/><meshBasicMaterial color="#56f4c3" transparent opacity={.48}/>
        </mesh>;
      })}
    </group>
  </group>;
}

function Capsules(){
  const group=useRef<THREE.Group>(null);
  useFrame(({clock})=>{if(group.current){group.current.position.y=Math.sin(clock.elapsedTime*.9)*.09;group.current.rotation.z=Math.sin(clock.elapsedTime*.6)*.035;}});
  return <group ref={group}>
    {[[-1.52,.9,.1],[-1.65,-.72,.15],[1.54,-.87,.05]].map((p,i)=><group key={i} position={p as [number,number,number]} rotation={[.2,.15,i===1?.65:-.65]}>
      <mesh position={[0,.10,0]}><capsuleGeometry args={[.09,.18,8,16]}/><meshPhysicalMaterial color="#52f3be" emissive="#087f59" emissiveIntensity={.45} metalness={.35} roughness={.22}/></mesh>
      <mesh position={[0,-.10,0]}><capsuleGeometry args={[.091,.18,8,16]}/><meshPhysicalMaterial color="#a2e9eb" metalness={.35} roughness={.22}/></mesh>
    </group>)}
  </group>;
}

export default function Heart({cinematic=false}:{cinematic?:boolean}){
  const [reduced,setReduced]=useState(false);
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    const media=window.matchMedia("(prefers-reduced-motion: reduce)");
    const update=()=>{
      let preference=false;
      try{preference=JSON.parse(localStorage.getItem("medisavoir-preferences")??localStorage.getItem("innovexa-preferences")??"{}").reducedMotion===true;}catch{}
      setReduced(media.matches||preference);
    };
    update();media.addEventListener("change",update);
    return()=>media.removeEventListener("change",update);
  },[]);
  const fallback=<img className="heart-static" src="/models/heart-green.png" alt="Green anatomical human heart"/>;
  return <div className="heart-canvas" role="img" aria-label="Green anatomical human heart">
    {(!ready||reduced)&&fallback}
    {!reduced&&<Canvas camera={{position:[0,0,cinematic?5.15:5.8],fov:39}} dpr={[1,1.5]} fallback={fallback}>
      <ambientLight intensity={.55}/>
      <directionalLight position={[3,4,5]} intensity={1.7} color="#a4ffdd"/>
      <pointLight position={[-3,1,2]} intensity={10} color="#36eeb2"/>
      <pointLight position={[2,-3,-2]} intensity={12} color="#52ff87"/>
      <Suspense fallback={null}><AnatomicalModel ready={()=>setReady(true)}/></Suspense>
      <Rings/>{cinematic&&<><Helix/><Capsules/></>}
    </Canvas>}
  </div>;
}
