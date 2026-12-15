import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from 'three'
import { V } from './geometry'

// A surrounding sky with a cratered moon, stellar field and moving curtains.
// Everything is a function of the viewing direction, including during orbit.
export function sky() {
  return new Mesh(
    new SphereGeometry(146, 36, 24),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: {
        clock: { value: 0 },
        samples: { value: 9 },
        aurora: { value: 0 },
        moon: { value: V(0.4, 0.22, -1) },
        sun: { value: V(0, 1, 0) },
      },
      vertexShader: `
    varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
      fragmentShader: `
    varying vec3 ray;
    uniform float clock,aurora,samples;
    uniform vec3 moon,sun,solarColor;
    uniform float daylight,twilight;
    float hash(vec2 p) {
      vec3 q=fract(vec3(p.xyx)*.1031);
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p) {
      vec2 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    float cloud(vec2 p) {
      return noise(p)*.49+noise(p*2.06)*.25+noise(p*4.1)*.16+noise(p*8.22)*.1;
    }
    // Integrate single scattering through two exponential density layers.
    // World radii and path lengths in this pass are in kilometres.
    vec3 scatter(vec3 eye) {
      const float surface=6371.;
      const vec3 rayleigh=vec3(.0058,.01355,.0331);
      const vec3 mie=vec3(.0041);
      float up=max(eye.y,.0015);
      float horizon=surface*up;
      float lengthToSpace=sqrt(horizon*horizon+surface*90.+2025.)-horizon;
      vec2 optical=vec2(0.);
      vec3 air=vec3(0.),dust=vec3(0.);
      vec3 origin=vec3(0.,surface,0.);
      float start=0.;
      for(int i=0;i<9;i++){
        if(float(i)>=samples)break;
        float t=(float(i)+1.)/samples;
        float end=t*t*lengthToSpace;
        float width=end-start;
        float mid=(end+start)*.5;
        vec3 pos=origin+vec3(eye.x,up,eye.z)*mid;
        float radius=length(pos);
        float altitude=max(radius-surface,0.);
        vec2 density=exp(-altitude/vec2(8.,1.2));
        float cosine=dot(pos/radius,sun);
        float above=cosine+sqrt(2.*altitude/surface);
        vec2 mass=vec2(8.,1.2)*density/sqrt(vec2(.00135,.00022)+max(cosine,.0)*max(cosine,.0));
        vec2 path=optical+.5*width*density+mass;
        vec3 trans=exp(-rayleigh*path.x-mie*path.y*1.1)*smoothstep(-.009,.012,above);
        air+=trans*density.x*width;
        dust+=trans*density.y*width;
        optical+=width*density;
        start=end;
      }
      float mu=dot(sun,eye);
      const float g=.79;
      float rayPhase=.0596831*(1.+mu*mu);
      float miePhase=.0795775*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);
      vec3 energy=rayleigh*air*rayPhase+mie*dust*miePhase;
      energy+=vec3(.006,.0085,.014)*(1.+exp(-up*5.));
      return pow(1.-exp(-energy*19.),vec3(.55));
    }
    float stars(vec2 uv,float detail,float density) {
      vec2 grid=uv*detail;
      vec2 s=floor(grid);
      float m=hash(s);
      vec2 point=fract(grid)-.14-.72*vec2(hash(s+14.),hash(s+61.));
      float d=length(point);
      float k=pow(.6+.4*sin(clock*.83+413.*m),2.);
      return step(1.-density,m)*(.37+.53*k)*(exp(-d*d*390.)+.16*exp(-16.*d));
    }
    vec3 curtain(vec2 p,float layer) {
      float t=.19*clock+layer;
      float u=p.x-.29*p.y+.046*t;
      float phase=u*6.+.94*sin(u*9.+t)+.25*sin(u*17.+t);
      float base=.119+.064*sin(phase+t)+.043*sin(2.*phase-t*.47)+.014*noise(vec2(u*60.,t));
      float y=p.y-base;
      float ray=noise(vec2(u*300.,t))*.45+noise(vec2(u*98.,t))*.49;
      float falloff=exp(-max(y,0.)*(9.+9.*noise(vec2(u*20.,t))));
      vec3 hue=mix(vec3(.04,.88,.68),vec3(.19,.42,.96),smoothstep(.0,.13,y));
      hue=mix(hue,vec3(.84,.29,1.),smoothstep(.1,.22,y));
      return hue*(.27+ray)*falloff*smoothstep(-.026,.01,y)+hue*.19*exp(-abs(y)*41.);
    }
    void main(){
      vec3 d=normalize(ray);
      float height=max(d.y,0.);
      vec2 p=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));
      float horizon=exp(-height*6.35);
      vec3 c=mix(vec3(.009,.022,.097),vec3(.267,.47,.78),horizon);
      c+=vec3(.1,.125,.234)*exp(-abs(height-.112)*7.6);
      vec2 puff=vec2(p.x*4.-clock*.0018,14.*p.y);
      float mist=smoothstep(.35,.73,cloud(puff));
      c+=vec3(.12,.125,.17)*mist*horizon;
      c+=vec3(.15,.22,.32)*pow(cloud(vec2(p.x*6.,p.y*8.)+4.),3.);
      float dots=stars(p,37.,.164)+stars(p,95.,.22)*.86+stars(p,164.,.17)*.65;
      c*=vec3(.46,.59,.74);
      c+=dots*vec3(.9,.97,1.2)*smoothstep(.015,.198,height);
      c+=(curtain(p,1.1)+curtain(p+vec2(.13,-.075),6.3)*.72)*(.052+aurora*.92);
      vec3 m=normalize(moon);
      float r=distance(m,d)*49.;
      c+=vec3(.46,.56,.74)*(.64*exp(-max(0.,r-1.)*1.73)+.32*exp(-.185*r));
      if(r<1.04) {
        float rock=cloud(43.*d.xy+7.)*.6+cloud(129.*d.xy)*.38;
        vec3 lunar=vec3(.6,.69,.82)+vec3(.48,.45,.37)*(rock-.12);
        lunar+=.14*smoothstep(.85,1.,r);
        c=mix(c,lunar,1.-smoothstep(.967,1.,r));
      }
      float proximity=max(0.,dot(sun,d));
      float glow=pow(proximity,13.);
      vec3 day=daylight>.002?scatter(d):vec3(0.);
      // Wind draws thin cirrus across the sun. Densities sampled a little
      // towards the light give each cloud a silver rim and a cool underside.
      vec2 sheet=d.xz/(.055+height)*.96;
      sheet.x+=clock*.0028;
      vec2 flow=vec2(cloud(sheet*.5),cloud(sheet*.71+8.));
      sheet+=flow*.62;
      float bank=cloud(sheet)+cloud(sheet*4.3-clock*.002)*.27+noise(sheet*31.)*.035;
      float sunward=cloud(sheet+sun.xz*.14);
      float edge=smoothstep(.0,.22,bank-.12-sunward);
      float cover=smoothstep(.58,.83,bank);
      vec3 under=mix(day*.63,vec3(.52,.61,.74),daylight*.65);
      vec3 cloudLight=mix(under,solarColor*(.85+.35*glow),.21+.55*edge);
      cloudLight+=solarColor*glow*.4*(1.-cover);
      day=mix(day,cloudLight,cover*.85);
      float disk=distance(sun,d);
      day+=solarColor*(.69*exp(-disk*20.)+1.42*(1.-smoothstep(.009,.0105,disk)))*(1.-cover*.89);
      c*=1.-cover*.34;
      c+=vec3(.046,.086,.129)*cover*(.32+exp(-r*.31));
      c=mix(c,day,smoothstep(.01,1.,daylight));
      c+=twilight*(.12+.88*glow)*vec3(.97,.38,.093)*exp(-height*4.3)*.6;
      gl_FragColor=vec4(c,1.);
    }`,
    }),
  )
}
