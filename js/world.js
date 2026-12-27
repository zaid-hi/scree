// The world: scanned ground, trees, plants, rocks, sun and haze.
const V3=THREE.Vector3,SUN=new V3(...TRAIL.sun).normalize(),SUNCOL=TRAIL.hazeSun,FOGCOL=TRAIL.haze;
{const C=THREE.ShaderChunk,f=a=>a.map(v=>v.toFixed(3)).join(',');
C.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFogP;\n#endif';
C.fog_vertex='#ifdef USE_FOG\nvFogP=mvPosition.xyz*mat3(viewMatrix);\n#endif';
C.fog_pars_fragment=`#ifdef USE_FOG
uniform vec3 fogColor;varying vec3 vFogP;uniform float fogDensity;
#endif
vec3 hazeColor(vec3 rd){float a=max(dot(rd,vec3(${f(SUN.toArray())})),0.);return mix(vec3(${f(FOGCOL)}),vec3(${f(SUNCOL)})*1.7,pow(a,4.)*${TRAIL.snow?'.26':'.55'}+pow(a,40.)*${TRAIL.snow?'.30':'.35'});}`;
C.fog_fragment=`#ifdef USE_FOG
// Keep the next turn clear. Extra haze builds beyond it, strongest in the canyon.
float fd=length(vFogP);
float pathLength=fd+max(fd-18.,0.)*${TRAIL.desert?'2.15':TRAIL.snow?'.58':'1.05'};
float ff=1.-exp(-pow(pathLength*fogDensity,1.4));gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeColor(vFogP/fd),ff);
#endif`;
// Fir Forest: the crowns overhead keep most of the sun off the ground. One small picture of branch shadows, laid out along the sun's rays, shades everything (ground, plants, riders) near and far. The tops of the trees stand clear of it
if(TRAIL.shade){const x=new V3().crossVectors(new V3(0,1,0),SUN).normalize(),y=new V3().crossVectors(SUN,x),g=v=>`vec3(${v.toArray().map(n=>n.toFixed(5)).join(',')})`;
C.shade=`uniform sampler2D cnT;float shadeAt(vec3 p){vec2 q=vec2(dot(p,${g(x)}),dot(p,${g(y)}));float a=texture2D(cnT,q/21.).r,b=texture2D(cnT,q.yx/73.+.31).g;return smoothstep(.26,.82,a+(b-.5)*1.42);}\n`;
C.lights_physical_pars_fragment=C.shade+'#ifdef TALL\nvarying float vCh;\n#endif\nfloat cnK=1.,cnA=1.;\n'+C.lights_physical_pars_fragment;
C.lights_fragment_begin=C.lights_fragment_begin.replace('IncidentLight directLight;',`IncidentLight directLight;
#ifdef USE_FOG
{float o=0.;
#ifdef TALL
o=smoothstep(4.5,13.,vCh);
#endif
cnK=mix(.055+1.12*shadeAt(cameraPosition+vFogP),1.,o);cnA=mix(mix(.87,1.04,cnK),1.,o);}
#endif`);const i=C.lights_fragment_begin.indexOf('NUM_DIR_LIGHTS > 0'),a=C.lights_fragment_begin;C.lights_fragment_begin=a.slice(0,i)+a.slice(i).replace('RE_Direct( directLight','directLight.color*=cnK;\nRE_Direct( directLight');
C.lights_fragment_end+='\nreflectedLight.indirectDiffuse*=cnA*vec3(1.06,1.,.82);reflectedLight.indirectSpecular*=cnA*vec3(1.,.97,.86);';}}
// things that reach up out of the shade: v = how high above their own foot this point is
const tall=(m,v='(instanceMatrix*vec4(transformed,0.)).y',at='#include <begin_vertex>')=>{if(!TRAIL.shade)return m;m.defines={...m.defines,TALL:''};const f=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{f.call(m,s,r);s.vertexShader='varying float vCh;\n'+s.vertexShader.replace(at,at+'\nvCh='+v+';')};const id=THREE.MathUtils.generateUUID();m.customProgramCacheKey=()=>id;return m};

const bytes=n=>{const b=atob(ASSETS[n]),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);ASSETS[n]=null;return u};
async function img(file){
  const i=new Image();i.src=URL.createObjectURL(file);
  try{await i.decode();return i}finally{URL.revokeObjectURL(i.src)}
}
const GLB={},glb=n=>GLB[n]||(GLB[n]=new Promise((y,x)=>new THREE.GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(bytes(n).buffer,'',y,x))); // read once: every rider shares the same shapes
let ANI=8,lowTextures=false;
const detailImages=[],TEXS={},tex=(n,srgb,rep=true)=>TEXS[n]||(TEXS[n]=tex1(n,srgb,rep));
async function tex1(n,srgb,rep){
  const file=new Blob([bytes(n)],{type:n.endsWith('jpg')?'image/jpeg':'image/webp'});
  const original=await img(file),size=original.naturalWidth;
  // Keep the skyline and distant tree atlases intact. Only shrink large squares.
  const scaled=size>=1024&&size===original.naturalHeight;
  const t=new THREE.Texture(scaled&&lowTextures?await squareImage(original,size/2):original);
  if(srgb)t.colorSpace=THREE.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.flipY=false;t.anisotropy=ANI;t.needsUpdate=true;
  if(scaled)detailImages.push(async small=>{
    if(t.image.width===(small?size/2:size))return;
    const next=small?await squareImage(file,size/2):await img(file);
    t.dispose();t.image.close?.();t.image=next;t.needsUpdate=true
  });
  return t
}
const uTime={value:0};
// ---- how each map looks. Only for the eye: nothing here is read by the bike
const LOOK={
  forest:{trunk:'#86796a',bark:'#857868',imp:.60,
    // which ground goes where. al = metres from the middle of the worn line, en = ragged noise, rk = rock
    mix:`float N3=texture2D(nl,q/.21).r-.5,hw=mix(.42,1.45,vTr.z),line=1.-smoothstep(hw-.12,hw+.40,al+en*mix(.66,.95,vTr.z)+N3*.25);
      float dirt=max(line,smoothstep(.55,.68,N1.a*.62+N2.r*.38)*(1.-smoothstep(1.3,2.5,al))*.92);
      float green=smoothstep(.60,1.12,vMix.y+en*.8+N3*.55)*(1.-dirt);float leaf=(1.-dirt)*(1.-green);float rut=RT.g*(1.-smoothstep(.45,1.5,al))*vTr.w;`,
    col:`diffuseColor.rgb*=mix(vec3(1.),vec3(.80,.74,.62),clamp(w.z*(1.-w.z)*3.4,0.,1.))*mix(1.,.74+.50*N1.r+.20*(N3+.5)*N2.r,line*vTr.z);float damp=line*(1.-.55*vTr.z)*(1.-smoothstep(.05,.62,al+en*.3));diffuseColor.rgb*=mix(1.,.70,rut)*mix(.82,1.10,line*(1.-.6*rut))*mix(vec3(1.),vec3(.68,.65,.62),damp);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.95,.66),green*N2.r);
      // further off, under the trees: low dark growth in patches, so distant slopes are not bare
      {float ud=smoothstep(13.,44.,length(vViewPosition))*(1.-line)*smoothstep(1.8,4.5,al);if(ud>0.){float un=texture2D(nl,q/13.).r*.55+N1.r*.45;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.036,.046,.019)*(.55+1.1*N2.r),ud*smoothstep(.33,.58,un)*.82);}}`,rutN:1.5,nor:1.25},
  canyon:CANYON.look,
  snow:{trunk:'#8d8478',bark:'#8f867c',imp:.9,
    mix:`float pack=1.-smoothstep(1.55,2.25,al+en*.45);float rut=RT.g*(1.-smoothstep(1.35,2.1,al))*vTr.w;
      float green=smoothstep(.54,.68,N1.a)*smoothstep(.8,1.3,al)*(1.-smoothstep(2.1,3.2,al))*.85;float dirt=pack*smoothstep(.50,.95,rut)*.42*smoothstep(.42,.62,N1.r);green=max(green,pack*smoothstep(.40,.66,N2.r)*.85);float leaf=1.-green-dirt;float line=pack;
      // where the ground is too steep to hold snow, the edge of the rock is ragged
      rk=max(rk,smoothstep(.70,.86,abs(vWn.z))*smoothstep(.52,.34,vWn.y));if(rk>.01)rk=smoothstep(.30,.72,rk+(N2.r-.5)*.42+(N1.a-.5)*.40);`,
    col:`diffuseColor.rgb*=mix(vec3(1.),vec3(.78,.83,.91),rut*.75)*mix(vec3(1.),vec3(.88,.895,.925)*(.92+.16*N2.r),pack);diffuseColor.rgb*=(.93+.14*N1.r)*.80;
      // wind ripples on the open slopes, and grains that catch the sun
      {float D=length(vViewPosition),o=smoothstep(2.6,4.2,al)*(1.-rk)*smoothstep(30.,9.,D)*smoothstep(.40,.62,N1.a);if(o>0.){float p=dot(q,vec2(13.,8.5))+N1.r*11.+N2.r*1.6,z=cos(p);rip=vec2(13.,8.5)/15.5*z*(.6+.4*z)*o*.16;}
       if(D<11.){vec2 g=floor(q*170.),h=fract(sin(vec2(dot(g,vec2(12.99,78.23)),dot(g,vec2(39.35,11.13))))*43758.5);vec3 e=normalize(vViewPosition);glit=step(.9972,fract(h.x+e.x*2.3+e.y*1.7))*(.4+h.y)*smoothstep(11.,3.,D)*(1.-rk);}}`,rutN:1.7,nor:.95}}[PACK];
// one small picture of noise, made here. r: soft blobs, g: how deep a tyre rut is, b: which way its side leans, a: finer blobs. For g and b, across = 3.2 m of trail, down = 38 m
const noiseTex=()=>{const n=256,d=new Uint8Array(n*n*4),R=rng(91),lat=(P,sd)=>{const r=rng(sd),v=Float32Array.from({length:P*P},r);return(x,y)=>{const X=Math.floor(x),Y=Math.floor(y),u=smooth(x-X),w=smooth(y-Y),q=(i,j)=>v[((j%P)+P)%P*P+((i%P)+P)%P];return lerp(lerp(q(X,Y),q(X+1,Y),u),lerp(q(X,Y+1),q(X+1,Y+1),u),w)}},L=[4,8,16,32,64].map((p,i)=>lat(p,300+i)),L2=[8,16,32,64].map((p,i)=>lat(p,400+i));
  const wn=TRAIL.snow,G=Array.from({length:42},(_,i)=>({c:R(),a:wn?.03+R()*.17:.02+R()*(i<9?.08:.05),p:R()*6.283,b:(wn?.014:.008)+R()*(wn?.045:.03),q:R()*6.283,w:i<9?.010+R()*.009:.004+R()*.006,k:i<9?.40+R()*.45:.14+R()*.26,f:i<9?1+(R()*2|0):2+(R()*4|0),z:R()*6.283})),H=new Float32Array(n*n);
  for(let y=0;y<n;y++){const v=y/n*6.283;for(const g of G){const c=g.c+g.a*Math.sin(v+g.p)+g.b*Math.sin(v*3+g.q)+(wn?g.b*.35*Math.sin(v*8+g.z):0),k=g.k*smooth((wn?.55:.75)+.9*Math.sin(v*g.f+g.z));if(k>0)for(let i=-14;i<=14;i++){const x=Math.round(c*n)+i,e=(x/n-c)/g.w;H[y*n+((x%n)+n)%n]=Math.max(H[y*n+((x%n)+n)%n],k*Math.exp(-e*e))}}}
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const k=y*n+x,s=(l,w)=>{let a=0;l.forEach((f,i)=>{const p=l===L?4<<i:8<<i;a+=f(x/n*p,y/n*p)*w[i]});return a},i=k*4,h=H[k];
    d[i]=clamp((s(L,[.3,.28,.2,.13,.09])-.5)*1.7+.5,0,1)*255;d[i+1]=h*255;d[i+2]=clamp(.5+(H[y*n+(x+1)%n]-H[y*n+(x+n-1)%n])*1.1,0,1)*255;d[i+3]=clamp((s(L2,[.34,.3,.21,.15])-.5)*1.8+.5,0,1)*255}
  const t=new THREE.DataTexture(d,n,n,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=ANI;t.needsUpdate=true;return t};
// ---- light plants and stones, made here: a few dozen triangles each instead of hundreds, so the edge of the trail can be thick with them
const Shape=()=>{const p=[],n=[],u=[],c=[],ix=[];return{v:(x,y,z,a,b,d,s=0,t=0,k=1,r=1,g=1,q=1)=>{const l=Math.hypot(a,b,d)||1;p.push(x,y,z);n.push(a/l,b/l,d/l);u.push(s,t);c.push(k*r,k*g,k*q);return p.length/3-1},f:(...i)=>ix.push(...i),done:()=>{const G=new THREE.BufferGeometry();for(const[k,a,m]of[['position',p,3],['normal',n,3],['uv',u,2],['color',c,3]])G.setAttribute(k,new THREE.Float32BufferAttribute(a,m));G.setIndex(ix);return G}}};
const BOUGH=[[0,.15625],[.5,.15625],[0,.46875],[.5,.46875]]; // where each bough sits in the bough picture: left edge, middle line
const LIGHT={
  // a clump of grass: n blades, h tall, r wide at the root, w blade width, lean outwards
  tuft(R,{n=24,h=.3,r=.09,w=.011,lean=.55,root=[.25,.24,.12],tip=[.5,.6,.2]}){const S=Shape();for(let i=0;i<n;i++){const a=R()*6.283,q=r*Math.sqrt(R()),H=h*(.5+R()*.65),l=H*lean*(.25+R()),ca=Math.cos(a),sa=Math.sin(a),t=a+1.57+(R()-.5)*1.4,wx=Math.cos(t)*w*(.7+R()*.6),wz=Math.sin(t)*w*(.7+R()*.6),x=ca*q,z=sa*q,k=.8+R()*.4,N=[ca*.55,.85,sa*.55],old=R()<.16?1:0,dry=[.30,.23,.11],
      // the blade is kept hair thin; its own width is stored too, so the shader can widen it far away where it would flicker
      V=(t,o)=>{const d=Math.pow(t,1.8),y=H*t*(1+.35*lean-(.35+.62*lean)*t*t)-.02;return S.v(x+ca*l*d+wx*o,y,z+sa*l*d+wz*o,...N,wx*o,wz*o,k,...[0,1,2].map(j=>lerp(root[j],old?dry[j]*tip[1]*2.2:tip[j],Math.min(1,t*1.25))))},A=V(0,-1),B=V(0,1),C=V(.45,-.85),D=V(.45,.85),E=V(.78,-.55),F=V(.78,.55),K=V(1,0);S.f(A,B,C,B,D,C,C,D,E,D,F,E,E,F,K)}return S.done()},
  // a fern: arched fronds cut from the scanned leaves
  fern(R,n=9,L0=.5){const S=Shape(),U=[[.318,.448,.755,.03],[.088,.232,.93,.115],[.522,.622,.955,.515],[.548,.662,.49,.03]];for(let i=0;i<n;i++){const a=i/n*6.283+(R()-.5)*.6,L=L0*(.75+R()*.5),up=.75+R()*.55,[u0,u1,v0,v1]=U[R()*4|0],ca=Math.cos(a),sa=Math.sin(a),w=L*.155,k=.85+R()*.3;let pr=null;for(let j=0;j<4;j++){const t=j/3,r=L*(.06+t*(.72+.22*t)),y=L*up*(1.55*t-1.2*t*t)+.01,sl=up*(1.55-2.4*t),N=[-ca*sl*.5+ca*.15,1,-sa*sl*.5+sa*.15],q=(.55+.5*t)*k,A=S.v(ca*r-sa*w,y-.01,sa*r+ca*w,...N,u0,lerp(v0,v1,t),q),B=S.v(ca*r+sa*w,y-.01,sa*r-ca*w,...N,u1,lerp(v0,v1,t),q);if(pr)S.f(pr[0],pr[1],A,pr[1],B,A);pr=[A,B]}}return S.done()},
  // spruce boughs on a stem. h tall, r wide, from: where the lowest ring sits, rings, per: boughs in a ring, stem radius
  spruce(R,{h=1,r=.42,from=.06,rings=8,per=5,stem=.014,droop=.25,bare=0}){const S=Shape(),U=BOUGH;
    const V=5,SY=[-.05,.03,.12,.24,.36,.50,.66,.97];SY.forEach((y,i)=>{for(let j=0;j<V;j++){const a=j/V*6.283,q=stem*(i?lerp(1.05,.25,y/.97):1.55),bx=stem*.8*Math.sin(y*11+rings),bz=stem*.7*Math.sin(y*8+per*2);S.v(Math.cos(a)*q+bx,h*y,Math.sin(a)*q+bz,Math.cos(a),.1,Math.sin(a),.503+.006*j,.99+.001*i,(TRAIL.snow?1.25:.46)*(.95+.40*Math.sin(j*2.4+i*3.7)+.28*Math.sin(j*5.1+i*8.3)),1.04,.94,.82)}});for(let i=0;i<SY.length-1;i++)for(let j=0;j<V;j++){const k=i*V+j,b=i*V+(j+1)%V;S.f(k,k+V,b,b,k+V,b+V)}
    for(let g=0;g<rings;g++){const t=rings>1?g/(rings-1):0,y=h*lerp(from,.95,t);for(let i=0;i<per;i++){const a=(i+g*.5)/per*6.283+(R()-.5)*.7,L=(r*Math.pow(1-t,.75)+.07*h)*(.75+R()*.5),d=lerp(-droop,.75,t*t)+(R()-.5)*.22,ca=Math.cos(a),sa=Math.sin(a),[bu,bv]=U[R()*3|0],w=L*.40,y0=y+(R()-.5)*h*.06,ro=(R()-.5)*.7,ch=Math.cos(ro)*w,sh=Math.sin(ro)*w,l=Math.hypot(1,d),X=L/l,Y=L*d/l,N=[ca*.5,.85-.3*d,sa*.5],b=.5+.15*t,e=.95+.25*R(),P=(f,o,k)=>S.v(ca*X*f-sa*ch*o,y0+Y*f+sh*o-Math.abs(o)*w*.30,sa*X*f+ca*ch*o,...N,bu+.003+f*.494,bv+o*.152,k);
        const A=P(0,0,b),B=P(1,0,e),C=P(0,-1,b),D=P(1,-1,e),E=P(0,1,b),F=P(1,1,e);S.f(A,B,C,C,B,D,A,E,B,E,F,B)}}return S.done()},
  // a low branch on a trunk, pointing along x
  bough(R){const S=Shape(),[bu,bv]=BOUGH[3+(R()*2|0)%1],P=(t,o)=>S.v(t*1.25,.10*t-.34*t*t-Math.abs(o)*.05,o*.39+Math.sin(t*3)*.05,t*.25,.92,o*.3,bu+.003+t*.494,bv+o*.152,.6+.45*t),V=[0,1,2,3].map(i=>[-1,0,1].map(o=>P(i/3,o)));for(let i=0;i<3;i++)for(let j=0;j<2;j++)S.f(V[i][j],V[i][j+1],V[i+1][j],V[i][j+1],V[i+1][j+1],V[i+1][j]);return S.done()},
  // a small stone: sharp ones keep flat faces
  stone(R,round=.5,flat=.62){const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position,k=R()*50,c=[];for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=.78+.5*noise(x*1.3+k,z*1.3+y*1.7);p.setXYZ(i,x*q*1.15,Math.max(-.25,y*q*flat),z*q*.9)}g.computeVertexNormals();const n=g.attributes.normal;for(let i=0;i<p.count;i+=3){const s=.82+R()*.36;for(let j=i;j<i+3;j++){const l=Math.hypot(p.getX(j),p.getY(j),p.getZ(j))||1;n.setXYZ(j,lerp(n.getX(j),p.getX(j)/l,round),lerp(n.getY(j),p.getY(j)/l,round),lerp(n.getZ(j),p.getZ(j)/l,round));c.push(s,s,s)}}g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));return g},
  // loose leaves and twigs, a metre wide patch
  litter(R,cols,n=16,tw=5){const S=Shape();for(let i=0;i<n;i++){const a=R()*6.283,q=Math.sqrt(R())*.55,x=Math.cos(a)*q,z=Math.sin(a)*q,t=R()*6.283,l=.013+R()*.020,w=l*(.42+R()*.22),tl=(R()-.5)*.012,c=cols[R()*cols.length|0],k=.7+R()*.6,ct=Math.cos(t),st=Math.sin(t),N=[(R()-.5)*.7,1,(R()-.5)*.7],V=(f,o,y)=>S.v(x+ct*l*f-st*w*o,.012+y,z+st*l*f+ct*w*o,...N,0,0,k*.5,...c),A=V(-1,0,.002),B=V(-.3,-.95,tl),C=V(-.3,.95,.008-tl*.5),D=V(.4,-.7,tl*.7),E=V(.4,.7,.006),F=V(1,0,.004+Math.abs(tl)*.5);S.f(A,C,B,B,C,E,B,E,D,D,E,F)}
    // twigs: thin, bent, three-sided, tapering, each with a small fork
    const twig=(x,z,t,l,w,k,y0)=>{const N=4;let px=x,pz=z,o=0;for(let i=0;i<N;i++){const r=w*(1-.72*i/(N-1)),ct=Math.cos(t),st=Math.sin(t),y=y0+r*.7+Math.sin(i/(N-1)*3.14)*l*.05;for(let j=0;j<3;j++){const q=1.571+j*2.094,c=Math.cos(q),u=Math.sin(q),v=S.v(px-st*c*r,y+u*r,pz+ct*c*r,-st*c,u,ct*c,0,0,k*(j?.75:1),.15,.115,.08);if(!i&&!j)o=v;if(i){const e=o+(i-1)*3,f=o+i*3,n=(j+1)%3;S.f(e+j,f+j,e+n,e+n,f+j,f+n)}}px+=ct*l/(N-1);pz+=st*l/(N-1);t+=(R()-.5)*.7}return[px,pz,t]};
    for(let i=0;i<tw;i++){const a=R()*6.283,q=R()*.4,x=Math.cos(a)*q,z=Math.sin(a)*q,t=R()*6.283,l=.12+R()*.28,w=.0035+R()*.0035,k=.5+R()*.7;twig(x,z,t,l,w,k,.002);if(R()<.6)twig(x+Math.cos(t)*l*.42,z+Math.sin(t)*l*.42,t+(R()<.5?-1:1)*(.5+R()*.5),l*.42,w*.6,k,.004)}
    return S.done()}};

// Some browsers accept resizeWidth but return the original. Never copy a
// full-size bitmap into a smaller GPU layer, even after a context restore.
async function squareImage(source,size){
  const options={colorSpaceConversion:'none',premultiplyAlpha:'none'};
  let image;
  try{
    image=await createImageBitmap(source,{...options,resizeWidth:size,resizeHeight:size,resizeQuality:'high'})
  }catch(e){
    image=source instanceof Blob?await createImageBitmap(source,options):source
  }
  if(image.width===size&&image.height===size)return image;
  const c=document.createElement('canvas');c.width=c.height=size;
  const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(image,0,0,size,size);
  image.close?.();return c
}

async function buildWorld(ren,scene,say,quality){
  lowTextures=quality===0;
  const W={cells:[],upd:[]},R=rng(77);ANI=Math.min(8,ren.capabilities.getMaxAnisotropy());
  scene.fog=new THREE.FogExp2(new THREE.Color(...FOGCOL),TRAIL.fog);
  // ---- light
  if(TRAIL.shade){const t=await tex('shade.webp',false);t.isTexture=false;THREE.ShaderLib.physical.uniforms.cnT={value:t};W.shade=t} // (one shared picture: marked so that three.js does not copy it for every material)
  say('Lighting');
  const turn=(Math.atan2(SUN.z,SUN.x)-(TRAIL.sunPx-.5)*6.2832)/6.2832; // line the photo's sun up with ours
  {const h=new Uint16Array(bytes('env.bin').buffer),w=256,H=128,d=new Uint16Array(w*H*4),one=THREE.DataUtils.toHalfFloat(1),k=Math.round(turn*w);
   for(let y=0;y<H;y++)for(let x=0;x<w;x++){const a=((H-1-y)*w+(((x-k)%w+w)%w))*3,b=(y*w+x)*4;d[b]=h[a];d[b+1]=h[a+1];d[b+2]=h[a+2];d[b+3]=one}
   const t=new THREE.DataTexture(d,w,H,THREE.RGBAFormat,THREE.HalfFloatType);t.mapping=THREE.EquirectangularReflectionMapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;
   const light=()=>{const p=new THREE.PMREMGenerator(ren);scene.environment=p.fromEquirectangular(t).texture;p.dispose();t.dispose()};light();ren.domElement.addEventListener('webglcontextrestored',light);scene.environmentIntensity=TRAIL.env||(TRAIL.desert?1.9:1.0)}
  const sun=W.sun=new THREE.DirectionalLight(new THREE.Color(...TRAIL.sunCol),TRAIL.sunI);sun.castShadow=true;const sc=sun.shadow.camera;sc.left=-34;sc.right=34;sc.top=34;sc.bottom=-34;sc.near=1;sc.far=130;sun.shadow.mapSize.set(4096,4096);sun.shadow.bias=-.0004;sun.shadow.normalBias=.035;sun.shadow.radius=2.2;scene.add(sun,sun.target);
  const lx=new V3().crossVectors(new V3(0,1,0),SUN).normalize(),ly=new V3().crossVectors(SUN,lx);
  W.aimSun=(x,y,z)=>{const q=68/4096,p=new V3(x,y,z),a=Math.round(p.dot(lx)/q)*q,b=Math.round(p.dot(ly)/q)*q,c=p.dot(SUN);p.set(0,0,0).addScaledVector(lx,a).addScaledVector(ly,b).addScaledVector(SUN,c);sun.target.position.copy(p);sun.position.copy(p).addScaledVector(SUN,75);sun.target.updateMatrixWorld();sun.updateMatrixWorld()};
  // a real sky photo, and in front of it far mountains or cliffs drawn from real elevation data (all the way round, 14 degrees below the horizon to 22 above)
  const sky=await tex('fsky.webp',true),pan=await tex('pan.webp',true);for(const t of[sky,pan]){t.wrapT=THREE.ClampToEdgeWrapping;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;t.anisotropy=1}
  const dome=W.dome=new THREE.Mesh(new THREE.SphereGeometry(500,40,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{t:{value:sky},p:{value:pan},k:{value:(Math.atan2(SUN.z,SUN.x)-(TRAIL.skyPx-.5)*6.2832)/6.2832}},
    vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:THREE.ShaderChunk.fog_pars_fragment+`uniform sampler2D t,p;uniform float k;varying vec3 d;void main(){vec3 r=normalize(d);float az=atan(r.z,r.x)/6.28318+.5,el=asin(r.y);vec3 c=texture2D(t,vec2(az-k,min(.985,(1.5708-el)/1.6322))).rgb;c=c*${TRAIL.snow?'1.0':TRAIL.desert?'vec3(.86,1.02,1.20)':'1.12'}+pow(c,vec3(4.))*${TRAIL.snow?'2.2':'1.9'};c=mix(c,hazeColor(r)*1.25,exp(-max(el,0.)*7.)*.55);${TRAIL.snow?`float sa=max(dot(r,vec3(${SUN.toArray().map(v=>v.toFixed(5)).join(',')})),0.);c=mix(c,c*vec3(.80,.86,.95),smoothstep(.80,.97,sa)*(1.-smoothstep(.985,.999,sa)));c+=vec3(1.,.95,.86)*(smoothstep(.99990,.99997,sa)*26.+pow(sa,1400.)*2.6);`:''}
      vec4 P=texture2D(p,vec2(az,clamp((.38397-el)/.62832,.002,.998)));gl_FragColor=vec4(mix(c,P.rgb*2.2,P.a),1.);}`}));dome.frustumCulled=false;dome.renderOrder=-10;scene.add(dome);

  // ---- ground: four scanned surfaces blended by height
  say('Laying the trail');
  // straight from the picture file to the graphics card, one layer each, so no unpacked copy is made or kept. If the browser drops the graphics, they are read again
  const ground=[],surfaces=[];
  const layer=async(c,full,srgb)=>{
    const files=[0,1,2,3].map(i=>new Blob([bytes(`g${i}_${c}.webp`)],{type:'image/webp'})),t=new THREE.DataArrayTexture(null,full,full,4);
    t.format=THREE.RGBAFormat;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=ANI;t.source.dataReady=false;
    const fill=async small=>{
      const size=small?full/2:full;
      const images=await Promise.all(files.map(f=>small?squareImage(f,size):createImageBitmap(f,{colorSpaceConversion:'none'})));
      try{
        // Swap all four surfaces together so a ride never shows a half-filled trail.
        t.dispose();t.image.width=t.image.height=size;t.needsUpdate=true;ren.initTexture(t);
        images.forEach((b,i)=>{t.generateMipmaps=i===3;ren.copyTextureToTexture(new THREE.Texture(b),t,null,new V3(0,0,i))})
      }finally{for(const b of images)b.close?.()}
    };
    ground.push(fill);surfaces.push(t);await fill(quality===0);return t
  };
  const gd=await layer('d',2048,true),gn=await layer('n',1024,false),gh=await layer('h',1024,false),nt=noiseTex(),nl=nt.clone();nl.anisotropy=1;nl.needsUpdate=true;
  // Serialize changes to avoid decoding several sets when the buttons are tapped rapidly.
  W.textureReady=Promise.resolve();
  W.textureQuality=(q,restore=false)=>{
    const small=q===0;
    if(lowTextures===small&&!restore)return;
    lowTextures=small;
    W.textureReady=W.textureReady.then(async()=>{
      for(const fill of [...ground,...detailImages]){if(small!==lowTextures)return;await fill(small)}
    }).catch(e=>console.warn('Texture refresh failed',e))
  };
  // Release the renderer's old upload handles while their context is still lost.
  // The compressed files and the current image sources stay available for recovery.
  ren.domElement.addEventListener('webglcontextlost',()=>{
    for(const t of surfaces)t.dispose();
    for(const p of Object.values(TEXS))p.then(t=>t.dispose())
  });
  ren.domElement.addEventListener('webglcontextrestored',()=>W.textureQuality(lowTextures?0:2,true));
  const snow_=TRAIL.snow,gm=new THREE.MeshStandardMaterial({roughness:1,metalness:0});
  gm.onBeforeCompile=s=>{s.uniforms.gd={value:gd};s.uniforms.gn={value:gn};s.uniforms.gh={value:gh};s.uniforms.nt={value:nt};s.uniforms.nl={value:nl};
    s.vertexShader='uniform sampler2D nl;attribute vec4 mixw,trl;varying float vMac;varying vec4 vMix,vTr;varying vec3 vWp;varying vec3 vWn;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMix=mixw;vTr=trl;vMac=textureLod(nl,position.xz/29.,0.).r;vWp=position;vWn=normal;');
    s.fragmentShader='precision highp sampler2DArray;uniform sampler2DArray gd,gn,gh;uniform sampler2D nt,nl;varying float vMac;varying vec4 vMix,vTr;varying vec3 vWp;varying vec3 vWn;\n'+s.fragmentShader
     .replace('#include <map_fragment>',LOOK.map||`
      vec2 q=vWp.xz;if(vWn.y<.6)q=abs(vWn.x)>abs(vWn.z)?vWp.zy:vWp.xy; // steep faces are painted from the side, so nothing stretches
      vec2 u0=q/2.1,u1=mat2(.8,.6,-.6,.8)*q/1.5,u2=mat2(.6,-.8,.8,.6)*q/2.7;
      vec2 ur=abs(vWn.x)>abs(vWn.z)?vWp.zy/${TRAIL.cliff.toFixed(1)}:vWp.xy/${TRAIL.cliff.toFixed(1)};
      vec4 N1=texture2D(nl,q/4.3),N2=texture2D(nl,q.yx/.83+.37),RT=texture2D(nt,vec2(vMix.x/3.2+.5,vTr.x/38.));float al=abs(vMix.x),rk=vMix.z,en=(N1.r-.5)*1.5+(N2.r-.5)*.6;
      ${snow_?'vec2 rip=vec2(0.);float glit=0.,shelf=0.;':''}${LOOK.mix}
      rut*=smoothstep(.50,.78,vWn.y);
      // each surface is read only where it shows: below .02 it never did count
      vec4 w=vec4(dirt*(1.-rk),leaf*(1.-rk),green*(1.-rk),rk);vec2 dx=dFdx(q),dy=dFdy(q),rx=dFdx(ur),ry=dFdy(ur),a,b;vec3 h0=vec3(0.),h1=h0,h2=h0,h3=h0,c0=h0,c1=h0,c2=h0,c3=h0,n0=h0,n1=h0,n2=h0,n3=h0;
      if(w.x>=.02){a=dx/2.1;b=dy/2.1;vec3 u=vec3(u0,0);h0=textureGrad(gh,u,a,b).rgb;c0=textureGrad(gd,u,a,b).rgb*vec3(${TRAIL.tint[0]});n0=textureGrad(gn,u,a,b).xyz*2.-1.;}
      if(w.y>=.02){a=mat2(.8,.6,-.6,.8)*dx/1.5;b=mat2(.8,.6,-.6,.8)*dy/1.5;vec3 u=vec3(u1,1);h1=textureGrad(gh,u,a,b).rgb;c1=textureGrad(gd,u,a,b).rgb*vec3(${TRAIL.tint[1]});n1=textureGrad(gn,u,a,b).xyz*2.-1.;}
      if(w.z>=.02){a=mat2(.6,-.8,.8,.6)*dx/2.7;b=mat2(.6,-.8,.8,.6)*dy/2.7;vec3 u=vec3(u2,2);h2=textureGrad(gh,u,a,b).rgb;c2=textureGrad(gd,u,a,b).rgb*vec3(${TRAIL.tint[2]});n2=textureGrad(gn,u,a,b).xyz*2.-1.;${PACK==='forest'?'float un=texture2D(nl,q/13.).r*.55+N1.r*.45;c2=mix(c2,c2*mix(vec3(.34,.38,.34),vec3(1.10,.98,.80),smoothstep(.36,.62,un)),smoothstep(16.,52.,length(vViewPosition))*.9);':''}}
      ${snow_?`if(w.w>=.02){ // bare rock: two sizes of the same scan, turned and mixed so nothing repeats, broken by ledges that hold snow
        vec2 ua=ur*.47,ub=mat2(.83,.56,-.56,.83)*ur*.92+vec2(.31,.57);float mk=smoothstep(.40,.60,texture2D(nl,ur*.61+.2).r);vec3 A=vec3(ua,3),E=vec3(ub,3);vec2 ax=rx*.47,ay=ry*.47,bx=mat2(.83,.56,-.56,.83)*rx*.92,by=mat2(.83,.56,-.56,.83)*ry*.92;
        h3=mix(textureGrad(gh,A,ax,ay).rgb,textureGrad(gh,E,bx,by).rgb,mk);c3=mix(textureGrad(gd,A,ax,ay).rgb,textureGrad(gd,E,bx,by).rgb,mk)*vec3(${TRAIL.tint[3]});n3=mix(textureGrad(gn,A,ax,ay).xyz,textureGrad(gn,E,bx,by).xyz,mk)*2.-1.;
        shelf=smoothstep(.50,.78,vWn.y+(N2.r-.5)*.5+(N1.a-.5)*.3)*(1.-smoothstep(.80,.95,vWn.y));c3*=.95;c3=mix(c3,vec3(.62,.67,.76)*(.86+.2*N2.r),shelf);
        // a dusting on top of every bump in the rock, thin and broken
        float dust=smoothstep(.16,.52,n3.y+(h3.r-.45)*.7+(N2.r-.5)*.55)*(.55+.45*smoothstep(.10,.45,vWn.y));c3=mix(c3,vec3(.60,.65,.74)*(.88+.2*N2.r),dust*.8);}`:`if(w.w>=.02){vec3 u=vec3(ur,3);h3=textureGrad(gh,u,rx,ry).rgb;c3=textureGrad(gd,u,rx,ry).rgb*vec3(${TRAIL.tint[3]});n3=textureGrad(gn,u,rx,ry).xyz*2.-1.;${PACK==='forest'?'c3=mix(vec3(dot(c3,vec3(.35,.45,.2)))*vec3(1.06,1.,.88),c3,.22);':''}}`}
      vec4 hh=vec4(h0.r,h1.r*.9,h2.r,h3.r)+w*2.6;hh*=step(.02,w);float mxh=max(0.,max(max(hh.x,hh.y),max(hh.z,hh.w))-${TRAIL.snow?'.9':'.42'});hh=max(hh-mxh,0.);w=hh/(hh.x+hh.y+hh.z+hh.w);
      float mac=.62+.76*vMac;
      float rg=h0.g*w.x+h1.g*w.y+h2.g*w.z+h3.g*w.w,ao=h0.b*w.x+h1.b*w.y+h2.b*w.z+h3.b*w.w;
      diffuseColor.rgb=(c0*w.x+c1*w.y+c2*w.z+c3*w.w)*mix(1.,mac,${TRAIL.snow?'.25':'.6'})*mix(vec3(1.),vec3(${TRAIL.snow?'.86,.91,.97':'.60'}),vMix.w)*mix(.55,1.,ao);
      ${LOOK.col}`)
     .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(clamp(rg,${snow_?'.74':'.55'},1.),.42,vMix.w*.75);`).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>\nreflectedLight.indirectSpecular*=${PACK==='forest'?'.30*ao':'1.'};${snow_?'reflectedLight.directSpecular+=reflectedLight.directDiffuse*glit*7.;':''}`)
     .replace('#include <normal_fragment_maps>',LOOK.norm||`
      vec3 nn=n0*w.x;n1.xy=n1.xy*mat2(.8,.6,-.6,.8);n2.xy=n2.xy*mat2(.6,-.8,.8,.6);
      nn+=n1*w.y+n2*w.z+n3*w.w;${snow_?'nn.xy+=vec2(rip.x,-rip.y);':''}vec3 Ng=normalize(vWn);normal=normalize((viewMatrix*vec4(normalize(Ng+vec3(nn.x,0.,-nn.y)*${LOOK.nor.toFixed(2)}+vec3(sqrt(1.-vTr.y*vTr.y),0.,vTr.y)*(RT.b-.5)*step(.001,rut)*${LOOK.rutN.toFixed(2)}*min(1.,rut*3.)${snow_?'+vec3(0.,1.3*shelf*w.w,0.)':''}),0.)).xyz);`)};
  const {O,C,H,cxA,N,S0,ds}=T,per=80,dry=TRAIL.desert,snow=TRAIL.snow,gms=[];
  // the worn line: wanders a little, swings to the outside in corners, and opens up to the whole width at ramps, landings, rock traps and the start
  const near=(s,a,b,f=3)=>smooth((s-a+f)/f)*smooth((b+f-s)/f),wide=s=>{let o=Math.max(D_===MAPS.park?.83:0,near(s,-60,9),near(s,D_.len-10,D_.len+60));for(const j of D_.jumps)o=Math.max(o,near(s,j[0]-1,j[0]+j[1]+j[3]+j[4]-2));for(const j of D_.gaps)o=Math.max(o,near(s,j[0]-1,j[0]+j[1]+j[3]+j[4]));for(const q of D_.traps)if(q.k==='rock')o=Math.max(o,near(s,q.s-4,q.s+1)*.7);return o},D_=TRAIL;
  const line=s=>{const k=T.kap(s);return clamp((-Math.sign(k)*Math.min(1,Math.abs(k)*26)*.8+noise(s*.045,7)*.42+noise(s*.013,2)*.4)*(1-wide(s)),-1.05,1.05)},calm=s=>{let o=1;for(const q of D_.traps)if(q.k==='rut')o=Math.min(o,1-near(s,q.s-5,q.to+2)*.75);return o}; // calm: no painted ruts where there is a real one
  const LN=Float32Array.from({length:N},(_,i)=>line(S0+i*ds)),WD=Float32Array.from({length:N},(_,i)=>wide(S0+i*ds)),CM=Float32Array.from({length:N},(_,i)=>calm(S0+i*ds));
  for(let a=0;a<N-1;a+=per){const n=Math.min(per,N-1-a)+1,pos=new Float32Array(n*C*3),nor=new Float32Array(n*C*3),mw=new Float32Array(n*C*4),tl=new Float32Array(n*C*4),ix=[];
    for(let r=0;r<n;r++)for(let j=0;j<C;j++){const i=a+r,k=r*C+j,x=cxA[i]+O[j],s=S0+i*ds,e=Math.abs(O[j]*Math.cos(T.anA[i]));pos[k*3]=x;pos[k*3+1]=H[i*C+j];pos[k*3+2]=-s;const q=T.normal(x,s,e<4?.16:.8);nor.set(q,k*3);
      const nz=fbm(x*.33,s*.33),dirt=(1-smooth((e-1.15+nz*.7)/1.5)),slope=1-q[1],moss=dry?.5+fbm(x*.09+9,s*.09)*.8+.1*smooth((e-2)/3):.47+fbm(x*.12+9,s*.12)*.75+.16*smooth((e-1.4)/3)+(snow?0:.20*smooth((e-7)/14)),rock=smooth((slope-.2)/.14)*smooth((e-2)/2);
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
  const COVER='#ifdef USE_MAP\n{vec2 kd=vMapUv*vec2(textureSize(map,0)),kx=dFdx(kd),ky=dFdy(kd);diffuseColor.a*=1.+.12*clamp(.5*log2(max(dot(kx,kx),dot(ky,ky))),0.,5.);}\n#endif'; // cut-out leaves thin out as their picture shrinks with distance: give that back
  const leafy=(m,sway,k=1,nr=0)=>{m.onBeforeCompile=s=>{s.uniforms.uT=uTime;if(nr)near_(s);
      s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        #ifdef USE_INSTANCING
        {float ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5;float am=${sway.toFixed(4)}*max(0.,position.y);transformed.x+=am*sin(uT*1.3+ph+position.y*.4);transformed.z+=am*.7*sin(uT*1.7+ph*1.3+position.x);}
        #endif`);
      // thin leaves let sunlight through, so they are lit from both sides
      s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        {vec3 Ls=normalize((viewMatrix*vec4(${SUN.toArray().map(v=>v.toFixed(4)).join(',')},0.)).xyz);float nl=dot(normal,Ls);if(nl<0.)normal=normalize(normal-Ls*nl*1.55);}`)
        .replace('#include <map_fragment>',`#include <map_fragment>\n${COVER}\ndiffuseColor.rgb*=${k.toFixed(2)};${sway>=.05?'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.72);':''}`)
        .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectSpecular*=.16;reflectedLight.directSpecular*=.5;')};const id='leafy'+[sway,k,nr];m.customProgramCacheKey=()=>id;return m};
  const mat=async(n,o={})=>new THREE.MeshStandardMaterial({map:await tex(n+'_d.webp',true),normalMap:await tex(n+'_n.webp',false),roughness:.92,metalness:0,...o});
  // snow lies on whatever faces up
  // in the forest it is moss that lies on top, in patches, and the rock under it is darker
  const mossy=m=>{const f=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{f.call(m,s,r);s.uniforms.nl={value:nl};s.fragmentShader='uniform sampler2D nl;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      {vec3 fw=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;float up=(vec4(normal,0.)*viewMatrix).y,a=texture2D(nl,(fw.xz+fw.y*.4)/1.9).r*.55+texture2D(nl,(fw.zx-fw.y*.3)/.47).a*.45,k=smoothstep(.62,1.02,up+(a-.5)*1.5);
       float l=dot(diffuseColor.rgb,vec3(.35,.45,.2));diffuseColor.rgb=mix(mix(vec3(l)*vec3(1.17,1.,.74),diffuseColor.rgb,.2)*.80,vec3(.062,.070,.020)*(.45+1.1*a),k*.9);roughnessFactor=mix(roughnessFactor,1.,k);}`)};const id=THREE.MathUtils.generateUUID();m.customProgramCacheKey=()=>id;return m};
  const frost=(m,lo,hi)=>{if(!snow)return m;const f=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{f.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('void main() {',`float frH(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
        float frN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(frH(i),frH(i+vec2(1.,0.)),f.x),mix(frH(i+vec2(0.,1.)),frH(i+1.),f.x),f.y);}
        float frS(vec2 p){return frN(p*5.3)*.62+frN(p*17.)*.26+frN(p*61.)*.12;}
        void main() {`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        {vec3 fw=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;float up=(vec4(normal,0.)*viewMatrix).y,fk=smoothstep(26.,6.,length(vViewPosition)),fa=.5;
         if(fk>0.){vec2 fp=fw.xz+fw.y*.6;fa=mix(.5,frS(fp),fk);float e=.012;vec2 fg=vec2(frS(fp+vec2(e,0.)),frS(fp+vec2(0.,e)))-fa;normal=normalize(normal-(viewMatrix*vec4(fg.x,0.,fg.y,0.)).xyz*fk*1.5*smoothstep(${lo.toFixed(2)},${hi.toFixed(2)},up));}
         float sc=smoothstep(${lo.toFixed(2)},${hi.toFixed(2)},up+(fa-.5)*.5);${hi>=.7&&lo<.3||lo>.6?'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.35,.45,.2)))*vec3(.94,1.,1.10),diffuseColor.rgb,.22);':''}diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.79,.88)*(.88+.24*fa),sc);roughnessFactor=mix(roughnessFactor,.85,sc);}`)};const id=THREE.MathUtils.generateUUID();m.customProgramCacheKey=()=>id;return m};
  const bounce=(m,c)=>{const f=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{f.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
totalEmissiveRadiance+=diffuseColor.rgb*vec3(${c})*(.55-.45*(vec4(normal,0.)*viewMatrix).y);`)};const id=THREE.MathUtils.generateUUID();m.customProgramCacheKey=()=>id;return m};
  const cut={alphaTest:.42,side:THREE.DoubleSide,alphaToCoverage:true};
  // spruce boughs: every tree is a little greener or browner than the next, and on Snow Peak the underside of a bough is still green
  const TREE_=['.80,.92,.80','1.16,1.12,.92'],under=snow?await tex('bough_d.webp',true):null;
  const boughs=(m,sway,k=1,nr=0)=>{leafy(m,sway,k,nr);if(snow){const f=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{f.call(m,s,r);s.uniforms.und={value:under};s.fragmentShader='uniform sampler2D und;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nif(!gl_FrontFacing&&vMapUv.y<.624){vec4 ud=texture2D(und,vMapUv);float uw=min(1.,ud.a*2.);diffuseColor.rgb=mix(vec3(.20,.23,.28),ud.rgb*.85,uw);}')}}return tinted(m,...(snow?['.94,.96,.98','1.04,1.03,1.0']:TREE_))};
  const geos=(root,name)=>{const l=[];root.updateMatrixWorld(true);root.traverse(o=>{if(o.isMesh&&(o.name===name||o.parent&&o.parent.name===name)){const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);l.push({g,m:o.material.name})}});if(!l.length)throw new Error('missing '+name);return l};
  const tg=dry?null:(await glb('trees.glb')).scene,tm=dry?{}:{bark:await mat('bark',{color:LOOK.bark}),a:await mat('trunk_a',{color:LOOK.trunk}),b:await mat('trunk_b',{color:LOOK.trunk}),c:await mat('trunk_c',{color:LOOK.trunk}),bough:boughs(await mat(snow?'bough_s':'bough',{...cut,vertexColors:true,roughness:.8}),.0022)};if(tm.bough)tall(tm.bough);
  if(!dry)for(const[k,...c]of(snow?[['a',.86,1.02,1.30],['b',1.30,1.45,2.25],['c',1.0,1.08,1.30],['bark',.86,.90,1.02]]:[['a',1.30,1.36,1.5],['b',2.0,1.95,2.6],['c',1.62,1.5,1.55],['bark',1.3,1.3,1.35]])){const m=tm[k];m.color.setRGB(...c);if(k==='bark')continue;tinted(m,'.74,.74,.76','1.22,1.18,1.12');const f=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{f.call(m,s,r);s.vertexShader=s.vertexShader.replace('void main() {','varying vec3 vTw;varying float vTh;\nvoid main() {').replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nvTw=(instanceMatrix*vec4(transformed,1.)).xyz;vTh=vTw.y-instanceMatrix[3].y;\n#endif');
    s.fragmentShader=s.fragmentShader.replace('void main() {','varying vec3 vTw;varying float vTh;\nvoid main() {').replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      {vec3 wn=(vec4(normal,0.)*viewMatrix).xyz;float n1=sin(vTw.x*7.+sin(vTw.y*2.3+vTi*9.)*2.)*sin(vTw.z*8.+vTw.y*3.1)*.5+.5,n2=texture2D(map,vMapUv*.31).g*2.4,lum=dot(diffuseColor.rgb,vec3(.33));
      ${snow?`float k=smoothstep(.98,1.22,dot(wn,vec3(-.80,.12,.58))+n1*.30+n2*.45-.30*vTi+.35*smoothstep(1.4,.2,vTh))*.92;k=max(k,smoothstep(.34,.22,vTh+n1*.12-n2*.12));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.79,.88),k);roughnessFactor=mix(roughnessFactor,.85,k);`
      :`float k=smoothstep(.35,.95,smoothstep(2.6,.2,vTh)*.75+n1*.42+n2*.22-.35+.28*dot(wn,vec3(-.3,.2,.9)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.092,.098,.016)*(.55+lum*5.),k*.75);`}}`);s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectSpecular*=.25;reflectedLight.directSpecular*=.5;')};const id='trunk'+k;m.customProgramCacheKey=()=>id;tall(m)}
  const tmat=n=>n==='bough'?tm.bough:n.includes('trunk_a')?tm.a:n.includes('trunk_b')?tm.b:n.includes('trunk_c')?tm.c:tm.bark;
  // a batch draws many copies of one model; the list is refilled as you ride
  const batch=(parts,max,cast,recv=true)=>{const ms=parts.map(p=>{const m=new THREE.InstancedMesh(p.g,p.mat,max);m.castShadow=cast;m.receiveShadow=recv;m.frustumCulled=false;m.count=0;scene.add(m);return m});return{ms,max,n:0}};
  const put=(b,arr)=>{const n=Math.min(arr.length/16,b.max-b.n);if(n<=0)return;for(const m of b.ms)m.instanceMatrix.array.set(n*16<arr.length?arr.slice(0,n*16):arr,b.n*16);b.n+=n};
  const done=b=>{for(const m of b.ms){m.count=b.n;m.visible=b.n>0;m.instanceMatrix.needsUpdate=true}};
  const CELL=8,c0=S0,nc=Math.ceil((T.S1-c0)/CELL);for(let i=0;i<nc;i++)W.cells.push({tree:[[],[],[]],g:{}});
  const M4=new THREE.Matrix4(),Q=new THREE.Quaternion(),E_=new THREE.Euler();
  const mtx=(x,y,s,ry,sx,sy=sx,rx=0,rz=0)=>{E_.set(rx,ry,rz);Q.setFromEuler(E_);return M4.compose(new V3(x,y,-s),Q,new V3(sx,sy,sx)).toArray()};
  const cell=s=>W.cells[clamp((s-c0)/CELL|0,0,nc-1)];
  const foot=(x,s,z)=>{const r=.5*z;return Math.min(T.g(x,s)-.12*z,(T.g(x+r,s)+T.g(x-r,s)+T.g(x,s+r)+T.g(x,s-r)-Math.abs(T.g(x+r,s)-T.g(x-r,s))-Math.abs(T.g(x,s+r)-T.g(x,s-r)))/4-.10*z)};
  const G=4.1,HT=[18.9,14.1,13.6];
  if(!dry)for(let s=S0+2;s<T.S1-2;s+=G)for(let d=-74;d<74;d+=G){const S=s+(R()-.5)*G*.95,x=T.cx(S)+d+(R()-.5)*G*.95,e=Math.abs(T.e(x,S)),dn=fbm(x*.045+20,S*.045)-(snow?.2:0);
    const oc=T.kap(S)*T.e(x,S)<0?Math.min(1.6,Math.abs(T.kap(S))*45):0;if(e<(TRAIL===MAPS.park?5.8:2.95)+oc||S>T.len-6&&S<T.len+34&&e<8||TRAIL.gaps.some(j=>S>j[0]+j[1]-2&&S<j[0]+j[1]+j[3]+2))continue;if(R()>(e<7?.62:.60)+dn*.7)continue;const k=R()<.45?0:R()<.6?1:2,z=(.72+R()*.5)*(R()<.12?.55:1),y=T.g(x,S)-.18*z,c=cell(S),ry=R()*6.28;
    const fy=foot(x,S,z);c.tree[k].push({m:mtx(x,fy,S,ry,z,z*(.92+R()*.16),(R()-.5)*.05,(R()-.5)*.05),x,y:fy,s:S,z,q:R()*4|0,v:R()}); // q: which of the two trees with this trunk, and which side of it faces us from afar
    if(e<16)T.addSolid({x,s:S,r:.17*z+.05,y,h:HT[k]*z,why:'Hit a tree'})}
  // the scanned trunks come with a plate of ground round the roots. Cut that off at knee height and grow a new foot from the bark above it, mirrored downwards,
  // widening into five or six roots and going well under the ground, so a tree on a slope never shows an edge
  const feet=(g,seed)=>{const P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv,ix=g.index,H=.42,p=[],n=[],u=[],T=[],I=[],mp=new Map(),mi=new Map(),
      put=(a,b,c)=>{p.push(...a);n.push(...b);u.push(...c);return p.length/3-1},get=i=>{let k=mp.get(i);if(k===undefined)mp.set(i,k=put([P.getX(i),P.getY(i),P.getZ(i)],[N.getX(i),N.getY(i),N.getZ(i)],[U.getX(i),U.getY(i)]));return k},
      cut=(i,j)=>{const t=(H-P.getY(i))/(P.getY(j)-P.getY(i)),l=(A,f)=>lerp(A[f](i),A[f](j),t);return put([l(P,'getX'),H,l(P,'getZ')],[l(N,'getX'),l(N,'getY'),l(N,'getZ')],[l(U,'getX'),l(U,'getY')])};
    const m=ix?ix.count:P.count;for(let q=0;q<m;q+=3){const t=[0,1,2].map(k=>ix?ix.getX(q+k):q+k),up=t.map(i=>P.getY(i)>=H),L=[];if(!up[0]&&!up[1]&&!up[2])continue;for(let k=0;k<3;k++){const j=(k+1)%3;if(up[k])L.push(get(t[k]));if(up[k]!==up[j])L.push(cut(t[k],t[j]))}for(let k=2;k<L.length;k++)T.push([L[0],L[k-1],L[k]])}
    const lobes=5+seed%2,low=i=>{let k=mi.get(i);if(k===undefined){const x=p[i*3],y=p[i*3+1],z=p[i*3+2],Y=Math.max(-.55,2*H-y),t=clamp((H-Y)/.62,0,1),a=Math.atan2(z,x),f=1+t*t*(1.25+.75*Math.cos(a*lobes+seed*2)+.3*Math.cos(a*3+seed)),r=Math.hypot(n[i*3],n[i*3+2])||1;mi.set(i,k=put([x*f,Y,z*f],[n[i*3]/r,.15+t*.75,n[i*3+2]/r],[u[i*2],u[i*2+1]]))}return k};
    for(const[a,b,c]of T){I.push(a,b,c);if(Math.min(p[a*3+1],p[b*3+1],p[c*3+1])<1.05&&Math.min(Math.hypot(p[a*3],p[a*3+2]),Math.hypot(p[b*3],p[b*3+2]))<.32)I.push(low(a),low(c),low(b))}
    const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(p,3));o.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));o.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));o.setIndex(I);g.dispose();return o};
  const tb=dry?[]:[0,1,2,3,4,5].map(k=>[0,1].map(l=>batch(geos(tg,`sp${k}_${l}`).map(p=>({g:p.m.includes('trunk_')?feet(p.g,k):p.g,mat:tmat(p.m)})),l?135:30,true)));
  // distant trees are photos of the same trees
  let ig,iP,iT;const IM=5200;if(!dry){const im=new THREE.MeshStandardMaterial({map:await tex(snow?'imp_s_d.webp':'imp_d.webp',true,false),roughness:.95,alphaTest:.4,alphaToCoverage:true}),inn=await tex(snow?'imp_s_n.webp':'imp_n.webp',false,false);
  im.onBeforeCompile=s=>{s.uniforms.inn={value:inn};s.vertexShader='attribute vec4 iP;attribute vec3 iT;varying float vV;\n'+s.vertexShader.replace('#include <uv_vertex>','vMapUv=vec2((uv.x+iT.x)/4.,(1.-uv.y+iT.y)/3.);vV=fract(sin(dot(iP.xz,vec2(12.9898,78.233)))*437.585);')
      .replace('#include <project_vertex>','vec3 tc=normalize(vec3(cameraPosition.x-iP.x,0.,cameraPosition.z-iP.z));vec3 rt=vec3(tc.z,0.,-tc.x);vec3 wp=iP.xyz+rt*position.x*iP.w+vec3(0.,position.y*iP.w,0.);vec4 mvPosition=viewMatrix*vec4(wp,1.);gl_Position=projectionMatrix*mvPosition;')
      .replace('#include <worldpos_vertex>','vec4 worldPosition=vec4(wp,1.);');
    s.fragmentShader='uniform sampler2D inn;varying float vV;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=mix(vec3('+(snow?'.94,.96,.98':TREE_[0])+'),vec3('+(snow?'1.04,1.03,1.0':TREE_[1])+'),vV)*'+LOOK.imp.toFixed(2)+';').replace('#include <normal_fragment_maps>',`normal=normalize((texture2D(inn,vMapUv).xyz*2.-1.)*vec3(1.,1.,1.)+vec3(0.,0.,.25));{vec3 Ls=normalize((viewMatrix*vec4(${SUN.toArray().map(v=>v.toFixed(4)).join(',')},0.)).xyz);float nl=dot(normal,Ls);if(nl<0.)normal=normalize(normal-Ls*nl*1.35);}`)};
  tall(im,'position.y*iP.w');
  const pg=new THREE.PlaneGeometry(7.3125,19.5);pg.translate(0,9.45,0);ig=new THREE.InstancedBufferGeometry();ig.index=pg.index;for(const k in pg.attributes)ig.setAttribute(k,pg.attributes[k]);
  iP=new THREE.InstancedBufferAttribute(new Float32Array(IM*4),4),iT=new THREE.InstancedBufferAttribute(new Float32Array(IM*3),3);ig.setAttribute('iP',iP);ig.setAttribute('iT',iT);const imp=new THREE.Mesh(ig,im);imp.frustumCulled=false;scene.add(imp)}

  say('Rocks, ferns and roots');
  const pr=(await glb(dry?'d_props.glb':'props.glb')).scene,P={};
  if(dry){for(const n of['boulder_a','boulder_b','boulder_c','rock'])P[n]=await mat(n);for(const n of['boulder_a','boulder_c'])P[n].color.set('#e8b48c');P.rock.color.set('#b47a55');for(const n of['boulder_a','boulder_b','boulder_c'])bounce(P[n],'1.0,.58,.36');bounce(P.rock,'.5,.3,.2');{const m=P.rock,f=m.onBeforeCompile;m.color.set('#ffffff');m.onBeforeCompile=(s,r)=>{f.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n{float l=dot(diffuseColor.rgb,vec3(.45,.45,.10));diffuseColor.rgb=mix(l*vec3(1.75,1.08,.70),diffuseColor.rgb*.45,.25);}')};m.customProgramCacheKey=()=>'sandrock'}}else{ // the scan is brick red: give it the colour of the walls it fell from
  
  for(const n of['rock_moss_set_01','rock_moss_set_02','boulder_01','dead_tree_trunk','dead_tree_trunk_02','tree_stump_01','dry_branches_medium_01'])P[n]=await mat(n);
  for(const n of['fern_02','nettle_plant','shrub_03','weed_plant_02','grass_medium_01'])P[n]=leafy(await mat(n,{...cut,roughness:.75}),n==='grass_medium_01'?.09:.05,n==='grass_medium_01'?.95:.9);
  if(!snow)P.dry_branches_medium_01.color.set('#6f6152');for(const n of['dead_tree_trunk','dead_tree_trunk_02'])P[n].color.setRGB(...(snow?[1.15,1.12,1.10]:[.62,.55,.44]));if(snow){P.rock_moss_set_01.color.setRGB(1.9,1.95,2.1);P.rock_moss_set_02.color.setRGB(1.9,1.95,2.1)}else{P.rock_moss_set_01.color.setRGB(.95,.88,.74);P.rock_moss_set_02.color.setRGB(.90,.83,.70)}for(const n in P)frost(P[n],n==='rock_moss_set_02'?.66:/rock|boulder/.test(n)?.25:/trunk/.test(n)?.12:.35,n==='rock_moss_set_02'?.95:/trunk/.test(n)?.5:.7);
  // close up, every rock shows the grain of the scanned cliff face over its own picture
  const grit=(m,own)=>{const f=m.onBeforeCompile,view=v=>own?`normalMatrix*(${v})/length(normalMatrix[0])`:`(viewMatrix*vec4(${v},0.)).xyz`;m.onBeforeCompile=(s,r)=>{f.call(m,s,r);s.uniforms.gd={value:gd};s.uniforms.gn={value:gn};if(own)s.vertexShader=s.vertexShader.replace('void main() {','varying vec3 vG;\nvoid main() {').replace('#include <begin_vertex>','#include <begin_vertex>\nvG=position;');s.fragmentShader='precision highp sampler2DArray;uniform sampler2DArray gd,gn;'+(own?'uniform mat3 normalMatrix;varying vec3 vG;':'')+'\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    {float gk=smoothstep(18.,5.,length(vViewPosition));vec3 gw=${own?'vG*.55':'(cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz)*.62'},gx=dFdx(gw),gy=dFdy(gw);
     if(gk>0.){vec3 g=abs(${own?'normalize(normal*normalMatrix)':'(vec4(normal,0.)*viewMatrix).xyz'});g*=g;g*=g;g/=g.x+g.y+g.z;
      vec3 d=textureGrad(gd,vec3(gw.zy,3.),gx.zy,gy.zy).rgb*g.x+textureGrad(gd,vec3(gw.xz,3.),gx.xz,gy.xz).rgb*g.y+textureGrad(gd,vec3(gw.xy,3.),gx.xy,gy.xy).rgb*g.z;
      vec2 a=textureGrad(gn,vec3(gw.zy,3.),gx.zy,gy.zy).xy*2.-1.,b=textureGrad(gn,vec3(gw.xz,3.),gx.xz,gy.xz).xy*2.-1.,c=textureGrad(gn,vec3(gw.xy,3.),gx.xy,gy.xy).xy*2.-1.;
      diffuseColor.rgb*=mix(1.,clamp(dot(d,vec3(.333))/.14,.30,2.2),.8*gk);vec3 o=vec3(0.,a.y,a.x)*g.x+vec3(b.x,0.,b.y)*g.y+vec3(c.x,c.y,0.)*g.z;normal=normalize(normal+(${view('o')})*.9*gk);}}`)};const id=THREE.MathUtils.generateUUID();m.customProgramCacheKey=()=>id;return m};
  for(const n of['rock_moss_set_01','rock_moss_set_02','boulder_01']){const c=P[n].clone();P[n].userData.roll=()=>grit(c.clone(),true);if(!snow)mossy(P[n]);grit(P[n])}}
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
  // a hidden rock leans with the slope it sits in, so its underside never hangs in the air
  const lean=o=>{const n=T.normal(o.x,o.s,.6),k=T.g(o.x,o.s)-o.y;Q.setFromAxisAngle(new V3(0,1,0),o.rot).premultiply(new THREE.Quaternion().setFromUnitVectors(new V3(0,1,0),new V3(...n).normalize()));return M4.compose(new V3(o.x-n[0]*k,o.y+k-n[1]*k,-o.s-n[2]*k),Q,new V3(o.z,o.z,o.z)).toArray()};
  for(const o of T.stones){G_(cell(o.s),'r'+o.k,o.trap?lean(o):mtx(o.x,o.y,o.s,o.rot,o.z));if(Math.abs(T.e(o.x,o.s))>2.7&&o.y+o.t.h*o.z-T.g(o.x,o.s)>BK.R)T.addSolid({x:o.x,s:o.s,r:o.rad*.55,y:o.y,h:o.t.h*o.z,why:'Hit a rock'})}
  const NQ=new THREE.Quaternion(),NV=new V3(),YV=new V3(0,1,0);
  const onSlope=(x,y,s,ry,z,n)=>{NQ.setFromUnitVectors(YV,NV.set(n[0],n[1],n[2]).normalize());Q.setFromAxisAngle(YV,ry).premultiply(NQ);return M4.compose(new V3(x,y,-s),Q,new V3(z,z,z)).toArray()},tilted=(x,s,ry,z,sink=0)=>onSlope(x,T.g(x,s)-sink,s,ry,z,T.normal(x,s,.5));
  const rnd=(l,r)=>r*l.length|0;
  // a fallen log lies along the ground under both its ends
  const lying=(b,x,s,ry,z,sink)=>{const g=b.ms[0].geometry;if(!g.boundingBox)g.computeBoundingBox();const bb=g.boundingBox,X=bb.max.x-bb.min.x,Z=bb.max.z-bb.min.z,lx=X>Z,h=(lx?X:Z)*z*.42,a=lx?ry:ry-1.5708,dx=Math.cos(a),dz=-Math.sin(a),A=T.g(x+dx*h,s-dz*h),B=T.g(x-dx*h,s+dz*h),C=T.g(x,s),n=T.normal(x,s,.5),t=(A-B)/2/h,l=Math.hypot(1,t),u=new V3(dx/l,t/l,dz/l),w=new V3(n[0],n[1],n[2]);w.addScaledVector(u,-w.dot(u)).normalize();const m=new THREE.Matrix4().makeBasis(lx?u:new V3().crossVectors(w,u),w,lx?new V3().crossVectors(u,w):u);Q.setFromRotationMatrix(m);const y=Math.min(C,(A+B)/2*.6+C*.4)-sink-bb.min.y*0;return M4.compose(new V3(x,y,-s),Q,new V3(z,z,z)).toArray()};let groups,RNG;
  if(dry){({groups,RNG}=dress())}else{
  const big=like('rock_moss_set_01',60,true),bo=like('boulder_01',30,true),fern=like('fern_02',620,false),grass=names.filter(n=>n.startsWith('grass_medium_01')),net=like('nettle_plant_tall',140,false),shr=like('shrub_03',160,false),weed=like('weed_plant_02',260,false),br=like('dry_branches',160,true),logs=[...like('dead_tree_trunk',26,true)],st=like('tree_stump_01',20,true);
  for(let i=0;i<nc;i++){const c=W.cells[i],a=c0+i*CELL,sc=(n,lo,hi,p,fn)=>{for(let q=0;q<n;q++){const s=a+R()*CELL,sd=R()<.5?-1:1,e=lo+Math.pow(R(),p)*(hi-lo),x=T.cx(s)+sd*e/Math.cos(T.ang(s));fn(x,s,e)}};
    const U=snow?0:1,berm=s=>Math.abs(T.kap(s))>.012?1.0:0;
    sc(105*U,1.9,30,1.6,(x,s,e)=>{if(e<2.2+berm(s)||fbm(x*.16+2,s*.16)<-.2)return;const k=rnd(fern,R());G_(c,'f'+k,tilted(x,s,R()*6.28,.75+R()*.8,.02))});
    sc(430*U,1.35,20,1.9,(x,s,e)=>{if(fbm(x*.2+30,s*.2)<(e<2.6?.02:-.14))return;const k=rnd(grass,R());G_(c,'T'+k%3,tilted(x,s,R()*6.28,.7+R()*.8,.01))});
    sc(10*U,1.8,14,1.4,(x,s)=>G_(c,'n'+rnd(net,R()),tilted(x,s,R()*6.28,2.2+R()*1.6)));sc(U?16:5,1.6,16,1.4,(x,s)=>G_(c,'s'+rnd(shr,R()),tilted(x,s,R()*6.28,1+R()*.9)));
    sc(26*U,1.4,12,1.6,(x,s)=>G_(c,'w'+rnd(weed,R()),tilted(x,s,R()*6.28,.8+R()*.8)));sc(13,.9,16,1.3,(x,s,e)=>G_(c,'b'+rnd(br,R()),tilted(x,s,R()*6.28,e<2?.35:.7+R()*.7,-.01)));
    sc(1.6+R(),TRAIL===MAPS.park?7:5.4,34,1.2,(x,s,e)=>{const z=.35+R()*.6;G_(c,'B'+rnd(big,R()),tilted(x,s,R()*6.28,z,.30*z));T.addRock({x,s,r:.95*z,y:T.g(x,s)-.3,h:1.2*z,why:'Hit a rock'})});
    if(R()<.3)sc(1,5.2,13,1,(x,s)=>{const z=.5+R()*.6;G_(c,'o0',mtx(x,T.g(x,s)-.2*z,s,R()*6.28,z));T.addRock({x,s,r:.65*z,y:T.g(x,s)-.3,h:z,why:'Hit a rock'})});
    if(R()<.75)sc(1,4.6,20,1.2,(x,s)=>{const k=rnd(logs,R());G_(c,'l'+k,lying(logs[k].b,x,s,R()*6.28,1+R()*.9,.09))});if(R()<.4)sc(1,4.8,16,1,(x,s,e)=>{const z=.7+R()*.4;G_(c,'t0',tilted(x,s,R()*6.28,z,.08));T.addSolid({x,s,r:.35*z,y:T.g(x,s)-.1,h:.5,why:'Hit a stump'})})}
  groups=[['r',rocks],['B',big],['o',bo],['f',fern],['n',net],['s',shr],['w',weed],['b',br],['l',logs],['t',st]];RNG={r:70,B:95,o:95,f:12,n:36,s:40,w:26,b:40,l:80,t:80}}
  // canyon dressing: boulders, sagebrush and junipers, in canyon.js
  function dress(){return CANYON.dress({R,W,nc,c0,CELL,mk,G_,mtx,tilted,rnd,rocks,scene,batch,leafy,tinted,gd,nl})}
  // ---- the edges of the trail. Only for the eye and can be ridden through: own random list, so nothing solid moves, and it keeps clear of rocks, traps, cans, ramps and the start
  await say('Filling in the edges');
  await(async()=>{const K=rng(5501),D=TRAIL,extra=W.extra=[],kinds={},add=(k,geos_,mt,max,range,cast=false,from,src)=>{kinds[k]=geos_.length;groups.push([k,geos_.map(g=>({b:batch([{g,mat:mt}],max,cast)})),from,src]);RNG[k]=range;for(const{b}of groups[groups.length-1][1])for(const m of b.ms)extra.push([m,cast])},three=f=>[0,1,2].map(f),two=f=>[0,1].map(f);
    const cans=canSpots(),stones=new Map();for(const o of T.stones){const e=T.e(o.x,o.s);if(Math.abs(e)<2.8&&o.rad>.13)for(let b=Math.floor(o.s-2.6);b<=Math.floor(o.s+.6);b++){if(!stones.has(b))stones.set(b,[]);stones.get(b).push([e,o.rad])}}
    const seen=(s,e)=>!(stones.get(Math.floor(s))||[]).some(([q,r])=>Math.abs(q-e)<r+.28)&&!cans.some(c=>s>c.s-9&&s<c.s+1.5&&Math.abs(e-c.e)<1.1);
    // how close to the middle something tall may stand here, on this side
    const lim=(s,sd)=>{let m=D.galleries?.some(([a,b])=>s>a-2&&s<b+2)?5.2:1.98;const k=T.kap(s);if(Math.abs(k)>.008&&-Math.sign(k)===sd)m+=.6*Math.min(1,(Math.abs(k)-.008)*36);if(s<18)m=Math.max(m,3.3);if(s>D.len-8)m=Math.max(m,5.2);for(const j of D.jumps)if(s>j[0]-4&&s<j[0]+j[1]+j[3]+j[4])m=Math.max(m,2.9);for(const j of D.gaps)if(s>j[0]-6&&s<j[0]+j[1]+j[3]+j[4])m=Math.max(m,3.4);for(const q of D.traps)if(s>q.s-12&&s<(q.to||q.s)+3)m=Math.max(m,q.k==='rock'||q.k==='rut'||q.k==='lip'?2.7:5.7);return m};
    // the grass that was always here: gone where it would hide a rock, a trap or a can, and short inside the riding width
    if(!dry&&!snow)for(const c of W.cells)for(const k of['T0','T1','T2']){const g=c.g[k];if(!g)continue;const o=[];for(let i=0;i<g.length;i+=16){const s=-g[i+14],e=T.e(g[i+12],s),m=lim(s,Math.sign(e)),a=Math.abs(e);if(!seen(s,e)||m>2.6&&a<m)continue;const q=g.slice(i,i+16);if(a<m)for(const j of[0,1,2,4,5,6,8,9,10])q[j]*=.36;o.push(...q)}c.g[k]=o}
    const pit=s=>D.gaps.some(j=>s>j[0]+j[1]-1.5&&s<j[0]+j[1]+j[3]+1.5),flat=dry?.72:.55;
    const sow=(c,a,n,lo,hi,p,tall,fn)=>{n=Math.floor(n+K());for(let q=0;q<n;q++){const s=a+K()*CELL,sd=K()<.5?-1:1,e=lo+Math.pow(K(),p)*(hi-lo),r=K(),r2=K();if(pit(s)||e<(tall?lim(s,sd):lim(s,sd)>2.8?2.2:0)||!seen(s,sd*e))continue;const x=T.atE(s,sd*e);if(T.normal(x,s,.5)[1]<flat)continue;fn(x,s,e,sd,r,r2)}};
    const plain=o=>{const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,metalness:0,...o});if(!dry){m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectSpecular*=.12;reflectedLight.directSpecular*=.3;')};m.customProgramCacheKey=()=>'plain'}return m},grassM=(a,b)=>{const m=tinted(leafy(plain({side:THREE.DoubleSide,roughness:.8}),.09),a,b),f=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{f.call(m,s,r);s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\ntransformed.xz+=uv*clamp(distance((modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz,cameraPosition)*.42-.7,0.,3.2);\n#endif')};return m},stoneM=(a,b)=>{const m=plain();if(dry)bounce(m,'.50,.32,.22');return tinted(m,a,b)};
    const V=(c,k,j,x,s,z,r,sink=.01)=>G_(c,k+j%kinds[k],tilted(x,s,r*6.28,z,sink));
    if(dry){CANYON.edges({K,add,sow,V,W,nc,c0,CELL,G_,mtx,tilted,grassM,stoneM,line,wide,seen,pit,lim,leafy,tinted})
    }else{
      const young=boughs(await mat(snow?'bough_s':'bough',{...cut,vertexColors:true,roughness:.8}),.02,1.1,1);
      add('Y',two(i=>LIGHT.spruce(K,{h:1,r:.40+i*.06,rings:8,per:5})),young,snow?190:460,90,true);
      add('P',two(i=>LIGHT.spruce(K,{h:1,r:.15,from:.42,rings:9,per:4,stem:.0065,droop:.5,bare:1})),young,130,120,true);
      add('H',two(i=>LIGHT.bough(K)),young,120,70);
      if(!snow){const fm=new THREE.MeshStandardMaterial({map:await tex('fern_02_d.webp',true),roughness:.75,metalness:0,vertexColors:true,...cut}),fernM=tinted(leafy(fm,.06,1.05,1),'.56,.70,.44','.88,.86,.52'),fg=[0,1,2,3].map(i=>LIGHT.fern(K,9+i,.46));
        add('F',fg,fernM,560,62);add('Q',fg,fernM,260,52,false,20,'f');
        add('T',three(i=>LIGHT.tuft(K,{n:58,h:.33,r:.10,w:.0019,lean:.95,root:[.07,.08,.035],tip:[.145,.180,.066]})),grassM('.72,.90,.64','1.30,1.10,.78'),1000,40);
        add('S',two(i=>LIGHT.stone(K,.5,.6)),stoneM('.055,.045,.034','.135,.112,.086'),700,26);
        add('L',two(i=>LIGHT.litter(K,[[.105,.058,.028],[.135,.078,.032],[.080,.048,.026],[.165,.108,.042],[.070,.052,.026]],26)),(()=>{const m=plain({side:THREE.DoubleSide}),f=m.onBeforeCompile;m.onBeforeCompile=s=>{f(s);s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nif(!gl_FrontFacing)normal=-normal;')};m.customProgramCacheKey=()=>'litter';return m})(),420,32)}
      else{add('T',three(i=>LIGHT.tuft(K,{n:34,h:.36,r:.07,w:.0021,lean:.8,root:[.24,.18,.11],tip:[.62,.50,.30]})),grassM('.8,.76,.7','1.1,1.05,.9'),160,46);
        add('S',two(i=>LIGHT.stone(K,.75,.7)),stoneM('.78,.81,.87','.90,.92,.96'),900,30,true)}
      const thick=(s,sd)=>fbm(s*.035+sd*9,3.7);
      for(let i=0;i<nc;i++){const c=W.cells[i],a=c0+i*CELL,small=e=>e<2.5?.62:e<3.2?.85:1;
        sow(c,a,snow?6:15,2.0,10,1.6,1,(x,s,e,sd,r,q)=>{if(thick(s,sd)>-.10||r<.22){const z=Math.min(e<2.6?1.35:2.9,(.62+r*1.15)*(1+(e-2)*.22));G_(c,'Y'+(q*2|0),mtx(x,T.g(x,s)-.03,s,q*44,z,z,(r-.5)*.16,(q-.5)*.16))}});
        if(!snow)sow(c,a,11,9,46,1.1,1,(x,s,e,sd,r,q)=>{if(fbm(x*.07+4,s*.07)>-.2){const z=1+r*2.6;G_(c,'Y'+(q*2|0),mtx(x,T.g(x,s)-.05,s,q*44,z*1.15,z,(r-.5)*.16,(q-.5)*.16))}});
        sow(c,a,snow?2:4,2.6,16,1.2,1,(x,s,e,sd,r,q)=>G_(c,'P'+(q*2|0),mtx(x,T.g(x,s)-.05,s,q*44,3.6+r*4.2,3.6+r*4.2,(r-.5)*.12,(q-.5)*.14)));
        if(!snow){sow(c,a,120,1.9,12,2.3,1,(x,s,e,sd,r,q)=>{if(fbm(x*.13+2,s*.13)>-.24)V(c,'F',q*4|0,x,s,(.75+r*.95)*small(e),q*9)});
          sow(c,a,120,1.7,10,2.2,1,(x,s,e,sd,r,q)=>{if(fbm(x*.17+30,s*.17)>-.24)V(c,'T',q*3|0,x,s,(.7+r*.9)*small(e),q*9)});sow(c,a,30,.95,2.0,.8,0,(x,s,e,sd,r,q)=>{if(noise(x*.6,s*.6)>-.1)V(c,'T',q*3|0,x,s,.24+r*.2,q*9)});
          sow(c,a,56,.4,3,1.1,0,(x,s,e,sd,r,q)=>V(c,'S',q*3|0,x,s,.010+r*r*.036,q*9,.003));sow(c,a,30,.5,3.4,1.1,0,(x,s,e,sd,r,q)=>V(c,'L',q*3|0,x,s,.8+r*.5,q*9,0))}
        else{sow(c,a,9,2.1,9,1.6,1,(x,s,e,sd,r,q)=>V(c,'T',q*3|0,x,s,.5+r*.7,q*9));sow(c,a,64,1.35,3.4,.9,0,(x,s,e,sd,r,q)=>V(c,'S',q*3|0,x,s,e<2?.012+r*r*.03:.02+r*r*.085,q*9,.004))}
        // low branches on the trunks nearest the trail, above head height
        for(const l of c.tree)for(const o of l){const e=T.e(o.x,o.s),ae=Math.abs(e);if(ae>6||lim(o.s,Math.sign(e))>3)continue;for(let q=0;q<3;q++){const y=2.35+K()*2.2,r=K()*6.283,z=Math.min(1.5,Math.max(.7,ae-2.1))*(.7+K()*.4);G_(c,'H'+(K()*2|0),mtx(o.x,o.y+y,o.s,r,z,z,0,-.1+(K()-.5)*.3))}}
        // more trunks further out, where trees were never solid anyway
        const more=snow?6:21;for(let q=0;q<more;q++){const s=a+K()*CELL,e=(17+Math.pow(K(),1.3)*56)*(K()<.5?-1:1),x=T.cx(s)+e,z=.75+K()*.6,k=K()<.4?0:K()<.5?1:2;y=foot(x,s,z);c.tree[k].push({m:mtx(x,y,s,K()*6.28,z,z*(.92+K()*.16),(K()-.5)*.05,(K()-.5)*.05),x,y,s,z,q:K()*4|0,v:K(),far:1})}}}
    // A second pass after all the original planting keeps the tree and obstacle layout intact.
    // Use the existing batches and avoid the sight lines to traps, ramps and cans.
    for(let i=0;i<nc;i++){
      const c=W.cells[i],a=c0+i*CELL;
      sow(c,a,snow?9:dry?18:42,2.15,5.6,1.55,1,(x,s,e,sd,r,q)=>{
        if(s<18||s>D.len-8||lim(s,sd)>2.6||fbm(s*.21+sd*13,x*.12)<-.18)return;
        const size=(.72+r*.65)*(e<2.65?.72:1);
        if(snow&&q<.38&&e>2.65)V(c,'Y',q*6|0,x,s,size*.84,r*7,.04);
        else if(dry&&q<.32)V(c,'A',q*7|0,x,s,size*.88,r*7);
        else if(!dry&&!snow&&q<.64)V(c,'F',q*7|0,x,s,size*1.16,r*7);
        else V(c,'T',q*11|0,x,s,size,r*7);
      });
    }
    // steep cut faces get a skin of real blocks and ledges pushed out of the wall, so they have depth and an uneven outline. Snow lies where a ledge faces up
    if(!dry){const steep=(i,j)=>{const w=O[j+1]-O[j],a=(Math.abs(H[i*C+j+1]-H[i*C+j])+Math.abs(H[(i+1)*C+j+1]-H[(i+1)*C+j]))/2/w,b=(Math.abs(H[(i+1)*C+j]-H[i*C+j])+Math.abs(H[(i+1)*C+j+1]-H[i*C+j+1]))/2/ds;return a*a+b*b>1.5},far=O.map(o=>Math.abs(o)>46),across=q=>smooth((Math.abs(nr.getZ(q))-.70)/.16)*smooth((.52-nr.getY(q))/.18);
      const h3=(a,b,c)=>hash(a+b*57,c+b*131),block=(x,y,z)=>{const X=x/1.55,Y=y/.92,Z=z/1.55,i=Math.floor(X),j=Math.floor(Y),k=Math.floor(Z);let d1=9,d2=9,id=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){const A=i+a,B=j+b,D=k+c,u=A+h3(A,B,D)-X,v=B+.15+.7*h3(A+91,B,D)-Y,w=D+h3(A,B+37,D)-Z,d=u*u+v*v+w*w;if(d<d1){d2=d1;d1=d;id=h3(A+17,B+5,D+3)*.75+.25*(v>0?1:0)}else if(d<d2)d2=d}return id*Math.min(1,(Math.sqrt(d2)-Math.sqrt(d1))*4.2)};
      let run=[],nr=null;const flush=()=>{if(!run.length)return;const rows=new Map(),pos=[],key=new Map(),ix=[],nu=O.map((o,j)=>j<C-1?Math.min(12,Math.ceil((O[j+1]-O[j])/.30)):1),uo=[0];for(let j=0;j<C;j++)uo.push(uo[j]+nu[j]);
        let vo=0;for(const[i,js]of run){let m=0;for(const j of js)m=Math.max(m,Math.abs(H[(i+1)*C+j]-H[i*C+j]),Math.abs(H[(i+1)*C+j+1]-H[i*C+j+1]));const nv=Math.max(1,Math.min(26,Math.ceil(Math.hypot(m,ds)/.27)));if(rows.has(i-1)){const q=rows.get(i-1);vo=q[0]+q[1]}rows.set(i,[vo,nv]);
          const at=(j,u,v)=>{const U=uo[j]+u,V_=vo+v,k=V_*100003+U;let q=key.get(k);if(q===undefined){const fu=u/nu[j],fv=v/nv,x=O[j]+(O[j+1]-O[j])*fu+cxA[i]+(cxA[i+1]-cxA[i])*fv,y=lerp(lerp(H[i*C+j],H[i*C+j+1],fu),lerp(H[(i+1)*C+j],H[(i+1)*C+j+1],fu),fv);q=pos.length/3;pos.push(x,y,-(S0+(i+fv)*ds));key.set(k,q)}return q};
          for(const j of js)for(let v=0;v<nv;v++)for(let u=0;u<nu[j];u++){const A=at(j,u,v),B=at(j,u+1,v),D=at(j,u,v+1),E=at(j,u+1,v+1);ix.push(A,B,D,B,E,D)}vo+=nv+1}
        const g=new THREE.BufferGeometry(),P=new Float32Array(pos),n=P.length/3,mw=new Float32Array(n*4),tl=new Float32Array(n*4);g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setIndex(ix);g.computeVertexNormals();nr=g.attributes.normal;
        for(let q=0;q<n;q++){const x=P[q*3],y=P[q*3+1],z=P[q*3+2],e=Math.abs(T.e(x,-z)),near=Math.max(smooth((e-1.9)/.9),across(q)*.8),f=smooth((.86-nr.getY(q))/.30)*near,d=f*(.10+.62*block(x,y,z)+.32*Math.max(0,fbm(x*.35+y*.2,z*.35+y*.3)))*(e<4?.45+.55*smooth((e-2.4)/1.6):1)-.05*(1-f);P[q*3]+=nr.getX(q)*d;P[q*3+1]+=nr.getY(q)*d-.02*(1-f);P[q*3+2]+=nr.getZ(q)*d;tl[q*4]=-z}
        g.attributes.position.needsUpdate=true;g.computeVertexNormals();for(let q=0;q<n;q++){const e=Math.abs(T.e(P[q*3],-P[q*3+2]));mw.set([99,.4,(1-smooth((nr.getY(q)-.40)/.34))*Math.max(smooth((e-1.9)/.8),across(q)),0],q*4)}
        g.setAttribute('mixw',new THREE.BufferAttribute(mw,4));g.setAttribute('trl',new THREE.BufferAttribute(tl,4));const m=new THREE.Mesh(g,gm);m.receiveShadow=m.castShadow=true;scene.add(m);W.skin=(W.skin||0)+ix.length/3;run=[]};
      let last=-9;for(let i=0;i<N-1;i++){const js=[];for(let j=0;j<C-1;j++)if(!far[j]&&steep(i,j))js.push(j);if(!js.length)continue;if(i-last>1||run.length>60)flush();run.push([i,js]);last=i}flush()}
    // soft banks of pushed-aside snow along both sides
    if(snow){const E=[1.8,2.05,2.25,2.45,2.7,3.05],P=[-.02,.35,.9,1,.5,-.05],n6=E.length,lies=(s,sd)=>lim(s,sd)>2.65||pit(s)?0:1,runs=(s,sd)=>{if(!lies(s,sd))return 0;let c=0;for(let k=-7;k<=7;k++)c+=lies(s+k*.55,sd);return smooth(c/15*2-1)};for(let a=0;a<N-1;a+=per){const n=Math.min(per,N-1-a)+1,pos=[],mw=[],tl=[],ix=[];
      for(const sd of[-1,1]){const b0=pos.length/3;for(let r=0;r<n;r++){const i=a+r,s=S0+i*ds,A=runs(s,sd)*(.09+.24*smooth(.5+fbm(s*.32,sd*5)*1.4));for(let j=0;j<n6;j++){const e=sd*(E[j]+noise(s*.5,sd*3+j*.2)*.12),x=T.atE(s,e),k=seen(s,e)?1:.15;pos.push(x,T.g(x,s)-.012+A*P[j]*k*(1+noise(s*2.6,j*1.3+sd)*.45),-s);mw.push(99,.0,0,0);tl.push(s,0,0,0);if(r&&j){const v=b0+r*n6+j,u=v-n6;sd>0?ix.push(u-1,u,v-1,u,v,v-1):ix.push(u-1,v-1,u,u,v-1,v)}}}}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('mixw',new THREE.Float32BufferAttribute(mw,4));g.setAttribute('trl',new THREE.Float32BufferAttribute(tl,4));g.setIndex(ix);g.computeVertexNormals();
      // joined to the piece of ground it lies on, so it costs no extra draw
      const G=gms[a/per].geometry,o=G.attributes.position.count,J=new THREE.BufferGeometry();for(const k of['position','normal','mixw','trl']){const p=G.attributes[k],q=g.attributes[k],d=new Float32Array(p.array.length+q.array.length);d.set(p.array);d.set(q.array,p.array.length);J.setAttribute(k,new THREE.BufferAttribute(d,p.itemSize))}J.setIndex([...G.index.array,...ix.map(v=>v+o)]);gms[a/per].geometry=J}}
    })();
  // roots across the trail
  if(!dry){const by={};for(const p of T.roots){const k=Math.floor(p[0].s/40);(by[k]=by[k]||[]).push(p)}
   const rm=tm.bark.clone();rm.color.setRGB(...(snow?[1.15,.98,.84]:[.98,.76,.56]));rm.roughness=.9;
   for(const k in by){const pos=[],nor=[],uv=[],ix=[];for(const p of by[k]){const b0=pos.length/3,Z=9;let L=0;p.forEach((q,i)=>{const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)];let tx=b.x-a.x,ts=b.s-a.s;const l=Math.hypot(tx,ts)||1;tx/=l;ts/=l;if(i)L+=.28;const en=smooth(Math.min(i,p.length-1-i)/3),y=T.g(q.x,q.s)-q.r*1.1*(1-en)+q.r*(-.46-.50*Math.max(0,Math.sin(i*1.9+p[0].s*7)));
       for(let j=0;j<=Z;j++){const t=j/Z*6.283,c=Math.cos(t),n=Math.sin(t),rr=q.r*(.45+.55*en)*(1.12-.42*i/(p.length-1))*(1+.14*Math.sin(t*3+i));pos.push(q.x-ts*c*rr,y+n*rr,-(q.s+tx*c*rr));nor.push(-ts*c,n,-tx*c);uv.push(j/Z*.35,L*.5)}
       if(i)for(let j=0;j<Z;j++){const u=b0+(i-1)*(Z+1)+j,w=u+Z+1;ix.push(u,u+1,w,u+1,w+1,w)}})}
     const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);rm.side=THREE.DoubleSide;const m=new THREE.Mesh(g,rm);m.castShadow=m.receiveShadow=true;scene.add(m)}}
  // course tape on the outside of corners, start and finish gates
  {const wood=new THREE.MeshStandardMaterial(dry?{color:'#6b4a30',roughness:.9}:{map:tm.bark.map,normalMap:tm.bark.normalMap,color:'#c9ad86',roughness:.9});if(!dry)wood.color.setRGB(2.5,2.1,1.6);
   const cv=document.createElement('canvas');cv.width=256;cv.height=16;const g=cv.getContext('2d');g.fillStyle='#c9c3b4';g.fillRect(0,0,256,16);g.fillStyle='#96281f';for(let i=-16;i<256;i+=32){g.beginPath();g.moveTo(i,16);g.lineTo(i+16,16);g.lineTo(i+28,0);g.lineTo(i+12,0);g.fill()}
   const tt=new THREE.CanvasTexture(cv);tt.colorSpace=THREE.SRGBColorSpace;tt.wrapS=THREE.RepeatWrapping;const tapeM=new THREE.MeshStandardMaterial({map:tt,side:THREE.DoubleSide,roughness:.45}),pg=new THREE.CylinderGeometry(.028,.034,1.15,7),posts=[];
   for(const[a,b,d]of TRAIL.bends){if(dry||Math.abs(d)<.4)continue;let prev=null;const V=[],U=[],I=[];let L=0;for(let s=a+3;s<b+5;s+=4.2){const sd=d>0?-1:1,x=T.cx(s)+sd*3.55/Math.cos(T.ang(s)),y=T.g(x,s);posts.push(mtx(x,y+.42,s,R(),1,1,(R()-.5)*.12,(R()-.5)*.12));const p=[x,y+.82,-s];// each span hangs a little differently and turns over on itself, like real plastic tape
       if(prev){const h1=Math.abs(Math.sin(s*12.9898)*437.58)%1,h2=Math.abs(Math.sin(s*78.233)*437.58)%1,dx=p[0]-prev[0],dz=p[2]-prev[2],dl=Math.hypot(dx,dz)||1,tw=h2<.45?(h1<.5?-1:1)*3.1416:0;for(let i=0;i<=14;i++){const t=i/14,sag=4*t*(1-t)*(.07+h1*.20);const px=lerp(prev[0],p[0],t),py=lerp(prev[1],p[1],t)-sag,pz=lerp(prev[2],p[2],t),n=V.length/3,a=tw*smooth((t-.2-h1*.25)/.4)+Math.sin(t*9+h1*6)*.28,cu=Math.cos(a)*.03,cs=Math.sin(a)*.03,ex=-dz/dl*cs,ez=dx/dl*cs;V.push(px+ex,py+cu,pz+ez,px-ex,py-cu,pz-ez);U.push(L+t*3,1,L+t*3,0);if(i)I.push(n-2,n-1,n,n,n-1,n+1)}L+=3}prev=p}
     const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(V,3));q.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));q.setIndex(I);q.computeVertexNormals();const m=new THREE.Mesh(q,tapeM);m.castShadow=m.receiveShadow=true;scene.add(m)}
   // One warning before each hard turn and a second on its outside edge.
   // Face the approach, so both arrows are readable before the rider leans.
   const signs=[];
   for(const [a,b,d] of TRAIL.bends){
     if(Math.abs(d)<.7)continue;
     const turn=Math.sign(d);
     for(const target of [a-4,a+(b-a)*.26]){
       for(const offset of [0,-1.5,1.5,-3,3]){
         const s=target+offset,x=T.atE(s,-turn*2.85),y=T.g(x,s);
         let clear=true;
         T.near(s,o=>{if(Math.hypot(o.x-x,o.s-s)<o.r+.65)clear=false});
         if(!clear)continue;
         const yaw=-T.ang(s-6)+turn*.15;
         posts.push(mtx(x,y+.63,s,yaw,1.55,1.5));
         signs.push(mtx(x,y+1.38,s,yaw,1,1,0,d<0?Math.PI:0));
         break
       }
     }
   }
   // Reflective paint stays legible in shade. Only the front carries directions.
   const face=document.createElement('canvas');face.width=256;face.height=144;
   const ink=face.getContext('2d');
   ink.fillStyle='#252521';ink.fillRect(0,0,256,144);
   ink.fillStyle='#fff1ca';ink.fillRect(4,4,248,136);
   ink.fillStyle='#171915';ink.fillRect(9,9,238,126);
   ink.fillStyle='#ffb526';
   for(const x of [33,132]){
     ink.beginPath();ink.moveTo(x,20);ink.lineTo(x+49,20);ink.lineTo(x+91,72);
     ink.lineTo(x+49,124);ink.lineTo(x,124);ink.lineTo(x+42,72);ink.fill()
   }
   ink.fillStyle='#b7b5a7';
   for(const x of [18,238]){ink.beginPath();ink.arc(x,72,3,0,Math.PI*2);ink.fill()}
   const paint=new THREE.CanvasTexture(face);paint.colorSpace=THREE.SRGBColorSpace;paint.anisotropy=4;
   const board=new THREE.BoxGeometry(1.12,.63,.055),uv=board.attributes.uv;
   // BoxGeometry group 4 is the +Z face. Sample the dark rim on the other faces.
   for(let i=0;i<uv.count;i++)if(i<16||i>=20)uv.setXY(i,0,0);
   board.translate(0,0,.075);
   const arrows=new THREE.InstancedMesh(board,new THREE.MeshBasicMaterial({map:paint}),signs.length);
   arrows.name='Turn markers';arrows.castShadow=true;
   signs.forEach((p,i)=>arrows.instanceMatrix.array.set(p,i*16));scene.add(arrows);
   const pm=new THREE.InstancedMesh(pg,wood,posts.length);posts.forEach((p,i)=>pm.instanceMatrix.array.set(p,i*16));pm.castShadow=pm.receiveShadow=true;pm.frustumCulled=false;scene.add(pm);
   const gate=(s,txt)=>{const o=new THREE.Group(),gx=T.cx(s),gy=T.g(gx,s),snowM=new THREE.MeshStandardMaterial({color:'#e8eef6',roughness:.9});
     const log=(x0,y0,z0,x1,y1,z1,r0,r1,m=wood)=>{const a=new V3(x0,y0,z0),d=new V3(x1,y1,z1).sub(a),l=d.length(),g=new THREE.CylinderGeometry(r1,r0,l,14,6),p=g.attributes.position;for(let i=0;i<p.count;i++){const k=1+.05*Math.sin(p.getY(i)*3.1+x0)+.03*Math.sin(p.getY(i)*9+p.getX(i)*20);p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)}g.computeVertexNormals();const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*.6,u.getY(i)*l*.5);const e=new THREE.Mesh(g,m);e.position.copy(a).addScaledVector(d,.5);e.quaternion.setFromUnitVectors(new V3(0,1,0),d.normalize());o.add(e);return e};
     for(const d of[-2.5,2.5]){const y=T.g(gx+d,s)-gy,q=Math.sign(d);log(d,y-.4,0,d,3.5,0,.13,.115);const yb=T.g(gx+d+q*.75,s)-gy;log(d+q*.8,yb-.3,.0,d,2.35,0,.075,.065);if(snow){const c=new THREE.Mesh(new THREE.SphereGeometry(.135,14,8,0,6.284,0,1.571),snowM);c.scale.y=.8;c.position.set(d,3.49,0);o.add(c)}}
     log(-2.95,3.18,.13,2.95,3.22,.13,.10,.092);if(snow){const c=new THREE.Mesh(new THREE.CylinderGeometry(.095,.10,5.7,12,14,false,-1.571,3.142),snowM),p=c.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)*(1+.35*Math.sin(p.getY(i)*2.7)*Math.sin(p.getY(i)*5.1+1)));c.geometry.computeVertexNormals();c.quaternion.setFromEuler(new THREE.Euler(0,-1.571,0)).premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,1.571)));c.position.set(0,3.25,.13);o.add(c)}
     // printed cloth, tied to the beam and the posts
     const c=document.createElement('canvas');c.width=2048;c.height=400;const q=c.getContext('2d'),fin=txt[0]==='F';q.fillStyle='#e9e6dc';q.fillRect(0,0,2048,400);
     q.fillStyle='#b3261c';q.beginPath();q.moveTo(0,0);q.lineTo(470,0);q.lineTo(350,400);q.lineTo(0,400);q.moveTo(2048,0);q.lineTo(1698,0);q.lineTo(1578,400);q.lineTo(2048,400);q.fill();q.fillStyle='#1b1d1a';for(const x of[500,1728]){q.beginPath();q.moveTo(x,0);q.lineTo(x+34,0);q.lineTo(x-86,400);q.lineTo(x-120,400);q.fill()}
     if(fin)for(let i=0;i<46;i++)for(let j=0;j<2;j++)if((i+j)%2){q.fillStyle='#1b1d1a';q.fillRect(i*45,348+j*26,45,26)}
     const F='"Barlow Condensed","Arial Narrow",Impact,sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillStyle='#1b1d1a';q.font='italic 800 270px '+F;q.fillText(txt,1040,fin?186:214);q.fillStyle='#e9e6dc';q.font='italic 800 118px '+F;q.fillText('SCREE',205,170);q.fillText('SCREE',1830,170);q.font='600 46px '+F;q.fillText(TRAIL.name?TRAIL.name.toUpperCase():'DOWNHILL',195,262);q.fillText('DOWNHILL',1820,262);
     q.strokeStyle='rgba(20,20,18,.28)';q.lineWidth=5;q.strokeRect(12,12,2024,376);q.fillStyle='#8a8d8c';for(let i=0;i<9;i++)for(const y of[26,374]){q.beginPath();q.arc(26+i*249.5,y,9,0,7);q.fill()}
     for(let i=0;i<9000;i++){q.fillStyle=`rgba(${i%2?'255,255,255':'40,30,18'},${Math.random()*.045})`;q.fillRect(Math.random()*2048,Math.random()*400,2+Math.random()*26,1+Math.random()*3)}const gr=q.createLinearGradient(0,250,0,400);gr.addColorStop(0,'rgba(70,50,30,0)');gr.addColorStop(1,'rgba(70,50,30,.20)');q.fillStyle=gr;q.fillRect(0,0,2048,400);
     const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const cloth=back=>{const g=new THREE.PlaneGeometry(4.55,.89,60,10),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),u=x/2.275,v=.5-y/.89,tie=Math.abs(Math.sin((x+2.275)/4.55*8*Math.PI));p.setY(i,y-(1-u*u)*.05-tie*.018*(1-v));p.setZ(i,Math.sin(x*2.1+1)*.035*v+Math.sin(x*5.3+y*3)*.014+tie*.012-(1-u*u)*.05*v+(back?-.004:0))}if(back){const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,1-u.getX(i));g.index.array.reverse()}g.computeVertexNormals();return g},cm=new THREE.MeshStandardMaterial({map:t,roughness:.75});cm.userData.own=1;
     for(const back of[0,1]){const k=new THREE.Mesh(cloth(back),cm);k.position.set(0,2.62,.02);o.add(k)}
     const cord=new THREE.MeshStandardMaterial({color:'#20211f',roughness:.8});for(let i=0;i<9;i++){const x=-2.22+i*.555,l=new THREE.Mesh(new THREE.TorusGeometry(.115,.006,5,14),cord);l.rotation.y=1.571;l.scale.y=1.15;l.position.set(x,3.14,.10);o.add(l)}
     o.traverse(m=>{m.castShadow=m.receiveShadow=true});o.position.set(gx,gy,-s);o.rotation.y=-T.ang(s);scene.add(o);return o};W.gate=gate;
   if(TRAIL.pack)buildLandmarks(scene,nl);
   gate(3,'START');gate(T.len,'FINISH')}

  let last=-99,was=-1;W.dens=1;
  // choose what to draw around the camera: detailed trees near, lighter ones further, photos far away
  W.place=(s,force)=>{const key=(s/4|0)*2+(W.back?1:0);if(key===last&&!force)return;last=key;if(W.was!==W.lite){W.was=W.lite;for(const[m,c]of W.extra)m.castShadow=c&&!W.lite}const at=(s-c0)/CELL|0,px=T.cx(s+4),ps=s+3,lv=W.lv??2,gk=at*6+lv*2+(W.back?1:0),fresh=force||gk!==was;was=gk;for(const l of tb)for(const b of l)b.n=0;if(fresh)for(const[,l]of groups)for(const{b}of l)b.n=0;let q=0;
    for(let i=Math.max(0,at-(W.back?31:16));i<nc;i++){const c=W.cells[i],d=(i-at)*CELL;if(d>(W.back?90:250))break;
      for(let k=0;k<3&&!dry;k++){for(const t of c.tree[k]){const r=Math.hypot(t.x-px,t.s-ps),L=t.far&&W.lite?2:r<[8,12,17][lv]?0:r<[28,42,56][lv]?1:2,B=tb[k*2+(t.q>>1)];if(L<2&&B[L].n<B[L].max)put(B[L],t.m);else if(q<IM&&(W.back||d>-9||r<130)){iP.setXYZW(q,t.x,t.y,-t.s,t.z);iT.setXYZ(q,t.q,k,t.v);q++}}}
      if(fresh)for(const[n,l,from=-16,src=n]of groups){const r=RNG[n]*[.6,.85,1][lv];if(W.back?(d<-r||d>-from):(d>r||d<from)||W.lite&&(n==='L'||n==='H'||n==='Q'))continue;for(let k=0;k<l.length;k++){const a=c.g[src+k];if(a)put(l[k].b,a)}}}
    for(const l of tb)l.forEach(done);if(fresh)for(const[,l]of groups)for(const{b}of l)done(b);if(ig){ig.instanceCount=q;iP.needsUpdate=iT.needsUpdate=true}};
  return W}
