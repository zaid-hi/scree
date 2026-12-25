// Work out clean shading for a shape: smooth where neighbouring faces nearly line up, sharp where they turn more than `a` radians.
function crease(g,a){if(g.index)g=g.toNonIndexed();const p=g.attributes.position,n=p.count,N=new Float32Array(n*3),W=new Float32Array(n),at=new Map(),K=new Array(n),A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3(),u=new THREE.Vector3(),v=new THREE.Vector3(),q=new THREE.Vector3(),cs=Math.cos(a);g.computeBoundingSphere();const e=g.boundingSphere.radius*4e-4;
  for(let i=0;i<n;i+=3){const P=[A.fromBufferAttribute(p,i),B.fromBufferAttribute(p,i+1),C.fromBufferAttribute(p,i+2)];u.subVectors(B,A);v.subVectors(C,A);q.crossVectors(u,v).normalize();for(let k=0;k<3;k++){const j=i+k,c=P[k];q.toArray(N,j*3);u.subVectors(P[(k+1)%3],c);v.subVectors(P[(k+2)%3],c);W[j]=u.lengthSq()*v.lengthSq()>0?u.cross(v).length()+1e-9:0;const key=Math.round(c.x/e)+','+Math.round(c.y/e)+','+Math.round(c.z/e);K[j]=key;const l=at.get(key);l?l.push(j):at.set(key,[j])}}
  const O=new Float32Array(n*3);for(let j=0;j<n;j++){let x=0,y=0,z=0;const a=N[j*3],b=N[j*3+1],c=N[j*3+2];for(const k of at.get(K[j])){const d=N[k*3],e=N[k*3+1],f=N[k*3+2];if(a*d+b*e+c*f<cs)continue;x+=d*W[k];y+=e*W[k];z+=f*W[k]}const l=Math.hypot(x,y,z)||1;O[j*3]=l>1e-12?x/l:a;O[j*3+1]=y/l;O[j*3+2]=z/l}
  g.setAttribute('normal',new THREE.BufferAttribute(O,3));return g}
// The bike and the person on it. Joints are solved every frame so hands stay on the bars and feet on the pedals.
const qF=(d,u)=>{const z=d.clone().normalize(),x=new V3().crossVectors(u,z).normalize(),y=new V3().crossVectors(z,x);return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z))};
const eul=(x,y,z,o='YXZ')=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,o));
const noBlur=m=>{const p=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{p&&p.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a=0.;')};return m};
const SHAPES={},shape=(k,f)=>SHAPES[k]||(SHAPES[k]=f()); // shared between all riders, so never dispose these
// Kit colours: the texture's alpha says how much of the rider's own colour a spot takes. JERSEY is the colour when riding alone, NUM picks the race number.
const JERSEY='#c8401a',slot=c=>Math.max(0,typeof TINT==='undefined'?0:TINT.indexOf(c)),lum=c=>c.r*.3+c.g*.6+c.b*.1;
// dust and dried mud, by position on the part, so it stays put when the part moves
const DIRT=`float dh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float dn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(dh(i),dh(i+vec3(1,0,0)),f.x),mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x),f.y),mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x),mix(dh(i+vec3(0,1,1)),dh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float dirt(vec3 p){return dn(p*38.)*.55+dn(p*120.)*.3+dn(p*330.)*.15;}`;
const dusty=(m,key,glsl)=>{const p=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{p&&p.call(m,s,r);s.vertexShader='varying vec3 vBp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBp=position;');
  s.fragmentShader='varying vec3 vBp;uniform vec3 dc;\n'+DIRT+'\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat grime=0.;'+glsl).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.96,grime);').replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=1.-grime;\n#endif');s.uniforms.dc=m.userData.dc||{value:new THREE.Color()}};m.customProgramCacheKey=()=>key;return m};
const K=.44,raw=(y,z)=>new V3(0,(z-.025)*K,-y*K);

async function buildBike(){
  const g=(await glb('bike.glb')).scene,S=(c,m,r,o={})=>noBlur(new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:r,envMapIntensity:1.5,...o}));
  const dc={value:new THREE.Color('#f2f1ec')},paint=new THREE.MeshPhysicalMaterial({color:JERSEY,metalness:.35,roughness:.4,clearcoat:.9,clearcoatRoughness:.14,envMapIntensity:1.5});paint.userData.dc=dc;
  // painted frame: a row of slanted blocks down the down tube (a made-up mark), dust thrown up on the lower half
  dusty(paint,'frame',`{vec2 q=vBp.zy-vec2(-.145,.865);float t=dot(q,vec2(.508,-.861)),w=dot(q,vec2(.861,.508)),u=(t+w*.7)/.047,c=floor(u),f=fract(u),wd=.42+.42*dh(vec3(c,3.,7.));
    float on=smoothstep(.015,.02,t)*smoothstep(.415,.41,t)*smoothstep(.0185,.017,abs(w))*smoothstep(0.,.04,f)*smoothstep(wd,wd-.04,f)*step(.008,abs(vBp.x));diffuseColor.rgb=mix(diffuseColor.rgb,dc,on);
    grime=smoothstep(.3,.8,dirt(vBp)+smoothstep(.6,.3,vBp.y)*.4-.1)*smoothstep(.7,.4,vBp.y)*.6;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.2,.14),grime);}`);
  const M={primrary_frame:noBlur(paint),secondary_frame:S('#0e0f10',.4,.35),suspension_metal:S('#cfa85a',.95,.24),seat_and_wires:S('#101112',.05,.7),brake_callipers:S('#8d9194',.9,.35),handlebars:S('#17181a',.6,.45),forks_and_kranks:S('#1c1e20',.55,.4),hubs:S('#a63a16',.8,.35),front_axel:S('#222',.8,.4),brake_discs:S('#a9adb0',.95,.3,{envMapIntensity:1.7})};
  const tyre=dusty(S('#151515',0,.92),'tyre',`{float r=length(vBp.yz);grime=clamp((dirt(vBp)*1.5-.3)*(.35+.65*smoothstep(.3,.345,r)),0.,.85);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.235,.165),grime);}`),swingM=dusty(S('#17181a',.5,.42),'swing',`{grime=smoothstep(.42,.85,dirt(vBp)+.12)*.55;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.2,.14),grime);}`),pedM=S('#2a2c2f',.8,.45),rubber=S('#141414',0,.92),rim=S('#1a1b1d',.55,.38),steel=S('#8f9294',.95,.3),grip=S('#1a1a1a',0,.95);
  const bike=new THREE.Group(),P={};g.updateMatrixWorld(true);
  const part=(n,parent,o)=>{const q=new THREE.Group();q.position.copy(o);parent.add(q);const src=g.getObjectByName(n);let mi=0;src.traverse(m=>{if(!m.isMesh)return;const h=shape(n+mi++,()=>{const h=m.geometry.clone();h.applyMatrix4(m.matrixWorld);const w=new V3();let p=q;while(p&&p!==bike){w.add(p.position);p=p.parent}h.translate(-w.x,-w.y,-w.z);return h});const k=new THREE.Mesh(h,n==='chain'?steel:n[0]==='p'?pedM:n==='swing'&&m.material.name[0]==='p'?swingM:M[m.material.name]||rubber);k.castShadow=k.receiveShadow=true;q.add(k)});P[n]=q;return q};
  const O=new V3(),fa=raw(1.29,.825),ra=raw(-1.62,.825),bb=raw(-.57,.785),piv=raw(-.5,.88),lp=raw(-.54,1.37),hd=raw(.47,2.15);
  part('frame',bike,O);part('swing',bike,piv);part('chain',bike,piv);part('link',bike,lp);part('shockA',bike,O);part('shockB',bike,O);part('crank',bike,bb);
  part('steer',bike,hd);part('lower',P.steer,O.clone());
  const pd=(n,y,z)=>{const p=raw(y,z).sub(bb);part(n,P.crank,p)};pd('pedR',-.32,.605);pd('pedL',-.82,.965);
  part('fwheel',P.lower,fa.clone().sub(hd));part('rwheel',P.swing,ra.clone().sub(piv));
  // knobbly tyres, rims and spokes
  const wheel=q=>{const add=(h,m)=>{const k=new THREE.Mesh(h,m);k.castShadow=k.receiveShadow=true;q.add(k)};
    add(shape('tyre',()=>{const to=new THREE.TorusGeometry(.317,.029,14,72);to.rotateY(Math.PI/2);return to}),tyre);const knobs=shape('knobs',()=>{const N=66,box=new THREE.BoxGeometry(1,1,1),kn=[];
    for(let i=0;i<N;i++)for(const[x,r,w,t,h]of(i%2?[[-.009,.349,.013,.017,.008],[.009,.349,.013,.017,.008],[-.025,.336,.010,.016,.012],[.025,.336,.010,.016,.012]]:[[0,.350,.02,.012,.007],[-.018,.344,.009,.013,.009],[.018,.344,.009,.013,.009]])){const a=i/N*6.2832,b=box.clone();b.applyMatrix4(new THREE.Matrix4().makeRotationZ(-x*24).scale(new V3(w,h*2,t)));b.translate(x,r-.002,0);b.rotateX(a);kn.push(b)}
    const n=kn.length,pos=new Float32Array(n*72),nor=new Float32Array(n*72),ix=[];kn.forEach((b,i)=>{pos.set(b.attributes.position.array,i*72);nor.set(b.attributes.normal.array,i*72);for(const v of b.index.array)ix.push(v+i*24)});const kg=new THREE.BufferGeometry();kg.setAttribute('position',new THREE.BufferAttribute(pos,3));kg.setAttribute('normal',new THREE.BufferAttribute(nor,3));kg.setIndex(ix);return kg});add(knobs,tyre);q.children[q.children.length-1].userData.fine=true;
    add(shape('rim',()=>{const rp=[[-.014,.300],[-.016,.306],[-.015,.292],[-.010,.279],[0,.274],[.010,.279],[.015,.292],[.016,.306],[.014,.300],[0,.292],[-.014,.300]].map(([x,r])=>new THREE.Vector2(r,x)),rg=new THREE.LatheGeometry(rp,64);rg.rotateZ(Math.PI/2);return rg}),rim);rim.side=THREE.DoubleSide;
    const sp=new THREE.InstancedMesh(shape('spoke',()=>new THREE.CylinderGeometry(.0011,.0011,1,4)),steel,32),u=new V3(0,1,0);for(let i=0;i<32;i++){const a=i/32*6.2832,sd=i%2?1:-1,b=a+((i>>1)%2?.5:-.5)*.9,A=new V3(0,Math.cos(a)*.277,Math.sin(a)*.277),B=new V3(sd*.026,Math.cos(b)*.028,Math.sin(b)*.028),d=B.clone().sub(A),l=d.length();sp.setMatrixAt(i,new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(u,d.normalize()),new V3(1,l,1)))}sp.castShadow=true;sp.userData.fine=true;q.add(sp)};
  wheel(P.fwheel);wheel(P.rwheel);
  // race plate in front of the bars, carrying the rider's number
  const plateG=n=>shape('plate'+n,()=>{const w=.098,h=.092,c=.022,pt=[[-w+c,-h],[w-c,-h],[w,-h+c],[w,h-c*1.6],[w-c*1.6,h],[-w+c*1.6,h],[-w,h-c*1.6],[-w,-h+c]],pos=[],uv=[],ix=[],u0=(n%4)*.25,v0=.5+(n>>2)*.25;
    for(const b of[0,1])for(const[x,y]of pt){pos.push(b?-x:x,y,b?-.003:0);b?uv.push(u0+.006,v0+.006):uv.push(u0+(x/w*.5+.5)*.25,v0+(.5-y/h*.5)*.25)}for(const b of[0,8])for(let i=1;i<7;i++)ix.push(b,b+i,b+i+1);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g});
  const plate=new THREE.Mesh(plateG(0),SHAPES.plateM||(SHAPES.plateM=noBlur(new THREE.MeshStandardMaterial({map:await tex('nums.webp',true,false),roughness:.7,envMapIntensity:.6}))));plate.rotation.set(.5376,Math.PI,0,'XYZ');plate.position.set(0,.011,-.114);plate.userData.fine=true;P.steer.add(plate);
  const ax=new V3(0,.859,.512).normalize();
  bike.userData={P,bb,ax,tint(c){paint.color.set(c||JERSEY).multiplyScalar(.85);dc.value.set(lum(paint.color)>.42?'#121314':'#f2f1ec');M.hubs.color.set(c||'#a63a16');plate.geometry=plateG(slot(c))},set(o){const cf=clamp(o.cf,0,.2),cr=clamp(o.cr,0,.2),a=Math.asin(clamp(cr/.49,-.5,.5));
    P.lower.position.copy(ax).multiplyScalar(cf/.859);P.swing.rotation.x=P.chain.rotation.x=-a;P.link.rotation.x=-a*1.1;P.shockA.position.set(0,-a*.055,a*.02);
    P.steer.quaternion.setFromAxisAngle(ax,-o.del);P.fwheel.rotation.x=o.spinF;P.rwheel.rotation.x=o.spinR;P.crank.rotation.x=.625+o.crank;P.pedL.rotation.x=P.pedR.rotation.x=-.625-o.crank}};
  return bike}

// a second body with its own skeleton but the same shape
const twin=src=>{const dst=src.clone(true),A=[],Z=[],at=new Map();src.traverse(o=>A.push(o));dst.traverse(o=>Z.push(o));A.forEach((o,i)=>at.set(o,Z[i]));A.forEach((o,i)=>{if(o.isSkinnedMesh)Z[i].bind(new THREE.Skeleton(o.skeleton.bones.map(b=>at.get(b)),o.skeleton.boneInverses),o.bindMatrix.clone())});return dst};
// Every triangle becomes four and the new points bulge out along the curve the shading already promises, so sleeves and shoulders lose their corners
const finer=(g,ix=g.index.array)=>{const A=g.attributes,n0=A.position.count,D={},key=i=>Math.round(D.position[i*3]*2e4)+','+Math.round(D.position[i*3+1]*2e4)+','+Math.round(D.position[i*3+2]*2e4),at=new Map(),W=[],E=new Map(),out=[];
  for(const k in A){const a=A[k],d=D[k]=[];for(let i=0;i<n0;i++)for(let c=0;c<a.itemSize;c++)d.push(a.getComponent(i,c))}
  for(let i=0;i<n0;i++){const k=key(i);let w=at.get(k);if(!w)at.set(k,w=[0,0,0]);for(let c=0;c<3;c++)w[c]+=D.normal[i*3+c];W.push(w)}for(const w of at.values()){const l=Math.hypot(...w)||1;for(let c=0;c<3;c++)w[c]/=l}
  let n=n0;const mid=(a,b)=>{const k=a<b?a*1e6+b:b*1e6+a;if(E.has(k))return E.get(k);const P=D.position,p=[0,1,2].map(c=>P[a*3+c]),q=[0,1,2].map(c=>P[b*3+c]),d=q.map((v,c)=>v-p[c]),na=W[a],nb=W[b],da=d[0]*na[0]+d[1]*na[1]+d[2]*na[2],db=-(d[0]*nb[0]+d[1]*nb[1]+d[2]*nb[2]),L=Math.hypot(...d),o=[0,1,2].map(c=>-(da*na[c]+db*nb[c])/8),z=Math.min(1,L*.16/(Math.hypot(...o)||1));for(let c=0;c<3;c++)P.push((p[c]+q[c])/2+o[c]*z);
    for(const k in D){if(k==='position'||k==='skinIndex'||k==='skinWeight')continue;const m=A[k].itemSize,v=[];for(let c=0;c<m;c++)v.push((D[k][a*m+c]+D[k][b*m+c])/2);if(k==='normal'){const l=Math.hypot(...v)||1;v.forEach((x,i)=>v[i]=x/l)}D[k].push(...v)}
    if(D.skinIndex){const m=new Map();for(const i of[a,b])for(let c=0;c<4;c++){const w=D.skinWeight[i*4+c],j=D.skinIndex[i*4+c];if(w>0)m.set(j,(m.get(j)||0)+w)}const l=[...m].sort((x,y)=>y[1]-x[1]).slice(0,4),s=l.reduce((x,y)=>x+y[1],0)||1;for(let c=0;c<4;c++){D.skinIndex.push(l[c]?l[c][0]:0);D.skinWeight.push(l[c]?l[c][1]/s:0)}}
    E.set(k,n);return n++};
  for(let i=0;i<ix.length;i+=3){const a=ix[i],b=ix[i+1],c=ix[i+2],d=mid(a,b),e=mid(b,c),f=mid(c,a);out.push(a,d,f,d,b,e,f,e,c,d,e,f)}
  const r=new THREE.BufferGeometry();for(const k in D)r.setAttribute(k,k==='skinIndex'?new THREE.Uint16BufferAttribute(D[k],4):new THREE.Float32BufferAttribute(D[k],A[k].itemSize));r.setIndex(out);return r};
async function buildRider(){
  const g=twin((await glb('rider.glb')).scene),root=new THREE.Group();root.add(g);g.updateMatrixWorld(true);
  const SNOW=typeof MAPID!=='undefined'&&MAPID==='snow',body=noBlur(new THREE.MeshPhysicalMaterial({map:await tex('rider_d.webp',true),normalMap:await tex('rider_n.webp',false),normalScale:new THREE.Vector2(1.5,1.5),roughness:.82,sheen:1,sheenRoughness:.5,sheenColor:new THREE.Color(.17,.165,.16)})),head=noBlur(new THREE.MeshStandardMaterial({map:await tex('head_d.webp',true),roughness:.7}));
  // kit colour: the texture's alpha marks the cloth that takes the rider's colour. The race number is printed on the back.
  const jc={value:new THREE.Color(JERSEY)},jn={value:new THREE.Vector2()},nums={value:await tex('nums.webp',true,false)},ob=body.onBeforeCompile;body.onBeforeCompile=(s,r)=>{ob(s,r);s.uniforms.jc=jc;s.uniforms.jn=jn;s.uniforms.nums=nums;s.fragmentShader='uniform vec3 jc;uniform vec2 jn;uniform sampler2D nums;\n'+s.fragmentShader.replace('#include <map_fragment>',`vec4 tx=texture2D(map,vMapUv);vec3 kit=tx.rgb*mix(vec3(1.),jc,tx.a);
    {vec2 nu=(vec2(.5835,.3559)-vMapUv)/vec2(.1671,.1502);if(nu.x>0.&&nu.x<1.&&nu.y>0.&&nu.y<1.){vec4 d=texture2D(nums,(nu+jn)*.25);float sh=max(tx.r,max(tx.g,tx.b));kit=mix(kit,vec3(.9)*sh,d.g*tx.a);kit=mix(kit,vec3(.035)*sh,d.r*tx.a);}}
    {float mx=max(tx.r,max(tx.g,tx.b)),dk=(1.-tx.a)*smoothstep(.34,.03,mx);kit=mix(kit,vec3(dot(kit,vec3(.34)))*1.7+vec3(.036,.034,.032),dk);float l=dot(kit,vec3(.3,.6,.1));kit=mix(vec3(l),kit,1.+tx.a*${SNOW?'.5':'.12'})*(1.-tx.a*${SNOW?'.3':'0.'});kit=max(kit,0.);} // black cloth is dark grey so folds show in shade; the colour stays deep on bright snow
    {float f=max(fwidth(vMapUv.x),fwidth(vMapUv.y))*2048.,w=sin(vMapUv.x*4021.)*sin(vMapUv.y*4021.);kit*=1.-.16*(w*w)*clamp(1.4-f*.9,0.,1.)*step(.02,tx.a+tx.r);}
    diffuseColor.rgb*=kit;`)};body.customProgramCacheKey=()=>'kit3'+SNOW;
  // race trousers taper to the ankle, and the knee pads push the cloth out
  const fit=g=>{if(g.userData.fit)return;g.userData.fit=1;const p=g.attributes.position,u=g.attributes.uv,nr=g.attributes.normal;for(let i=0;i<p.count;i++){const a=u.getX(i),y=p.getY(i);if((a>.28&&a<.72)||u.getY(i)>.435||y>.9)continue;
    const s=p.getX(i)<0?-1:1,up=y>.497,cx=s*(up?lerp(.109,.088,(y-.497)/.4):lerp(.117,.109,y/.497)),cz=up?.016*(1-(y-.497)/.4):lerp(-.015,.016,y/.497),m=1-.36*smooth((.62-y)/.5),d=Math.abs(y-.495)/.085;
    p.setXYZ(i,cx+(p.getX(i)-cx)*m,y,cz+(p.getZ(i)-cz)*m+(nr.getZ(i)>.15&&d<1.3?.016*smooth(1.3-d):0))}p.needsUpdate=true};
  const B={},hide=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}),skins=[];let headMesh=[];g.traverse(o=>{if(o.isBone)B[o.name.replace(/^Bip01_?/,'')]=o;if(o.isMesh){const h=o.material.name.includes('head');if(!h){fit(o.geometry);o.geometry=o.geometry.userData.fine||(o.geometry.userData.fine=finer(o.geometry))}o.material=h?head:body;skins.push(o);if(h)headMesh.push(o);o.castShadow=o.receiveShadow=true;o.frustumCulled=false}});
  // helmet view: a second copy with only arms and legs, so your own chest never blocks the bars. The full body still casts the shadow.
  const limbs=[],makeLimbs=()=>{for(const o of skins){if(headMesh.includes(o))continue;const g=o.geometry,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,nm=o.skeleton.bones.map(b=>b.name),ok=i=>{let b=0,u=0;for(let k=0;k<4;k++)if(/UpperArm/.test(nm[si.getComponent(i,k)]))u+=sw.getComponent(i,k);if(u>.42)return true;for(let k=1;k<4;k++)if(sw.getComponent(i,k)>sw.getComponent(i,b))b=k;return /UpperArm|Forearm|Hand|Finger|Calf|Foot|Toe|Thigh/.test(nm[si.getComponent(i,b)])},ix=[];for(let i=0;i<g.index.count;i+=3){const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);if(ok(a)&&ok(b)&&ok(c))ix.push(a,b,c)}
    const g2=finer(g,ix),m=new THREE.SkinnedMesh(g2,body);{const p=g2.attributes.position,n=g2.attributes.normal,si=g2.attributes.skinIndex,sw=g2.attributes.skinWeight;for(let i=0;i<p.count;i++){let w=0;for(let k=0;k<4;k++)if(/UpperArm|Forearm/.test(nm[si.getComponent(i,k)]))w+=sw.getComponent(i,k);if(w>0)p.setXYZ(i,p.getX(i)-n.getX(i)*.016*w,p.getY(i)-n.getY(i)*.016*w,p.getZ(i)-n.getZ(i)*.016*w)}
      // the sleeve ends in a rounded shoulder, so you never look into an open tube
      for(const s of'LR'){const e=[],c=[0,0,0];let k=0;for(let i=0;i<p.count;i++){let u=0,o_=0;for(let j=0;j<4;j++){const w=sw.getComponent(i,j),b=nm[si.getComponent(i,j)];if(b.includes(s+'_UpperArm'))u+=w;else if(/Forearm|Hand|Finger|Thigh|Calf|Foot|Toe/.test(b))o_+=w}if(u<.05||o_>.02||u>.86)continue;e.push(i,u);if(u<.62){c[0]+=p.getX(i);c[1]+=p.getY(i);c[2]+=p.getZ(i);k++}}if(k)for(let q=0;q<e.length;q+=2){const i=e[q],t=Math.sqrt(smooth((.86-e[q+1])/.42));p.setXYZ(i,lerp(p.getX(i),c[0]/k,t),lerp(p.getY(i),c[1]/k,t),lerp(p.getZ(i),c[2]/k,t))}}}m.bind(o.skeleton,o.bindMatrix);m.position.copy(o.position);m.quaternion.copy(o.quaternion);m.scale.copy(o.scale);m.frustumCulled=false;m.receiveShadow=true;m.visible=false;limbs.push([m,o])}for(const[m,o]of limbs)o.parent.add(m)};
  // broader shoulders and glove-sized hands
  for(const s of'LR'){B[s+'_UpperArm'].position.multiplyScalar(1.14);B[s+'_Hand'].scale.setScalar(1.18)}g.updateMatrixWorld(true);
  const rq={},rp={};for(const k in B){rq[k]=B[k].getWorldQuaternion(new THREE.Quaternion());rp[k]=B[k].getWorldPosition(new V3())}
  // helmet with goggles, fixed to the head
  const hg=(await glb('helmet.glb')).scene;hg.updateMatrixWorld(true);const hel=new THREE.Group(),hc={value:new THREE.Color(JERSEY)},shell=noBlur(new THREE.MeshPhysicalMaterial({map:await tex('hel_d.webp',true,false),roughness:.55,metalness:0,clearcoat:.15,clearcoatRoughness:.4,side:THREE.DoubleSide})),lens=noBlur(new THREE.MeshPhysicalMaterial({color:'#c06a22',metalness:1,roughness:.1,envMapIntensity:2.4,side:THREE.DoubleSide}));
  // helmet paint is drawn in side view and wrapped on from both sides; a stripe runs over the crown. hl: how far a point is from the middle
  const os=shell.onBeforeCompile;shell.onBeforeCompile=(s,r)=>{os(s,r);s.uniforms.hc=hc;s.vertexShader='attribute float hl;varying float vHl;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvHl=hl;');
    s.fragmentShader='uniform vec3 hc;varying float vHl;\n'+s.fragmentShader.replace('#include <map_fragment>',`vec4 tx=texture2D(map,vMapUv);vec3 kit=tx.rgb*mix(vec3(1.),hc,tx.a);
    {float a=abs(vHl),on=smoothstep(.5,.48,vMapUv.x)*smoothstep(.355,.335,vMapUv.y);kit=mix(kit,vec3(.9),on*smoothstep(1.5,1.4,a));kit=mix(kit,vec3(.03),on*smoothstep(1.05,.95,a));}
    diffuseColor.rgb*=kit;`)};shell.customProgramCacheKey=()=>'helmet';
  let i=0;hg.traverse(o=>{if(!o.isMesh)return;const h=shape('helmet'+i,()=>{const g=o.geometry.clone().applyMatrix4(o.matrixWorld),p=g.attributes.position,n=p.count,uv=new Float32Array(n*2),hl=new Float32Array(n),c=Math.cos(.644),s=Math.sin(.644);for(let i=0;i<n;i++){const x=p.getX(i),z=p.getZ(i);hl[i]=x*c+z*s-6.01;uv[i*2]=(z*c-x*s+4)/27.5;uv[i*2+1]=(12.5-p.getY(i))/22.5}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('hl',new THREE.BufferAttribute(hl,1));const h=crease(g,.72);h.computeBoundingBox();return h});const m=new THREE.Mesh(h,h.boundingBox.max.x-h.boundingBox.min.x>15?shell:lens);m.castShadow=m.receiveShadow=true;hel.add(m);i++});
  // foam neck roll under the helmet, so the gap between chin bar and jersey has a shape
  const col=new THREE.Mesh(shape('collar',()=>{const t=new THREE.TorusGeometry(1,.3,10,30),p=t.attributes.position;t.rotateX(Math.PI/2);for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=z>0?1:.82;p.setXYZ(i,x*.09,y*.085-.012*(z>0?z*z:0)+.01*Math.abs(x),z*.102*f)}t.computeVertexNormals();return t}),noBlur(new THREE.MeshStandardMaterial({color:'#26272a',roughness:.85})));col.castShadow=col.receiveShadow=true;col.frustumCulled=false;root.add(col);
  B.Head.scale.setScalar(.84);root.userData={hel,tint(c){jc.value.set(c||JERSEY);hc.value.set(c||JERSEY);const n=slot(c);jn.value.set(n%4,n>>2)}};root.add(hel);
  const lim=s=>{const u=rp[s+'_UpperArm'],f=rp[s+'_Forearm'],h=rp[s+'_Hand'],t=rp[s+'_Thigh'],c=rp[s+'_Calf'],o=rp[s+'_Foot'];const mk=(a,b,c)=>{const d1=b.clone().sub(a),d2=c.clone().sub(b),l1=d1.length(),l2=d2.length();d1.normalize();d2.normalize();const n=new V3().crossVectors(d1,d2).normalize();return{l1,l2,q1:qF(d1,n).invert(),q2:qF(d2,n).invert()}};
    const f1=rp[s+'_Finger1'],f4=rp[s+'_Finger4'],mid=f1.clone().add(f4).multiplyScalar(.5).sub(h);return{arm:mk(u,f,h),leg:mk(t,c,o),hq:qF(mid,f4.clone().sub(f1)).invert(),ac:f4.clone().sub(f1).normalize(),grip:mid.length()}};
  const LM={L:lim('L'),R:lim('R')},rootQ=new THREE.Quaternion();root.userData.grip={L:LM.L.grip*.86,R:LM.R.grip*.86};
  // Every joint is worked out from its turn away from the rest pose (D) and its rest offset from the joint above (rv), so nothing has to be read back from the scene.
  const par={},rv={},irq={},D={},at={},nm=o=>o.name.replace(/^Bip01_?/,''),tq=new THREE.Quaternion(),t2=new THREE.Quaternion(),sw=new THREE.Quaternion(),sq_=new THREE.Quaternion(),mv=new V3(),tv=new V3(),t3=new V3();for(const k in B){const p=B[k].parent;par[k]=p.isBone?nm(p):'';irq[k]=p.getWorldQuaternion(new THREE.Quaternion()).invert();rv[k]=rp[k].clone().sub(p.getWorldPosition(new V3()));D[k]=new THREE.Quaternion();at[k]=new V3()}
  const pinv=B.Pelvis.parent.matrixWorld.clone().invert(),unit=B.L_Clavicle.position.length()/rv.L_Clavicle.length();
  // turn a joint to a wanted direction in the world
  const set=(n,q)=>{D[n].copy(q);const b=B[n],p=par[n];tq.copy(irq[n]);if(p)tq.multiply(t2.copy(D[p]).conjugate());b.quaternion.copy(tq).multiply(q).multiply(rq[n])};
  const put=(n,q)=>at[n].copy(rv[n]).applyQuaternion(q||D[par[n]]).add(at[par[n]]);
  const wp=n=>B[n].getWorldPosition(new V3());
  const ik=(A,T_,pole,l)=>{const d=T_.clone().sub(A);let L=d.length();const mx=(l.l1+l.l2)*.998;if(L>mx)L=mx;d.normalize();const c=clamp((l.l1*l.l1+L*L-l.l2*l.l2)/(2*l.l1*L),-1,1),p=pole.clone().addScaledVector(d,-pole.dot(d)).normalize(),mid=A.clone().addScaledVector(d,l.l1*c).addScaledVector(p,l.l1*Math.sqrt(1-c*c)),end=A.clone().addScaledVector(d,L);const a=mid.clone().sub(A).normalize(),b=end.sub(mid).normalize();return[a,b,p.cross(d).normalize()]};
  const limb=(s,kind,T_,pole)=>{const l=LM[s][kind],n=kind==='arm'?['UpperArm','Forearm']:['Thigh','Calf'],[a,b,h]=ik(at[s+'_'+n[0]],T_,pole,l),q2=qF(b,h).multiply(l.q2);set(s+'_'+n[0],qF(a,h).multiply(l.q1));set(s+'_'+n[1],q2);return q2};
  // fingers only change when the hand opens or closes
  const curl={},ax=new V3(),fingers=(s,cu,th)=>{if(curl[s]===cu+th*9)return;curl[s]=cu+th*9;const k=s==='L'?1:-1,go=(n,a)=>{if(B[n])B[n].quaternion.copy(irq[n]).multiply(tq.setFromAxisAngle(LM[s].ac,k*a)).multiply(rq[n])};
    for(let f=1;f<5;f++){const n=s+'_Finger'+f;go(n,.55*cu);go(n+'1',.95*cu);go(n+'2',.7*cu)}const n=s+'_Finger0';go(n,.5*th);go(n+'1',.4*th);go(n+'2',.3*th)};
  // how far a joint has to come closer so an arm or leg never locks out
  const give=(d,l)=>{const a=l*.94,m=l*.988;return d<a?0:d-a-(m-a)*(1-Math.exp((a-d)/(m-a)))};
  const near=(A,t,l,w)=>{if(!(w>0))return;tv.copy(t).sub(A).sub(mv);const d=tv.length(),g=give(d,l.l1+l.l2)*w;if(g>0)mv.addScaledVector(tv,g/d)};
  // o: pelvis position and body turns in world space, plus hand and foot targets. hold: how firmly that hand or foot stays on the bike
  root.userData.pose=o=>{const qs=tq.clone();at.Pelvis.copy(o.pel);set('Pelvis',o.qp);put('Spine');
    set('Spine',qs.copy(o.qp).slerp(o.qc,.25));put('Spine1');set('Spine1',qs.copy(o.qp).slerp(o.qc,.62));put('Spine2');set('Spine2',o.qc);put('Neck');set('Neck',qs.copy(o.qc).slerp(o.qh,.5));put('Head');set('Head',o.qh);
    const T={};mv.set(0,0,0);for(const s of'LR'){const h=o[s],c=s+'_Clavicle';put(c,o.qc);put(s+'_Thigh');at[s+'_UpperArm'].copy(rv[s+'_UpperArm']).applyQuaternion(o.qc).add(at[c]);const w=T[s]=h.hand.clone();h.off=h.gripF?h.off||0:1;if(h.gripF)w.addScaledVector(h.gripF,-LM[s].grip*.86*(1-h.off))}
    if(o.chest)mv.copy(o.chest).sub(tv.copy(at.L_UpperArm).add(at.R_UpperArm).multiplyScalar(.5)); // helmet view: what counts is where the head ends up
    for(let i=0;i<3;i++)for(const s of'LR'){near(at[s+'_UpperArm'],T[s],LM[s].arm,o[s].hold);near(at[s+'_Thigh'],o[s].foot,LM[s].leg,o[s].stand)}
    for(const n of['Pelvis','Spine2','Neck','Head','L_UpperArm','R_UpperArm','L_Thigh','R_Thigh'])at[n].add(mv);B.Pelvis.position.copy(at.Pelvis).applyMatrix4(pinv);
    for(const s of'LR'){const c=s+'_Clavicle',h=o[s];set(c,o.qc);B[c].position.copy(rv[c]).applyQuaternion(o.qc).applyQuaternion(t2.copy(D.Neck).conjugate()).applyQuaternion(irq[c]).multiplyScalar(unit); // shoulders belong to the chest, not to the turning neck
      if(h.reach){tv.copy(T[s]).sub(at[s+'_UpperArm']);const m=(LM[s].arm.l1+LM[s].arm.l2)*h.reach,d=tv.length();if(d>m)T[s].copy(at[s+'_UpperArm']).addScaledVector(tv,m/d)}
      // an arm swung up takes its shoulder blade with it, or the shoulder folds in on itself
      if(h.off>.01){const u=s+'_UpperArm',a=rv[s+'_Forearm'];limb(s,'arm',T[s],h.elbow);sw.setFromUnitVectors(tv.copy(a).applyQuaternion(o.qc).normalize(),t3.copy(a).applyQuaternion(D[u]).normalize());sq_.identity().slerp(sw,.38*Math.min(1,h.off)).multiply(o.qc);set(c,sq_);at[u].sub(tv.copy(rv[u]).applyQuaternion(o.qc)).add(tv.copy(rv[u]).applyQuaternion(sq_))}
      const fq=limb(s,'arm',T[s],h.elbow),hq=h.gripF?qF(h.gripF,h.gripA).multiply(LM[s].hq).slerp(fq,h.off):fq;set(s+'_Hand',hq);const e=h.off,lo=h.fist?1.05:.35;fingers(s,Math.round((1+(lo-1)*e)*50)/50,Math.round((1+(lo*.9-1)*e)*50)/50);
      const cq=limb(s,'leg',h.foot,h.knee);set(s+'_Foot',h.footQ||cq)}
    hel.position.copy(HEL.p).applyQuaternion(o.qh).add(at.Head);hel.quaternion.copy(o.qh).multiply(HEL.q);hel.scale.setScalar(HEL.k);col.quaternion.copy(D.Neck);col.position.set(0,.035,.012).applyQuaternion(D.Neck).add(at.Neck)};
  root.userData.at=at;
  root.userData.joints=()=>{const o={};for(const n of['Pelvis','Spine2','Neck','Head'])o[n]=wp(n);for(const s of'LR')for(const n of['UpperArm','Forearm','Hand','Thigh','Calf','Foot'])o[s+n]=wp(s+'_'+n);return o};
  root.userData.wp=wp;const real=new Map();root.userData.showHead=v=>{if(!v&&!limbs.length)makeLimbs();for(const o of[...skins,...hel.children,col]){if(!real.has(o))real.set(o,o.material);o.material=v?real.get(o):hide}for(const[m]of limbs)m.visible=!v};
  return root}
const HEL={p:new V3(-.103,.122,-.088),q:new THREE.Quaternion().setFromAxisAngle(new V3(0,1,0),.644),k:.0155};

// a value that eases to its target without a jerk, the same at any frame rate. S[i] is the value, S[i+1] its speed
const ez=(S,i,to,w,dt)=>{const x=S[i]-to,e=Math.exp(-w*dt),k=(S[i+1]+w*x)*dt;S[i]=to+(x+k)*e;S[i+1]=(S[i+1]-w*k)*e;return S[i]};
const cap=(x,l)=>l*Math.tanh(x/l),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),FLIP=eul(0,Math.PI,0),BB=raw(-.57,.785),HD=raw(.47,2.15),PED={R:raw(-.32,.605).sub(BB),L:raw(-.82,.965).sub(BB)};
// Grip centres, relative to the steering pivot. Shared by the arm pose and helmet framing.
const GRIPS={L:new V3(-.352,1.032,-.185).sub(HD),R:new V3(.352,1.032,-.185).sub(HD)};
// a body turn from its left-hand side and its spine direction
const axes=(l,u)=>{const x=l.clone().addScaledVector(u,-l.dot(u)).normalize();return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,u,new V3().crossVectors(x,u)))};

// riding position, driven by what the bike is doing. Works from the values in VK only, so friends and replays move the same way.
// The hips and the chest are weights on springs above the bike: the bike moves under them, legs and arms take up the difference.
class Rider{
  constructor(bike,man){this.b=bike;this.m=man;this.look=0;this.t=0;this.q=null;this.A=new V3();this.hr=new V3();this.hv=new V3();this.sr=this.sv=0}
  ride(sim,dt){const U=this.b.userData,P=U.P,rig=this.b.parent,v=Math.abs(sim.v||0),yaw=sim.yaw||0,pi=sim.pitch||0,ro=sim.roll||0,on=!!sim.ground,fp=this.fp?1:0,Z=fp?0:1;this.t+=dt;
    this.look+=(clamp((sim.steer||0)*.45+(sim.del||0)*.6,-.6,.6)-this.look)*Math.min(1,dt*5); // the helmet camera reads this
    const V=(x,y,z)=>new V3(x,y,z),Q=()=>new THREE.Quaternion(),Q0=eul(pi,-yaw,-ro),Qi=Q0.clone().conjugate(),bq=rig.quaternion;
    // ---- springs. The pedals pull the hips along, the hips and bars pull the chest along
    const A=V(0,BB.y,BB.z-.07).applyQuaternion(Q0);A.x+=sim.x;A.y+=sim.y;A.z-=sim.s;const go=A.clone().sub(this.A),far=go.length(),new_=!this.q||(far>.35&&far/dt>45),S=this.q||(this.q=new Float64Array(44)),hr=this.hr,hv=this.hv;
    if(new_){hr.set(0,0,0);this.sr=0;this.w=0;this.ta=0}else{const av=go.divideScalar(dt);if(!this.w){hv.copy(av);this.sv=av.y;this.w=1}
      const n=Math.ceil(dt/.0085),h=dt/n;for(let i=0;i<n;i++){const u=hv.y-av.y,c=u>0?17:11;hv.x+=(-140*hr.x-17*(hv.x-av.x))*h;hv.z+=(-140*hr.z-17*(hv.z-av.z))*h;hv.y+=(-120*hr.y-c*u)*h;hr.x+=(hv.x-av.x)*h;hr.y+=(hv.y-av.y)*h;hr.z+=(hv.z-av.z)*h;
        const w=this.sv-av.y;this.sv+=(-100*this.sr-(w>0?16:10)*w)*h;this.sr+=(this.sv-av.y)*h}
      hr.clampLength(0,.8);this.sr=clamp(this.sr,-.8,.8)}
    this.A.copy(A);const sdt=new_?9:dt;if(new_)S.fill(0);
    // ---- what is going on. pd: pedalling, pu: standing up to pedal (slow and hard only, at speed the legs spin under a low body)
    const A_=sim.atk,u=A_?A_.t/A_.d:0,side=A_?A_.side:1,wi=A_?smooth(u/.22)*(1-smooth((u-.22)/.16)):0,lb=A_&&A_.kind==='bat'&&side<0,hi=A_?smooth((u-(lb?.11:.2))/(lb?.25:.16))*(1-smooth((u-.52)/.42)):0,act=Math.min(1,wi+hi),hit=hi/(act||1),kick=A_&&A_.kind==='kick';
    const lip=v>5&&on?TRAIL.lips.find(l=>sim.s<l&&sim.s>l-14):0,soon=lip?smooth((.62-(lip-sim.s)/v)/.4)*.85:0,fl=Math.abs(Math.sin((sim.flip||0)/2)),sn=Math.abs(Math.sin((sim.spin||0)/2)),tr=clamp(ez(S,30,smooth(sim.tr||0),on?45:18,sdt),0,1);
    const pd=ez(S,0,sim.pedal&&on?1:0,7,sdt)*Z,br=ez(S,2,on?sim.bp||0:0,8,sdt),th=ez(S,4,clamp(pi,-.7,.7),6,sdt),rs=ez(S,6,ro,11,sdt),air=ez(S,12,on?0:1,8,sdt)*(1-Math.max(fl,tr)),low=ez(S,14,Math.max(on?sim.pre||0:0,soon,fl*.7),14,sdt)*(1-tr),ta=this.ta=on?0:(this.ta||0)+dt,hg=on?0:sim.y-T.g(sim.x,sim.s),vy=sim.vy||0,land=ez(S,36,!on&&ta>.12&&vy<1?smooth(1-(hg-.25)/(.55+Math.max(0,-vy)*.22)):0,13,sdt)*(1-Math.max(fl,tr)),pop=ez(S,34,!on&&ta<.13?1:0,15,sdt)*(1-Math.max(fl,tr)),tk=air*(1-land)*(1-pop),fight=ez(S,16,A_?1:0,12,sdt),ch=ez(S,32,sim.cheer&&on?1:0,5,sdt)*Z,still=ez(S,18,1-smooth((v-1)/3),4,sdt)*(1-pd)*Z,ck=ez(S,20,sim.crank||0,13,sdt);
    const lean=smooth((Math.abs(rs)-.1)/.45),steep=smooth((-th-.12)/.3),fast=smooth((v-9)/7),pu=pd*(1-.88*smooth((v-5.5)/5.5)),ex=clamp(wrap(T.ang(sim.s+4+v*.5)-yaw),-1,1),lk=ez(S,10,v>1.5?clamp(ex*.8+this.look*.45,-.85,.85):0,7,sdt)+sn*.5*Math.sign(sim.spin||0);
    // rough ground: each wheel hit runs up into the arms or legs, a moment later
    const cf=clamp(sim.cf||0,0,.2),cr=clamp(sim.cr||0,0,.2),bf=ez(S,22,cf-ez(S,24,cf,9,sdt),26,sdt),bb=ez(S,26,cr-ez(S,28,cr,9,sdt),26,sdt);
    // ---- crank: level when rolling, outside foot down in a corner
    const turn=ez(S,8,on?Math.sign(rs)*smooth((Math.abs(rs)-.16)/.3)*1.25*(1-(sim.pedal?1:0)):0,9,sdt),ca=.625+ck+turn,cc=Math.cos(ck),rock=(pu*.8+pd*.2)*.125*cc;P.crank.rotation.x=ca;this.b.rotation.z=rock;
    // ---- hips (h) and shoulders (s), measured from the cranks in a frame that only half follows the slope and leans less than the bike
    const h=V(0,.77,.265),s=V(0,1.05,-.155),mix=(k,a,b,c,d)=>{h.y+=(a-h.y)*k;h.z+=(b-h.z)*k;s.y+=(c-s.y)*k;s.z+=(d-s.z)*k};mix(still,.76,.24,1.12,-.1);mix(pu,.75,.15,1.1,-.18);if(fp)mix(1,.5,.21,1.0,.03);
    const by=(k,a,b,c,d)=>{h.y+=a*k;h.z+=b*k;s.y+=c*k;s.z+=d*k};if(fp){by(br,-.03,.08,-.03,.07);by(steep,-.03,.03,-.05,.02);by(lean,-.035,0,-.055,0);by(low,-.1,.04,-.17,.02);by(air,.045,-.01,.09,-.01)}
    else{const wb=smooth(v/6)*(1-air);by(br,-.04,.11,-.03,.08);by(steep,-.03,.04,-.1,.01);by(fast,-.012,.015,-.06,-.01);by(lean,-.03,0,-.06,0);by(low,-.085,.14,-.13,.04);by(pop,.07,-.07,.11,-.04);by(tk,-.1,.1,-.17,.03);by(land,.03,.06,-.05,0);by(wb,Math.sin(this.t*2.9)*.006,Math.sin(this.t*1.9+1)*.012,Math.sin(this.t*2.3+2)*.007,Math.sin(this.t*1.9+.4)*.008)}by(fight*Z,.01,-.03,.09,.01);by(ch,.05,.03,.17,.10);
    const fl_=fp?1:1-.75*air,hd=cap(hr.y,hr.y>0?.07*fl_:.16),sd=cap(this.sr,this.sr>0?.08*fl_:.21),right=V(Math.cos(yaw),0,Math.sin(yaw)),la=cap(hr.dot(right),.09)*.8,sway=Math.sin(this.t*1.7)*.003;h.z+=Math.max(0,-hd)*.3;h.y-=bb*.25;
    const jolt=cap(ro-rs,.5),dl=jolt+rs*(fp?.28:.42),ds=jolt+rs*(fp?.14:.33),e=clamp(th*(fp?1:.45)-pi,-.5,.6),X=V(1,0,0),Zz=V(0,0,1),up=V(0,1,0).applyQuaternion(Qi),g=V(0,1,0).applyAxisAngle(Zz,dl).applyAxisAngle(X,e);
    h.x=-Math.sign(rs)*lean*.035+(pu*.7+pd*.3)*cc*.03;s.x=pu*cc*.012;h.applyAxisAngle(Zz,dl).applyAxisAngle(X,e).add(BB).addScaledVector(up,hd+sway);h.x+=la;s.applyAxisAngle(Zz,ds).applyAxisAngle(X,e).add(BB).addScaledVector(up,sd+sway);s.x+=la*.6;
    if(!fp){const m=lerp(1.045,.93,smooth((h.z-.48)/.14)),d=h.y-m;h.y=m+(d+Math.sqrt(d*d+.0012))/2} // clear of the saddle and the back tyre
    if(tr>0){h.lerp(V(0,1.3,.86),tr);s.lerp(V(0,1.37,.33),tr)}if(kick)h.x-=side*.13*act;else h.x+=side*.05*hi;
    const tw=lk*.28+(A_?kick?0:(A_.kind==='bat'&&side<0?-1:-side)*(.45*hi-.25*wi):0),dt_=ds+rs*.04-(kick?side*.3*act:side*.12*hi),L=y=>V(-Math.cos(y)*Math.cos(dt_),-Math.sin(dt_),-Math.sin(y)),spine=s.clone().sub(h).normalize();
    const rb=fp?.3:.16,rc=fp?.14:.07,qp=axes(L(tw*.4),spine.clone().multiplyScalar(1-rb).addScaledVector(g,rb*(1-tr)).normalize()),qc=axes(L(tw),spine.clone().multiplyScalar(1+rc).addScaledVector(g,-rc*(1-tr)).normalize());
    // ---- head: stays level with the world, looks where the trail goes, and only tips as far as a neck can
    const fold=Math.acos(clamp(spine.dot(up),-1,1)),qh=Qi.clone().multiply(eul(0,Math.PI-yaw,0)).multiply(eul(Math.max(fp?.1-th*.5+air*.1:.05-th*.4+tk*.1-pop*.1,fold-(fp?1.12:1.26))-(sim.flip>0?fl*.4:0),-lk,rs*.36));
    // ---- hands on the grips, feet on the pedals
    const rk=Q().setFromAxisAngle(Zz,rock),sq=rk.clone().multiply(P.steer.quaternion),o={pel:h,qp,qc,qh,chest:fp?s:null};
    for(const n of'LR'){const k=n==='R'?1:-1,out=Math.max(0,-k*rs),inn=Math.max(0,k*rs),heel=.17+br*.1+steep*.08+Math.max(0,-hd)*.9+low*.1+out*.3+air*-.05-pd*(.3+.2*Math.sin(ck+(k>0?0:Math.PI))),fq=FLIP.clone().multiply(eul(-heel,-k*.13,0));P['ped'+n].rotation.x=heel*.5-ca;
      const pp=PED[n].clone().applyAxisAngle(X,ca).add(BB);pp.x+=k*.105;pp.applyQuaternion(rk);o[n]={hand:GRIPS[n].clone().applyQuaternion(P.steer.quaternion).add(HD).applyQuaternion(rk),gripF:V(0,-.52,-.85).normalize().applyQuaternion(sq),gripA:V(k,0,0).applyQuaternion(sq),off:0,hold:1,stand:1,
        elbow:V(k*(fp?.9:1),(fp?-.45:.34)+out*.5+bf*5+low*.15+tk*.15-pu*.25-still*.3,.12),foot:pp.add(V(0,.117,-.085).applyQuaternion(fq)),knee:V(k*(.62+inn*.75+low*.2+tk*.3+bb*4-pu*.42-fp*.3),.3,-1),footQ:fq}}
    // Superman stretches out behind the bike
    if(tr>0)for(const n of'LR'){const k=n==='R'?1:-1,q=o[n];q.foot.lerp(V(k*.2,1.36,1.75),tr);q.knee.lerp(V(0,-1,0),tr);q.footQ.slerp(FLIP.clone().multiply(eul(1.7,0,0)),tr);q.stand=1-tr}
    // over the line: one fist in the air
    if(ch>.01&&!act){const q=o.R,p=Math.sin(this.t*8.5)*.07*ch;q.off=smooth(ch/.35);q.hold=1-q.off;q.fist=true;q.hand.lerp(V(.34,1.98+p,-.06),ch);q.elbow.lerp(V(1,.1,.25),q.off)}
    // fighting: wind up, strike, back to the bars
    let bd=null;const bat=A_&&A_.kind==='bat';this.batAt=null;
    if(act>0){const k=side;if(kick){const q=o[k>0?'R':'L'];q.foot.lerp(V(k*.42,.95,-.05),wi).lerp(V(k*1.12,1.02,-.12),hi);q.knee.lerp(V(k*.5,1,0),act);q.footQ.slerp(FLIP.clone().multiply(eul(-.3,-k*1.1,0)),hi);q.stand=1-act}
      else{const n=bat?'R':k>0?'R':'L',q=o[n],a=bat?(k>0?V(.62,1.68,.2):V(.4,1.68,.02)):V(k*.42,1.34,.12),c=bat?(k>0?V(.82,1.3,-.3):V(-.42,1.3,-.38)):fp?V(k*.78,1.4,-.42):V(k*1.02,1.46,-.2);q.off=smooth(act/.35);q.hold=1-q.off;q.fist=true;q.reach=bat?.84:.74+.12*hit;a.lerp(c,hit);if(bat&&k<0)a.z-=.3*Math.sin(Math.PI*hit);q.hand.lerp(a,act);q.elbow.lerp(V(n==='R'?.5:-.5,-.75,.45),q.off);
        if(bat)bd=V(k>0?.2:.5,1,.5).normalize().lerp(V(k,.05,-.35).normalize(),hit).normalize()}}
    // ---- everything above is measured on the bike: move it out into the world
    const out=p=>{p.z-=.07;return p.applyQuaternion(bq).add(rig.position)};out(o.pel);if(fp)out(s);o.qp.premultiply(bq);o.qc.premultiply(bq);o.qh.premultiply(bq);for(const n of'LR'){const q=o[n];out(q.hand);out(q.foot);q.gripF.applyQuaternion(bq);q.gripA.applyQuaternion(bq);q.elbow.applyQuaternion(bq);q.knee.applyQuaternion(bq);q.footQ.premultiply(bq)}
    this.m.userData.pose(o);
    // a carried bat is slung across the back, handle over the right shoulder
    if(sim.hasBat){const at=this.m.userData.at,r=V(-1,0,0).applyQuaternion(o.qc),D=at.Neck.clone().sub(at.Pelvis).normalize(),bk=r.clone().cross(D).normalize(),p=at.Neck.clone().addScaledVector(D,.02).addScaledVector(r,.17).addScaledVector(bk,.165),d=D.multiplyScalar(-.86).addScaledVector(r,-.4).addScaledVector(bk,-.05).normalize(),w=bat?o.R.off:0;
      if(w>0){const wp=this.m.userData.wp;p.lerp(wp('R_Finger2').lerp(wp('R_Finger31'),.5),w);d.lerp(bd.applyQuaternion(bq),w).normalize()}this.batAt={p,d,back:w<.5}}}
  // after a crash the body becomes a loose chain of joints
  startFall(sim){this.q=null;const j=this.m.userData.joints(),v=new V3(sim.vx,sim.vy,-sim.vs);this.f={p:{},l:[]};const R=()=>Math.random()-.5;for(const k in j){const up=clamp((j[k].y-sim.y)*.5,0,1);this.f.p[k]={a:j[k].clone(),o:j[k].clone().addScaledVector(v.clone().multiplyScalar(.78+up*.3).add(new V3(R()*1.2,1.2+R()+up*.8,R()*1.2)),-1/120)}}
    const c=(a,b,k=1,min=0)=>this.f.l.push([a,b,j[a].distanceTo(j[b]),k,min]);for(const s of'LR'){c(s+'UpperArm',s+'Forearm');c(s+'Forearm',s+'Hand');c(s+'Thigh',s+'Calf');c(s+'Calf',s+'Foot');c('Neck',s+'UpperArm');c('Spine2',s+'UpperArm');c('Pelvis',s+'Thigh');c('Spine2',s+'Thigh',.5);c(s+'Hand',s+'UpperArm',1,.18);c(s+'Foot',s+'Thigh',1,.35);c(s+'Calf','Spine2',1,.3)}
    for(const s of'LR'){this.f.l.push([s+'Hand',s+'UpperArm',(j[s+'UpperArm'].distanceTo(j[s+'Forearm'])+j[s+'Forearm'].distanceTo(j[s+'Hand']))*(.42+.45*Math.random()),.016,0]);this.f.l.push([s+'Foot',s+'Thigh',(j[s+'Thigh'].distanceTo(j[s+'Calf'])+j[s+'Calf'].distanceTo(j[s+'Foot']))*(.5+.42*Math.random()),.016,0])}
    c('LUpperArm','RUpperArm');c('LThigh','RThigh');c('Pelvis','Spine2');c('Spine2','Neck');c('Neck','Head');c('Pelvis','Neck',.7);c('Head','Spine2',.8);this.acc=0;
    const sd=sim.roll>=0?1:-1,kk=1.6+Math.random();this.bk={p:this.b.parent.position.clone(),v:v.clone().multiplyScalar(.75).add(new V3(R()*.8+Math.cos(sim.yaw)*sd*kk,2.2,Math.sin(sim.yaw)*sd*kk)),r:sim.roll,rv:(sim.roll>=0?1:-1)*(3+Math.random()*2),pt:sim.pitch,pv:sim.pr*.5-1,y:sim.yaw,yv:R()*3}}
  fall(dt){this.acc+=dt;this.b.rotation.z*=Math.exp(-dt*8);const P=this.f.p,fw=P.LThigh.a.clone().sub(P.RThigh.a).cross(P.Spine2.a.clone().sub(P.Pelvis.a)).normalize().multiplyScalar(2e-4),bq=new THREE.Quaternion(),E=new THREE.Euler(0,0,0,'YXZ'),c=new V3();
    while(this.acc>1/120){this.acc-=1/120;for(const k in P){const q=P[k],v=q.a.clone().sub(q.o);q.o.copy(q.a);q.a.add(v.multiplyScalar(.998));q.a.y-=9.81/14400}
      for(const s of'LR'){P[s+'Calf'].a.add(fw);P[s+'Foot'].a.addScaledVector(fw,-.5);P[s+'Forearm'].a.sub(fw);P[s+'Hand'].a.addScaledVector(fw,.5)}
      for(let i=0;i<7;i++){for(const[a,b,l,k,min]of this.f.l){const A=P[a].a,Bb=P[b].a,d=Bb.clone().sub(A),L=d.length()||1e-4;let t=l;if(min){if(L>min)continue;t=min}d.multiplyScalar((L-t)/L*.5*k);A.add(d);Bb.sub(d)}
        for(const k in P){const q=P[k],r=k==='Head'?.17:k==='Pelvis'||k==='Spine2'?.13:.07,g=T.h(q.a.x,-q.a.z)+r;if(q.a.y<g){q.a.y=g;q.o.x+=(q.a.x-q.o.x)*.09;q.o.z+=(q.a.z-q.o.z)*.09;q.o.y=q.a.y+(q.a.y-q.o.y)*.0}
          T.near(-q.a.z,o=>{const dx=q.a.x-o.x,dz=-q.a.z-o.s,R=o.r+.1,dd=dx*dx+dz*dz;if(dd<R*R&&q.a.y<o.y+o.h){const l=Math.sqrt(dd)||.01;q.a.x+=dx/l*(R-l);q.a.z-=dz/l*(R-l)}})}}
      const b=this.bk,h=1/120;b.v.y-=9.81*h;b.p.addScaledVector(b.v,h);b.r+=b.rv*h;b.pt+=b.pv*h;b.y+=b.yv*h;bq.setFromEuler(E.set(b.pt,-b.y,-b.r));
      const dip=(x,y,z,r)=>{c.set(x,y,z).applyQuaternion(bq).add(b.p);return T.g(c.x,-c.z)+r-c.y},wr=.03+.35*Math.sqrt(Math.max(0,1-c.set(1,0,0).applyQuaternion(bq).y**2)),sd=b.r<0?-1:1;
      const df=dip(0,.352,-.64,wr),dr=dip(0,.352,.64,wr),up=Math.max(df,dr);
      if(up>0){b.p.y+=Math.min(df,dr)>0?Math.min(df,dr):up*.5;b.pt+=clamp((df-dr)/1.28,-.05,.05);b.pv*=.9;if(b.v.y<0)b.v.y*=-.28;b.v.x*=.975;b.v.z*=.975;b.yv*=.97;const aim=(Math.abs(b.r)>.25?Math.sign(b.r):Math.sign(b.rv||b.r||1))*1.5;b.rv+=((aim-b.r)*46-b.rv*7)*h;
        const dp=Math.max(dip(sd*.36,1.035,-.25,.02),dip(sd*.2,.334,.25,.03),dip(0,.99,.45,.04));if(dp>0){b.r-=sd*Math.min(dp,.05);if(b.rv*sd>0)b.rv*=-.15}}}
    const J=k=>P[k].a,o={},lx=J('LThigh').clone().sub(J('RThigh')).normalize(),up=J('Spine2').clone().sub(J('Pelvis')).normalize(),sx=J('LUpperArm').clone().sub(J('RUpperArm')).normalize(),u2=J('Neck').clone().sub(J('Pelvis')).normalize();
    const fr=(l,u)=>{const z=new V3().crossVectors(l,u).normalize(),y=new V3().crossVectors(z,l);return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(l,y,z))};
    o.pel=J('Pelvis').clone();o.qp=fr(lx,up);o.qc=fr(sx,u2);const hu=J('Head').clone().sub(J('Neck')).normalize();o.qh=fr(sx,hu.lerp(u2,.5).normalize());
    for(const s of'LR')o[s]={hand:J(s+'Hand').clone(),elbow:J(s+'Forearm').clone().sub(J(s+'UpperArm')).normalize(),foot:J(s+'Foot').clone(),knee:J(s+'Calf').clone().sub(J(s+'Thigh')).normalize()};
    this.m.userData.pose(o);return this.bk}
}
