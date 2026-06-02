'use client';

import { Canvas } from '@react-three/fiber';
import { SingleHandData } from '@/lib/gesture';
import GPUParticles from './GPUParticles';
import Effects from './Effects';

interface Props {
  singleHand: SingleHandData;
}

export default function Scene({ singleHand }: Props) {
  return (
    <Canvas
      camera={{ position: [0, 0, 12], fov: 60, near: 0.1, far: 100 }}
      gl={{ antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }}
      dpr={[1, 2]}
      style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%' }}
    >
      <color attach="background" args={['#020008']} />
      <GPUParticles singleHand={singleHand} />
      <Effects />
    </Canvas>
  );
}
