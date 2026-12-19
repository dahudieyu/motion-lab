export const dustMotion = /* glsl */ `
      #ifdef DUST
        float phase = time*.8 + seed.x*8.;
        p += spread*(seed*.56 + vec3(sin(phase),cos(phase*.64),sin(phase*.54))*.22);
        pigment += vec3(.22,.075,.012);
        gl_PointSize = dpr*(1.4+seed.y*.7+edge*2.5);
      #endif
`;
