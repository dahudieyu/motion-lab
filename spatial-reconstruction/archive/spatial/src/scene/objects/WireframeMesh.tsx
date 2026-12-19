export const branchReveal = /* glsl */ `
      float u = (position.x-extent.x)/extent.y;
      float edge = (1.-smoothstep(.0,.045,abs(reveal-u)))*mask*step(reveal,.998);
      alpha = mix(1.,mix(.025,1.,smoothstep(-.012,.012,reveal-u)),mask);
      pigment += vec3(1.,.54,.06)*edge*2.;
`;
