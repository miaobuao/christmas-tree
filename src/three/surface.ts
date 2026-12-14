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
        tint=pigment;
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
      uniform float opacity;
      varying vec4 tint;
      varying vec3 point,N;
      float saturate(float x){return clamp(x,0.,1.);}
      float grain(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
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
        vec3 key=normalize(vec3(.6,.96,-.52));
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
          float level=(p.y-1.42-.18*cos(6.*a)-.085*sin(3.*a))/.848;
          float sy=abs(fract(level+.5)-.5);
          float shell=abs(radius-(7.53-p.y)*.421-.12);
          float glints=.86+.14*cos(a*33.);
          light=glints*.68*exp(-4.2*sy-1.7*shell)+.24*nearTree;
        }
        vec3 sun=vec3(.74,.87,1.)*side;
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
        if(mat==5.) c=base;
        if(mat==6.){
          float spark=grain(gl_FragCoord.xy);
          float patches=.52+.25*cos(p.x*2.1)*sin(p.z*1.65)+.23*sin(p.x*.8-p.z*.43);
          float rad=length(p.xz);
          c=vec3(.305,.44,.686)+sun*.21+vec3(.08,.10,.14)*patches;
          c+=vec3(.07,.09,.14)*n.y + vec3(.055)*(spark-.5);
          c*=.84*(.24+.76*smoothstep(2.35,3.75,rad));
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
        if(mat==7.) c=base*(.23+sun*.47+.34*top);
        if(!studio) {
          float haze=1.-exp(-max(0.,distanceToEye-20.)*.032);
          if(mat==7.) haze*=.67;
          if(mat==5.) haze*=.51;
          vec3 mist=mix(vec3(.09,.18,.345),vec3(.19,.34,.58),smoothstep(24.,92.,distanceToEye));
          c=mix(c,mist,haze);
          if(mat==0.) c+=light*warm*.07;
        }
        gl_FragColor=vec4(c,opacity);
      }
    `,
  })
}
