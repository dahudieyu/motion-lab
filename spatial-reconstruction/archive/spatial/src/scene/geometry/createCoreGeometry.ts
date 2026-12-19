import * as THREE from "three";
import { SCENE_CONFIG } from "@/config/scene";
import { createSeededRandom } from "./samplePoints";

const V = THREE.Vector3;
type Vec = THREE.Vector3;
const up = new V(0, 1, 0);
const tau = 2 * Math.PI;

// Wood, leaf and twig vertices share the displacement of their parent limb.
function batch() {
  const positions: number[] = [], colors: number[] = [], motion: number[] = [];
  const indices: number[] = [];
  function add(p: Vec, color: THREE.Color, shift: Vec, leaf = 0) {
    positions.push(p.x, p.y, p.z);
    colors.push(color.r, color.g, color.b);
    motion.push(shift.x, shift.y, shift.z, leaf);
    return positions.length / 3 - 1;
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    g.setAttribute("motion", new THREE.Float32BufferAttribute(motion, 4));
    if (indices.length) {
      g.setIndex(indices);
      g.computeVertexNormals();
    }
    return g;
  }
  return { add, finish, indices, positions, colors, motion };
}

export function createCoreGeometry(pointCount: number) {
  const random = createSeededRandom(SCENE_CONFIG.pointCloud.seed);
  const signed = () => random() * 2 - 1;
  const radial = (a: number) => new V(Math.cos(a), 0, Math.sin(a));
  const mesh = batch(), veins = batch(), cloud = batch();
  const ivory = new THREE.Color("#ffe3b0"), bark = new THREE.Color("#987058");
  const line = new THREE.Color("#ffe0a6");
  const pigments = ["#9c1b20","#cb2d19","#f3491e","#ff812b","#ffc34e","#fff1a6"].map(c => new THREE.Color(c));
  const { branches, roots } = SCENE_CONFIG.geometry;
  let shift = new V();

  // Parallel transport keeps the cross section stable at bends and vertical tangents.
  function limb(path: Vec[], r0: number, r1: number, sides = 5) {
    let axis = new V(0, 0, 1);
    const shade = bark.clone().lerp(ivory, .48 + .52 * random());
    for (let i = 0; i < path.length; i++) {
      const tangent = path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(0,i-1)]).normalize();
      if (Math.abs(axis.dot(tangent)) > .99) axis = new V(1,0,0);
      const second = new V().crossVectors(tangent, axis).normalize();
      axis = new V().crossVectors(second, tangent).normalize();
      const radius = THREE.MathUtils.lerp(r0, r1, i/(path.length-1));
      const first = mesh.positions.length/3;
      for (let j = 0; j < sides; j++) {
        const a = tau*j/sides;
        const p = path[i].clone().addScaledVector(axis,radius*Math.cos(a)).addScaledVector(second,radius*Math.sin(a));
        mesh.add(p, shade, shift);
        if (i) {
          const x = first+j, y = first+(j+1)%sides;
          mesh.indices.push(x-sides,y-sides,x, x,y-sides,y);
        }
      }
      if (i) {
        veins.add(path[i-1],line,shift);
        veins.add(path[i],line,shift);
      }
    }
  }

  function leaf(origin: Vec, hue: number) {
    const a = random()*tau;
    const direction = radial(a).addScaledVector(up, signed()*1.4).normalize();
    const length = .036 + random()*.074;
    const spread = new V().crossVectors(direction,up).normalize().applyAxisAngle(direction, random()*Math.PI);
    const mid = origin.clone().addScaledVector(direction,length*.46);
    const tip = origin.clone().addScaledVector(direction,length).addScaledVector(up,-.014);
    const pigment = pigments[Math.min(5,Math.max(0,Math.floor(hue+signed()*1.65)))];
    const start = mesh.add(origin,pigment,shift,1);
    mesh.add(mid.clone().addScaledVector(spread,.22*length),pigment,shift,1);
    mesh.add(tip,pigment,shift,1);
    mesh.add(mid.addScaledVector(spread,-.22*length),pigment,shift,1);
    mesh.indices.push(start,start+1,start+2,start,start+2,start+3);
  }

  function fork(start: Vec, dir: Vec, length: number, radius: number, depth: number, root: boolean) {
    const path = [start];
    const steps = depth > 2 ? 8 : 4;
    const endDir = dir.clone();
    for (let i=1;i<=steps;i++) {
      endDir.addScaledVector(radial(random()*tau),.18);
      endDir.y += (root ? -.12 : .055) + signed()*.12;
      endDir.normalize();
      path.push(path[i-1].clone().addScaledVector(endDir,length/steps));
    }
    limb(path,radius,depth ? radius*.62 : .00045,depth>2 ? 8 : 4);
    if (!root && depth <= 1) {
      const hue = (depth ? 1.4 : 2.6) + signed() + path[steps].y*.65;
      for (let i=0; i<(depth ? 8 : 20);i++) {
        const p = path[1+Math.floor(random()*steps)].clone();
        p.addScaledVector(radial(random()*tau),random()*.055);
        p.y += signed()*.04;
        leaf(p,hue);
      }
    }
    if (!depth) return;
    const lateral = new V().crossVectors(endDir,up).normalize();
    const split = .42 + .5*random();
    for (const sign of [-1,1]) {
      const child = endDir.clone().addScaledVector(lateral,sign*split);
      child.y += .48*signed();
      fork(path[sign===1 ? steps : steps-1],child.normalize(),length*(.62+.19*random()),radius*.65,depth-1,root);
    }
  }

  // Broad, tiered crown. Each leader has a designed silhouette before it forks.
  const collar = new V(0,-.39,0);
  function bough(control: Vec[], width: number, end: number, ribs: number) {
    const path = new THREE.CatmullRomCurve3(control).getPoints(28);
    limb(path,width,end,10);
    for (let j=0;j<ribs;j++) {
      const strand = path.map((p,i)=>{
        const t=i/28;
        const axis=path[Math.min(28,i+1)].clone().sub(path[Math.max(0,i-1)]).normalize();
        const offset = new V().crossVectors(axis,new V(.2,.1,1)).normalize();
        offset.applyAxisAngle(axis,j*tau/ribs+2.8*t+.45*Math.sin(6*t+j));
        return p.clone().addScaledVector(offset,.91*THREE.MathUtils.lerp(width,end,t));
      });
      limb(strand,.26*width,.13*end,5);
    }
    return path;
  }
  bough([collar,new V(-.02,-.21,.03),new V(.035,-.02,0),new V(0,.16,0)],.17,.096,11);
  // The first seven limbs frame the frontal negative spaces. Rear tiers add depth in orbit.
  const outline = [
    [-1.22,.14,-.04], [1.16,.22,.05], [-.83,.69,.06], [.77,.78,-.08],
    [-.44,1.03,-.11], [.36,1.07,.12], [.02,1.34,-.02],
  ];
  for(let i=0;i<branches;i++) {
    const a = i*2.39996;
    const [x,y,z] = outline[i] ?? [
      Math.cos(a)*(.55+.47*random()),.19+random()*.78,
      (i%2 ? 1:-1)*(.48+.54*random()),
    ];
    const target = new V(x,y,z);
    const start = new V(.03*signed(),-.22+Math.min(y,.95)*.21,.03*signed());
    const side = Math.sign(x);
    shift = target.clone().normalize();
    const path = bough([start,
      new V(x*.19,-.02+y*.19,z*.12),
      new V(x*.48+.064*side,y*.67,z*.37+.06*signed()),
      new V(x*.77-.05*side,y*.76,z*.84),target],
      i<7 ? .104 : .057,.018,i<7 ? 5 : 2);
    for (const k of [17,23,28]) {
      const direction = new V(.48*side+signed()*.4,.48+random()*.45,z*.4+signed()*.6).normalize();
      fork(path[k],direction,.127+.055*random(),.02,k===28 ? 4 : 3,false);
    }
  }
  for(let i=0;i<roots;i++) {
    const a = tau*i/roots+.11*signed();
    const dir = radial(a);
    const side = radial(a+Math.PI/2);
    const reach = .55+.59*random();
    const drop = 1.43-.62*reach+.13*signed();
    const at = (t:number,y:number,s:number) =>
      collar.clone().addScaledVector(dir,reach*t).addScaledVector(side,s).addScaledVector(up,-y);
    shift = dir.clone().addScaledVector(up,-.6).normalize();
    const path = bough([at(.02,-.12,0),at(.23,.01,.07),at(.59,.095,.11*signed()),
      at(.86,.23,-.09),at(1,.41,.04),at(1.04,drop*.67,.12),at(1.11,drop,0)],
      .089+.023*random(),.009,3);
    for(const k of [10,16,21,27]) {
      const child = dir.clone().multiplyScalar(.52).addScaledVector(side,signed()*.9);
      child.y = k<15 ? -.22 : -.87;
      fork(path[k],child.normalize(),.13+.06*random(),.02,3,true);
    }
  }
  const solid = mesh.finish(), wire = veins.finish();
  solid.computeBoundingBox();
  const box = solid.boundingBox!;
  const bounds = {
    minX:box.min.x, maxX:box.max.x, minY:box.min.y, maxY:box.max.y,
    minZ:box.min.z, maxZ:box.max.z, spanX:box.max.x-box.min.x,
  };

  // Sample actual branches as well as foliage so that fine roots survive the point budget.
  const p = new V(), c = new THREE.Color();
  for (let i=0;i<pointCount;i++) {
    const source = random() < .46 ? veins : mesh;
    const k = Math.floor(random()*source.positions.length/3);
    p.fromArray(source.positions,3*k);
    c.fromArray(source.colors,3*k);
    shift.fromArray(source.motion,4*k);
    cloud.add(p,c,shift,source.motion[4*k+3]);
  }
  const points = cloud.finish();
  const seed = Float32Array.from({length:pointCount*3},signed);
  points.setAttribute("seed",new THREE.BufferAttribute(seed,3));
  return { solid, wire, points, bounds, dispose() {
    solid.dispose(); wire.dispose(); points.dispose();
  }};
}
export type CoreGeometryData = ReturnType<typeof createCoreGeometry>;
