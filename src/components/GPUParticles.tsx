'use client';
import { useRef, useMemo, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/examples/jsm/misc/GPUComputationRenderer.js';
import { SingleHandData } from '@/lib/gesture';
import { Gesture, GESTURE_COLORS, CONFIG } from '@/lib/gestureConfig';
import { PARTICLE_COUNT, SIZE, createPositionShader, createVelocityShader, createColorShader, createGalaxyInit, createVelocityInit, createColorInit, createHeartTexture } from '@/lib/gpuParticles';

const TRAIL_LEN = 8;
const vertShader = "attribute float aSize; attribute vec3 aColor; attribute float aTrail; varying vec3 vColor; varying float vAlpha; void main() { vColor = aColor; vAlpha = (1.0 - aTrail) * 0.85; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * (250.0 / -mv.z) * (1.0 - aTrail * 0.5); gl_Position = projectionMatrix * mv; }";
const fragShader = "varying vec3 vColor; varying float vAlpha; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float core = smoothstep(0.25, 0.0, d); float glow = exp(-d * 2.2) * 0.7; float halo = exp(-d * 0.8) * 0.2; float alpha = (core + glow + halo) * vAlpha; vec3 col = vColor * (1.0 + core * 2.0); col += vec3(0.15, 0.2, 0.45) * halo; gl_FragColor = vec4(col, alpha); }";

interface Props { singleHand: SingleHandData; }

export default function GPUParticles({ singleHand }: Props) {
  const handRef = useRef<SingleHandData>(singleHand);
  const gpuRef = useRef<GPUComputationRenderer | null>(null);
  const posVarRef = useRef<any>(null);
  const velVarRef = useRef<any>(null);
  const colVarRef = useRef<any>(null);
  const trailGeoRef = useRef<THREE.BufferGeometry | null>(null);
  const trailHistoryRef = useRef<Float32Array>(new Float32Array(PARTICLE_COUNT * TRAIL_LEN * 3));
  const posBufRef = useRef<Float32Array>(new Float32Array(SIZE * SIZE * 4));
  const colBufRef = useRef<Float32Array>(new Float32Array(SIZE * SIZE * 4));
  const frameCountRef = useRef(0);
  const orbitRef = useRef({ theta: 0, phi: Math.PI / 6 });
  const zoomRef = useRef(12);
  const { gl, camera } = useThree();

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      zoomRef.current = Math.max(3, Math.min(30, zoomRef.current + e.deltaY * 0.01));
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, []);
  handRef.current = singleHand;

  useEffect(() => {
    const gpu = new GPUComputationRenderer(SIZE, SIZE, gl);
    const posTex = gpu.createTexture();
    const velTex = gpu.createTexture();
    const colTex = gpu.createTexture();
    posTex.image.data.set(createGalaxyInit());
    velTex.image.data.set(createVelocityInit());
    colTex.image.data.set(createColorInit());
    const posVar = gpu.addVariable('texturePosition', createPositionShader(), posTex);
    const velVar = gpu.addVariable('textureVelocity', createVelocityShader(), velTex);
    const colVar = gpu.addVariable('textureColor', createColorShader(), colTex);
    gpu.setVariableDependencies(posVar, [posVar, velVar, colVar]);
    gpu.setVariableDependencies(velVar, [posVar, velVar, colVar]);
    gpu.setVariableDependencies(colVar, [posVar, velVar, colVar]);
    posVar.material.uniforms.uTime = { value: 0 };
    posVar.material.uniforms.uDelta = { value: 0 };
    velVar.material.uniforms.uTime = { value: 0 };
    velVar.material.uniforms.uDelta = { value: 0 };
    velVar.material.uniforms.uHandPos = { value: new THREE.Vector3() };
    velVar.material.uniforms.uGesture = { value: -1 };
    velVar.material.uniforms.uHeartTex = { value: createHeartTexture() };
    colVar.material.uniforms.uGesture = { value: -1 };
    colVar.material.uniforms.uTargetColor = { value: new THREE.Vector3() };
    colVar.material.uniforms.uBaseColor = { value: new THREE.Vector3() };
    colVar.material.uniforms.uDelta = { value: 0 };
    const error = gpu.init();
    if (error) { console.error(error); return; }
    gpuRef.current = gpu;
    posVarRef.current = posVar;
    velVarRef.current = velVar;
    colVarRef.current = colVar;
  }, [gl]);

  const { trailGeo, trailMat } = useMemo(() => {
    const total = PARTICLE_COUNT * TRAIL_LEN;
    const pos = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    const sizes = new Float32Array(total);
    const trails = new Float32Array(total);
    const base = GESTURE_COLORS[Gesture.NONE];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      for (let t = 0; t < TRAIL_LEN; t++) {
        const idx = i * TRAIL_LEN + t;
        const i3 = idx * 3;
        col[i3] = base[0]; col[i3 + 1] = base[1]; col[i3 + 2] = base[2];
        sizes[idx] = 0.04 + Math.random() * 0.04;
        trails[idx] = t / TRAIL_LEN;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    g.setAttribute('aTrail', new THREE.BufferAttribute(trails, 1));
    const m = new THREE.ShaderMaterial({ vertexShader: vertShader, fragmentShader: fragShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    return { trailGeo: g, trailMat: m };
  }, []);

  useEffect(() => { trailGeoRef.current = trailGeo; }, [trailGeo]);

  useFrame((_, delta) => {
    const gpu = gpuRef.current;
    const posVar = posVarRef.current;
    const velVar = velVarRef.current;
    const colVar = colVarRef.current;
    if (!gpu || !posVar || !velVar || !colVar) return;
    const dt = Math.min(delta, 0.05);
    const t = performance.now() * 0.001;
    posVar.material.uniforms.uTime.value = t;
    posVar.material.uniforms.uDelta.value = dt;
    velVar.material.uniforms.uTime.value = t;
    velVar.material.uniforms.uDelta.value = dt;
    colVar.material.uniforms.uDelta.value = dt;

    const d = handRef.current;
    const orbit = orbitRef.current;
    const gesture = d.hand ? d.hand.gesture : Gesture.NONE;
    const colors = GESTURE_COLORS[gesture] || GESTURE_COLORS[Gesture.NONE];
    const base = GESTURE_COLORS[Gesture.NONE];

    velVar.material.uniforms.uGesture.value = gesture;
    colVar.material.uniforms.uGesture.value = gesture;
    colVar.material.uniforms.uTargetColor.value.set(colors[0], colors[1], colors[2]);
    colVar.material.uniforms.uBaseColor.value.set(base[0], base[1], base[2]);

    if (d.hand) {
      const hx = (d.palmX - 0.5) * -14;
      const hy = (0.5 - d.palmY) * 10;
      velVar.material.uniforms.uHandPos.value.set(hx, hy, 0);
      if (gesture === Gesture.ROTATE) {
        orbit.theta -= d.velocityX * 1.5 * dt;
        orbit.phi += d.velocityY * 1.0 * dt;
        orbit.phi = Math.max(-1.2, Math.min(1.2, orbit.phi));
        orbit.theta += CONFIG.ROTATE.autoSpin * dt;
      }
    } else {
      orbit.theta += 0.06 * dt;
      zoomRef.current += (12 - zoomRef.current) * dt;
    }

    gpu.compute();
    const posRT = gpu.getCurrentRenderTarget(posVar);
    frameCountRef.current++;
    const readColor = frameCountRef.current % 3 === 0;
    const colRT = readColor ? gpu.getCurrentRenderTarget(colVar) : null;

    if (trailGeoRef.current) {
      const posAttr = trailGeoRef.current.attributes.position as THREE.BufferAttribute;
      const colAttr = trailGeoRef.current.attributes.aColor as THREE.BufferAttribute;
      const px = posAttr.array as Float32Array;
      const ca = colAttr.array as Float32Array;
      const history = trailHistoryRef.current;
      const posBuf = posBufRef.current;
      const colBuf = colBufRef.current;
      gl.readRenderTargetPixels(posRT, 0, 0, SIZE, SIZE, posBuf);
      if (colRT) gl.readRenderTargetPixels(colRT, 0, 0, SIZE, SIZE, colBuf);

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const i4 = i * 4;
        const hx = posBuf[i4], hy = posBuf[i4 + 1], hz = posBuf[i4 + 2];
        for (let t = TRAIL_LEN - 1; t > 0; t--) {
          const curr = (i * TRAIL_LEN + t) * 3;
          const prev = (i * TRAIL_LEN + t - 1) * 3;
          history[curr] = history[prev]; history[curr + 1] = history[prev + 1]; history[curr + 2] = history[prev + 2];
        }
        history[i * TRAIL_LEN * 3] = hx;
        history[i * TRAIL_LEN * 3 + 1] = hy;
        history[i * TRAIL_LEN * 3 + 2] = hz;
        for (let t = 0; t < TRAIL_LEN; t++) {
          const idx = i * TRAIL_LEN + t;
          const i3 = idx * 3;
          px[i3] = history[i3]; px[i3 + 1] = history[i3 + 1]; px[i3 + 2] = history[i3 + 2];
          ca[i3] = colBuf[i4]; ca[i3 + 1] = colBuf[i4 + 1]; ca[i3 + 2] = colBuf[i4 + 2];
        }
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }

    const camDist = zoomRef.current;
    camera.position.x += (Math.sin(orbit.theta) * Math.cos(orbit.phi) * camDist - camera.position.x) * 3 * dt;
    camera.position.y += (Math.sin(orbit.phi) * camDist - camera.position.y) * 3 * dt;
    camera.position.z += (Math.cos(orbit.theta) * Math.cos(orbit.phi) * camDist - camera.position.z) * 3 * dt;
    camera.lookAt(0, 0, 0);
  });

  return <points geometry={trailGeo} material={trailMat} />;
}
