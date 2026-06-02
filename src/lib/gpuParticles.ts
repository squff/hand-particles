import * as THREE from 'three';
import { getLovePointsArray } from './loveShape';
import { Gesture, CONFIG, GESTURE_COLORS } from './gestureConfig';

export const SIZE = 256;
export const PARTICLE_COUNT = SIZE * SIZE;

export function createPositionShader(): string {
  return `
    uniform float uTime;
    uniform float uDelta;
    void main() {
      vec2 uv = gl_FragCoord.xy / resolution.xy;
      vec4 pos = texture2D(texturePosition, uv);
      vec4 vel = texture2D(textureVelocity, uv);
      pos.xyz += vel.xyz * uDelta * 60.0;
      float r = length(pos.xy);
      if (r > 18.0) { pos.xy *= 18.0 / r; }
      if (abs(pos.z) > 8.0) { pos.z = sign(pos.z) * 8.0; }
      pos.w += uDelta;
      if (pos.w > vel.w) {
        float angle = uv.x * 3.14159 * 2.0 * 8.0;
        float radius = sqrt(uv.y) * 12.0;
        pos.x = cos(angle + radius * 1.2) * radius;
        pos.y = sin(angle + radius * 1.2) * radius;
        pos.z = (uv.x - 0.5) * radius * 0.1;
        pos.w = 0.0;
      }
      gl_FragColor = pos;
    }
  `;
}

export function createVelocityShader(): string {
  return `
    uniform float uTime;
    uniform float uDelta;
    uniform vec3 uHandPos;
    uniform int uGesture;
    uniform sampler2D uHeartTex;

    vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
    vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
    vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
    vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}

    float snoise(vec3 v){
      const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
      vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
      vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;
      vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
      vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
      i=mod289(i);
      vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
      float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
      vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
      vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
      vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
      vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
      vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
      vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
      vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
      p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
      vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
      return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
    }

    vec3 curlNoise(vec3 p){
      float e=0.001;
      float n1=snoise(p+vec3(0,e,0)),n2=snoise(p-vec3(0,e,0));
      float n3=snoise(p+vec3(0,0,e)),n4=snoise(p-vec3(0,0,e));
      float n5=snoise(p+vec3(e,0,0)),n6=snoise(p-vec3(e,0,0));
      return normalize(vec3((n1-n2)-(n3-n4),(n3-n4)-(n5-n6),(n5-n6)-(n1-n2)));
    }

    void main(){
      vec2 uv=gl_FragCoord.xy/resolution.xy;
      vec4 pos=texture2D(texturePosition,uv);
      vec4 vel=texture2D(textureVelocity,uv);
      vec3 v=vel.xyz;

      float baseMul = uGesture >= 0 ? 0.3 : 1.0;
      vec3 cn=curlNoise(pos.xyz*0.15+uTime*0.02);
      v+=cn*0.8*uDelta*baseMul;

      float angle=atan(pos.y,pos.x);
      v+=vec3(-sin(angle),cos(angle),0.0)*0.5*uDelta*baseMul;
      v.z-=pos.z*0.1*uDelta;

      vec3 cn2 = uGesture == 1 ? curlNoise(pos.xyz*0.3+uTime) : vec3(0.0);

      if(uGesture>=0){
        vec3 dx=uHandPos-pos.xyz;
        float dist=length(dx)+0.01;
        vec3 n=dx/dist;
        vec3 tangent=vec3(-n.y,n.x,0.0);

        if(uGesture==0){
          vec4 heart=texture2D(uHeartTex,uv);
          vec3 target=uHandPos+heart.xyz;
          vec3 error=target-pos.xyz;
          float k=2.0;
          float damp=2.0*sqrt(k);
          v+=error*k*uDelta;
          v*=1.0/(1.0+damp*uDelta);
        }else if(uGesture==1){
          v-=n*4.0*uDelta;
          v+=cn2*2.0*uDelta;
        }else if(uGesture==2){
          v+=tangent*4.0*uDelta;
          v+=n*1.5*uDelta;
        }else if(uGesture==3){
          v+=n*3.0*uDelta;
          v+=tangent*7.0*uDelta;
          v.z+=sin(dist+uTime)*2.0*uDelta;
        }
      }

      v*=0.975;
      vel.xyz=v;
      gl_FragColor=vel;
    }
  `;
}

export function createColorShader(): string {
  return `
    uniform int uGesture;
    uniform vec3 uTargetColor;
    uniform vec3 uBaseColor;
    uniform float uDelta;

    void main() {
      vec2 uv = gl_FragCoord.xy / resolution.xy;
      vec4 col = texture2D(textureColor, uv);
      vec3 target = uGesture >= 0 ? uTargetColor : uBaseColor;
      col.rgb += (target - col.rgb) * min(1.0, 3.0 * uDelta);
      gl_FragColor = col;
    }
  `;
}

const heartArray = getLovePointsArray();

export function createHeartTexture(): THREE.DataTexture {
  const data = new Float32Array(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const i4 = i * 4;
    const h = heartArray[i % heartArray.length];
    data[i4] = h[0];
    data[i4 + 1] = h[1];
    data[i4 + 2] = Math.sin(i * 0.1) * 0.15;
    data[i4 + 3] = 1;
  }
  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  return tex;
}

export function createGalaxyInit(): Float32Array {
  const data = new Float32Array(PARTICLE_COUNT * 4);
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const i4 = i * 4;
    const arm = i % 2;
    const r = Math.sqrt(Math.random()) * 12;
    const theta = r * 1.2 + arm * Math.PI + (Math.random() - 0.5) * 0.6;
    const spread = 0.3 + r * 0.08;
    data[i4] = Math.cos(theta) * r;
    data[i4 + 1] = Math.sin(theta) * r;
    data[i4 + 2] = (Math.random() - 0.5) * spread * 2;
    data[i4 + 3] = Math.random() * 5;
  }
  return data;
}

export function createVelocityInit(): Float32Array {
  const data = new Float32Array(PARTICLE_COUNT * 4);
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    data[i * 4 + 3] = 3 + Math.random() * 5;
  }
  return data;
}

export function createColorInit(): Float32Array {
  const data = new Float32Array(PARTICLE_COUNT * 4);
  const base = GESTURE_COLORS[Gesture.NONE];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const i4 = i * 4;
    const t = Math.random();
    if (t < 0.5) {
      data[i4] = 0.25 + Math.random() * 0.15;
      data[i4 + 1] = 0.35 + Math.random() * 0.2;
      data[i4 + 2] = 0.85 + Math.random() * 0.15;
    } else if (t < 0.8) {
      data[i4] = 0.5 + Math.random() * 0.2;
      data[i4 + 1] = 0.25 + Math.random() * 0.15;
      data[i4 + 2] = 0.85 + Math.random() * 0.15;
    } else {
      data[i4] = 0.7 + Math.random() * 0.3;
      data[i4 + 1] = 0.6 + Math.random() * 0.3;
      data[i4 + 2] = 1.0;
    }
    data[i4 + 3] = 1;
  }
  return data;
}
