import { DoubleSide, ShaderMaterial } from 'three'

// Lighting is expressed in display space, with a cool sky fill, moonlight,
// short-range amber bounce from the strings, and reflections on blown glass.
export function surfaces(studio = false) {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: { studio: { value: studio }, opacity: { value: 1 } },
    vertexShader: `
      attribute vec4 pigment;
      varying vec4 tint;
      varying vec3 point,N;
      void main() {
        tint=vec4(pigment.rgb/16384.,pigment.a);
        mat4 world = modelMatrix;
        #ifdef USE_INSTANCING
          world *= instanceMatrix;
        #endif
        N=mat3(world)*normal;
        vec4 p=world*vec4(position,1.);
        point=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }
    `,
    fragmentShader: `
      uniform bool studio;
      uniform float opacity,daylight,twilight,texel;
      uniform vec3 lightAxis,solarColor;
      uniform mat4 lightProjection;
      uniform sampler2D shadowAtlas;
      varying vec4 tint;
      varying vec3 point,N;
      float saturate(float x){return clamp(x,0.,1.);}
      float grain(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float field(vec2 p){
        vec2 a=floor(p),t=fract(p);
        t=t*t*(3.-2.*t);
        return mix(mix(grain(a),grain(a+vec2(1,0)),t.x),mix(grain(a+vec2(0,1)),grain(a+1.),t.x),t.y);
      }
      float visibility(vec3 p,vec3 n){
        if(texel==0.)return 1.;
        vec3 uv=(lightProjection*vec4(p+n*.022,1.)).xyz*.5+.5;
        float edge=max(abs(uv.x-.5),abs(uv.y-.5));
        if(edge>=.495)return 1.;
        float sum=0.;
        float bias=.00021+.00035*(1.-abs(dot(n,lightAxis)));
        for(int i=0;i<9;i++){
          float a=float(i)*2.39996;
          vec2 dir=vec2(sin(a),cos(a))*sqrt(float(i))*.63;
          sum+=step(uv.z-bias,texture2D(shadowAtlas,uv.xy+texel*dir).x);
        }
        return mix(sum/9.,1.,smoothstep(.43,.495,edge));
      }
      vec3 reflected(vec3 r,vec3 base,float gloss){
        float horizon=smoothstep(-.17,.09,r.y);
        float night=smoothstep(.06,.85,r.y);
        vec3 c = mix(vec3(.31,.42,.57),vec3(.03,.06,.1),horizon);
        c += vec3(.22,.38,.63)*night;
        c += vec3(1.,.73,.43)*pow(max(0.,dot(r,normalize(vec3(-.68,.68,.34)))),26.)*1.48;
        c += vec3(.82,.91,1.)*pow(max(0.,dot(r,normalize(vec3(.43,.52,.77)))),130.)*2.4;
        float lon=atan(r.x,r.z);
        vec2 cell=vec2(lon*4.2,(r.y+.015*cos(16.*lon))*15.);
        float grid=1.-smoothstep(.12,.29,length(fract(cell)-.5));
        c+=vec3(1.,.72,.42)*grid*step(.47,grain(floor(cell)))*exp(-abs(r.y)*3.8)*2.;
        c+=vec3(.54,.74,1.)*.7*exp(-abs(r.y+.17)*13.);
        return c*mix(.95*base+.13,vec3(1.),gloss);
      }
      void main(){
        vec3 p=point, v=normalize(cameraPosition-p), n=normalize(N);
        vec3 base=tint.rgb;
        float mat=floor(tint.w+.5);
        if(dot(n,v)<0. && mat!=4.) n=-n;
        vec3 key=studio?normalize(vec3(.6,.96,-.52)):lightAxis;
        float visible=studio||mat==5.||mat==7.?1.:visibility(p,n);
        vec3 warm=vec3(1.,.56,.21);
        float top=saturate(.49+.5*n.y);
        float side=saturate(dot(n,key));
        float front=saturate(dot(n,normalize(vec3(-.48,.87,.65))));
        float radius=length(p.xz);
        float distanceToEye=length(cameraPosition-p);

        float nearTree=saturate(1.1-radius*.21);
        float light=0.;
        if(radius<4.3 && p.y>.4 && p.y<8.55 && !studio){
          float a=atan(p.x,p.z);
          float band=floor((p.y-1.42)/.848+.5);
          float level=(p.y-1.42-(.146+.028*cos(band))*cos(6.*(a+.157*band))-.082*sin(3.*a+band)-.043*sin(a*2.+band*.79))/.848;
          float sy=abs(fract(level+.5)-.5);
          float shell=abs(radius-(7.53-p.y)*.421-.12);
          float glints=.86+.14*cos(a*33.);
          light=glints*.68*exp(-4.2*sy-1.7*shell)+.24*nearTree;
        }
        vec3 sun=vec3(.74,.87,1.)*side*visible;
        vec3 direct=solarColor;
        vec3 diffused=mix(vec3(.515,.649,.812),vec3(.44,.438,.619),twilight);
        float occlusion=.62+.38*visible;
        float rim=pow(1.-saturate(dot(n,v)),3.);
        vec3 c=base*(vec3(.32,.38,.48)+.24*top+sun*.56+front*.32+warm*light*.85);
        if(studio)c=base*(.78+.28*front+.15*top+.28*side);
        if(mat==1. || mat==2.){
          vec3 r=reflect(-v,n);
          float spec=pow(max(0.,dot(r,key)),95.);
          vec3 reflection=reflected(r,base,mat==1.?.1:.55);
          if(mat==1.) c=base*(.19+.47*top+.18*side+.16*front)+reflection*.87;
          else c=base*(.15+.57*side+.33*front+.4*saturate(-n.y)) + reflection*(.27+.38*rim);
          c += rim*vec3(.63,.65,.71)*.58+spec*1.6+vec3(1.,.8,.54)*pow(saturate(dot(r,normalize(vec3(-.4,.46,.79)))),110.)*1.22;
        }
        if(mat==3.){
          vec3 ice = mix(vec3(.13,.22,.42),vec3(.62,.78,.95),top) + .21*sun + .08*front;
          float shade=.72+.28*smoothstep(.0,1.4,radius);
          c=base*ice*shade+light*vec3(.62,.32,.08)+vec3(.13,.18,.22)*rim;
          if(studio)c=base*(.67+.26*top+.1*front);
        }
        if(mat==4.){
          c=base*(.32+.38*top+.21*front+.32*sun);
          c+=warm*light*vec3(.21,.17,.1)+vec3(.02,.05,.055)*rim;
        }
        if(mat==5.) {
          c=base;
          if(!studio&&radius>16.) {
            float pane=field(vec2(dot(p.xz,vec2(1.1,.91)),p.y)*1.5);
            float curtain=sin(29.*(p.x+p.z)+pane);
            c*=.73+.29*pane+.076*curtain;
            c=mix(c,vec3(.28,.36,.42)+vec3(.13,.2,.24)*pane,daylight*.94);
          }
        }
        if(mat==9.){
          float face=abs(dot(n,v));
          float frost=field(vec2(p.x+p.z,p.y)*31.);
          vec3 glass=mix(vec3(.59,.209,.056),vec3(1.,.875,.53),pow(face,3.3));
          c=glass*(.89+.16*frost)+.1*rim;
          c+=vec3(.145,.136,.1)*pow(face,12.);
          c=mix(c,vec3(.35,.398,.425)+glass*.4+rim*.34,daylight*.67);
        }
        if(mat==6.){
          float spark=grain(floor(p.xz*94.));
          float patches=.52+.25*cos(p.x*2.1)*sin(p.z*1.65)+.23*sin(p.x*.8-p.z*.43);
          float rad=length(p.xz);
          c=vec3(.305,.44,.686)+sun*.21+vec3(.08,.10,.14)*patches;
          c+=vec3(.07,.09,.14)*n.y + vec3(.055)*(spark-.5);
          c*=.79*(.18+.82*smoothstep(2.35,3.75,rad));
          c+=vec3(1.,.46,.09)*exp(-abs(rad-3.14)*1.24)*(.3+.14*sin(7.*atan(p.x,p.z)));
          c+=warm*.56*exp(-.43*dot(p.xz-vec2(-5.8,1.7),p.xz-vec2(-5.8,1.7)));
          c+=warm*.48*exp(-.34*dot(p.xz-vec2(6.7,-1.4),p.xz-vec2(6.7,-1.4)));
          vec2 sm=(p.xz-vec2(4.63,1.52))*vec2(.92,1.14);
          c*=1.-.84*exp(-dot(sm,sm)*1.44);
          c*=1.-.73*exp(-length(p.xz-vec2(-5.86,1.7))*2.);
          c*=1.-.73*exp(-length(p.xz-vec2(6.7,-1.4))*2.);
          c*=1.-.38*exp(-abs(rad-9.31)*2.3);
          c+=vec3(.7,.9,1.)*step(.998,spark)*smoothstep(0.,1.,patches)*.35;
        }
        if(mat==8.){
          vec3 r=reflect(-v,n);
          float glint=pow(max(0.,dot(r,key)),29.)+pow(max(0.,dot(r,vec3(-.77,.16,.61))),18.);
          c=base*(.37+.5*top+.37*side+.41*front)+rim*vec3(.33,.36,.42)+glint*vec3(.89,.56,.27);
        }
        if(mat==7.){
          vec2 ridge=vec2(atan(p.z,p.x)*115.,p.y);
          float scree=field(ridge*vec2(2.2,.58))*.65+field(ridge*5.3)*.35;
          float cap=smoothstep(.65,1.2,n.y*.55+p.y*.026+scree*.53);
          c=mix(base,vec3(.73,.83,.96),cap)*(.18+sun*.32+.28*top)*(.68+scree*.51);
          c=mix(c,vec3(.28,.33,.385)*(.58+.61*scree)+vec3(.53)*cap,daylight*.82);
        }
        if(!studio) {
          if(mat==4.){
            float velvet=pow(max(0.,dot(v,-key)),4.);
            c*=.65+.35*visible;
            vec3 needle=base*(diffused*(.36+.75*top)+direct*(.18+side*1.07)*occlusion);
            c=mix(c,needle,daylight);
            c+=direct*vec3(.19,.24,.09)*(velvet*.56+.09)*visible*top;
          }
          if(mat==0.){
            vec2 board=vec2((p.x+p.z)*1.9,p.y*36.);
            float wood=.9+.108*field(board)+.042*field(board*4.);
            if(radius>16.)wood*=.79+.21*smoothstep(.0,.095,fract(p.y*5.42));
            c=mix(c*occlusion,base*(diffused*(.66+.38*top)+direct*side*visible*.87),daylight)*wood;
          }
          if(mat==3.||mat==6.){
            vec2 st=p.xz+vec2(.27,-.81)*p.y;
            float dunes=field(st*3.3)*.52+field(st*14.)*.34+field(st*62.)*.14;
            float fleck=grain(floor(st*160.));
            float ao=mat==6.?.44+.56*smoothstep(1.65,3.18,radius):.88+.12*smoothstep(0.,2.8,radius);
            vec3 powder=diffused*(.48+.48*top)+direct*(.5*side+.031)*visible;
            powder+=vec3(.07,.08,.095)*rim;
            c=mix(c*(.73+.27*visible),powder*ao,daylight);
            c*=.91+.16*dunes+.043*(fleck-.5);
            c+=vec3(.44,.54,.62)*step(.996,fleck)*visible*(.27+daylight*.6);
          }
          if(mat==1.||mat==2.||mat==8.)c*=.85+.15*visible+.06*daylight;
          float haze=1.-exp(-max(0.,distanceToEye-18.)*(.028+daylight*.003));
          if(mat==7.) haze*=.67;
          if(mat==5.) haze*=.51;
          vec3 mist=mix(vec3(.09,.18,.345),vec3(.19,.34,.58),smoothstep(24.,92.,distanceToEye));
          float forwardLight=pow(saturate(dot(-v,key)),8.);
          vec3 atmosphere=diffused+solarColor*(.14+forwardLight*.35);
          mist=mix(mist,atmosphere,daylight);
          float valley=exp(-max(0.,p.y-1.)*.31)*smoothstep(22.,68.,distanceToEye);
          c=mix(c,mist,haze+(1.-haze)*valley*.47);
          if(mat==0.) c+=light*warm*.07;
        }
        gl_FragColor=vec4(c,opacity);
      }
    `,
  })
}
