// Procedural curtains: green emission at the lower rim, cooler blue and
// violet as density falls off. Parallel rays converge towards the zenith.
export const skyVertex = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0., 1.);
}`

export const skyFragment = `#version 300 es
precision highp float;
uniform vec4 frame;
uniform vec3 sky;
out vec4 result;

float hash(float x) {
  return fract(sin(mod(x, 317.) * 47.631) * 937.37);
}
float noise(float x) {
  float i = floor(x);
  return mix(hash(i), hash(i+1.), smoothstep(0.,1.,fract(x)));
}

vec3 curtain(vec2 p, float phase, float elevation, float intensity) {
  float t = sky.x * .3 + phase;
  float u = (p.x-.12) / (1.+.48*p.y) + .12 + .019*t;
  float fold = u * 8. + .69 * sin(u * 12. + t) + t*.55;
  float base = elevation + .06 * sin(fold) + .032 * sin(2.*fold+.48*t) +
    .018 * sin(4.*fold+t*.5) + .012 * noise(u*90.+.79*t);
  float y = base - p.y;
  float strand = noise(u*330.+t*2.) * .27 + noise(u*110.+t) * .5 + noise(u*31.-t*.6)*.5;
  float height = .06+.21*noise(u*19.-t*.65);
  float falloff = exp(-max(y,0.)*2.4/height);
  float rim = exp(-abs(y)*59.);
  vec3 hue = mix(vec3(.09,1.,.64), vec3(.1,.54,1.),smoothstep(.0,.07,y));
  hue = mix(hue,vec3(.65,.14,.92),smoothstep(.045,.19,y));
  float glow = exp(-abs(y)*14.);
  vec3 ray = hue*(.3+strand)*falloff * smoothstep(-.032,.023,y);
  return intensity * (.48*ray + .18*hue*rim + .12*glow*vec3(.12,.67,.91));
}

void main() {
  vec2 uv = (vec2(gl_FragCoord.x, sky.y-gl_FragCoord.y) - frame.xy) / frame.zw;
  float mobile = sky.z;
  if (uv.y > .56) discard;
  vec2 p = vec2((uv.x-.5)*mix(1.35,.95,mobile), uv.y-.1*mobile);
  vec3 c = curtain(p, 6.2, .17, .74) + curtain(p, 1.6, .295, .94) + curtain(p, 7.3, .328, .45);
  float wall = mix(.105,.31,mobile);
  float edge = (uv.y-wall)*mix(.298,.81,mobile);
  float occlusion = smoothstep(edge-.035,edge+.034,abs(uv.x-.5));
  float amount = smoothstep(0.,1.4,sky.x) * (1.-smoothstep(7.8,10.,sky.x));
  amount *= 1.-smoothstep(.285,.46,p.y);
  result = vec4(c * occlusion * amount, 1.);
}`
