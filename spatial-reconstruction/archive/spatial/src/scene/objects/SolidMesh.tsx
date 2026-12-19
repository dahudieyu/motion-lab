import { morphShader, morphMotion, type TreeStyle } from "../treeMorph";
import { releaseBranches } from "./ExplodeGuides";
import { branchReveal } from "./WireframeMesh";
import { dustMotion } from "./PointCloud";
import { windField } from "./OpticalCore";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { CoreGeometryData } from "../geometry/createCoreGeometry";
import type { TransitionController } from "../transitions/transitionController";


type Props = {
  style: TreeStyle;
  geometryData: CoreGeometryData;
  controller: TransitionController;
  reducedMotion: boolean;
};

// Shared wind field keeps leaves, branch lines and point samples registered.
const vertex = `
  attribute vec4 motion;
  attribute vec3 color;
  uniform float time, wind, spread, growth, separation, reveal, mask, dpr;
  uniform vec2 cursor, extent;
  varying vec3 pigment;
  varying float alpha;
  #ifdef DUST
    attribute vec3 seed;
  #endif
  ${morphShader}
  void main() {
    vec3 p = position;
${windField}
${releaseBranches}
    float root = 1.-smoothstep(-.43,-.16,position.y);
    float opening = mix(smoothstep(.15,.90,growth),smoothstep(.0,.5,growth),root);
    p.y = -.39 + (p.y+.39)*mix(.05,1.,opening);
    p.xz *= mix(.13,1.,opening);
    pigment = color;
    alpha = mix(1.,smoothstep(.65,1.,growth),motion.w);
    #ifdef WOOD
      vec3 N = normalize(normalMatrix*normal);
      float sun = dot(N,normalize(vec3(.46,.84,.39)));
      float light = .14+.93*max(0.,sun);
      if (motion.w > .5) {
        light = .31 + .78*abs(sun) + .22*h + .55*impulse;
        light *= .84 + .16*sin(3.*time+position.x*23.+position.y*34.);
      } else {
        light += .26*pow(1.-abs(N.z),3.);
        pigment += vec3(.022,.027,.065)*(1.-max(0.,sun));
      }
      pigment *= light;
    #else
${branchReveal}
${dustMotion}

    #endif
    ${morphMotion}
    vec4 mv = modelViewMatrix * vec4(p,1.);
    pigment *= clamp(1.+(mv.z+6.6)*.33,.55,1.5);
    gl_Position = projectionMatrix*mv;
  }
`;

const fragment = `
  varying vec3 pigment;
  varying float alpha;
  uniform float opacity;
  void main() {
    float a = opacity * alpha;
    #ifdef DUST
      a *= 1.-smoothstep(.18,.5,distance(gl_PointCoord,vec2(.5)));
    #endif
    if(a<.004) discard;
    gl_FragColor = vec4(pigment,a);
    #include <colorspace_fragment>
  }
`;

export function SolidMesh({ style, geometryData, controller, reducedMotion }: Props) {
  const { solid, points, wire, bounds } = geometryData;
  const refs = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const previous = useRef(new THREE.Vector2());
  const uniforms = useMemo(() => [0,1,2].map(() => ({
    time:{value:0}, wind:{value:0}, spread:{value:0}, growth:{value:1},
    separation:{value:0}, reveal:{value:1}, mask:{value:0}, dpr:{value:1},
    cursor:{value:new THREE.Vector2()}, extent:{value:new THREE.Vector2(bounds.minX,bounds.spanX)},
    opacity:{value:0}, bloom:{value:1}, progress:{value:1}, effect:{value:1},
    salt:{value:0}, palette:{value:0}, previousPalette:{value:0},
  })), [bounds]);
  const morph = useRef({ current:style.palette, old:style.palette, revision:style.revision, progress:1 });
  useFrame(({ pointer, gl }, delta) => {
    const dt = Math.min(delta,.08);
    const speed = THREE.MathUtils.clamp((pointer.x-previous.current.x)/Math.max(dt,.01)*.25,-1,1);
    previous.current.copy(pointer);
    const p = controller.params;
    const m = morph.current;
    if (m.revision !== style.revision) {
      m.revision = style.revision;
      m.old = m.current;
      m.current = style.palette;
      m.progress = reducedMotion ? 1 : 0;
    }
    m.progress = Math.min(1,m.progress+dt/2.4);
    const stars = THREE.MathUtils.lerp(Number(m.old===2),Number(m.current===2),
      THREE.MathUtils.smoothstep(m.progress,.32,.68));
    const slicing = style.effect===3 && m.progress<1;
    const alpha = [p.solidOpacity,Math.max(p.wireOpacity*.72,slicing ? .4 : 0),Math.max(p.pointOpacity,stars*p.solidOpacity,slicing ? .75 : 0)];
    refs.current.forEach((mat,i) => {
      if (!mat) return;
      mat.visible = alpha[i]>.003;
      const u = mat.uniforms;
      u.opacity.value = alpha[i];
      u.progress.value = m.progress;
      u.effect.value = style.effect;
      u.palette.value = m.current;
      u.previousPalette.value = m.old;
      u.salt.value = m.revision;
      u.bloom.value = style.bloom;
      if (!reducedMotion) u.time.value += dt;
      u.cursor.value.lerp(pointer,1-Math.exp(-dt*7));
      u.wind.value = reducedMotion ? 0 : THREE.MathUtils.damp(u.wind.value,speed,Math.abs(speed)>.1 ? 23 : 2.2,dt);
      u.spread.value = p.pointSpread;
      u.growth.value = 1-p.introOffset;
      u.separation.value = p.explodeAmount;
      u.reveal.value = p.scanReveal;
      u.mask.value = p.scanMask;
      u.dpr.value = gl.getPixelRatio();
    });
  });
  const shared = { vertexShader:vertex, fragmentShader:fragment, transparent:true };
  return (
    <>
      <mesh geometry={solid} frustumCulled={false}>
        <shaderMaterial {...shared} uniforms={uniforms[0]} defines={{WOOD:1}}
          ref={m=>{refs.current[0]=m;}} side={THREE.DoubleSide} forceSinglePass />
      </mesh>
      <lineSegments geometry={wire} frustumCulled={false} renderOrder={1}>
        <shaderMaterial {...shared} uniforms={uniforms[1]} depthWrite={false}
          ref={m=>{refs.current[1]=m;}} />
      </lineSegments>
      <points geometry={points} frustumCulled={false} renderOrder={2}>
        <shaderMaterial {...shared} uniforms={uniforms[2]} defines={{DUST:1}}
          ref={m=>{refs.current[2]=m;}} depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
    </>
  );
}
