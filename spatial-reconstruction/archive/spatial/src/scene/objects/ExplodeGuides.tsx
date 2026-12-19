import { SCENE_CONFIG } from "@/config/scene";

export const releaseBranches = /* glsl */ `
    float release = smoothstep(.0,1.,separation);
    p += release * motion.xyz * ${SCENE_CONFIG.explode.distance};
`;
