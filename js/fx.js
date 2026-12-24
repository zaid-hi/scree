// Camera effects: contact shadows, sun shafts through the trees, bloom, motion blur, film colour.
class FX{
  constructor(ren,scene,cam,sun){Object.assign(this,{ren,scene,cam,sun,q:2,mb:.6,hurt:0});
    const rt=(s,d)=>new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:s,depthBuffer:!!d});
    this.a=rt(4,1);this.a.depthTexture=new THREE.DepthTexture(4,4,THREE.UnsignedIntType);this.b=rt(0);this.v=rt(0);
    this.ao=new THREE.N8AOPostPass(scene,cam,4,4);const c=this.ao.configuration;c.gammaCorrection=false;c.transparencyAware=false;c.aoRadius=1.5;c.distanceFalloff=1;c.intensity=3.2;c.halfRes=true;c.color=new THREE.Color(.02,.018,.012);this.ao.setQualityMode('Low');this.ao.renderToScreen=false;
    this.bloom=new THREE.UnrealBloomPass(new THREE.Vector2(4,4),.34,.75,1.5);
    const vs='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',U=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,{value:v}]));
    this.shaft=new THREE.FullScreenQuad(new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:U({dp:null,sm:null,ivp:new THREE.Matrix4(),smx:new THREE.Matrix4(),cp:new THREE.Vector3(),sd:SUN.clone(),fr:0}),vertexShader:vs,fragmentShader:`#include <packing>
      uniform sampler2D dp,sm;uniform mat4 ivp,smx;uniform vec3 cp,sd;uniform float fr;varying vec2 u;
      void main(){float d=texture2D(dp,u).r;vec4 w=ivp*vec4(vec3(u,d)*2.-1.,1.);vec3 p=w.xyz/w.w-cp;float L=length(p);vec3 r=p/L;L=min(L,46.);
      float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+fr*5.588,vec2(.06711056,.00583715))));float a=0.;const int N=20;
      for(int i=0;i<N;i++){float t=(float(i)+n)/float(N);t*=t;vec3 q=cp+r*L*t;vec4 s=smx*vec4(q,1.);float lit=1.;if(all(greaterThan(s.xyz,vec3(0.)))&&all(lessThan(s.xyz,vec3(1.))))lit=step(s.z-.0006,unpackRGBAToDepth(texture2D(sm,s.xy)));else lit=.35;a+=lit*2.*(float(i)+.5)/float(N);}
      a*=L/float(N);float g=max(dot(r,sd),0.);gl_FragColor=vec4(vec3(a*(.10+1.15*pow(g,4.)+1.5*pow(g,24.))),1.);}`}));
    this.fin=new THREE.FullScreenQuad(new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:U({t:null,al:null,dp:null,vo:null,ivp:new THREE.Matrix4(),pvp:new THREE.Matrix4(),px:new THREE.Vector2(),tm:0,mb:1,vk:1,hurt:0,ex:1.32}),vertexShader:vs,fragmentShader:`
      uniform sampler2D t,al,dp,vo;uniform mat4 ivp,pvp;uniform vec2 px;uniform float tm,mb,vk,hurt,ex;varying vec2 u;
      vec3 aces(vec3 x){mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){float me=texture2D(al,u).a,n=h(u*913.+tm);vec3 c=texture2D(t,u).rgb;
        if(me>.5&&mb>0.){float d=texture2D(dp,u).r;vec4 w=ivp*vec4(vec3(u,d)*2.-1.,1.);w/=w.w;vec4 q=pvp*w;vec2 v=(u-(q.xy/q.w*.5+.5))*mb;float l=length(v);v*=min(1.,.035/max(l,1e-5));
          if(l>.0008){float k=1.;for(int i=0;i<9;i++){vec2 s=u+v*((float(i)+n)/9.-.5);float m=step(.5,texture2D(al,s).a);c+=texture2D(t,s).rgb*m;k+=m;}c/=k;}}
        else if(me<=.5){vec3 s=texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb;c=max(c+(c-s*.25)*.25,0.);}
        float f=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)f+=texture2D(vo,u+vec2(float(x),float(y))*px*2.2).r;c+=vec3(1.,.80,.52)*f/9.*.030*vk;
        c*=ex;vec2 e=u-.5;c*=1.-dot(e,e)*.85;c=aces(c);
        float y=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(y),c,1.0);c=mix(c*vec3(.94,1.0,1.03),c*vec3(1.04,1.0,.94),smoothstep(.1,.7,y));c=pow(max(c,0.),vec3(1.04));
        c=mix(c,vec3(y*.42,y*.2,y*.17),hurt*smoothstep(.12,.55,dot(e,e)*1.6));
        c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(u*517.+tm*1.7)-.5)*.028*(1.-y*.6);gl_FragColor=vec4(c,1.);}`}));
    this.vp=new THREE.Matrix4();this.pv=new THREE.Matrix4();this.iv=new THREE.Matrix4();this.first=true;this.fr=0}
  size(w,h){w=Math.max(4,w|0);h=Math.max(4,h|0);this.w=w;this.h=h;this.a.setSize(w,h);this.b.setSize(w,h);this.v.setSize(w>>1,h>>1);this.ao.setSize(w,h);this.ao.setDepthTexture(this.a.depthTexture);this.bloom.setSize(w,h);this.fin.material.uniforms.px.value.set(1/w,1/h)}
  quality(q){this.q=q;const s=q>1?4:q?2:0;if(this.a.samples!==s){this.a.samples=s;this.a.dispose()}}
  cut(){this.first=true}
  render(dt){const r=this.ren,c=this.cam;c.updateMatrixWorld();this.vp.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);this.iv.copy(this.vp).invert();if(this.first){this.pv.copy(this.vp);this.first=false}
    r.setRenderTarget(this.a);r.clear();r.render(this.scene,c);let src=this.a;if(this.q>0){this.ao.render(r,this.a,this.b);src=this.b;this.bloom.render(r,null,src,dt,false)}
    const s=this.shaft.material.uniforms,f=this.fin.material.uniforms,sm=this.sun.shadow.map;this.fr=(this.fr+1)%8;
    if(this.q>0&&sm){s.dp.value=this.a.depthTexture;s.sm.value=sm.texture;s.ivp.value.copy(this.iv);s.smx.value.copy(this.sun.shadow.matrix);s.cp.value.copy(c.position);s.fr.value=this.fr;r.setRenderTarget(this.v);this.shaft.render(r)}
    f.t.value=src.texture;f.al.value=this.a.texture;f.dp.value=this.a.depthTexture;f.vo.value=this.v.texture;f.ivp.value.copy(this.iv);f.pvp.value.copy(this.pv);f.tm.value=(f.tm.value+dt)%10;f.mb.value=this.mb*Math.min(1.4,.0111/Math.max(dt,.002));f.vk.value=this.q>0?1:0;f.hurt.value=this.hurt;
    r.setRenderTarget(null);this.fin.render(r);this.pv.copy(this.vp)}
}
// dust, dirt and drifting pollen
class Bits{
  constructor(scene){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),R=rng(3);for(let i=0;i<26;i++){const x=32+(R()-.5)*26,y=32+(R()-.5)*26,r=8+R()*12,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba(255,255,255,.16)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64)}
    const mk=(n,map,vs)=>{const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));G.setAttribute('p',new THREE.BufferAttribute(new Float32Array(n*2),2));const m=new THREE.Points(G,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{m:{value:map},h:{value:700},c:{value:new THREE.Color()}},
      vertexShader:'attribute vec2 p;uniform float h;varying float a;void main(){vec4 q=modelViewMatrix*vec4(position,1.);a=p.y*smoothstep(.3,1.4,-q.z);gl_PointSize=min(420.,p.x*h/max(.2,-q.z));gl_Position=projectionMatrix*q;}',
      fragmentShader:'uniform sampler2D m;uniform vec3 c;varying float a;void main(){gl_FragColor=vec4(c,texture2D(m,gl_PointCoord).a*a);}'}));m.frustumCulled=false;scene.add(m);return m};
    this.d=mk(180,new THREE.CanvasTexture(c));this.d.material.uniforms.c.value.setRGB(.46,.36,.26);
    const c2=document.createElement('canvas');c2.width=c2.height=16;const g2=c2.getContext('2d');g2.fillStyle='#fff';g2.beginPath();g2.ellipse(8,8,6,4,.5,0,7);g2.fill();this.k=mk(140,new THREE.CanvasTexture(c2));this.k.material.uniforms.c.value.setRGB(.10,.065,.04);
    this.m=mk(260,this.d.material.uniforms.m.value);this.m.material.uniforms.c.value.setRGB(2.2,1.7,1.0);this.D=[];this.C=[];this.i=0;this.j=0;this.M=[...Array(260)].map(()=>[Math.random(),Math.random(),Math.random(),Math.random()])}
  dust(x,y,z,vx,vy,vz,s,a){this.D[this.i=(this.i+1)%180]={x,y,z,vx,vy,vz,s,a,t:0,l:.7+Math.random()*.9}}
  clod(x,y,z,vx,vy,vz){this.C[this.j=(this.j+1)%140]={x,y,z,vx,vy,vz,s:.018+Math.random()*.035,t:0,l:1.2}}
  tick(dt,cam,h){const run=(o,L,n,grav)=>{const p=o.geometry.attributes.position,q=o.geometry.attributes.p;o.material.uniforms.h.value=h;for(let i=0;i<n;i++){const d=L[i];if(!d||d.t>d.l){q.setXY(i,0,0);continue}d.t+=dt;const f=Math.exp(-dt*(grav?.4:2.2));d.vx*=f;d.vz*=f;d.vy=d.vy*f-(grav?9.8:-.12)*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;const t=d.t/d.l;p.setXYZ(i,d.x,d.y,d.z);if(grav)q.setXY(i,d.s,1);else q.setXY(i,d.s*(1+t*3.2),d.a*(1-t)*Math.min(1,t*9))}p.needsUpdate=q.needsUpdate=true};
    run(this.d,this.D,180,0);run(this.k,this.C,140,1);const p=this.m.geometry.attributes.position,q=this.m.geometry.attributes.p,B=16,w=(v,c)=>c-B/2+((v-c)%B+B*1.5)%B;this.m.material.uniforms.h.value=h;this.M.forEach((m,i)=>{const t=uTime.value;p.setXYZ(i,w(m[0]*B+t*.22+Math.sin(t*.7+i)*.3,cam.x),w(m[1]*B-t*.10+Math.sin(t+i*2)*.12,cam.y),w(m[2]*B+t*.12,cam.z));q.setXY(i,.012+m[3]*.018,.55)});p.needsUpdate=q.needsUpdate=true}
}
// sound: tyres, wind, freewheel, brakes and hits, all made in the browser
class Snd{
  start(){if(this.c){this.c.resume();return}const c=this.c=new(window.AudioContext||window.webkitAudioContext)(),len=c.sampleRate*3,b=c.createBuffer(1,len,c.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<len;i++){l=l*.6+(Math.random()*2-1)*.4;d[i]=l*1.7}this.nb=b;
    // two groups (bike, air) -> compressor -> master. Master is last because the compressor boosts whatever it is given.
    const G=(v,to)=>{const g=c.createGain();g.gain.value=v;g.connect(to);return g};this.master=G(0,c.destination);const co=c.createDynamicsCompressor();co.connect(this.master);this.out=G(.8,co);this.bike=G(1,this.out);this.air=G(1,this.out);this.set(this.cfg);
    const n=(type,f,q,to)=>{const s=c.createBufferSource();s.buffer=b;s.loop=true;s.loopStart=Math.random();s.loopEnd=3;const k=c.createBiquadFilter();k.type=type;k.frequency.value=f;k.Q.value=q;const g=c.createGain();g.gain.value=0;s.connect(k);k.connect(g);g.connect(to||this.bike);s.start(0,Math.random());return{g:g.gain,f:k.frequency}};
    this.low=n('lowpass',160,.7);this.grit=n('bandpass',1500,.6);this.wind=n('bandpass',520,.45,this.air);this.skid=n('bandpass',900,1.2);this.trees=n('bandpass',2600,.3,this.air);this.sq=n('bandpass',2150,28);this.tk=0;this.bird=2}
  set(o){this.cfg=o;if(!this.c)return;const t=this.c.currentTime,S=(g,v)=>g.gain.setTargetAtTime(v,t,.03);S(this.master,o.mute?0:o.vol*o.vol);S(this.bike,o.bike*o.bike);S(this.air,o.air*o.air)}
  hit(v,f=110){if(!this.c)return;const c=this.c,t=c.currentTime,s=c.createBufferSource(),k=c.createBiquadFilter(),g=c.createGain();s.buffer=this.nb;k.type='lowpass';k.frequency.setValueAtTime(f*7,t);k.frequency.exponentialRampToValueAtTime(f,t+.12);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.28);s.connect(k);k.connect(g);g.connect(this.bike);s.start(t,Math.random()*2,.3)}
  tick(o,dt){if(!this.c)return;const t=this.c.currentTime,S=(p,v)=>p.setTargetAtTime(v,t,.05),v=Math.abs(o.v),k=Math.min(1,v/15),g=o.ground&&!o.crash?1:0;S(this.low.g,g*k*(.35+o.rough*1.5));S(this.low.f,110+v*9+o.rough*160);S(this.grit.g,g*k*(.06+o.rough*.26));S(this.grit.f,900+v*70);S(this.wind.g,Math.min(.4,v*v*.0013));S(this.wind.f,300+v*34);S(this.skid.g,g*o.skid*Math.min(1,v/6)*.34);S(this.trees.g,.022);S(this.sq.g,g*(o.bp||0)*k*.05);
    if(!o.pedal&&!o.crash&&v>1){this.tk-=dt*v*5.2;if(this.tk<0){this.tk=1;const c=this.c,q=c.createOscillator(),a=c.createGain();q.type='square';q.frequency.value=2900;a.gain.setValueAtTime(.012,t);a.gain.exponentialRampToValueAtTime(.0001,t+.012);q.connect(a);a.connect(this.bike);q.start(t);q.stop(t+.015)}}
    this.bird-=dt;if(this.bird<0){this.bird=2.5+Math.random()*6;const c=this.c,f=2600+Math.random()*1600,n=2+Math.random()*4|0,p=c.createStereoPanner();p.pan.value=Math.random()*1.6-.8;p.connect(this.air);for(let i=0;i<n;i++){const q=c.createOscillator(),a=c.createGain(),s=t+i*.13;q.frequency.setValueAtTime(f*(1+Math.random()*.2),s);q.frequency.exponentialRampToValueAtTime(f*.78,s+.09);a.gain.setValueAtTime(0,s);a.gain.linearRampToValueAtTime(.012,s+.02);a.gain.linearRampToValueAtTime(0,s+.1);q.connect(a);a.connect(p);q.start(s);q.stop(s+.12)}}}
}
