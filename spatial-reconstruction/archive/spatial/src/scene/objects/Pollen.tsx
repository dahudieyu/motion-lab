import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createSeededRandom } from "../geometry/samplePoints";

// Screen-space particles stay behind the specimen even during an orbit or zoom.
export function Pollen({ reducedMotion }: { reducedMotion: boolean }) {
  const ref = useRef<THREE.ShaderMaterial>(null);
  const seeds = useMemo(() => {
    const random = createSeededRandom(348);
    return Float32Array.from({ length: 620 * 3 }, () => random());
  }, []);
  const uniforms = useMemo(() => ({
    cursor: { value: new THREE.Vector2() },
    time: { value: 0 },
    ratio: { value: 1 },
    dpr: { value: 1 },
  }), []);

  useFrame(({ pointer, size, gl }, delta) => {
    if (!ref.current) return;
    const u = ref.current.uniforms;
    u.ratio.value = size.width / size.height;
    u.dpr.value = gl.getPixelRatio();
    if (reducedMotion) return;
    u.time.value += Math.min(delta, 0.05);
    u.cursor.value.lerp(pointer, 1 - Math.exp(-delta * 5));
  });

  return (
    <points frustumCulled={false} renderOrder={-5}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[seeds, 3]} />
      </bufferGeometry>
      <shaderMaterial
        ref={ref} uniforms={uniforms} transparent depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexShader={`
          uniform float time, ratio, dpr;
          varying float seed;
          uniform vec2 cursor;
          varying float brightness;
          void main(){
            float r = position.z;
            seed = r;
            float lift = r > .72 ? 1.8 : -.55;
            vec2 p = position.xy * 2.2 - 1.1;
            p.y = mod(p.y + 1.1 + time * lift * (.007 + .016*r), 2.2) - 1.1;
            p.x += .028*sin(time*.4 + r*40.);
            vec2 d = (p - cursor)*vec2(ratio,1.);
            float influence = exp(-10.*dot(d,d));
            p += vec2(-d.y/ratio,d.x)*influence*.94;
            brightness = (.10 + .32*r + influence*.6)*(.72+.28*sin(time+r*285.));
            gl_Position = vec4(p, .999, 1.);
            gl_PointSize = dpr * (1.4 + 2.*r + 7.*pow(r,36.) + 4.*influence);
          }
        `}
        fragmentShader={`
          varying float seed;
          varying float brightness;
          void main(){
            float a = 1. - smoothstep(.0,.5,length(gl_PointCoord-.5));
            vec3 tint = seed > .72 ? vec3(1.,.64,.19) : vec3(.84,.8,.74);
            gl_FragColor=vec4(tint,a*a*brightness);
          }
        `}
      />
    </points>
  );
}
