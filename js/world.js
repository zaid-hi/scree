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
const img=n=>new Promise((y,x)=>{const i=new Image();i.onload=()=>y(i);i.onerror=()=>x(new Error('image '+n));i.src='data:image/'+(n.endsWith('jpg')?'jpeg':'webp')+';base64,'+ASSETS[n];ASSETS[n]=null});
const GLB={},glb=n=>GLB[n]||(GLB[n]=new Promise((y,x)=>new THREE.GLTFLoader().parse(bytes(n).buffer,'',y,x))); // read once: every rider shares the same shapes
let ANI=8;const TEXS={},tex=(n,srgb,rep=true)=>TEXS[n]||(TEXS[n]=tex1(n,srgb,rep)),tex1=async(n,srgb,rep)=>{const t=new THREE.Texture(await img(n));if(srgb)t.colorSpace=THREE.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.flipY=false;t.anisotropy=ANI;t.needsUpdate=true;return t};
const uTime={value:0};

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
  const sky=await tex('sky.jpg',true);sky.wrapT=THREE.ClampToEdgeWrapping;sky.generateMipmaps=false;sky.minFilter=THREE.LinearFilter;
  const dome=W.dome=new THREE.Mesh(new THREE.SphereGeometry(500,40,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{t:{value:sky},k:{value:turn}},
    vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:THREE.ShaderChunk.fog_pars_fragment+`uniform sampler2D t;uniform float k;varying vec3 d;void main(){vec3 r=normalize(d);vec2 u=vec2(atan(r.z,r.x)/6.28318+.5-k,.5-asin(r.y)/3.14159);
      vec3 c=textureLod(t,u,0.).rgb;c=c*1.1+pow(c,vec3(4.))*3.2;gl_FragColor=vec4(mix(hazeColor(r),c,smoothstep(${TRAIL.sky[0].toFixed(3)},${TRAIL.sky[1].toFixed(3)},r.y)*${TRAIL.sky[2].toFixed(3)}),1.);}`}));dome.frustumCulled=false;dome.renderOrder=-10;scene.add(dome);

  // ---- ground: four scanned surfaces blended by height
  say('Laying the trail');
  const layer=async(c,size,srgb)=>{const cv=document.createElement('canvas');cv.width=cv.height=size;const g=cv.getContext('2d',{willReadFrequently:true}),d=new Uint8Array(size*size*16);
    for(let i=0;i<4;i++){g.drawImage(await img(`g${i}_${c}.webp`),0,0,size,size);d.set(g.getImageData(0,0,size,size).data,i*size*size*4)}
    const t=new THREE.DataArrayTexture(d,size,size,4);t.format=THREE.RGBAFormat;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=ANI;t.needsUpdate=true;return t};
  const gd=await layer('d',W.lite?1024:2048,true),gn=await layer('n',1024,false),gh=await layer('h',1024,false);
  const gm=new THREE.MeshStandardMaterial({roughness:1,metalness:0});
  gm.onBeforeCompile=s=>{s.uniforms.gd={value:gd};s.uniforms.gn={value:gn};s.uniforms.gh={value:gh};
    s.vertexShader='attribute vec4 mixw;varying vec4 vMix;varying vec3 vWp;varying vec3 vWn;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMix=mixw;vWp=position;vWn=normal;');
    s.fragmentShader='precision highp sampler2DArray;uniform sampler2DArray gd,gn,gh;varying vec4 vMix;varying vec3 vWp;varying vec3 vWn;\n'+s.fragmentShader
     .replace('#include <map_fragment>',`
      vec2 q=vWp.xz;vec2 u0=q/2.1,u1=mat2(.8,.6,-.6,.8)*q/1.5,u2=mat2(.6,-.8,.8,.6)*q/2.7;
      vec2 ur=abs(vWn.x)>abs(vWn.z)?vWp.zy/${TRAIL.cliff.toFixed(1)}:vWp.xy/${TRAIL.cliff.toFixed(1)};
      vec3 h0=texture(gh,vec3(u0,0)).rgb,h1=texture(gh,vec3(u1,1)).rgb,h2=texture(gh,vec3(u2,2)).rgb,h3=texture(gh,vec3(ur,3)).rgb;
      vec4 w=vec4(vMix.x,max(0.,1.-vMix.x-vMix.y-vMix.z),vMix.y,vMix.z);vec4 hh=vec4(h0.r,h1.r*.9,h2.r,h3.r)+w*2.6;hh*=step(.02,w);float mxh=max(max(hh.x,hh.y),max(hh.z,hh.w))-.28;hh=max(hh-mxh,0.);w=hh/(hh.x+hh.y+hh.z+hh.w);
      vec3 big=texture(gd,vec3(q/17.,2)).rgb;float mac=clamp(dot(big,vec3(.5))*2.6,.55,1.35);
      vec3 c0=texture(gd,vec3(u0,0)).rgb*vec3(${TRAIL.tint[0]}),c1=texture(gd,vec3(u1,1)).rgb*vec3(${TRAIL.tint[1]}),c2=texture(gd,vec3(u2,2)).rgb*vec3(${TRAIL.tint[2]}),c3=texture(gd,vec3(ur,3)).rgb*vec3(${TRAIL.tint[3]});
      vec3 rough=vec3(0);float rg=h0.g*w.x+h1.g*w.y+h2.g*w.z+h3.g*w.w,ao=h0.b*w.x+h1.b*w.y+h2.b*w.z+h3.b*w.w;
      diffuseColor.rgb=(c0*w.x+c1*w.y+c2*w.z+c3*w.w)*mix(1.,mac,.55)*mix(vec3(1.),vec3(${TRAIL.snow?'.74,.84,.95':'.52'}),vMix.w)*mix(.62,1.,ao);`)
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(clamp(rg,.55,1.),.42,vMix.w*.75);')
     .replace('#include <normal_fragment_maps>',`
      vec3 nn=(texture(gn,vec3(u0,0)).xyz*2.-1.)*w.x;vec3 n1=texture(gn,vec3(u1,1)).xyz*2.-1.;n1.xy=n1.xy*mat2(.8,.6,-.6,.8);vec3 n2=texture(gn,vec3(u2,2)).xyz*2.-1.;n2.xy=n2.xy*mat2(.6,-.8,.8,.6);vec3 n3=texture(gn,vec3(ur,3)).xyz*2.-1.;
      nn+=n1*w.y+n2*w.z+n3*w.w;vec3 Ng=normalize(vWn);normal=normalize((viewMatrix*vec4(normalize(Ng+vec3(nn.x,0.,-nn.y)*1.25),0.)).xyz);`)};
  const {O,C,H,cxA,N,S0,ds}=T,per=80,dry=TRAIL.desert,snow=TRAIL.snow;
  for(let a=0;a<N-1;a+=per){const n=Math.min(per,N-1-a)+1,pos=new Float32Array(n*C*3),nor=new Float32Array(n*C*3),mw=new Float32Array(n*C*4),ix=[];
    for(let r=0;r<n;r++)for(let j=0;j<C;j++){const i=a+r,k=r*C+j,x=cxA[i]+O[j],s=S0+i*ds,e=Math.abs(O[j]*Math.cos(T.anA[i]));pos[k*3]=x;pos[k*3+1]=H[i*C+j];pos[k*3+2]=-s;const q=T.normal(x,s,e<4?.16:.8);nor.set(q,k*3);
      const nz=fbm(x*.33,s*.33),dirt=(1-smooth((e-1.15+nz*.7)/1.5)),slope=1-q[1],moss=clamp(smooth((fbm(x*.13+9,s*.13)+.12)*2.6)*smooth((e-1.7)/2.2),0,1)*(1-dirt),rock=smooth((slope-.2)/.14)*smooth((e-2)/2);
      const wet=dry?0:smooth((noise(x*.21+3,s*.12)-.28)*3.2)*dirt*.75+Math.exp(-((e-.36)**2)/.035)*.24*dirt+smooth((T.kap(s)*Math.sign(O[j])*36)-.4)*dirt*.2;
      mw.set([dirt*(1-rock),moss*(1-rock),rock,clamp(wet,0,1)],k*4)}
    for(let r=0;r<n-1;r++)for(let j=0;j<C-1;j++){const k=r*C+j;ix.push(k,k+1,k+C,k+1,k+C+1,k+C)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setAttribute('mixw',new THREE.BufferAttribute(mw,4));g.setIndex(ix);
    const m=new THREE.Mesh(g,gm);m.receiveShadow=true;scene.add(m)}

  // ---- plants and trees
  say('Growing the forest');
  const leafy=(m,sway,k=1)=>{m.onBeforeCompile=s=>{s.uniforms.uT=uTime;
      s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        #ifdef USE_INSTANCING
        {float ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5;float am=${sway.toFixed(4)}*max(0.,position.y);transformed.x+=am*sin(uT*1.3+ph+position.y*.4);transformed.z+=am*.7*sin(uT*1.7+ph*1.3+position.x);}
        #endif`);
      // thin leaves let sunlight through, so they are lit from both sides
      s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        {vec3 Ls=normalize((viewMatrix*vec4(${SUN.toArray().map(v=>v.toFixed(4)).join(',')},0.)).xyz);float nl=dot(normal,Ls);if(nl<0.)normal=normalize(normal-Ls*nl*1.55);}`)
        .replace('#include <map_fragment>',`#include <map_fragment>\ndiffuseColor.rgb*=${k.toFixed(2)};`)};return m};
  const mat=async(n,o={})=>new THREE.MeshStandardMaterial({map:await tex(n+'_d.webp',true),normalMap:await tex(n+'_n.webp',false),roughness:.92,metalness:0,...o});
  // snow lies on whatever faces up
  const frost=(m,lo,hi)=>{if(!snow)return m;const f=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{f.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        {float up=(vec4(normal,0.)*viewMatrix).y;float sc=smoothstep(${lo.toFixed(2)},${hi.toFixed(2)},up);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.79,.88),sc);roughnessFactor=mix(roughnessFactor,.85,sc);}`)};const id=THREE.MathUtils.generateUUID();m.customProgramCacheKey=()=>id;return m};
  const cut={alphaTest:.42,side:THREE.DoubleSide,alphaToCoverage:true};
  const geos=(root,name)=>{const l=[];root.updateMatrixWorld(true);root.traverse(o=>{if(o.isMesh&&(o.name===name||o.parent&&o.parent.name===name)){const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);l.push({g,m:o.material.name})}});if(!l.length)throw new Error('missing '+name);return l};
  const tg=dry?null:(await glb('trees.glb')).scene,tm=dry?{}:{bark:await mat('bark',{color:'#b8aa9c'}),a:await mat('trunk_a'),b:await mat('trunk_b'),c:await mat('trunk_c'),twig:frost(leafy(await mat('twig',{...cut,roughness:.8}),.0022,1.25),.05,.62)};
  const tmat=n=>n.includes('twig')?tm.twig:n.includes('trunk_a')?tm.a:n.includes('trunk_b')?tm.b:n.includes('trunk_c')?tm.c:tm.bark;
  // a batch draws many copies of one model; the list is refilled as you ride
  const batch=(parts,max,cast,recv=true)=>{const ms=parts.map(p=>{const m=new THREE.InstancedMesh(p.g,p.mat,max);m.castShadow=cast;m.receiveShadow=recv;m.frustumCulled=false;m.count=0;scene.add(m);return m});return{ms,max,n:0}};
  const put=(b,arr)=>{const n=Math.min(arr.length/16,b.max-b.n);if(n<=0)return;for(const m of b.ms)m.instanceMatrix.array.set(n*16<arr.length?arr.slice(0,n*16):arr,b.n*16);b.n+=n};
  const done=b=>{for(const m of b.ms){m.count=b.n;m.instanceMatrix.needsUpdate=true}};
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
    s.fragmentShader='uniform sampler2D inn;varying float vV;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=(.85+.4*vV)*1.2;').replace('#include <normal_fragment_maps>',`normal=normalize((texture2D(inn,vMapUv).xyz*2.-1.)*vec3(1.,1.,1.)+vec3(0.,0.,.25));{vec3 Ls=normalize((viewMatrix*vec4(${SUN.toArray().map(v=>v.toFixed(4)).join(',')},0.)).xyz);float nl=dot(normal,Ls);if(nl<0.)normal=normalize(normal-Ls*nl*1.35);}`)};
  frost(im,.0,.5);const pg=new THREE.PlaneGeometry(7.3125,19.5);pg.translate(0,9.45,0);ig=new THREE.InstancedBufferGeometry();ig.index=pg.index;for(const k in pg.attributes)ig.setAttribute(k,pg.attributes[k]);
  iP=new THREE.InstancedBufferAttribute(new Float32Array(IM*4),4),iT=new THREE.InstancedBufferAttribute(new Float32Array(IM*3),3);ig.setAttribute('iP',iP);ig.setAttribute('iT',iT);const imp=new THREE.Mesh(ig,im);imp.frustumCulled=false;scene.add(imp)}

  say('Rocks, ferns and roots');
  const pr=(await glb(dry?'d_props.glb':'props.glb')).scene,P={};
  if(dry){for(const n of['quiver_a_trunk','quiver_b','boulder_a','boulder_b','boulder_c','cliff_a','cliff_b','rock'])P[n]=await mat(n);P.quiver_a_leaf=await mat('quiver_a_leaf',{side:THREE.DoubleSide});P.bush=leafy(await mat('bush',{side:THREE.DoubleSide}),.03,3.4);for(const n of['boulder_a','boulder_c','rock'])P[n].color.set('#ffd0b0');for(const n of['cliff_a','cliff_b'])P[n].color.set('#ffb48a')}else{
  for(const n of['rock_moss_set_01','rock_moss_set_02','boulder_01','dead_tree_trunk','dead_tree_trunk_02','tree_stump_01','dry_branches_medium_01'])P[n]=await mat(n);
  for(const n of['fern_02','nettle_plant','shrub_03','weed_plant_02','grass_medium_01'])P[n]=leafy(await mat(n,{...cut,roughness:.75}),n==='grass_medium_01'?.09:.05,n==='grass_medium_01'?.95:.9);
  P.rock_moss_set_01.color.set('#c9c4b8');P.rock_moss_set_02.color.set('#bdb8ab');for(const n in P)frost(P[n],/rock|boulder/.test(n)?.25:.35,.7)}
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
  const big=like('rock_moss_set_01',60,true),bo=like('boulder_01',30,true),fern=like('fern_02',620,false),grass=like('grass_medium_01',1500,false),net=like('nettle_plant_tall',140,false),shr=like('shrub_03',160,false),weed=like('weed_plant_02',260,false),br=like('dry_branches',160,true),logs=[...like('dead_tree_trunk',26,true)],st=like('tree_stump_01',20,true);
  for(let i=0;i<nc;i++){const c=W.cells[i],a=c0+i*CELL,sc=(n,lo,hi,p,fn)=>{for(let q=0;q<n;q++){const s=a+R()*CELL,sd=R()<.5?-1:1,e=lo+Math.pow(R(),p)*(hi-lo),x=T.cx(s)+sd*e/Math.cos(T.ang(s));fn(x,s,e)}};
    const U=snow?0:1,berm=s=>Math.abs(T.kap(s))>.012?1.0:0;
    sc(105*U,1.9,30,1.6,(x,s,e)=>{if(e<2.2+berm(s)||fbm(x*.16+2,s*.16)<-.2)return;const k=rnd(fern,R());G_(c,'f'+k,tilted(x,s,R()*6.28,.75+R()*.8,.02))});
    sc(430*U,1.35,20,1.9,(x,s,e)=>{if(fbm(x*.2+30,s*.2)<(e<2.6?.02:-.14))return;const k=rnd(grass,R());G_(c,'g'+k,tilted(x,s,R()*6.28,.7+R()*.8,.01))});
    sc(10*U,1.8,14,1.4,(x,s)=>G_(c,'n'+rnd(net,R()),tilted(x,s,R()*6.28,2.2+R()*1.6)));sc(U?16:5,1.6,16,1.4,(x,s)=>G_(c,'s'+rnd(shr,R()),tilted(x,s,R()*6.28,1+R()*.9)));
    sc(26*U,1.4,12,1.6,(x,s)=>G_(c,'w'+rnd(weed,R()),tilted(x,s,R()*6.28,.8+R()*.8)));sc(13,.9,16,1.3,(x,s,e)=>G_(c,'b'+rnd(br,R()),tilted(x,s,R()*6.28,e<2?.35:.7+R()*.7,-.01)));
    sc(1.6+R(),5.4,34,1.2,(x,s,e)=>{const z=.35+R()*.6;G_(c,'B'+rnd(big,R()),mtx(x,T.g(x,s)-.3*z,s,R()*6.28,z));T.addSolid({x,s,r:.95*z,y:T.g(x,s)-.3,h:1.2*z,why:'Hit a rock'})});
    if(R()<.3)sc(1,5.2,13,1,(x,s)=>{const z=.5+R()*.6;G_(c,'o0',mtx(x,T.g(x,s)-.2*z,s,R()*6.28,z));T.addSolid({x,s,r:.65*z,y:T.g(x,s)-.3,h:z,why:'Hit a rock'})});
    if(R()<.75)sc(1,4.6,20,1.2,(x,s)=>G_(c,'l'+rnd(logs,R()),tilted(x,s,R()*6.28,1+R()*.9,.03)));if(R()<.4)sc(1,4.8,16,1,(x,s,e)=>{const z=.7+R()*.4;G_(c,'t0',tilted(x,s,R()*6.28,z,.08));T.addSolid({x,s,r:.35*z,y:T.g(x,s)-.1,h:.5,why:'Hit a stump'})})}
  groups=[['r',rocks],['B',big],['o',bo],['f',fern],['g',grass],['n',net],['s',shr],['w',weed],['b',br],['l',logs],['t',st]];RNG={r:70,B:95,o:95,f:52,g:34,n:36,s:40,w:26,b:40,l:80,t:80}}
  // canyon dressing: boulders, bushes, quiver trees, cliff pieces and far mesas
  function dress(){const bo=['boulder_a','boulder_b','boulder_c'].map(n=>({n,b:mk(n,90,true)})),bush=like('bush',420,true),qv=['quiver_a','quiver_b'].map(n=>({n,b:mk(n,70,true)})),cl=['cliff_a','cliff_b'].map(n=>({n,b:mk(n,40,true)})),flat=(x,s)=>T.normal(x,s,.9)[1],gap=s=>TRAIL.gaps.some(j=>s>j[0]-4&&s<j[0]+42);
    for(let i=0;i<nc;i++){const c=W.cells[i],a=c0+i*CELL,sc=(n,lo,hi,p,fn)=>{for(let q=0;q<n;q++){if(q>n-1&&R()>n-q)break;const s=a+R()*CELL,sd=R()<.5?-1:1,e=lo+Math.pow(R(),p)*(hi-lo),x=T.cx(s)+sd*e/Math.cos(T.ang(s));if(!gap(s))fn(x,s,e)}};
      sc(2.4,5,55,1.3,(x,s,e)=>{if(flat(x,s)<.72)return;const k=rnd(bo,R()),z=(.45+R()*.9)*(k===2?1.6:1)*(e>16?1.7:1);G_(c,'o'+k,mtx(x,T.g(x,s)-.22*z,s,R()*6.28,z,z,(R()-.5)*.3,(R()-.5)*.3));if(e<20)T.addSolid({x,s,r:[.85,1.05,.5][k]*z,y:T.g(x,s)-.3,h:[.8,1.7,.5][k]*z,why:'Hit a boulder'})});
      sc(26,2.3,50,1.5,(x,s)=>{if(flat(x,s)<.75||fbm(x*.1+3,s*.1)<-.15)return;G_(c,'u'+rnd(bush,R()),tilted(x,s,R()*6.28,.6+R()*.9,.03))});
      sc(1.7,4.6,48,1.2,(x,s,e)=>{if(flat(x,s)<.8)return;const k=R()<.5?0:1,z=k?1.7+R()*1.4:1.3+R()*.9;G_(c,'q'+k,mtx(x,T.g(x,s)-.08,s,R()*6.28,z,z,(R()-.5)*.1,(R()-.5)*.1));if(e<20)T.addSolid({x,s,r:.13*z,y:T.g(x,s),h:1.5*z,why:'Hit a tree'})});
      sc(.55,17,58,1,(x,s)=>{const k=R()<.6?0:1,z=.8+R()*.7;G_(c,'c'+k,mtx(x,T.g(x,s)-1.6*z,s,R()*6.28,z))});
      sc(16,1.9,26,1.6,(x,s)=>{if(flat(x,s)<.7)return;G_(c,'r'+rnd(rocks,R()),tilted(x,s,R()*6.28,.1+R()*R()*.6,.03))})}
    for(let k=0;k<15;k++){const a=k/15*6.283+R()*.3,rr=230+R()*190,cx=T.cx(T.len*.5)+Math.cos(a)*rr*1.3,cz=-T.len*(.1+.9*k/15)+Math.sin(a)*rr*.4,sx=(k%2?1:-1)*(130+R()*200),X=T.cx(-cz)+sx,h=60+R()*75,r0=26+R()*46,A=44,V=[],Nn=[],Mw=[],I=[],pr_=[[1.75,0],[1.5,.18],[1.16,.4],[1.1,.44],[1.02,.72],[.93,.76],[.9,.98],[.8,1],[0,1.01]],by=T.base(-cz)-34;
      pr_.forEach(([r,y],j)=>{for(let i=0;i<=A;i++){const t=(i%A)/A*6.283,n=1+fbm(Math.cos(t)*2.2+k*7,Math.sin(t)*2.2)*.42+fbm(Math.cos(t)*9+k,Math.sin(t)*9)*.1;V.push(X+Math.cos(t)*r*r0*n,by+y*(h+34)+(j>1&&j<8?fbm(Math.cos(t)*3,k+j)*3:0),cz+Math.sin(t)*r*r0*n);Mw.push(0,0,1,0)}});
      for(let j=0;j<pr_.length-1;j++)for(let i=0;i<A;i++){const u=j*(A+1)+i,w=u+A+1;I.push(u,w,u+1,u+1,w,w+1)}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.setAttribute('mixw',new THREE.Float32BufferAttribute(Mw,4));g.setIndex(I);g.computeVertexNormals();scene.add(new THREE.Mesh(g,gm))}
    return{groups:[['r',rocks],['o',bo],['u',bush],['q',qv],['c',cl]],RNG:{r:60,o:190,u:85,q:230,c:245}}}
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
  W.place=(s,force)=>{const key=s/4|0;if(key===last&&!force)return;last=key;const at=(s-c0)/CELL|0,px=T.cx(s+4),ps=s+3;for(const l of tb)for(const b of l)b.n=0;for(const[,l]of groups)for(const{b}of l)b.n=0;let q=0;
    for(let i=Math.max(0,at-5);i<nc;i++){const c=W.cells[i],d=(i-at)*CELL;if(d>250)break;
      for(let k=0;k<3&&!dry;k++){for(const t of c.tree[k]){const r=Math.hypot(t.x-px,t.s-ps),L=r<(W.lite?6:13)?0:r<(W.lite?26:40)?1:2;if(L<2&&tb[k][L].n<tb[k][L].max)put(tb[k][L],t.m);else if(q<IM&&(d>-9||r<50)){iP.setXYZW(q,t.x,t.y,-t.s,t.z);iT.setXYZ(q,t.q,k,t.v);q++}}}
      for(const[n,l]of groups){const r=RNG[n]*(W.lite?.6:1);if(d>r||d<-16)continue;for(let k=0;k<l.length;k++){const a=c.g[n+k];if(a)put(l[k].b,a)}}}
    for(const l of tb)l.forEach(done);for(const[,l]of groups)for(const{b}of l)done(b);if(ig){ig.instanceCount=q;iP.needsUpdate=iT.needsUpdate=true}};
  return W}
