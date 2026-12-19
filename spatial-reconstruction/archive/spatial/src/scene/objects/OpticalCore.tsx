export const windField = /* glsl */ `
    float h = smoothstep(-.54,1.52,p.y);
    float flex = h*h + .17*motion.w;
    vec4 projected = projectionMatrix*modelViewMatrix*vec4(p,1.);
    vec2 offset = projected.xy/projected.w - cursor;
    float impulse = wind*exp(-6.*dot(offset,offset));
    float wave = sin(1.3*time + p.x*2.5 + p.z)*.035 + sin(2.4*time + 5.*p.y)*.014;
    p.x += flex*(wave+impulse*.19);
    p.y += flex*(.015*sin(p.x*3.+time*1.6) + impulse*.065);
    p.z += flex*.022*sin(p.y*5.+time);
`;
