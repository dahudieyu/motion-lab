export const palettes = [
  ["朱华", "Vermilion"], ["流银", "Mercury"], ["星尘", "Stardust"],
  ["琉璃", "Prism"], ["熔岩", "Magma"], ["万象", "Chimera"],
];
export const transitions = ["自动", "星环旋涡", "流光侵蚀", "激光切片", "逆旋叠影", "奇点爆发", "晶格星图", "落叶逆流", "光门折叠"];
export type TreeStyle = { palette:number; effect:number; revision:number; bloom:number };
export const morphShader = `
  uniform float progress, effect, bloom, salt, palette, previousPalette;
  const float PI = 3.14159265;
  mat2 turn(float a) {return mat2(cos(a),sin(a),-sin(a),cos(a));}
  float hash(float a) {return fract(sin(a)*4157.237);}
  vec3 surface(float id, vec3 base, vec3 p, float shine, float leaf, float limb) {
    if(id>4.5) id = floor(hash(limb*38.+salt)*5.);
    if(id<.5) return base;
    if(id<1.5) return vec3(.86,.92,1.)*(.033+shine*shine*1.9+pow(shine,9.)*1.65);
    if(id<2.5) return vec3(.22,.38,1.) + vec3(.9,.65,.58)*shine;
    if(id<3.5) {
      vec3 band = .5+.5*cos(vec3(.4,2.5,4.3)+p.y*3.+p.x*2.+shine*4.);
      return pow(band,vec3(2.))*1.3 + vec3(.25,.17,.36)*shine + .06;
    }
    float lava = pow(.5+.5*sin(p.y*32.+5.*sin(7.*p.x+time)+p.z*15.),9.);
    return vec3(.02,.008,.012)+vec3(1.,.073,.002)*(.08+lava*1.9+leaf*shine)
        + vec3(1.,.65,.02)*pow(lava,5.)*.63;
  }
`;

// Each branch has one stable direction. Transform that frame as a unit to keep forks together.
export const morphMotion = `
    float limb = dot(motion.xyz,vec3(3.2,8.9,1.3));
    float code = hash(limb);
    float t = progress;
    float beat = pow(max(0.,sin(t*PI)),2.);
    float change = smoothstep(.32,.68,t);
    float halo = 0.;
    p.xz *= .57+.43*bloom;
    p.y = -.39 + (p.y+.39)*(.72+.28*bloom);
    if (t<1.) {
      if (effect<1.5) {
        float a = code*6.28 + 7.*t;
        p = mix(p,vec3(cos(a)*1.41, .39*sin(a)+.34*motion.y, sin(a)*1.41)+p*.2,beat);
      } else if (effect<2.5) {
        float d = length(p)-2.8*t+.16;
        change = 1.-smoothstep(-.1,.1,d);
        halo = exp(-abs(d)*16.);
        p *= 1.+.12*halo;
      } else if (effect<3.5) {
        float d = p.y-(1.-abs(2.*t-1.))*4.8+2.3;
        halo = exp(-abs(d)*21.);
        change = step(.5,t);
        alpha *= mix(1.,.015,step(d,0.));
        #ifndef WOOD
          alpha = max(alpha, .94*step(d,0.));
        #endif
      } else if (effect<4.5) {
        p.xz = turn((code>.5?1.:-1.)*6.283*smoothstep(.0,1.,t))*p.xz;
        p += motion.xyz*beat*.48;
      } else if (effect<5.5) {
        p *= 1.-.96*smoothstep(.0,.41,t)+1.27*smoothstep(.48,.68,t)-.31*smoothstep(.68,1.,t);
        halo = exp(-abs(t-.53)*24.);
      } else if (effect<6.5) {
        float y = 2.*code-1.;
        vec3 star = vec3(cos(limb*8.)*sqrt(1.-y*y),y,sin(limb*8.)*sqrt(1.-y*y));
        p = mix(p,star*1.38+p*.12,beat);
        halo = beat*.9;
      } else if (effect<7.5) {
        p.y -= beat*(.65+code*1.02)*(.38+.62*motion.w);
        p.xz = turn(beat*code*2.8)*p.xz;
        p.x += beat*.31*sin(6.*t+limb);
      } else {
        float side = sign(motion.x);
        p.xz = turn(PI*side*beat)*p.xz;
        p.x += side*beat*.62;
        halo = exp(-abs(p.x)*6.)*beat;
      }
    }
    float shine = .4+.32*sin(limb+position.y*3.);
    #ifdef WOOD
      shine = clamp(abs(dot(N,normalize(vec3(.42,.53,.82)))),0.,1.);
      shine = mix(shine,abs(sin(shine*5.+.3*p.y)),.32);
    #endif
    vec3 from = surface(previousPalette,pigment,position,shine,motion.w,limb);
    vec3 to = surface(palette,pigment,position,shine,motion.w,limb);
    pigment = mix(from,to,change)+vec3(1.,.58,.16)*halo*2.;
    float stars = mix(float(previousPalette==2.),float(palette==2.),change);
    #ifdef WOOD
      alpha *= 1.-stars;
    #endif
    #ifdef DUST
      alpha *= .8+halo;
    #endif
`;
