// The world: scanned ground, trees, plants, rocks, sun and haze.
const V3=THREE.Vector3,SUN=new V3(...TRAIL.sun).normalize(),SUNCOL=TRAIL.hazeSun,FOGCOL=TRAIL.haze;
{const C=THREE.ShaderChunk,f=a=>a.map(v=>v.toFixed(3)).join(',');
C.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFogP;\n#endif';
C.fog_vertex='#ifdef USE_FOG\nvFogP=mvPosition.xyz*mat3(viewMatrix);\n#endif';
C.fog_pars_fragment=`#ifdef USE_FOG
uniform vec3 fogColor;varying vec3 vFogP;uniform float fogDensity;
#endif
vec3 hazeColor(vec3 rd){float a=max(dot(rd,vec3(${f(SUN.toArray())})),0.);return mix(vec3(${f(FOGCOL)}),vec3(${f(SUNCOL)})*1.7,pow(a,4.)*.55+pow(a,40.)*.35);}`;
C.fog_fragment=`#ifdef USE_FOG
float fd=length(vFogP);float ff=1.-exp(-pow(fd*fogDensity,1.4));gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeColor(vFogP/fd),ff);
#endif`;}

const bytes=n=>{const b=atob(ASSETS[n]),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);ASSETS[n]=null;return u};
const img=n=>new Promise((y,x)=>{const i=new Image();i.onload=()=>i.decode().then(()=>y(i),()=>y(i));i.onerror=()=>x(new Error('image '+n));i.src='data:image/'+(n.endsWith('jpg')?'jpeg':'webp')+';base64,'+ASSETS[n];ASSETS[n]=null});
const GLB={},glb=n=>GLB[n]||(GLB[n]=new Promise((y,x)=>new THREE.GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(bytes(n).buffer,'',y,x))); // read once: every rider shares the same shapes
let ANI=8;const TEXS={},tex=(n,srgb,rep=true)=>TEXS[n]||(TEXS[n]=tex1(n,srgb,rep)),tex1=async(n,srgb,rep)=>{const t=new THREE.Texture(await img(n));if(srgb)t.colorSpace=THREE.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.flipY=false;t.anisotropy=ANI;t.needsUpdate=true;return t};
const uTime={value:0};
// ---- how each map looks. Only for the eye: nothing here is read by the bike
const LOOK={
  forest:{trunk:'#86796a',bark:'#857868',imp:.60,
    // which ground goes where. al = metres from the middle of the worn line, en = ragged noise, rk = rock
    mix:`float hw=mix(.46,2.0,vTr.z),line=1.-smoothstep(hw-.10,hw+.42,al+en*.62);
      float dirt=max(line,smoothstep(.55,.66,N1.a*.62+N2.r*.38)*(1.-smoothstep(1.7,2.9,al))*.92);
      float green=smoothstep(.46,.86,vMix.y+en*.8)*(1.-dirt);float leaf=(1.-dirt)*(1.-green);float rut=RT.g*(1.-smoothstep(.45,1.5,al))*vTr.w;`,
    col:`diffuseColor.rgb*=mix(1.,.70,rut)*mix(.80,1.14,line*(1.-.6*rut));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.80,1.02,.62),green*N2.r);`,rutN:1.5,nor:1.25},
  canyon:{mix:`float hw=mix(.50,2.0,vTr.z),line=1.-smoothstep(hw-.15,hw+.6,al+en*.7);
      float green=smoothstep(.55,.80,vMix.y+en*.55)*(1.-line)*.9;float leaf=smoothstep(.58,.74,N1.a*.6+N2.r*.4)*.8*(1.-line)*(1.-green);float dirt=1.-green-leaf;float rut=RT.g*(1.-smoothstep(.6,2.0,al))*vTr.w;`,
    col:`diffuseColor.rgb*=mix(1.,.66,rut);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.335,.215)*(.66+.6*N2.r),line*(1.-rut)*.38*smoothstep(.2,.6,N1.r+.15));diffuseColor.rgb*=mix(vec3(1.),vec3(.74,.60,.50),smoothstep(.50,.30,N1.r)*(1.-line)*(1.-rk)*.8);diffuseColor.rgb*=mix(vec3(1.),vec3(1.02,.74,.54),step(50.,al));`,rutN:1.35,nor:1.7},
  snow:{trunk:'#8d8478',bark:'#8f867c',imp:.9,
    mix:`float pack=1.-smoothstep(1.55,2.25,al+en*.45);float rut=RT.g*(1.-smoothstep(1.35,2.1,al))*vTr.w;
      float green=smoothstep(.54,.68,N1.a)*smoothstep(.8,1.3,al)*(1.-smoothstep(2.1,3.2,al))*.85;float dirt=pack*smoothstep(.55,.95,rut)*.30*smoothstep(.45,.62,N1.r);float leaf=1.-green-dirt;float line=pack;`,
    col:`diffuseColor.rgb*=mix(vec3(1.),vec3(.84,.88,.94),rut*.7)*mix(vec3(1.),vec3(.94,.95,.965),pack);diffuseColor.rgb*=.93+.14*N1.r;`,rutN:1.25,nor:.75}}[MAPID];
// one small picture of noise, made here. r: soft blobs, g: how deep a tyre rut is, b: which way its side leans, a: finer blobs. For g and b, across = 3.2 m of trail, down = 38 m
const noiseTex=()=>{const n=256,d=new Uint8Array(n*n*4),R=rng(91),lat=(P,sd)=>{const r=rng(sd),v=Float32Array.from({length:P*P},r);return(x,y)=>{const X=Math.floor(x),Y=Math.floor(y),u=smooth(x-X),w=smooth(y-Y),q=(i,j)=>v[((j%P)+P)%P*P+((i%P)+P)%P];return lerp(lerp(q(X,Y),q(X+1,Y),u),lerp(q(X,Y+1),q(X+1,Y+1),u),w)}},L=[4,8,16,32,64].map((p,i)=>lat(p,300+i)),L2=[8,16,32,64].map((p,i)=>lat(p,400+i));
  const G=Array.from({length:42},(_,i)=>({c:R(),a:.02+R()*(i<9?.08:.05),p:R()*6.283,b:.008+R()*.03,q:R()*6.283,w:i<9?.010+R()*.009:.004+R()*.006,k:i<9?.40+R()*.45:.14+R()*.26,f:i<9?1+(R()*2|0):2+(R()*4|0),z:R()*6.283})),H=new Float32Array(n*n);
  for(let y=0;y<n;y++){const v=y/n*6.283;for(const g of G){const c=g.c+g.a*Math.sin(v+g.p)+g.b*Math.sin(v*3+g.q),k=g.k*smooth(.75+.9*Math.sin(v*g.f+g.z));if(k>0)for(let i=-14;i<=14;i++){const x=Math.round(c*n)+i,e=(x/n-c)/g.w;H[y*n+((x%n)+n)%n]=Math.max(H[y*n+((x%n)+n)%n],k*Math.exp(-e*e))}}}
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const k=y*n+x,s=(l,w)=>{let a=0;l.forEach((f,i)=>{const p=l===L?4<<i:8<<i;a+=f(x/n*p,y/n*p)*w[i]});return a},i=k*4,h=H[k];
    d[i]=clamp((s(L,[.3,.28,.2,.13,.09])-.5)*1.7+.5,0,1)*255;d[i+1]=h*255;d[i+2]=clamp(.5+(H[y*n+(x+1)%n]-H[y*n+(x+n-1)%n])*1.1,0,1)*255;d[i+3]=clamp((s(L2,[.34,.3,.21,.15])-.5)*1.8+.5,0,1)*255}
  const t=new THREE.DataTexture(d,n,n,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=ANI;t.needsUpdate=true;return t};
// ---- light plants and stones, made here: a few dozen triangles each instead of hundreds, so the edge of the trail can be thick with them
const Shape=()=>{const p=[],n=[],u=[],c=[],ix=[];return{v:(x,y,z,a,b,d,s=0,t=0,k=1,r=1,g=1,q=1)=>{const l=Math.hypot(a,b,d)||1;p.push(x,y,z);n.push(a/l,b/l,d/l);u.push(s,t);c.push(k*r,k*g,k*q);return p.length/3-1},f:(...i)=>ix.push(...i),done:()=>{const G=new THREE.BufferGeometry();for(const[k,a,m]of[['position',p,3],['normal',n,3],['uv',u,2],['color',c,3]])G.setAttribute(k,new THREE.Float32BufferAttribute(a,m));G.setIndex(ix);return G}}};
const LIGHT={
  // a clump of grass: n blades, h tall, r wide at the root, w blade width, lean outwards
  tuft(R,{n=24,h=.3,r=.09,w=.011,lean=.55,root=[.25,.24,.12],tip=[.5,.6,.2]}){const S=Shape();for(let i=0;i<n;i++){const a=R()*6.283,q=r*Math.sqrt(R()),H=h*(.5+R()*.65),l=H*lean*(.25+R()),ca=Math.cos(a),sa=Math.sin(a),t=a+1.57+(R()-.5)*1.4,wx=Math.cos(t)*w*(.7+R()*.6),wz=Math.sin(t)*w*(.7+R()*.6),x=ca*q,z=sa*q,k=.8+R()*.4,N=[ca*.55,.85,sa*.55],
      V=(d,y,o,f)=>S.v(x+ca*l*d+wx*o,y,z+sa*l*d+wz*o,...N,0,0,k,...[0,1,2].map(j=>lerp(root[j],tip[j],f))),A=V(0,-.02,-1,0),B=V(0,-.02,1,0),C=V(.38,H*.62,-.8,.6),D=V(.38,H*.62,.8,.6),E=V(1,H*(1-.22*lean),0,1);S.f(A,B,C,B,D,C,C,D,E)}return S.done()},
  // a fern: arched fronds cut from the scanned leaves
  fern(R,n=9,L0=.5){const S=Shape(),U=[[.318,.448,.755,.03],[.088,.232,.93,.115],[.522,.622,.955,.515],[.548,.662,.49,.03]];for(let i=0;i<n;i++){const a=i/n*6.283+(R()-.5)*.6,L=L0*(.75+R()*.5),up=.75+R()*.55,[u0,u1,v0,v1]=U[R()*4|0],ca=Math.cos(a),sa=Math.sin(a),w=L*.155,k=.85+R()*.3;let pr=null;for(let j=0;j<4;j++){const t=j/3,r=L*(.06+t*(.72+.22*t)),y=L*up*(1.55*t-1.2*t*t)+.01,sl=up*(1.55-2.4*t),N=[-ca*sl*.5+ca*.15,1,-sa*sl*.5+sa*.15],q=(.55+.5*t)*k,A=S.v(ca*r-sa*w,y-.01,sa*r+ca*w,...N,u0,lerp(v0,v1,t),q),B=S.v(ca*r+sa*w,y-.01,sa*r-ca*w,...N,u1,lerp(v0,v1,t),q);if(pr)S.f(pr[0],pr[1],A,pr[1],B,A);pr=[A,B]}}return S.done()},
  // spruce boughs on a stem. h tall, r wide, from: where the lowest ring sits, rings, per: boughs in a ring, stem radius
  spruce(R,{h=1,r=.42,from=.06,rings=8,per=5,stem=.014,droop=.25,bare=0}){const S=Shape(),U=[[.306,.4825,.644,.775,.405],[.635,.79,.958,.83,.455],[.652,.809,.937,.368,.04]];
    for(let i=0;i<=1;i++)for(let j=0;j<4;j++){const a=j*1.5708,q=stem*(i?.25:1);S.v(Math.cos(a)*q,i?h*.97:-.05,Math.sin(a)*q,Math.cos(a),.1,Math.sin(a),.05+.012*j,i?.9:.1,bare?.5:.55)}for(let j=0;j<4;j++){const b=(j+1)%4;S.f(j,j+4,b,b,j+4,b+4)}
    for(let g=0;g<rings;g++){const t=rings>1?g/(rings-1):0,y=h*lerp(from,.95,t);for(let i=0;i<per;i++){const a=(i+g*.5)/per*6.283+(R()-.5)*.7,L=(r*Math.pow(1-t,.75)+.07*h)*(.75+R()*.5),d=lerp(-droop,.75,t*t)+(R()-.5)*.22,ca=Math.cos(a),sa=Math.sin(a),[u0,um,u1,v0,v1]=U[R()*3|0],w=L*.46,y0=y+(R()-.5)*h*.06,ro=(R()-.5)*.7,ch=Math.cos(ro)*w,sh=Math.sin(ro)*w,l=Math.hypot(1,d),X=L/l,Y=L*d/l,N=[ca*.5,.85-.3*d,sa*.5],b=.5+.15*t,e=.95+.25*R(),P=(f,o,u,v,k)=>S.v(ca*X*f-sa*ch*o,y0+Y*f+sh*o-Math.abs(o)*w*.22,sa*X*f+ca*ch*o,...N,u,v,k);
        const A=P(0,0,um,v0,b),B=P(1,0,um,v1,e),C=P(0,-1,u0,v0,b),D=P(1,-1,u0,v1,e),E=P(0,1,u1,v0,b),F=P(1,1,u1,v1,e);S.f(A,B,C,C,B,D,A,E,B,E,F,B)}}return S.done()},
  // a low branch on a trunk, pointing along x
  bough(R){const S=Shape(),U=[[.306,.4825,.644,.775,.405],[.635,.79,.958,.83,.455]];for(let i=0;i<4;i++){const x0=i*.24,z0=(R()-.5)*.1,a=(i%2?1:-1)*(.25+R()*.35)*(i<3?1:.1),L=.52+R()*.18,ca=Math.cos(a),sa=Math.sin(a),w=L*.46,[u0,um,u1,v0,v1]=U[i%2],y=x0*-.16,P=(f,o,u,v,k)=>S.v(x0+ca*L*f-sa*w*o,y-f*L*.2-Math.abs(o)*.06,z0+sa*L*f+ca*w*o,ca*.3,.9,sa*.3,u,v,k),A=P(0,0,um,v0,.6),B=P(1,0,um,v1,1.05),C=P(0,-1,u0,v0,.6),D=P(1,-1,u0,v1,1),E=P(0,1,u1,v0,.6),F=P(1,1,u1,v1,1);S.f(A,B,C,C,B,D,A,E,B,E,F,B)}return S.done()},
  // a small stone: sharp ones keep flat faces
  stone(R,round=.5,flat=.62){const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position,k=R()*50,c=[];for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=.78+.5*noise(x*1.3+k,z*1.3+y*1.7);p.setXYZ(i,x*q*1.15,Math.max(-.25,y*q*flat),z*q*.9)}g.computeVertexNormals();const n=g.attributes.normal;for(let i=0;i<p.count;i+=3){const s=.82+R()*.36;for(let j=i;j<i+3;j++){const l=Math.hypot(p.getX(j),p.getY(j),p.getZ(j))||1;n.setXYZ(j,lerp(n.getX(j),p.getX(j)/l,round),lerp(n.getY(j),p.getY(j)/l,round),lerp(n.getZ(j),p.getZ(j)/l,round));c.push(s,s,s)}}g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));return g},
  // loose leaves and twigs, a metre wide patch
  litter(R,cols,n=16,tw=5){const S=Shape();for(let i=0;i<n;i++){const a=R()*6.283,q=Math.sqrt(R())*.55,x=Math.cos(a)*q,z=Math.sin(a)*q,t=R()*6.283,l=.022+R()*.026,w=l*.55,tl=(R()-.5)*.03,c=cols[R()*cols.length|0],k=.7+R()*.6,ct=Math.cos(t),st=Math.sin(t),N=[(R()-.5)*.7,1,(R()-.5)*.7],V=(f,o,y)=>S.v(x+ct*l*f-st*w*o,.012+y,z+st*l*f+ct*w*o,...N,0,0,k*.5,...c),A=V(-1,0,0),B=V(0,-1,tl),C=V(1,0,.004),D=V(0,1,-tl*.5+.01);S.f(A,D,B,B,D,C)}
    for(let i=0;i<tw;i++){const a=R()*6.283,q=R()*.4,x=Math.cos(a)*q,z=Math.sin(a)*q,t=R()*6.283,l=.07+R()*.16,w=.004+R()*.005,ct=Math.cos(t),st=Math.sin(t),k=.5+R()*.6,V=(f,o,y)=>S.v(x+ct*l*f-st*w*o,y,z+st*l*f+ct*w*o,-st*o*.6,1,ct*o*.6,0,0,k,.105,.075,.05),A=V(-1,-1,.004),B=V(-1,1,.004),C=V(1,-1,.006),D=V(1,1,.006),E=V(-1,0,.016),F=V(1,0,.02);S.f(A,E,F,A,F,C,E,B,D,E,D,F)}return S.done()}};

async function buildWorld(ren,scene,say){
  const W={cells:[],upd:[]},R=rng(77);ANI=Math.min(8,ren.capabilities.getMaxAnisotropy());
  scene.fog=new THREE.FogExp2(new THREE.Color(...FOGCOL),TRAIL.fog);
  // ---- light
  say('Lighting');
  const turn=(Math.atan2(SUN.z,SUN.x)-(TRAIL.sunPx-.5)*6.2832)/6.2832; // line the photo's sun up with ours
  {const h=new Uint16Array(bytes('env.bin').buffer),w=256,H=128,d=new Uint16Array(w*H*4),one=THREE.DataUtils.toHalfFloat(1),k=Math.round(turn*w);
   for(let y=0;y<H;y++)for(let x=0;x<w;x++){const a=((H-1-y)*w+(((x-k)%w+w)%w))*3,b=(y*w+x)*4;d[b]=h[a];d[b+1]=h[a+1];d[b+2]=h[a+2];d[b+3]=one}
   const t=new THREE.DataTexture(d,w,H,THREE.RGBAFormat,THREE.HalfFloatType);t.mapping=THREE.EquirectangularReflectionMapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;
   const light=()=>{const p=new THREE.PMREMGenerator(ren);scene.environment=p.fromEquirectangular(t).texture;p.dispose();t.dispose()};light();ren.domElement.addEventListener('webglcontextrestored',light);scene.environmentIntensity=TRAIL.env||(TRAIL.desert?1.9:1.0)}
  const sun=W.sun=new THREE.DirectionalLight(new THREE.Color(...TRAIL.sunCol),TRAIL.sunI);sun.castShadow=true;const sc=sun.shadow.camera;sc.left=-34;sc.right=34;sc.top=34;sc.bottom=-34;sc.near=1;sc.far=130;sun.shadow.mapSize.set(4096,4096);sun.shadow.bias=-.0004;sun.shadow.normalBias=.035;sun.shadow.radius=2.2;scene.add(sun,sun.target);
  const lx=new V3().crossVectors(new V3(0,1,0),SUN).normalize(),ly=new V3().crossVectors(SUN,lx);
  W.aimSun=(x,y,z)=>{const q=68/4096,p=new V3(x,y,z),a=Math.round(p.dot(lx)/q)*q,b=Math.round(p.dot(ly)/q)*q,c=p.dot(SUN);p.set(0,0,0).addScaledVector(lx,a).addScaledVector(ly,b).addScaledVector(SUN,c);sun.target.position.copy(p);sun.position.copy(p).addScaledVector(SUN,75);sun.target.updateMatrixWorld();sun.updateMatrixWorld()};
  const sky=await tex('sky.jpg',true);sky.wrapT=THREE.ClampToEdgeWrapping;{const woods=MAPID==='forest';sky.generateMipmaps=woods;sky.minFilter=woods?THREE.LinearMipmapLinearFilter:THREE.LinearFilter}
  const dome=W.dome=new THREE.Mesh(new THREE.SphereGeometry(500,40,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{t:{value:sky},k:{value:turn}},
    vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:THREE.ShaderChunk.fog_pars_fragment+`uniform sampler2D t;uniform float k;varying vec3 d;void main(){vec3 r=normalize(d);vec2 u=vec2(atan(r.z,r.x)/6.28318+.5-k,.5-asin(r.y)/3.14159);
      ${MAPID==='forest'?`float l=dot(textureLod(t,u,2.5).rgb,vec3(.3,.6,.1));vec3 c=mix(vec3(.62,.72,.56),mix(vec3(1.75,1.9,1.9),vec3(.95,1.25,1.5),smoothstep(.25,.85,r.y)),smoothstep(.0,.40,r.y+(l-.2)*.9));`:`vec3 c=textureLod(t,u,0.).rgb;c=c*${TRAIL.desert?'vec3(1.35,1.22,1.08)+pow(c,vec3(5.))*2.6':'1.05+pow(c,vec3(4.))*2.6'};`}gl_FragColor=vec4(mix(hazeColor(r),c,smoothstep(${TRAIL.sky[0].toFixed(3)},${TRAIL.sky[1].toFixed(3)},r.y)*${TRAIL.sky[2].toFixed(3)}),1.);}`}));dome.frustumCulled=false;dome.renderOrder=-10;scene.add(dome);

  // ---- ground: four scanned surfaces blended by height
  say('Laying the trail');
  // straight from the picture file to the graphics card, one layer each, so no unpacked copy is made or kept. If the browser drops the graphics, they are read again
  const layer=async(c,size,srgb)=>{const files=[0,1,2,3].map(i=>new Blob([bytes(`g${i}_${c}.webp`)],{type:'image/webp'})),t=new THREE.DataArrayTexture(null,size,size,4);
    t.format=THREE.RGBAFormat;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=ANI;t.source.dataReady=false;t.needsUpdate=true;
    const fill=async()=>{const p=await Promise.all(files.map(f=>createImageBitmap(f,{colorSpaceConversion:'none'})));ren.initTexture(t);p.forEach((b,i)=>{t.generateMipmaps=i===3;ren.copyTextureToTexture(new THREE.Texture(b),t,null,new V3(0,0,i));b.close()})};
    ren.domElement.addEventListener('webglcontextrestored',fill);await fill();return t};
  const gd=await layer('d',W.lite?1024:2048,true),gn=await layer('n',1024,false),gh=await layer('h',1024,false),nt=noiseTex(),nl=nt.clone();nl.anisotropy=1;nl.needsUpdate=true;
  const gm=new THREE.MeshStandardMaterial({roughness:1,metalness:0});
  gm.onBeforeCompile=s=>{s.uniforms.gd={value:gd};s.uniforms.gn={value:gn};s.uniforms.gh={value:gh};s.uniforms.nt={value:nt};s.uniforms.nl={value:nl};
    s.vertexShader='uniform sampler2D nl;attribute vec4 mixw,trl;varying float vMac;varying vec4 vMix,vTr;varying vec3 vWp;varying vec3 vWn;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMix=mixw;vTr=trl;vMac=textureLod(nl,position.xz/29.,0.).r;vWp=position;vWn=normal;');
    s.fragmentShader='precision highp sampler2DArray;uniform sampler2DArray gd,gn,gh;uniform sampler2D nt,nl;varying float vMac;varying vec4 vMix,vTr;varying vec3 vWp;varying vec3 vWn;\n'+s.fragmentShader
     .replace('#include <map_fragment>',`
      vec2 q=vWp.xz;vec2 u0=q/2.1,u1=mat2(.8,.6,-.6,.8)*q/1.5,u2=mat2(.6,-.8,.8,.6)*q/2.7;
      vec2 ur=abs(vWn.x)>abs(vWn.z)?vWp.zy/${TRAIL.cliff.toFixed(1)}:vWp.xy/${TRAIL.cliff.toFixed(1)};
      vec4 N1=texture2D(nl,q/4.3),N2=texture2D(nl,q.yx/.83+.37),RT=texture2D(nt,vec2(vMix.x/3.2+.5,vTr.x/38.));float al=abs(vMix.x),rk=vMix.z,en=(N1.r-.5)*1.5+(N2.r-.5)*.6;
      ${LOOK.mix}
      // each surface is read only where it shows: below .02 it never did count
      vec4 w=vec4(dirt*(1.-rk),leaf*(1.-rk),green*(1.-rk),rk);vec2 dx=dFdx(q),dy=dFdy(q),rx=dFdx(ur),ry=dFdy(ur),a,b;vec3 h0=vec3(0.),h1=h0,h2=h0,h3=h0,c0=h0,c1=h0,c2=h0,c3=h0,n0=h0,n1=h0,n2=h0,n3=h0;
      if(w.x>=.02){a=dx/2.1;b=dy/2.1;vec3 u=vec3(u0,0);h0=textureGrad(gh,u,a,b).rgb;c0=textureGrad(gd,u,a,b).rgb*vec3(${TRAIL.tint[0]});n0=textureGrad(gn,u,a,b).xyz*2.-1.;}
      if(w.y>=.02){a=mat2(.8,.6,-.6,.8)*dx/1.5;b=mat2(.8,.6,-.6,.8)*dy/1.5;vec3 u=vec3(u1,1);h1=textureGrad(gh,u,a,b).rgb;c1=textureGrad(gd,u,a,b).rgb*vec3(${TRAIL.tint[1]});n1=textureGrad(gn,u,a,b).xyz*2.-1.;}
      if(w.z>=.02){a=mat2(.6,-.8,.8,.6)*dx/2.7;b=mat2(.6,-.8,.8,.6)*dy/2.7;vec3 u=vec3(u2,2);h2=textureGrad(gh,u,a,b).rgb;c2=textureGrad(gd,u,a,b).rgb*vec3(${TRAIL.tint[2]});n2=textureGrad(gn,u,a,b).xyz*2.-1.;}
      if(w.w>=.02){vec3 u=vec3(ur,3);h3=textureGrad(gh,u,rx,ry).rgb;c3=textureGrad(gd,u,rx,ry).rgb*vec3(${TRAIL.tint[3]});n3=textureGrad(gn,u,rx,ry).xyz*2.-1.;}
      vec4 hh=vec4(h0.r,h1.r*.9,h2.r,h3.r)+w*2.6;hh*=step(.02,w);float mxh=max(0.,max(max(hh.x,hh.y),max(hh.z,hh.w))-${TRAIL.snow?'.9':'.42'});hh=max(hh-mxh,0.);w=hh/(hh.x+hh.y+hh.z+hh.w);
      float mac=.62+.76*vMac;
      float rg=h0.g*w.x+h1.g*w.y+h2.g*w.z+h3.g*w.w,ao=h0.b*w.x+h1.b*w.y+h2.b*w.z+h3.b*w.w;
      diffuseColor.rgb=(c0*w.x+c1*w.y+c2*w.z+c3*w.w)*mix(1.,mac,${TRAIL.snow?'.25':'.6'})*mix(vec3(1.),vec3(${TRAIL.snow?'.86,.91,.97':'.60'}),vMix.w)*mix(.55,1.,ao);
      ${LOOK.col}`)
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(clamp(rg,.55,1.),.42,vMix.w*.75);')
     .replace('#include <normal_fragment_maps>',`
      vec3 nn=n0*w.x;n1.xy=n1.xy*mat2(.8,.6,-.6,.8);n2.xy=n2.xy*mat2(.6,-.8,.8,.6);
      nn+=n1*w.y+n2*w.z+n3*w.w;vec3 Ng=normalize(vWn);normal=normalize((viewMatrix*vec4(normalize(Ng+vec3(nn.x,0.,-nn.y)*${LOOK.nor.toFixed(2)}+vec3(sqrt(1.-vTr.y*vTr.y),0.,vTr.y)*(RT.b-.5)*step(.001,rut)*${LOOK.rutN.toFixed(2)}*min(1.,rut*3.)),0.)).xyz);`)};
  const {O,C,H,cxA,N,S0,ds}=T,per=80,dry=TRAIL.desert,snow=TRAIL.snow,gms=[];
  // the worn line: wanders a little, swings to the outside in corners, and opens up to the whole width at ramps, landings, rock traps and the start
  const near=(s,a,b,f=3)=>smooth((s-a+f)/f)*smooth((b+f-s)/f),wide=s=>{let o=Math.max(near(s,-60,9),near(s,D_.len-10,D_.len+60));for(const j of D_.jumps)o=Math.max(o,near(s,j[0]-1,j[0]+j[1]+j[3]+j[4]-2));for(const j of D_.gaps)o=Math.max(o,near(s,j[0]-1,j[0]+j[1]+j[3]+j[4]));for(const q of D_.traps)if(q.k==='rock')o=Math.max(o,near(s,q.s-4,q.s+1)*.7);return o},D_=TRAIL;
  const line=s=>{const k=T.kap(s);return clamp((-Math.sign(k)*Math.min(1,Math.abs(k)*26)*.8+noise(s*.045,7)*.42+noise(s*.013,2)*.4)*(1-wide(s)),-1.05,1.05)},calm=s=>{let o=1;for(const q of D_.traps)if(q.k==='rut')o=Math.min(o,1-near(s,q.s-5,q.to+2)*.75);return o}; // calm: no painted ruts where there is a real one
  const LN=Float32Array.from({length:N},(_,i)=>line(S0+i*ds)),WD=Float32Array.from({length:N},(_,i)=>wide(S0+i*ds)),CM=Float32Array.from({length:N},(_,i)=>calm(S0+i*ds));
  for(let a=0;a<N-1;a+=per){const n=Math.min(per,N-1-a)+1,pos=new Float32Array(n*C*3),nor=new Float32Array(n*C*3),mw=new Float32Array(n*C*4),tl=new Float32Array(n*C*4),ix=[];
    for(let r=0;r<n;r++)for(let j=0;j<C;j++){const i=a+r,k=r*C+j,x=cxA[i]+O[j],s=S0+i*ds,e=Math.abs(O[j]*Math.cos(T.anA[i]));pos[k*3]=x;pos[k*3+1]=H[i*C+j];pos[k*3+2]=-s;const q=T.normal(x,s,e<4?.16:.8);nor.set(q,k*3);
      const nz=fbm(x*.33,s*.33),dirt=(1-smooth((e-1.15+nz*.7)/1.5)),slope=1-q[1],moss=dry?.5+fbm(x*.09+9,s*.09)*.8+.1*smooth((e-2)/3):.47+fbm(x*.12+9,s*.12)*.75+.16*smooth((e-1.4)/3),rock=smooth((slope-.2)/.14)*smooth((e-2)/2);
      const wet=dry?0:smooth((noise(x*.21+3,s*.12)-.28)*3.2)*dirt*.75+Math.exp(-((e-.36)**2)/.035)*.24*dirt+smooth((T.kap(s)*Math.sign(O[j])*36)-.4)*dirt*.2;
      mw.set([O[j]*Math.cos(T.anA[i])-LN[i],moss,rock,clamp(wet,0,1)],k*4);tl.set([s,Math.sin(T.anA[i]),WD[i],CM[i]],k*4)}
    for(let r=0;r<n-1;r++)for(let j=0;j<C-1;j++){const k=r*C+j;ix.push(k,k+1,k+C,k+1,k+C+1,k+C)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setAttribute('mixw',new THREE.BufferAttribute(mw,4));g.setAttribute('trl',new THREE.BufferAttribute(tl,4));g.setIndex(ix);
    const m=new THREE.Mesh(g,gm);m.receiveShadow=true;scene.add(m);gms.push(m)}

  // ---- plants and trees
  say('Growing the forest');
  // near: anything about to touch the lens fades out, so it never blocks the view. tints: two colours, each plant sits somewhere between them
  const near_=s=>{s.vertexShader=s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvNr=-mvPosition.z;').replace('void main() {','varying float vNr;\nvoid main() {');s.fragmentShader=s.fragmentShader.replace('void main() {','varying float vNr;\nvoid main() {').replace('#include <map_fragment>','#include <map_fragment>\nif(vNr<1.15&&smoothstep(.35,1.15,vNr)<fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;')};
  const tinted=(m,a,b)=>{const f=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{f.call(m,s,r);s.vertexShader=s.vertexShader.replace('void main() {','varying float vTi;\nvoid main() {').replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nvTi=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*437.585);\n#endif');s.fragmentShader=s.fragmentShader.replace('void main() {','varying float vTi;\nvoid main() {').replace('#include <color_fragment>',`#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(${a}),vec3(${b}),vTi);`)};const id=THREE.MathUtils.generateUUID();m.customProgramCacheKey=()=>id;return m};
  const leafy=(m,sway,k=1,nr=0)=>{m.onBeforeCompile=s=>{s.uniforms.uT=uTime;if(nr)near_(s);
      s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        #ifdef USE_INSTANCING
        {float ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5;float am=${sway.toFixed(4)}*max(0.,position.y);transformed.x+=am*sin(uT*1.3+ph+position.y*.4);transformed.z+=am*.7*sin(uT*1.7+ph*1.3+position.x);}
        #endif`);
      // thin leaves let sunlight through, so they are lit from both sides
      s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        {vec3 Ls=normalize((viewMatrix*vec4(${SUN.toArray().map(v=>v.toFixed(4)).join(',')},0.)).xyz);float nl=dot(normal,Ls);if(nl<0.)normal=normalize(normal-Ls*nl*1.55);}`)
        .replace('#include <map_fragment>',`#include <map_fragment>\ndiffuseColor.rgb*=${k.toFixed(2)};`)};const id='leafy'+[sway,k,nr];m.customProgramCacheKey=()=>id;return m};
  const mat=async(n,o={})=>new THREE.MeshStandardMaterial({map:await tex(n+'_d.webp',true),normalMap:await tex(n+'_n.webp',false),roughness:.92,metalness:0,...o});
  // snow lies on whatever faces up
  const frost=(m,lo,hi)=>{if(!snow)return m;const f=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{f.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        {float up=(vec4(normal,0.)*viewMatrix).y;float sc=smoothstep(${lo.toFixed(2)},${hi.toFixed(2)},up);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.79,.88),sc);roughnessFactor=mix(roughnessFactor,.85,sc);}`)};const id=THREE.MathUtils.generateUUID();m.customProgramCacheKey=()=>id;return m};
  const bounce=(m,c)=>{const f=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{f.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
totalEmissiveRadiance+=diffuseColor.rgb*vec3(${c})*(.55-.45*(vec4(normal,0.)*viewMatrix).y);`)};const id=THREE.MathUtils.generateUUID();m.customProgramCacheKey=()=>id;return m};
  const cut={alphaTest:.42,side:THREE.DoubleSide,alphaToCoverage:true};
  const geos=(root,name)=>{const l=[];root.updateMatrixWorld(true);root.traverse(o=>{if(o.isMesh&&(o.name===name||o.parent&&o.parent.name===name)){const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);l.push({g,m:o.material.name})}});if(!l.length)throw new Error('missing '+name);return l};
  const tg=dry?null:(await glb('trees.glb')).scene,tm=dry?{}:{bark:await mat('bark',{color:LOOK.bark}),a:await mat('trunk_a',{color:LOOK.trunk}),b:await mat('trunk_b',{color:LOOK.trunk}),c:await mat('trunk_c',{color:LOOK.trunk}),twig:frost(leafy(await mat('twig',{...cut,roughness:.8}),.0022,snow?1.15:.95),.05,.62)};if(tm.twig&&!snow)tm.twig.color.set('#f2f7a8');
  const tmat=n=>n.includes('twig')?tm.twig:n.includes('trunk_a')?tm.a:n.includes('trunk_b')?tm.b:n.includes('trunk_c')?tm.c:tm.bark;
  // a batch draws many copies of one model; the list is refilled as you ride
  const batch=(parts,max,cast,recv=true)=>{const ms=parts.map(p=>{const m=new THREE.InstancedMesh(p.g,p.mat,max);m.castShadow=cast;m.receiveShadow=recv;m.frustumCulled=false;m.count=0;scene.add(m);return m});return{ms,max,n:0}};
  const put=(b,arr)=>{const n=Math.min(arr.length/16,b.max-b.n);if(n<=0)return;for(const m of b.ms)m.instanceMatrix.array.set(n*16<arr.length?arr.slice(0,n*16):arr,b.n*16);b.n+=n};
  const done=b=>{for(const m of b.ms){m.count=b.n;m.visible=b.n>0;m.instanceMatrix.needsUpdate=true}};
  const CELL=8,c0=S0,nc=Math.ceil((T.S1-c0)/CELL);for(let i=0;i<nc;i++)W.cells.push({tree:[[],[],[]],g:{}});
  const M4=new THREE.Matrix4(),Q=new THREE.Quaternion(),E_=new THREE.Euler();
  const mtx=(x,y,s,ry,sx,sy=sx,rx=0,rz=0)=>{E_.set(rx,ry,rz);Q.setFromEuler(E_);return M4.compose(new V3(x,y,-s),Q,new V3(sx,sy,sx)).toArray()};
  const cell=s=>W.cells[clamp((s-c0)/CELL|0,0,nc-1)];
  const G=4.1,HT=[18.9,14.1,13.6];
  if(!dry)for(let s=S0+2;s<T.S1-2;s+=G)for(let d=-74;d<74;d+=G){const S=s+(R()-.5)*G*.95,x=T.cx(S)+d+(R()-.5)*G*.95,e=Math.abs(T.e(x,S)),dn=fbm(x*.045+20,S*.045)-(snow?.2:0);
    const oc=T.kap(S)*T.e(x,S)<0?Math.min(1.6,Math.abs(T.kap(S))*45):0;if(e<2.95+oc||S>T.len-6&&S<T.len+34&&e<8||TRAIL.gaps.some(j=>S>j[0]+j[1]-2&&S<j[0]+j[1]+j[3]+2))continue;if(R()>(e<7?.62:.60)+dn*.7)continue;const k=R()<.45?0:R()<.6?1:2,z=(.72+R()*.5)*(R()<.12?.55:1),y=T.g(x,S)-.18*z,c=cell(S),ry=R()*6.28;
    c.tree[k].push({m:mtx(x,y,S,ry,z,z*(.92+R()*.16),(R()-.5)*.05,(R()-.5)*.05),x,y,s:S,z,q:R()*4|0,v:R()});
    if(e<16)T.addSolid({x,s:S,r:.17*z+.05,y,h:HT[k]*z,why:'Hit a tree'})}
  const tb=dry?[]:[0,1,2].map(k=>['0','1'].map((l,i)=>batch(geos(tg,`fir_${'abc'[k]}_${l}`).map(p=>({g:p.g,mat:tmat(p.m)})),i?90:40,true)));
  // distant trees are photos of the same trees
  let ig,iP,iT;const IM=5200;if(!dry){const im=new THREE.MeshStandardMaterial({map:await tex('imp_d.webp',true,false),roughness:.95,alphaTest:.4,alphaToCoverage:true}),inn=await tex('imp_n.webp',false,false);
  im.onBeforeCompile=s=>{s.uniforms.inn={value:inn};s.vertexShader='attribute vec4 iP;attribute vec3 iT;varying float vV;\n'+s.vertexShader.replace('#include <uv_vertex>','vMapUv=vec2((uv.x+iT.x)/4.,(1.-uv.y+iT.y)/3.);vV=iT.z;')
      .replace('#include <project_vertex>','vec3 tc=normalize(vec3(cameraPosition.x-iP.x,0.,cameraPosition.z-iP.z));vec3 rt=vec3(tc.z,0.,-tc.x);vec3 wp=iP.xyz+rt*position.x*iP.w+vec3(0.,position.y*iP.w,0.);vec4 mvPosition=viewMatrix*vec4(wp,1.);gl_Position=projectionMatrix*mvPosition;')
      .replace('#include <worldpos_vertex>','vec4 worldPosition=vec4(wp,1.);');
    s.fragmentShader='uniform sampler2D inn;varying float vV;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=(.7+.6*vV)*'+LOOK.imp.toFixed(2)+'*vec3(1.10,1.08,.44);').replace('#include <normal_fragment_maps>',`normal=normalize((texture2D(inn,vMapUv).xyz*2.-1.)*vec3(1.,1.,1.)+vec3(0.,0.,.25));{vec3 Ls=normalize((viewMatrix*vec4(${SUN.toArray().map(v=>v.toFixed(4)).join(',')},0.)).xyz);float nl=dot(normal,Ls);if(nl<0.)normal=normalize(normal-Ls*nl*1.35);}`)};
  frost(im,.12,.80);const pg=new THREE.PlaneGeometry(7.3125,19.5);pg.translate(0,9.45,0);ig=new THREE.InstancedBufferGeometry();ig.index=pg.index;for(const k in pg.attributes)ig.setAttribute(k,pg.attributes[k]);
  iP=new THREE.InstancedBufferAttribute(new Float32Array(IM*4),4),iT=new THREE.InstancedBufferAttribute(new Float32Array(IM*3),3);ig.setAttribute('iP',iP);ig.setAttribute('iT',iT);const imp=new THREE.Mesh(ig,im);imp.frustumCulled=false;scene.add(imp)}

  say('Rocks, ferns and roots');
  const pr=(await glb(dry?'d_props.glb':'props.glb')).scene,P={};
  if(dry){for(const n of['quiver_a_trunk','quiver_b','boulder_a','boulder_b','boulder_c','cliff_a','cliff_b','rock'])P[n]=await mat(n);P.quiver_a_leaf=await mat('quiver_a_leaf',{side:THREE.DoubleSide});P.bush=tinted(leafy(await mat('bush',{side:THREE.DoubleSide}),.03,3.4),'1.5,1.45,1.05','3.0,2.5,1.35');for(const n of['boulder_a','boulder_c','rock'])P[n].color.set('#e8b48c');for(const n of['cliff_a','cliff_b'])P[n].color.set('#ffb48a');for(const n of['boulder_a','boulder_b','boulder_c','rock'])bounce(P[n],'1.0,.58,.36')}else{
  for(const n of['rock_moss_set_01','rock_moss_set_02','boulder_01','dead_tree_trunk','dead_tree_trunk_02','tree_stump_01','dry_branches_medium_01'])P[n]=await mat(n);
  for(const n of['fern_02','nettle_plant','shrub_03','weed_plant_02','grass_medium_01'])P[n]=leafy(await mat(n,{...cut,roughness:.75}),n==='grass_medium_01'?.09:.05,n==='grass_medium_01'?.95:.9);
  if(!snow)P.dry_branches_medium_01.color.set('#6f6152');P.rock_moss_set_01.color.set('#c9c4b8');P.rock_moss_set_02.color.set('#bdb8ab');for(const n in P)frost(P[n],n==='rock_moss_set_02'?.66:/rock|boulder/.test(n)?.25:.35,n==='rock_moss_set_02'?.95:.7)}
  const names=[];pr.traverse(o=>{if(o.isMesh)names.push(o.name)});
  const mk=(n,max,cast)=>batch(geos(pr,n).map(p=>({g:p.g,mat:P[p.m]||P[p.m.replace(/[_.]?001$/,'')]})),max,cast);
  const like=(q,max,cast)=>names.filter(n=>n.startsWith(q)).map(n=>({n,b:mk(n,max,cast)}));
  // rocks the wheels roll over: measure each rock's real top surface
  const rocks=like(dry?'rock':'rock_moss_set_02',420,true);
  const types=rocks.map(({b})=>{const g=b.ms[0].geometry;g.computeBoundingBox();const bb=g.boundingBox,ox=(bb.min.x+bb.max.x)/2,oz=(bb.min.z+bb.max.z)/2;g.translate(-ox,-bb.min.y,-oz);const h=bb.max.y-bb.min.y,hx=(bb.max.x-bb.min.x)/2,hz=(bb.max.z-bb.min.z)/2,n=36,top=new Float32Array(n*n),p=g.attributes.position,ix=g.index;
    for(let i=0;i<ix.count;i+=3){const v=[0,1,2].map(k=>{const q=ix.getX(i+k);return[(p.getX(q)/hx+1)/2*(n-1),(p.getZ(q)/hz+1)/2*(n-1),p.getY(q)]}),[a,b,c]=v,dd=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(dd)<1e-6)continue;
      for(let y=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));y<=Math.min(n-1,Math.ceil(Math.max(a[1],b[1],c[1])));y++)for(let x=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));x<=Math.min(n-1,Math.ceil(Math.max(a[0],b[0],c[0])));x++){const l1=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/dd,l2=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/dd,l3=1-l1-l2;if(l1<-.05||l2<-.05||l3<-.05)continue;const q=l1*a[2]+l2*b[2]+l3*c[2];if(q>top[y*n+x])top[y*n+x]=q}}
    return{h,r:Math.hypot(hx,hz),top:(u,v)=>{const X=(u/hx+1)/2*(n-1),Y=(v/hz+1)/2*(n-1);if(X<0||Y<0||X>=n-1||Y>=n-1)return 0;const i=X|0,j=Y|0,a=X-i,b=Y-j;return lerp(lerp(top[j*n+i],top[j*n+i+1],a),lerp(top[j*n+n+i],top[j*n+n+i+1],a),b)}}});
  T.placeStones(types);
  const G_=(c,k,a)=>{(c.g[k]=c.g[k]||[]).push(...a)};
  for(const o of T.stones){G_(cell(o.s),'r'+o.k,mtx(o.x,o.y,o.s,o.rot,o.z));if(Math.abs(T.e(o.x,o.s))>2.7&&o.z>.55)T.addSolid({x:o.x,s:o.s,r:o.rad*.55,y:o.y,h:o.t.h*o.z*.8,why:'Hit a rock'})}
  const tilted=(x,s,ry,z,sink=0)=>{const n=T.normal(x,s,.5);return mtx(x,T.g(x,s)-sink,s,ry,z,z,Math.asin(clamp(n[2],-1,1))*1,-Math.asin(clamp(n[0],-1,1)))};
  const rnd=(l,r)=>r*l.length|0;let groups,RNG;
  if(dry){({groups,RNG}=dress())}else{
  const big=like('rock_moss_set_01',60,true),bo=like('boulder_01',30,true),fern=like('fern_02',620,false),grass=names.filter(n=>n.startsWith('grass_medium_01')),net=like('nettle_plant_tall',140,false),shr=like('shrub_03',160,false),weed=like('weed_plant_02',260,false),br=like('dry_branches',160,true),logs=[...like('dead_tree_trunk',26,true)],st=like('tree_stump_01',20,true);
  for(let i=0;i<nc;i++){const c=W.cells[i],a=c0+i*CELL,sc=(n,lo,hi,p,fn)=>{for(let q=0;q<n;q++){const s=a+R()*CELL,sd=R()<.5?-1:1,e=lo+Math.pow(R(),p)*(hi-lo),x=T.cx(s)+sd*e/Math.cos(T.ang(s));fn(x,s,e)}};
    const U=snow?0:1,berm=s=>Math.abs(T.kap(s))>.012?1.0:0;
    sc(105*U,1.9,30,1.6,(x,s,e)=>{if(e<2.2+berm(s)||fbm(x*.16+2,s*.16)<-.2)return;const k=rnd(fern,R());G_(c,'f'+k,tilted(x,s,R()*6.28,.75+R()*.8,.02))});
    sc(430*U,1.35,20,1.9,(x,s,e)=>{if(fbm(x*.2+30,s*.2)<(e<2.6?.02:-.14))return;const k=rnd(grass,R());G_(c,'T'+k%3,tilted(x,s,R()*6.28,.7+R()*.8,.01))});
    sc(10*U,1.8,14,1.4,(x,s)=>G_(c,'n'+rnd(net,R()),tilted(x,s,R()*6.28,2.2+R()*1.6)));sc(U?16:5,1.6,16,1.4,(x,s)=>G_(c,'s'+rnd(shr,R()),tilted(x,s,R()*6.28,1+R()*.9)));
    sc(26*U,1.4,12,1.6,(x,s)=>G_(c,'w'+rnd(weed,R()),tilted(x,s,R()*6.28,.8+R()*.8)));sc(13,.9,16,1.3,(x,s,e)=>G_(c,'b'+rnd(br,R()),tilted(x,s,R()*6.28,e<2?.35:.7+R()*.7,-.01)));
    sc(1.6+R(),5.4,34,1.2,(x,s,e)=>{const z=.35+R()*.6;G_(c,'B'+rnd(big,R()),mtx(x,T.g(x,s)-.3*z,s,R()*6.28,z));T.addSolid({x,s,r:.95*z,y:T.g(x,s)-.3,h:1.2*z,why:'Hit a rock'})});
    if(R()<.3)sc(1,5.2,13,1,(x,s)=>{const z=.5+R()*.6;G_(c,'o0',mtx(x,T.g(x,s)-.2*z,s,R()*6.28,z));T.addSolid({x,s,r:.65*z,y:T.g(x,s)-.3,h:z,why:'Hit a rock'})});
    if(R()<.75)sc(1,4.6,20,1.2,(x,s)=>G_(c,'l'+rnd(logs,R()),tilted(x,s,R()*6.28,1+R()*.9,.03)));if(R()<.4)sc(1,4.8,16,1,(x,s,e)=>{const z=.7+R()*.4;G_(c,'t0',tilted(x,s,R()*6.28,z,.08));T.addSolid({x,s,r:.35*z,y:T.g(x,s)-.1,h:.5,why:'Hit a stump'})})}
  groups=[['r',rocks],['B',big],['o',bo],['f',fern],['n',net],['s',shr],['w',weed],['b',br],['l',logs],['t',st]];RNG={r:70,B:95,o:95,f:12,n:36,s:40,w:26,b:40,l:80,t:80}}
  // canyon dressing: boulders, bushes, quiver trees, cliff pieces and far mesas
  function dress(){const bo=['boulder_a','boulder_b','boulder_c'].map(n=>({n,b:mk(n,90,true)})),bush=like('bush',420,true),qv=['quiver_a','quiver_b'].map(n=>({n,b:mk(n,70,true)})),cl=['cliff_a','cliff_b'].map(n=>({n,b:mk(n,40,true)})),flat=(x,s)=>T.normal(x,s,.9)[1],gap=s=>TRAIL.gaps.some(j=>s>j[0]-4&&s<j[0]+42);
    for(let i=0;i<nc;i++){const c=W.cells[i],a=c0+i*CELL,sc=(n,lo,hi,p,fn)=>{for(let q=0;q<n;q++){if(q>n-1&&R()>n-q)break;const s=a+R()*CELL,sd=R()<.5?-1:1,e=lo+Math.pow(R(),p)*(hi-lo),x=T.cx(s)+sd*e/Math.cos(T.ang(s));if(!gap(s))fn(x,s,e)}};
      sc(2.4,5,55,1.3,(x,s,e)=>{if(flat(x,s)<.72)return;const k=rnd(bo,R()),z=(.45+R()*.9)*(k===2?1.6:1)*(e>16?1.7:1);G_(c,'o'+k,mtx(x,T.g(x,s)-.22*z,s,R()*6.28,z,z,(R()-.5)*.3,(R()-.5)*.3));if(e<20)T.addSolid({x,s,r:[.85,1.05,.5][k]*z,y:T.g(x,s)-.3,h:[.8,1.7,.5][k]*z,why:'Hit a boulder'})});
      sc(26,2.3,50,1.5,(x,s)=>{if(flat(x,s)<.75||fbm(x*.1+3,s*.1)<-.15)return;G_(c,'u'+rnd(bush,R()),tilted(x,s,R()*6.28,.6+R()*.9,.03))});
      sc(1.7,4.6,48,1.2,(x,s,e)=>{if(flat(x,s)<.8)return;const k=R()<.5?0:1,z=k?1.7+R()*1.4:1.3+R()*.9;G_(c,'q'+k,mtx(x,T.g(x,s)-.08,s,R()*6.28,z,z,(R()-.5)*.1,(R()-.5)*.1));if(e<20)T.addSolid({x,s,r:.13*z,y:T.g(x,s),h:1.5*z,why:'Hit a tree'})});
      sc(.55,17,58,1,(x,s)=>{const k=R()<.6?0:1,z=.8+R()*.7;G_(c,'c'+k,mtx(x,T.g(x,s)-1.6*z,s,R()*6.28,z))});
      sc(16,1.9,26,1.6,(x,s)=>{if(flat(x,s)<.7)return;G_(c,'r'+rnd(rocks,R()),tilted(x,s,R()*6.28,.1+R()*R()*.6,.03))})}
    for(let k=0;k<15;k++){const a=k/15*6.283+R()*.3,rr=230+R()*190,cx=T.cx(T.len*.5)+Math.cos(a)*rr*1.3,cz=-T.len*(.1+.9*k/15)+Math.sin(a)*rr*.4,sx=(k%2?1:-1)*(130+R()*200),X=T.cx(-cz)+sx,h=60+R()*75,r0=26+R()*46,A=44,V=[],Nn=[],Mw=[],I=[],pr_=[[2.5,0],[1.95,.17],[1.42,.36],[1.17,.45],[1.05,.70],[.93,.77],[.88,.95],[.70,1],[0,1.03]],by=T.base(-cz)-34;
      pr_.forEach(([r,y],j)=>{for(let i=0;i<=A;i++){const t=(i%A)/A*6.283,n=1+fbm(Math.cos(t)*2.2+k*7,Math.sin(t)*2.2)*.55+fbm(Math.cos(t)*9+k,Math.sin(t)*9)*.2+(j>1?fbm(Math.cos(t)*21+k,Math.sin(t)*21+j*.4)*.12:0);V.push(X+Math.cos(t)*r*r0*n,by+y*(h+34)+(j>1&&j<8?fbm(Math.cos(t)*3,k+j)*3+(j>4?fbm(Math.cos(t)*7+k,Math.sin(t)*7)*16:0):0),cz+Math.sin(t)*r*r0*n);Mw.push(99,0,j<3?.62:1,.35)}});
      for(let j=0;j<pr_.length-1;j++)for(let i=0;i<A;i++){const u=j*(A+1)+i,w=u+A+1;I.push(u,w,u+1,u+1,w,w+1)}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.setAttribute('mixw',new THREE.Float32BufferAttribute(Mw,4));g.setIndex(I);g.computeVertexNormals();scene.add(new THREE.Mesh(g,gm))}
    return{groups:[['r',rocks],['o',bo],['u',bush],['q',qv],['c',cl]],RNG:{r:60,o:190,u:85,q:230,c:245}}}
  // ---- the edges of the trail. Only for the eye and can be ridden through: own random list, so nothing solid moves, and it keeps clear of rocks, traps, cans, ramps and the start
  await say('Filling in the edges');
  await(async()=>{const K=rng(5501),D=TRAIL,extra=W.extra=[],kinds={},add=(k,geos_,mt,max,range,cast=false,from,src)=>{kinds[k]=geos_.length;groups.push([k,geos_.map(g=>({b:batch([{g,mat:mt}],max,cast)})),from,src]);RNG[k]=range;for(const{b}of groups[groups.length-1][1])for(const m of b.ms)extra.push([m,cast])},three=f=>[0,1,2].map(f),two=f=>[0,1].map(f);
    const cans=canSpots(),stones=new Map();for(const o of T.stones){const e=T.e(o.x,o.s);if(Math.abs(e)<2.8&&o.rad>.13)for(let b=Math.floor(o.s-2.6);b<=Math.floor(o.s+.6);b++){if(!stones.has(b))stones.set(b,[]);stones.get(b).push([e,o.rad])}}
    const seen=(s,e)=>!(stones.get(Math.floor(s))||[]).some(([q,r])=>Math.abs(q-e)<r+.28)&&!cans.some(c=>s>c.s-9&&s<c.s+1.5&&Math.abs(e-c.e)<1.1);
    // how close to the middle something tall may stand here, on this side
    const lim=(s,sd)=>{let m=1.98;const k=T.kap(s);if(Math.abs(k)>.008&&-Math.sign(k)===sd)m+=.6*Math.min(1,(Math.abs(k)-.008)*36);if(s<18)m=Math.max(m,3.3);if(s>D.len-8)m=Math.max(m,5.2);for(const j of D.jumps)if(s>j[0]-4&&s<j[0]+j[1]+j[3]+j[4])m=Math.max(m,2.9);for(const j of D.gaps)if(s>j[0]-6&&s<j[0]+j[1]+j[3]+j[4])m=Math.max(m,3.4);for(const q of D.traps)if(s>q.s-12&&s<(q.to||q.s)+3)m=Math.max(m,q.k==='rock'||q.k==='rut'||q.k==='lip'?2.7:5.7);return m};
    // the grass that was always here: gone where it would hide a rock, a trap or a can, and short inside the riding width
    if(!dry&&!snow)for(const c of W.cells)for(const k of['T0','T1','T2']){const g=c.g[k];if(!g)continue;const o=[];for(let i=0;i<g.length;i+=16){const s=-g[i+14],e=T.e(g[i+12],s),m=lim(s,Math.sign(e)),a=Math.abs(e);if(!seen(s,e)||m>2.6&&a<m)continue;const q=g.slice(i,i+16);if(a<m)for(const j of[0,1,2,4,5,6,8,9,10])q[j]*=.36;o.push(...q)}c.g[k]=o}
    const pit=s=>D.gaps.some(j=>s>j[0]+j[1]-1.5&&s<j[0]+j[1]+j[3]+1.5),flat=dry?.72:.55;
    const sow=(c,a,n,lo,hi,p,tall,fn)=>{n=Math.floor(n+K());for(let q=0;q<n;q++){const s=a+K()*CELL,sd=K()<.5?-1:1,e=lo+Math.pow(K(),p)*(hi-lo),r=K(),r2=K();if(pit(s)||e<(tall?lim(s,sd):lim(s,sd)>2.8?2.2:0)||!seen(s,sd*e))continue;const x=T.atE(s,sd*e);if(T.normal(x,s,.5)[1]<flat)continue;fn(x,s,e,sd,r,r2)}};
    const plain=o=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,metalness:0,...o}),grassM=(a,b)=>tinted(leafy(plain({side:THREE.DoubleSide,roughness:.8}),.09),a,b),stoneM=(a,b)=>{const m=plain();if(dry)bounce(m,'.50,.32,.22');return tinted(m,a,b)};
    const V=(c,k,j,x,s,z,r,sink=.01)=>G_(c,k+j%kinds[k],tilted(x,s,r*6.28,z,sink));
    if(dry){
      add('T',three(i=>LIGHT.tuft(K,{n:34,h:.34,r:.10,w:.010,lean:.6,root:[.30,.21,.10],tip:[.88,.68,.32]})),grassM('.80,.72,.62','1.12,1.05,.72'),700,46);
      add('A',two(i=>LIGHT.tuft(K,{n:58,h:.40,r:.16,w:.017,lean:1.15,root:[.20,.16,.10],tip:[.46,.47,.31]})),grassM('.78,.80,.74','1.25,1.12,.62'),420,84,true);
      add('S',two(i=>LIGHT.stone(K,.12,.6)),stoneM('.50,.27,.155','.74,.47,.29'),1500,34,true);add('U',two(i=>LIGHT.stone(K,.1,.55)),stoneM('.46,.25,.145','.80,.55,.36'),560,76,true);
      for(let i=0;i<nc;i++){const c=W.cells[i],a=c0+i*CELL;
        sow(c,a,60,1.75,20,2.1,1,(x,s,e,sd,r,q)=>{if(fbm(x*.12+5,s*.12)>-.18)V(c,'T',q*3|0,x,s,(.6+r*.9)*(e<2.6?.7:1),q*7)});sow(c,a,9,1.0,2.0,1,0,(x,s,e,sd,r,q)=>V(c,'T',q*3|0,x,s,.26+r*.16,q*7));
        sow(c,a,26,2.0,26,1.7,1,(x,s,e,sd,r,q)=>{if(fbm(x*.09+15,s*.09)>-.22)V(c,'A',q*3|0,x,s,(.5+r*1.1)*(e<2.8?.6:1),q*7)});
        sow(c,a,120,.55,8,1.5,0,(x,s,e,sd,r,q)=>V(c,'S',q*3|0,x,s,e<2.3?.018+r*r*.046:.03+r*r*.12,q*7,.004));
        sow(c,a,64,2.15,18,1.6,1,(x,s,e,sd,r,q)=>{if(fbm(x*.15+8,s*.15)>-.22)V(c,'U',q*3|0,x,s,(.06+r*r*r*.26)*(e<2.8?.7:1),q*7,.02)})}
    }else{
      const twigM=(k,fr)=>{const m=leafy(new THREE.MeshStandardMaterial({map:TEXS_['twig_d.webp'],normalMap:TEXS_['twig_n.webp'],roughness:.8,metalness:0,vertexColors:true,...cut}),.02,k,1);return fr?frost(m,.12,.72):tinted(m,'.80,.95,.70','1.25,1.18,.72')},TEXS_={'twig_d.webp':await tex('twig_d.webp',true),'twig_n.webp':await tex('twig_n.webp',false)};
      const young=twigM(snow?1.0:1.25,snow);
      add('Y',two(i=>LIGHT.spruce(K,{h:1,r:.40+i*.06,rings:8,per:5})),young,190,90,true);
      add('P',two(i=>LIGHT.spruce(K,{h:1,r:.15,from:.42,rings:9,per:4,stem:.0065,droop:.5,bare:1})),young,130,120,true);
      add('H',two(i=>LIGHT.bough(K)),young,120,70);
      if(!snow){const fm=new THREE.MeshStandardMaterial({map:await tex('fern_02_d.webp',true),roughness:.75,metalness:0,vertexColors:true,...cut}),fernM=tinted(leafy(fm,.06,1.15,1),'.62,.86,.55','1.02,1.02,.62'),fg=[0,1,2,3].map(i=>LIGHT.fern(K,9+i,.46));
        add('F',fg,fernM,560,62);add('Q',fg,fernM,260,52,false,20,'f');
        add('T',three(i=>LIGHT.tuft(K,{n:34,h:.30,r:.11,w:.0056,lean:.75,root:[.07,.08,.035],tip:[.150,.195,.060]})),grassM('.70,.95,.62','1.55,1.20,.80'),1000,40);
        add('S',two(i=>LIGHT.stone(K,.5,.6)),stoneM('.15,.125,.10','.30,.265,.22'),700,26);
        add('L',two(i=>LIGHT.litter(K,[[.26,.15,.07],[.34,.21,.09],[.20,.12,.07],[.40,.30,.12],[.22,.22,.08]])),plain({side:THREE.DoubleSide}),420,32)}
      else{add('T',three(i=>LIGHT.tuft(K,{n:22,h:.34,r:.08,w:.009,lean:.7,root:[.24,.18,.11],tip:[.62,.50,.30]})),grassM('.8,.76,.7','1.1,1.05,.9'),160,46);
        add('S',two(i=>LIGHT.stone(K,.75,.7)),stoneM('.78,.81,.87','.90,.92,.96'),900,30,true);add('L',two(i=>LIGHT.litter(K,[[.20,.14,.09]],3,5)),plain({side:THREE.DoubleSide}),60,30)}
      const thick=(s,sd)=>fbm(s*.035+sd*9,3.7);
      for(let i=0;i<nc;i++){const c=W.cells[i],a=c0+i*CELL,small=e=>e<2.5?.62:e<3.2?.85:1;
        sow(c,a,snow?6:15,2.0,10,1.6,1,(x,s,e,sd,r,q)=>{if(thick(s,sd)>-.10||r<.22)V(c,'Y',q*3|0,x,s,Math.min(e<2.6?1.35:2.9,(.62+r*1.15)*(1+(e-2)*.22)),q*7,.02)});
        sow(c,a,snow?2:4,2.6,16,1.2,1,(x,s,e,sd,r,q)=>G_(c,'P'+(q*2|0),mtx(x,T.g(x,s)-.05,s,q*44,3.6+r*4.2,3.6+r*4.2,(r-.5)*.12,(q-.5)*.14)));
        if(!snow){sow(c,a,120,1.9,12,2.3,1,(x,s,e,sd,r,q)=>{if(fbm(x*.13+2,s*.13)>-.24)V(c,'F',q*4|0,x,s,(.75+r*.95)*small(e),q*9)});
          sow(c,a,120,1.7,10,2.2,1,(x,s,e,sd,r,q)=>{if(fbm(x*.17+30,s*.17)>-.24)V(c,'T',q*3|0,x,s,(.7+r*.9)*small(e),q*9)});sow(c,a,30,.95,2.0,.8,0,(x,s,e,sd,r,q)=>{if(noise(x*.6,s*.6)>-.1)V(c,'T',q*3|0,x,s,.24+r*.2,q*9)});
          sow(c,a,56,.4,3,1.1,0,(x,s,e,sd,r,q)=>V(c,'S',q*3|0,x,s,.010+r*r*.036,q*9,.003));sow(c,a,30,.5,3.4,1.1,0,(x,s,e,sd,r,q)=>V(c,'L',q*3|0,x,s,.8+r*.5,q*9,0))}
        else{sow(c,a,9,2.1,9,1.6,1,(x,s,e,sd,r,q)=>V(c,'T',q*3|0,x,s,.5+r*.7,q*9));sow(c,a,64,1.35,3.4,.9,0,(x,s,e,sd,r,q)=>V(c,'S',q*3|0,x,s,e<2?.012+r*r*.03:.02+r*r*.085,q*9,.004));sow(c,a,2.5,.8,4,1,0,(x,s,e,sd,r,q)=>V(c,'L',q*3|0,x,s,.8+r*.5,q*9,0))}
        // low branches on the trunks nearest the trail, above head height
        for(const l of c.tree)for(const o of l){const e=T.e(o.x,o.s),ae=Math.abs(e);if(ae>6||lim(o.s,Math.sign(e))>3)continue;for(let q=0;q<3;q++){const y=2.35+K()*2.2,r=K()*6.283,z=Math.min(1.5,Math.max(.7,ae-2.1))*(.7+K()*.4);G_(c,'H'+(K()*2|0),mtx(o.x,o.y+y,o.s,r,z,z,0,-.1+(K()-.5)*.3))}}
        // more trunks further out, where trees were never solid anyway
        const more=snow?5:11;for(let q=0;q<more;q++){const s=a+K()*CELL,e=(17+Math.pow(K(),1.3)*56)*(K()<.5?-1:1),x=T.cx(s)+e,z=.75+K()*.6,k=K()<.4?0:K()<.5?1:2;c.tree[k].push({x,y:T.g(x,s)-.2*z,s,z,q:K()*4|0,v:K(),far:1})}}}
    // soft banks of pushed-aside snow along both sides
    if(snow){const E=[1.8,2.05,2.25,2.45,2.7,3.05],P=[-.02,.35,.9,1,.5,-.05],n6=E.length;for(let a=0;a<N-1;a+=per){const n=Math.min(per,N-1-a)+1,pos=[],mw=[],tl=[],ix=[];
      for(const sd of[-1,1]){const b0=pos.length/3;for(let r=0;r<n;r++){const i=a+r,s=S0+i*ds,A=lim(s,sd)>2.65||pit(s)?0:(.09+.24*smooth(.5+fbm(s*.32,sd*5)*1.4));for(let j=0;j<n6;j++){const e=sd*(E[j]+noise(s*.5,sd*3+j*.2)*.12),x=T.atE(s,e),k=seen(s,e)?1:.15;pos.push(x,T.g(x,s)-.012+A*P[j]*k*(1+noise(s*2.6,j*1.3+sd)*.45),-s);mw.push(99,.0,0,0);tl.push(s,0,0,0);if(r&&j){const v=b0+r*n6+j,u=v-n6;sd>0?ix.push(u-1,u,v-1,u,v,v-1):ix.push(u-1,v-1,u,u,v-1,v)}}}}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('mixw',new THREE.Float32BufferAttribute(mw,4));g.setAttribute('trl',new THREE.Float32BufferAttribute(tl,4));g.setIndex(ix);g.computeVertexNormals();
      // joined to the piece of ground it lies on, so it costs no extra draw
      const G=gms[a/per].geometry,o=G.attributes.position.count,J=new THREE.BufferGeometry();for(const k of['position','normal','mixw','trl']){const p=G.attributes[k],q=g.attributes[k],d=new Float32Array(p.array.length+q.array.length);d.set(p.array);d.set(q.array,p.array.length);J.setAttribute(k,new THREE.BufferAttribute(d,p.itemSize))}J.setIndex([...G.index.array,...ix.map(v=>v+o)]);gms[a/per].geometry=J}}
    })();
  // roots across the trail
  if(!dry){const by={};for(const p of T.roots){const k=Math.floor(p[0].s/40);(by[k]=by[k]||[]).push(p)}
   const rm=tm.bark.clone();rm.color.set('#e8cfae');rm.roughness=.8;
   for(const k in by){const pos=[],nor=[],uv=[],ix=[];for(const p of by[k]){const b0=pos.length/3,Z=9;let L=0;p.forEach((q,i)=>{const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)];let tx=b.x-a.x,ts=b.s-a.s;const l=Math.hypot(tx,ts)||1;tx/=l;ts/=l;if(i)L+=.28;const y=T.g(q.x,q.s)+q.r*(.1-.55*Math.max(0,Math.sin(i*1.9+p[0].s*7)));
       for(let j=0;j<=Z;j++){const t=j/Z*6.283,c=Math.cos(t),n=Math.sin(t),rr=q.r*(1+.14*Math.sin(t*3+i));pos.push(q.x-ts*c*rr,y+n*rr,-(q.s+tx*c*rr));nor.push(-ts*c,n,-tx*c);uv.push(j/Z*.35,L*.5)}
       if(i)for(let j=0;j<Z;j++){const u=b0+(i-1)*(Z+1)+j,w=u+Z+1;ix.push(u,u+1,w,u+1,w+1,w)}})}
     const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);rm.side=THREE.DoubleSide;const m=new THREE.Mesh(g,rm);m.castShadow=m.receiveShadow=true;scene.add(m)}}
  // course tape on the outside of corners, start and finish gates
  {const wood=new THREE.MeshStandardMaterial(dry?{color:'#6b4a30',roughness:.9}:{map:tm.bark.map,normalMap:tm.bark.normalMap,color:'#c9ad86',roughness:.9});
   const cv=document.createElement('canvas');cv.width=256;cv.height=16;const g=cv.getContext('2d');g.fillStyle='#e9e4d8';g.fillRect(0,0,256,16);g.fillStyle='#b5291f';for(let i=-16;i<256;i+=32){g.beginPath();g.moveTo(i,16);g.lineTo(i+16,16);g.lineTo(i+28,0);g.lineTo(i+12,0);g.fill()}
   const tt=new THREE.CanvasTexture(cv);tt.colorSpace=THREE.SRGBColorSpace;tt.wrapS=THREE.RepeatWrapping;const tapeM=new THREE.MeshStandardMaterial({map:tt,side:THREE.DoubleSide,roughness:.45}),pg=new THREE.CylinderGeometry(.028,.034,1.15,7),posts=[];
   for(const[a,b,d]of TRAIL.bends){if(dry||Math.abs(d)<.4)continue;let prev=null;const V=[],U=[],I=[];let L=0;for(let s=a+3;s<b+5;s+=4.2){const sd=d>0?-1:1,x=T.cx(s)+sd*3.55/Math.cos(T.ang(s)),y=T.g(x,s);posts.push(mtx(x,y+.42,s,R(),1,1,(R()-.5)*.12,(R()-.5)*.12));const p=[x,y+.82,-s];if(prev){for(let i=0;i<=6;i++){const t=i/6,sag=Math.sin(t*3.1416)*.1;const px=lerp(prev[0],p[0],t),py=lerp(prev[1],p[1],t)-sag,pz=lerp(prev[2],p[2],t),n=V.length/3;V.push(px,py+.03,pz,px,py-.03,pz);U.push(L+t*3,1,L+t*3,0);if(i)I.push(n-2,n-1,n,n,n-1,n+1)}L+=3}prev=p}
     const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(V,3));q.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));q.setIndex(I);q.computeVertexNormals();const m=new THREE.Mesh(q,tapeM);m.castShadow=m.receiveShadow=true;scene.add(m)}
   const pm=new THREE.InstancedMesh(pg,wood,posts.length);posts.forEach((p,i)=>pm.instanceMatrix.array.set(p,i*16));pm.castShadow=pm.receiveShadow=true;pm.frustumCulled=false;scene.add(pm);
   const gate=(s,txt)=>{const o=new THREE.Group();const lg=new THREE.CylinderGeometry(.11,.13,3.6,10);for(const d of[-2.3,2.3]){const m=new THREE.Mesh(lg,wood);const X=T.cx(s)+d;m.position.set(d,T.g(X,s)-T.g(T.cx(s),s)+1.5,0);o.add(m)}
     const b=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,5.4,10),wood);b.rotation.z=Math.PI/2;b.position.y=3.15;o.add(b);const c=document.createElement('canvas');c.width=1024;c.height=160;const q=c.getContext('2d');q.fillStyle='#1b1d1a';q.fillRect(0,0,1024,160);q.fillStyle='#e9e4d8';q.font='700 104px "Barlow Condensed","Arial Narrow",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText(txt,512,86);
     const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const k=new THREE.Mesh(new THREE.BoxGeometry(4,.62,.03),[0,0,0,0,1,1].map(f=>new THREE.MeshStandardMaterial(f?{map:t,roughness:.8}:{color:'#1b1d1a'})));k.position.y=2.72;o.add(k);o.traverse(m=>{m.castShadow=m.receiveShadow=true});o.position.set(T.cx(s),T.g(T.cx(s),s),-s);o.rotation.y=-T.ang(s);scene.add(o);return o};W.gate=gate;
   gate(3,'START');gate(T.len,'FINISH')}

  let last=-99;W.dens=1;
  // choose what to draw around the camera: detailed trees near, lighter ones further, photos far away
  W.place=(s,force)=>{const key=s/4|0;if(key===last&&!force)return;last=key;if(W.was!==W.lite){W.was=W.lite;for(const[m,c]of W.extra)m.castShadow=c&&!W.lite}const at=(s-c0)/CELL|0,px=T.cx(s+4),ps=s+3;for(const l of tb)for(const b of l)b.n=0;for(const[,l]of groups)for(const{b}of l)b.n=0;let q=0;
    for(let i=Math.max(0,at-5);i<nc;i++){const c=W.cells[i],d=(i-at)*CELL;if(d>250)break;
      for(let k=0;k<3&&!dry;k++){for(const t of c.tree[k]){const r=Math.hypot(t.x-px,t.s-ps),L=t.far?2:r<(W.lite?6:13)?0:r<(W.lite?26:34)?1:2;if(L<2&&tb[k][L].n<tb[k][L].max)put(tb[k][L],t.m);else if(q<IM&&(d>-9||r<50)){iP.setXYZW(q,t.x,t.y,-t.s,t.z);iT.setXYZ(q,t.q,k,t.v);q++}}}
      for(const[n,l,from=-16,src=n]of groups){const r=RNG[n]*(W.lite?.6:1);if(d>r||d<from||W.lite&&(n==='L'||n==='H'||n==='Q'))continue;for(let k=0;k<l.length;k++){const a=c.g[src+k];if(a)put(l[k].b,a)}}}
    for(const l of tb)l.forEach(done);for(const[,l]of groups)for(const{b}of l)done(b);if(ig){ig.instanceCount=q;iP.needsUpdate=iT.needsUpdate=true}};
  return W}
