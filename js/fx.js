// Camera effects: contact shadows, sun shafts through the trees, bloom, motion blur, film colour.
class FX{
  constructor(ren,scene,cam,sun){Object.assign(this,{ren,scene,cam,sun,q:2,mb:.6,hurt:0});
    const rt=(s,d)=>new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:s,depthBuffer:!!d});
    this.a=rt(4,1);this.a.depthTexture=new THREE.DepthTexture(4,4,THREE.UnsignedIntType);this.b=rt(0);this.v=rt(0);
    this.ao=new THREE.N8AOPostPass(scene,cam,4,4);const c=this.ao.configuration;c.gammaCorrection=false;c.transparencyAware=false;c.aoRadius=1.5;c.distanceFalloff=1;c.intensity=3.2;c.halfRes=true;c.color=new THREE.Color(.02,.018,.012);this.ao.setQualityMode('Low');this.ao.renderToScreen=false;
    this.bloom=new THREE.UnrealBloomPass(new THREE.Vector2(4,4),.34,.75,1.5);
    const vs='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',U=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,{value:v}]));
    this.shaft=new THREE.FullScreenQuad(new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:U({dp:null,sm:null,ivp:new THREE.Matrix4(),smx:new THREE.Matrix4(),cp:new THREE.Vector3(),sd:SUN.clone(),fr:0,cnT:null}),vertexShader:vs,fragmentShader:`#include <packing>
      ${TRAIL.shade?THREE.ShaderChunk.shade:''}uniform sampler2D dp,sm;uniform mat4 ivp,smx;uniform vec3 cp,sd;uniform float fr;varying vec2 u;
      void main(){float d=texture2D(dp,u).r;vec4 w=ivp*vec4(vec3(u,d)*2.-1.,1.);vec3 p=w.xyz/w.w-cp;float L=length(p);vec3 r=p/L;L=min(L,46.);
      float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+fr*5.588,vec2(.06711056,.00583715))));float a=0.;const int N=20;
      for(int i=0;i<N;i++){float t=(float(i)+n)/float(N);t*=t;vec3 q=cp+r*L*t;vec4 s=smx*vec4(q,1.);float lit=1.;if(all(greaterThan(s.xyz,vec3(0.)))&&all(lessThan(s.xyz,vec3(1.))))lit=step(s.z-.0006,unpackRGBAToDepth(texture2D(sm,s.xy)));else lit=${TRAIL.shade?'.8':'.35'};${TRAIL.shade?'lit*=shadeAt(q);':''}a+=lit*2.*(float(i)+.5)/float(N);}
      a*=L/float(N);float g=max(dot(r,sd),0.);gl_FragColor=vec4(vec3(a*(.10+1.15*pow(g,4.)+1.5*pow(g,24.))),1.);}`}));
    this.fin=new THREE.FullScreenQuad(new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:U({t:null,al:null,dp:null,vo:null,ivp:new THREE.Matrix4(),pvp:new THREE.Matrix4(),px:new THREE.Vector2(),tm:0,mb:1,vk:1,hurt:0,ex:1.32,gr:new THREE.Vector3(...(TRAIL.grade||[1,0,0])),sc:new THREE.Vector3(...(TRAIL.shaftCol||[1,.8,.52]))}),vertexShader:vs,fragmentShader:`
      uniform sampler2D t,al,dp,vo;uniform mat4 ivp,pvp;uniform vec2 px;uniform float tm,mb,vk,hurt,ex;uniform vec3 gr,sc;varying vec2 u;
      vec3 aces(vec3 x){mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){float me=texture2D(al,u).a,n=h(u*913.+tm);vec3 c=texture2D(t,u).rgb;
        if(me>.5&&mb>0.){float d=texture2D(dp,u).r;vec4 w=ivp*vec4(vec3(u,d)*2.-1.,1.);w/=w.w;vec4 q=pvp*w;vec2 v=(u-(q.xy/q.w*.5+.5))*mb*smoothstep(.20,.78,length(u-.5));float l=length(v);v*=min(1.,.0115/max(l,1e-5));
          if(l>.0008){float k=1.;for(int i=0;i<9;i++){vec2 s=u+v*((float(i)+n)/9.-.5);float m=step(.5,texture2D(al,s).a);c+=texture2D(t,s).rgb*m;k+=m;}c/=k;}}
        else if(me<=.5){vec3 s=texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb;c=max(c+(c-s*.25)*.25,0.);}
        float f=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)f+=texture2D(vo,u+vec2(float(x),float(y))*px*2.2).r;c+=sc*f/9.*.030*vk;
        c*=ex;vec2 e=u-.5;c*=1.-dot(e,e)*.45;c=aces(c);
        float y=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(y),c,gr.x),0.);c=mix(c*vec3(.96,1.0,1.02),c*vec3(1.03,1.0,.96),smoothstep(.1,.7,y));
        c=mix(c,vec3(y*.42,y*.2,y*.17),hurt*smoothstep(.12,.55,dot(e,e)*1.6));
        c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));c=max(mix(c,c*c*(3.-2.*c),gr.y)-gr.z,0.);c+=(h(u*517.+tm*1.7)-.5)*.028*(1.-y*.6);gl_FragColor=vec4(c,1.);}`}));
    this.vp=new THREE.Matrix4();this.pv=new THREE.Matrix4();this.iv=new THREE.Matrix4();this.first=true;this.fr=0}
  size(w,h){w=Math.max(4,w|0);h=Math.max(4,h|0);this.w=w;this.h=h;this.a.setSize(w,h);this.b.setSize(w,h);this.v.setSize(w>>1,h>>1);this.ao.setSize(w,h);this.ao.setDepthTexture(this.a.depthTexture);this.bloom.setSize(w,h);this.fin.material.uniforms.px.value.set(1/w,1/h)}
  quality(q){this.q=q;const s=q>1?4:q?2:0;if(this.a.samples!==s){this.a.samples=s;this.a.dispose()}}
  cut(){this.first=true}
  render(dt){const r=this.ren,c=this.cam;c.updateMatrixWorld();this.vp.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);this.iv.copy(this.vp).invert();if(this.first){this.pv.copy(this.vp);this.first=false}
    r.setRenderTarget(this.a);r.clear();r.render(this.scene,c);let src=this.a;if(this.q>0){this.ao.render(r,this.a,this.b);src=this.b;this.bloom.render(r,null,src,dt,false)}
    const s=this.shaft.material.uniforms,f=this.fin.material.uniforms,sm=this.sun.shadow.map;this.fr=(this.fr+1)%8;
    if(this.q>0&&sm){s.dp.value=this.a.depthTexture;s.sm.value=sm.texture;if(TRAIL.shade)s.cnT.value=THREE.ShaderLib.physical.uniforms.cnT.value;s.ivp.value.copy(this.iv);s.smx.value.copy(this.sun.shadow.matrix);s.cp.value.copy(c.position);s.fr.value=this.fr;r.setRenderTarget(this.v);this.shaft.render(r)}
    f.t.value=src.texture;f.al.value=this.a.texture;f.dp.value=this.a.depthTexture;f.vo.value=this.v.texture;f.ivp.value.copy(this.iv);f.pvp.value.copy(this.pv);f.tm.value=(f.tm.value+dt)%10;f.mb.value=this.mb*Math.min(1.4,.0111/Math.max(dt,.002));f.vk.value=this.q>0?this.vk??1:0;f.hurt.value=this.hurt;
    r.setRenderTarget(null);this.fin.render(r);this.pv.copy(this.vp)}
}
// dust, dirt and drifting pollen
class Bits{
  constructor(scene){// four different puffs in one picture: torn and wispy, never a round dot. Each speck picks one and turns it its own way
    const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),R=rng(3),I=g.createImageData(256,256);for(let y=0;y<256;y++)for(let x=0;x<256;x++){const f=(x>>7)+(y>>7)*2,u=((x&127)-63.5)/64,v=((y&127)-63.5)/64,w=noise(u*1.7+f*9+3,v*1.7+f*5)*.5,e=Math.hypot(u+w*.5,v+noise(u*1.9+f*4,v*1.9+7+f)*.25),n=.5+.5*(fbm(u*3.1+f*17,v*3.1+f*11)*1.3+noise(u*9+f,v*9)*.35),k=(y*256+x)*4;I.data[k]=I.data[k+1]=I.data[k+2]=255;I.data[k+3]=255*.62*clamp(smooth(1-e/.92)*smooth((n-.22)/.62)*(Math.hypot(u,v)<.97?1:0),0,1)}g.putImageData(I,0,0);
    const mk=(n,map,puff)=>{const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));G.setAttribute('p',new THREE.BufferAttribute(new Float32Array(n*2),2));const m=new THREE.Points(G,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{m:{value:map},h:{value:700},c:{value:new THREE.Color()}},
      vertexShader:'attribute vec2 p;uniform float h;varying float a;flat varying vec4 fr;void main(){float r=fract(sin(float(gl_VertexID)*12.9898)*4375.85);fr=vec4(cos(r*6.283),sin(r*6.283),floor(fract(r*7.)*2.),floor(fract(r*13.)*2.));vec4 q=modelViewMatrix*vec4(position,1.);a=p.y*smoothstep(.3,1.4,-q.z);gl_PointSize=min(420.,p.x*h/max(.2,-q.z));gl_Position=projectionMatrix*q;}',
      fragmentShader:'uniform sampler2D m;uniform vec3 c;varying float a;flat varying vec4 fr;void main(){vec2 u=gl_PointCoord;'+(puff?'u-=.5;u=mat2(fr.x,fr.y,-fr.y,fr.x)*u*1.3;if(max(abs(u.x),abs(u.y))>.5)discard;u=(u+.5+fr.zw)*.5;':'')+'gl_FragColor=vec4(c,texture2D(m,u).a*a);}'}));m.frustumCulled=false;scene.add(m);return m};
    this.d=mk(180,new THREE.CanvasTexture(c),true);this.d.material.uniforms.c.value.setRGB(...TRAIL.dust);
    const c2=document.createElement('canvas');c2.width=c2.height=16;const g2=c2.getContext('2d');g2.fillStyle='#fff';g2.beginPath();g2.ellipse(8,8,6,4,.5,0,7);g2.fill();this.k=mk(140,new THREE.CanvasTexture(c2));this.k.material.uniforms.c.value.setRGB(...(TRAIL.snow?[.8,.86,.95]:[.10,.065,.04]));const nf=this.nf=TRAIL.snow?1100:260;
    const c3=document.createElement('canvas');c3.width=c3.height=32;const g3=c3.getContext('2d'),q3=g3.createRadialGradient(16,16,0,16,16,15);q3.addColorStop(0,'rgba(255,255,255,.9)');q3.addColorStop(.45,'rgba(255,255,255,.55)');q3.addColorStop(1,'rgba(255,255,255,0)');g3.fillStyle=q3;g3.fillRect(0,0,32,32);this.m=mk(nf,new THREE.CanvasTexture(c3));this.m.material.uniforms.c.value.setRGB(...(TRAIL.snow?[1.5,1.6,1.8]:TRAIL.desert?[.8,.6,.42]:[1.5,1.5,1.0]));this.D=[];this.C=[];this.i=0;this.j=0;this.M=[...Array(nf)].map(()=>[Math.random(),Math.random(),Math.random(),Math.random()])}
  dust(x,y,z,vx,vy,vz,s,a){this.D[this.i=(this.i+1)%180]={x,y,z,vx,vy,vz,s,a,t:0,l:.7+Math.random()*.9}}
  clod(x,y,z,vx,vy,vz){this.C[this.j=(this.j+1)%140]={x,y,z,vx,vy,vz,s:.018+Math.random()*.035,t:0,l:1.2}}
  tick(dt,cam,h){const run=(o,L,n,grav)=>{const p=o.geometry.attributes.position,q=o.geometry.attributes.p;o.material.uniforms.h.value=h;for(let i=0;i<n;i++){const d=L[i];if(!d||d.t>d.l){q.setXY(i,0,0);continue}d.t+=dt;const f=Math.exp(-dt*(grav?.4:2.2));d.vx*=f;d.vz*=f;d.vy=d.vy*f-(grav?9.8:-.12)*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;const t=d.t/d.l;p.setXYZ(i,d.x,d.y,d.z);if(grav)q.setXY(i,d.s,1);else q.setXY(i,d.s*(1+t*3.2),d.a*(1-t)*Math.min(1,t*9))}p.needsUpdate=q.needsUpdate=true};
    run(this.d,this.D,180,0);run(this.k,this.C,140,1);const p=this.m.geometry.attributes.position,q=this.m.geometry.attributes.p,sn=TRAIL.snow,B=sn?24:16,fall=sn?1.1:.10,w=(v,c)=>c-B/2+((v-c)%B+B*1.5)%B;this.m.material.uniforms.h.value=h;this.M.forEach((m,i)=>{const t=uTime.value,y=w(m[1]*B-t*fall*(sn?.7+m[3]*.6:1)+Math.sin(t+i*2)*.12,cam.y);p.setXYZ(i,w(m[0]*B+t*.22+Math.sin(t*.7+i)*.3,cam.x),y,w(m[2]*B+t*.12,cam.z));q.setXY(i,sn?.022+m[3]*.03:.012+m[3]*.018,sn?.9:TRAIL.desert?.5*clamp(.2-(y-cam.y)*1.4,0,1):.55)});p.needsUpdate=q.needsUpdate=true}
}
