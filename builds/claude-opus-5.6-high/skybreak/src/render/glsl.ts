/** Shared GLSL snippets. Everything outputs linear HDR; the pipeline tone-maps. */
export const SUN = (() => { const v = [0.52, 0.6, -0.61], l = Math.hypot(...v); return v.map((x) => x / l) as [number, number, number]; })();

export const NOISE = `
float sb_h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float sb_n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sb_h(i),sb_h(i+vec2(1,0)),f.x),mix(sb_h(i+vec2(0,1)),sb_h(i+vec2(1,1)),f.x),f.y);}
float sb_f(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*sb_n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
`;

export const SKY = `
const vec3 SUN_DIR=vec3(${SUN.map((v) => v.toFixed(5)).join(',')});
vec3 sb_sky(vec3 d){
  float y=max(d.y,0.);
  vec3 zen=vec3(.035,.20,.43),mid=vec3(.13,.47,.66),hor=vec3(.62,.80,.80);
  vec3 c=mix(hor,mid,smoothstep(0.,.24,y));c=mix(c,zen,smoothstep(.16,.85,y));
  float s=max(dot(d,SUN_DIR),0.);
  c+=vec3(1.,.72,.42)*(pow(s,6.)*.16+pow(s,48.)*.3)*(1.-y*.35);
  c=mix(c,vec3(.95,.80,.62),pow(s,3.)*.32*(1.-smoothstep(0.,.35,y)));
  return c;
}
`;
