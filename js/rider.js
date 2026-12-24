// The bike and the person on it. Joints are solved every frame so hands stay on the bars and feet on the pedals.
const qF=(d,u)=>{const z=d.clone().normalize(),x=new V3().crossVectors(u,z).normalize(),y=new V3().crossVectors(z,x);return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z))};
const eul=(x,y,z,o='YXZ')=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,o));
const noBlur=m=>{const p=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{p&&p.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a=0.;')};return m};
const SHAPES={},shape=(k,f)=>SHAPES[k]||(SHAPES[k]=f()); // shared between all riders, so never dispose these
const K=.44,raw=(y,z)=>new V3(0,(z-.025)*K,-y*K);

async function buildBike(){
  const g=(await glb('bike.glb')).scene,S=(c,m,r,o={})=>noBlur(new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:r,envMapIntensity:1.5,...o}));
  const M={primrary_frame:noBlur(new THREE.MeshPhysicalMaterial({color:'#27343a',metalness:.55,roughness:.42,clearcoat:.8,clearcoatRoughness:.18,envMapIntensity:1.5})),secondary_frame:S('#c2501f',.3,.4),suspension_metal:S('#b9a06a',.9,.3),seat_and_wires:S('#101112',.05,.7),brake_callipers:S('#8d9194',.9,.35),handlebars:S('#17181a',.6,.45),forks_and_kranks:S('#1c1e20',.55,.4),hubs:S('#a63a16',.8,.35),front_axel:S('#222',.8,.4),brake_discs:S('#9a9da0',.95,.32)};
  const rubber=S('#141414',0,.92),rim=S('#1a1b1d',.55,.38),steel=S('#8f9294',.95,.3),grip=S('#1a1a1a',0,.95);
  const bike=new THREE.Group(),P={};g.updateMatrixWorld(true);
  const part=(n,parent,o)=>{const q=new THREE.Group();q.position.copy(o);parent.add(q);const src=g.getObjectByName(n);let mi=0;src.traverse(m=>{if(!m.isMesh)return;const h=shape(n+mi++,()=>{const h=m.geometry.clone();h.applyMatrix4(m.matrixWorld);const w=new V3();let p=q;while(p&&p!==bike){w.add(p.position);p=p.parent}h.translate(-w.x,-w.y,-w.z);return h});const k=new THREE.Mesh(h,n==='chain'?steel:M[m.material.name]||rubber);k.castShadow=k.receiveShadow=true;q.add(k)});P[n]=q;return q};
  const O=new V3(),fa=raw(1.29,.825),ra=raw(-1.62,.825),bb=raw(-.57,.785),piv=raw(-.5,.88),lp=raw(-.54,1.37),hd=raw(.47,2.15);
  part('frame',bike,O);part('swing',bike,piv);part('chain',bike,piv);part('link',bike,lp);part('shockA',bike,O);part('shockB',bike,O);part('crank',bike,bb);
  part('steer',bike,hd);part('lower',P.steer,O.clone());
  const pd=(n,y,z)=>{const p=raw(y,z).sub(bb);part(n,P.crank,p)};pd('pedR',-.32,.605);pd('pedL',-.82,.965);
  part('fwheel',P.lower,fa.clone().sub(hd));part('rwheel',P.swing,ra.clone().sub(piv));
  // knobbly tyres, rims and spokes
  const wheel=q=>{const add=(h,m)=>{const k=new THREE.Mesh(h,m);k.castShadow=k.receiveShadow=true;q.add(k)};
    add(shape('tyre',()=>{const to=new THREE.TorusGeometry(.317,.029,14,72);to.rotateY(Math.PI/2);return to}),rubber);const knobs=shape('knobs',()=>{const N=66,box=new THREE.BoxGeometry(1,1,1),kn=[];
    for(let i=0;i<N;i++)for(const[x,r,w,t,h]of(i%2?[[-.009,.349,.013,.017,.008],[.009,.349,.013,.017,.008],[-.025,.336,.010,.016,.012],[.025,.336,.010,.016,.012]]:[[0,.350,.02,.012,.007],[-.018,.344,.009,.013,.009],[.018,.344,.009,.013,.009]])){const a=i/N*6.2832,b=box.clone();b.applyMatrix4(new THREE.Matrix4().makeRotationZ(-x*24).scale(new V3(w,h*2,t)));b.translate(x,r-.002,0);b.rotateX(a);kn.push(b)}
    const n=kn.length,pos=new Float32Array(n*72),nor=new Float32Array(n*72),ix=[];kn.forEach((b,i)=>{pos.set(b.attributes.position.array,i*72);nor.set(b.attributes.normal.array,i*72);for(const v of b.index.array)ix.push(v+i*24)});const kg=new THREE.BufferGeometry();kg.setAttribute('position',new THREE.BufferAttribute(pos,3));kg.setAttribute('normal',new THREE.BufferAttribute(nor,3));kg.setIndex(ix);return kg});add(knobs,rubber);q.children[q.children.length-1].userData.fine=true;
    add(shape('rim',()=>{const rp=[[-.014,.300],[-.016,.306],[-.015,.292],[-.010,.279],[0,.274],[.010,.279],[.015,.292],[.016,.306],[.014,.300],[0,.292],[-.014,.300]].map(([x,r])=>new THREE.Vector2(r,x)),rg=new THREE.LatheGeometry(rp,64);rg.rotateZ(Math.PI/2);return rg}),rim);rim.side=THREE.DoubleSide;
    const sp=new THREE.InstancedMesh(shape('spoke',()=>new THREE.CylinderGeometry(.0011,.0011,1,4)),steel,32),u=new V3(0,1,0);for(let i=0;i<32;i++){const a=i/32*6.2832,sd=i%2?1:-1,b=a+((i>>1)%2?.5:-.5)*.9,A=new V3(0,Math.cos(a)*.277,Math.sin(a)*.277),B=new V3(sd*.026,Math.cos(b)*.028,Math.sin(b)*.028),d=B.clone().sub(A),l=d.length();sp.setMatrixAt(i,new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(u,d.normalize()),new V3(1,l,1)))}sp.castShadow=true;sp.userData.fine=true;q.add(sp)};
  wheel(P.fwheel);wheel(P.rwheel);
  const ax=new V3(0,.859,.512).normalize();
  bike.userData={P,bb,ax,tint(c){M.secondary_frame.color.set(c||'#c2501f');M.hubs.color.set(c||'#a63a16')},set(o){const cf=clamp(o.cf,0,.2),cr=clamp(o.cr,0,.2),a=Math.asin(clamp(cr/.49,-.5,.5));
    P.lower.position.copy(ax).multiplyScalar(cf/.859);P.swing.rotation.x=P.chain.rotation.x=-a;P.link.rotation.x=-a*1.1;P.shockA.position.set(0,-a*.055,a*.02);
    P.steer.quaternion.setFromAxisAngle(ax,-o.del);P.fwheel.rotation.x=o.spinF;P.rwheel.rotation.x=o.spinR;P.crank.rotation.x=.625+o.crank;P.pedL.rotation.x=P.pedR.rotation.x=-.625-o.crank}};
  return bike}

// a second body with its own skeleton but the same shape
const twin=src=>{const dst=src.clone(true),A=[],Z=[],at=new Map();src.traverse(o=>A.push(o));dst.traverse(o=>Z.push(o));A.forEach((o,i)=>at.set(o,Z[i]));A.forEach((o,i)=>{if(o.isSkinnedMesh)Z[i].bind(new THREE.Skeleton(o.skeleton.bones.map(b=>at.get(b)),o.skeleton.boneInverses),o.bindMatrix.clone())});return dst};
async function buildRider(){
  const g=twin((await glb('rider.glb')).scene),root=new THREE.Group();root.add(g);g.updateMatrixWorld(true);
  const body=noBlur(new THREE.MeshStandardMaterial({map:await tex('rider_d.webp',true),normalMap:await tex('rider_n.webp',false),roughness:.82,color:'#d9d4cf'})),head=noBlur(new THREE.MeshStandardMaterial({map:await tex('head_d.webp',true),roughness:.7}));
  // jersey colour: only the strongly red cloth changes, so skin and trousers keep theirs
  const jc={value:new THREE.Color()},ja={value:0},ob=body.onBeforeCompile;body.onBeforeCompile=(s,r)=>{ob(s,r);s.uniforms.jc=jc;s.uniforms.ja=ja;s.fragmentShader='uniform vec3 jc;uniform float ja;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    {float m=max(diffuseColor.g,diffuseColor.b),k=smoothstep(.5,.72,(diffuseColor.r-m)/max(diffuseColor.r,.004));diffuseColor.rgb=mix(diffuseColor.rgb,jc*diffuseColor.r*3.4,k*ja);}`)};body.customProgramCacheKey=()=>'jersey';
  const B={},hide=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}),skins=[];let headMesh=[];g.traverse(o=>{if(o.isBone)B[o.name.replace(/^Bip01_?/,'')]=o;if(o.isMesh){const h=o.material.name.includes('head');o.material=h?head:body;skins.push(o);if(h)headMesh.push(o);o.castShadow=o.receiveShadow=true;o.frustumCulled=false}});
  // helmet view: a second copy with only arms and legs, so your own chest never blocks the bars. The full body still casts the shadow.
  const limbs=[],makeLimbs=()=>{for(const o of skins){if(headMesh.includes(o))continue;const g=o.geometry,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,nm=o.skeleton.bones.map(b=>b.name),ok=i=>{let b=0;for(let k=1;k<4;k++)if(sw.getComponent(i,k)>sw.getComponent(i,b))b=k;return /Clavicle|Shoulder|UpperArm|Forearm|Hand|Finger|Calf|Foot|Toe|Thigh/.test(nm[si.getComponent(i,b)])},ix=[];for(let i=0;i<g.index.count;i+=3){const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);if(ok(a)&&ok(b)&&ok(c))ix.push(a,b,c)}
    const g2=new THREE.BufferGeometry();for(const k in g.attributes)g2.setAttribute(k,g.attributes[k]);g2.setIndex(ix);const m=new THREE.SkinnedMesh(g2,body);m.bind(o.skeleton,o.bindMatrix);m.position.copy(o.position);m.quaternion.copy(o.quaternion);m.scale.copy(o.scale);m.frustumCulled=false;m.receiveShadow=true;m.visible=false;limbs.push([m,o])}for(const[m,o]of limbs)o.parent.add(m)};
  const rq={},rp={};for(const k in B){rq[k]=B[k].getWorldQuaternion(new THREE.Quaternion());rp[k]=B[k].getWorldPosition(new V3())}
  // helmet with goggles, fixed to the head
  const hg=(await glb('helmet.glb')).scene;hg.updateMatrixWorld(true);const hel=new THREE.Group(),shell=noBlur(new THREE.MeshPhysicalMaterial({color:'#2b3134',roughness:.34,metalness:0,clearcoat:.9,clearcoatRoughness:.12,side:THREE.DoubleSide})),lens=noBlur(new THREE.MeshPhysicalMaterial({color:'#1a1410',metalness:.9,roughness:.12,envMapIntensity:2.2,side:THREE.DoubleSide}));
  let i=0;hg.traverse(o=>{if(!o.isMesh)return;const h=shape('helmet'+i,()=>{const h=o.geometry.clone();h.applyMatrix4(o.matrixWorld);h.computeBoundingBox();return h});const m=new THREE.Mesh(h,h.boundingBox.max.x-h.boundingBox.min.x>15?shell:lens);m.castShadow=m.receiveShadow=true;hel.add(m);i++});
  B.Head.scale.setScalar(.84);root.userData={hel,tint(c){ja.value=c?1:0;if(c)jc.value.set(c);shell.color.set(c||'#2b3134');if(c)shell.color.multiplyScalar(.55)}};root.add(hel);
  const lim=s=>{const u=rp[s+'_UpperArm'],f=rp[s+'_Forearm'],h=rp[s+'_Hand'],t=rp[s+'_Thigh'],c=rp[s+'_Calf'],o=rp[s+'_Foot'];const mk=(a,b,c)=>{const d1=b.clone().sub(a),d2=c.clone().sub(b),l1=d1.length(),l2=d2.length();d1.normalize();d2.normalize();const n=new V3().crossVectors(d1,d2).normalize();return{l1,l2,q1:qF(d1,n).invert(),q2:qF(d2,n).invert()}};
    const f1=rp[s+'_Finger1'],f4=rp[s+'_Finger4'],mid=f1.clone().add(f4).multiplyScalar(.5).sub(h);return{arm:mk(u,f,h),leg:mk(t,c,o),hq:qF(mid,f4.clone().sub(f1)).invert(),ac:f4.clone().sub(f1).normalize(),grip:mid.length()}};
  const LM={L:lim('L'),R:lim('R')},wq={},tq=new THREE.Quaternion(),rootQ=new THREE.Quaternion();
  // turn a joint to a wanted direction in the world
  const set=(n,q)=>{const b=B[n];if(!b)return;b.parent.getWorldQuaternion(tq);b.quaternion.copy(tq.invert()).multiply(q);b.updateMatrixWorld(true)};
  const wp=n=>B[n].getWorldPosition(new V3());
  const ik=(A,T_,pole,l)=>{const d=T_.clone().sub(A);let L=d.length();const mx=(l.l1+l.l2)*.998;if(L>mx)L=mx;d.normalize();const c=clamp((l.l1*l.l1+L*L-l.l2*l.l2)/(2*l.l1*L),-1,1),p=pole.clone().addScaledVector(d,-pole.dot(d)).normalize(),mid=A.clone().addScaledVector(d,l.l1*c).addScaledVector(p,l.l1*Math.sqrt(1-c*c)),end=A.clone().addScaledVector(d,L);const a=mid.clone().sub(A).normalize(),b=end.sub(mid).normalize(),n=new V3().crossVectors(a,b).normalize();return[a,b,n]};
  const limb=(s,kind,T_,pole)=>{const l=LM[s][kind],n=kind==='arm'?['UpperArm','Forearm']:['Thigh','Calf'],[a,b,h]=ik(wp(s+'_'+n[0]),T_,pole,l);const q1=qF(a,h).multiply(l.q1),q2=qF(b,h).multiply(l.q2);set(s+'_'+n[0],q1.clone().multiply(rq[s+'_'+n[0]]));set(s+'_'+n[1],q2.clone().multiply(rq[s+'_'+n[1]]));return q2};
  // o: pelvis position and body turns in world space, plus hand and foot targets
  root.userData.pose=o=>{const p=B.Pelvis;root.updateMatrixWorld(true);p.position.copy(p.parent.worldToLocal(o.pel.clone()));set('Pelvis',o.qp.clone().multiply(rq.Pelvis));
    set('Spine',o.qp.clone().slerp(o.qc,.25).multiply(rq.Spine));set('Spine1',o.qp.clone().slerp(o.qc,.62).multiply(rq.Spine1));set('Spine2',o.qc.clone().multiply(rq.Spine2));
    set('Neck',o.qc.clone().slerp(o.qh,.55).multiply(rq.Neck));set('Head',o.qh.clone().multiply(rq.Head));
    for(const s of'LR'){set(s+'_Clavicle',o.qc.clone().multiply(rq[s+'_Clavicle']));const h=o[s];let w=h.hand.clone();if(h.gripF)w.addScaledVector(h.gripF,-LM[s].grip*.86);const fq=limb(s,'arm',w,h.elbow);
      const hq=h.gripF?qF(h.gripF,h.gripA).multiply(LM[s].hq):fq;set(s+'_Hand',hq.clone().multiply(rq[s+'_Hand']));
      const cu=h.gripF?1:h.fist?1.05:.35;for(let f=1;f<5;f++)for(const[j,a]of[['',.55],['1',1.5],['2',2.2]]){const n=s+'_Finger'+f+j;if(B[n])set(n,hq.clone().multiply(new THREE.Quaternion().setFromAxisAngle(LM[s].ac,(s==='L'?1:-1)*a*cu)).multiply(rq[n]))}
      if(h.gripF)for(const[j,a]of[['0',.5],['01',.9],['02',1.2]]){const n=s+'_Finger'+j;if(B[n])set(n,hq.clone().multiply(new THREE.Quaternion().setFromAxisAngle(LM[s].ac,(s==='L'?1:-1)*a)).multiply(rq[n]))}
      const cq=limb(s,'leg',h.foot,h.knee);const ft=h.footQ||cq;set(s+'_Foot',ft.clone().multiply(rq[s+'_Foot']))}
    const hp=wp('Head');hel.position.copy(root.worldToLocal(hp.clone().add(HEL.p.clone().applyQuaternion(o.qh))));root.getWorldQuaternion(rootQ);hel.quaternion.copy(rootQ.invert().multiply(o.qh).multiply(HEL.q));hel.scale.setScalar(HEL.k)};
  root.userData.joints=()=>{const o={};for(const n of['Pelvis','Spine2','Neck','Head'])o[n]=wp(n);for(const s of'LR')for(const n of['UpperArm','Forearm','Hand','Thigh','Calf','Foot'])o[s+n]=wp(s+'_'+n);return o};
  root.userData.wp=wp;const real=new Map();root.userData.showHead=v=>{if(!v&&!limbs.length)makeLimbs();for(const o of[...skins,...hel.children]){if(!real.has(o))real.set(o,o.material);o.material=v?real.get(o):hide}for(const[m]of limbs)m.visible=!v};
  return root}
const HEL={p:new V3(-.103,.122,-.088),q:new THREE.Quaternion().setFromAxisAngle(new V3(0,1,0),.644),k:.0155};

// riding position, driven by what the bike is doing
class Rider{
  constructor(bike,man){this.b=bike;this.m=man;this.c=0;this.cv=0;this.sx=0;this.fw=0;this.look=0;this.t=0}
  ride(sim,dt,idle){const U=this.b.userData,P=U.P,w=this.b.matrixWorld,v=Math.abs(sim.v);this.t+=dt;
    // legs and arms soak up hits after the suspension does
    const want=sim.ground?.02+sim.hit*.16+sim.pre*.2+(v>7?.05:0):-.03+(sim.vy<-2?-.03:.03);this.cv+=((want-this.c)*150-this.cv*17)*dt;this.c+=this.cv*dt;this.c=clamp(this.c,-.09,.32);
    this.sx+=(clamp(-sim.roll*.32,-.2,.2)-this.sx)*Math.min(1,dt*7);this.fw+=((sim.bp||0)*-.11+(sim.pedal?.05:0)-clamp(sim.pitch+.15,-.6,.6)*-.16-this.fw)*Math.min(1,dt*6);this.look+=(clamp(sim.steer*.45+sim.del*.6,-.6,.6)-this.look)*Math.min(1,dt*5);
    const ped=sim.pedal?1:0,bob=ped*Math.sin(sim.crank*2)*.014,sw=ped*Math.sin(sim.crank)*.035,br=Math.sin(this.t*1.7)*.004;
    const c=this.c,L=p=>p.applyMatrix4(w),bq=this.b.getWorldQuaternion(new THREE.Quaternion()),flip=eul(0,Math.PI,0),base=bq.clone().multiply(flip);
    const pel=L(new V3(-this.sx*.9+sw,.985-c*.85+bob+br,.43+c*.42-this.fw+(this.fp?.17:0)));
    const tuck=c*1.5,qp=base.clone().multiply(eul(.62+tuck*.5,0,-sw*2-this.sx*.5)),qc=base.clone().multiply(eul((this.fp?.50:1.02)+tuck*(this.fp?.35:.75)-this.fw*.6,-this.look*.25,sw*1.4+this.sx*.2));
    const lvl=eul(0,-sim.yaw+Math.PI,0),qh=lvl.clone().multiply(eul(clamp(-sim.pitch*.6,-.4,.6)+.22,-this.look*.9,sim.roll*.35)).slerp(base.clone().multiply(eul(.4,-this.look*.6,0)),.4);
    const o={pel,qp,qc,qh};P.steer.updateWorldMatrix(true,true);P.crank.updateWorldMatrix(true,true);const hd=P.steer.position;
    for(const s of'LR'){const k=s==='R'?1:-1,gp=new V3(k*.352,1.038,-.185).sub(hd),sq=P.steer.getWorldQuaternion(new THREE.Quaternion());
      const pd=P['ped'+s].getWorldPosition(new V3());pd.addScaledVector(new V3(k*.075,0,0).applyQuaternion(bq),1);
      const fwd=new V3(0,0,-1).applyQuaternion(bq),up=new V3(0,1,0).applyQuaternion(bq),rt=new V3(k,0,0).applyQuaternion(bq);
      const heel=.12+c*.3;o[s]={hand:P.steer.localToWorld(gp.add(new V3(0,-.006,0))),gripF:new V3(0,-.52,-.85).normalize().applyQuaternion(sq),gripA:new V3(k,0,0).applyQuaternion(sq),
        elbow:rt.clone().multiplyScalar(.8).addScaledVector(up,.12).addScaledVector(fwd,-.45),
        foot:pd.clone().addScaledVector(up,.115).addScaledVector(fwd,-.085),knee:fwd.clone().addScaledVector(rt,.34+Math.max(0,k*sim.roll)*.8).addScaledVector(up,.3),footQ:base.clone().multiply(eul(-heel,-k*.1,0))}}
    // tricks: Superman stretches out behind the bike
    const tr=smooth(sim.tr||0),A=sim.atk,W=(x,y,z)=>L(new V3(x,y,z)),up=new V3(0,1,0).applyQuaternion(bq),bk=new V3(0,0,1).applyQuaternion(bq),rt=new V3(1,0,0).applyQuaternion(bq);
    if(tr>.01){o.pel.addScaledVector(up,tr*.34).addScaledVector(bk,tr*.42);o.qp=qp.clone().slerp(base.clone().multiply(eul(1.5,0,0)),tr);o.qc=qc.clone().slerp(base.clone().multiply(eul(1.42,0,0)),tr);for(const s of'LR'){const k=s==='R'?1:-1;o[s].foot.lerp(W(k*.2,1.38,1.75),tr);o[s].knee.lerp(up.clone().multiplyScalar(-1),tr);o[s].footQ=o[s].footQ.clone().slerp(base.clone().multiply(eul(1.7,0,0)),tr)}}
    if(Math.abs(sim.flip||0)+Math.abs(sim.spin||0)>.05)o.qh=base.clone().multiply(eul(.45,-this.look*.4,0));
    // fighting: wind up, strike, back to the bars
    this.batAt=null;let bp=null,bd=null;
    if(A){const u=A.t/A.d,k=A.side,w=smooth(u/.22)*(1-smooth((u-.22)/.16)),x=smooth((u-.2)/.16)*(1-smooth((u-.52)/.42)),go=Math.min(1,w+x),hit=x/(go||1);
      if(A.kind==='kick'){const q=o[k>0?'R':'L'];q.foot.lerp(W(k*.42,.95,-.05),w).lerp(W(k*1.12,1.02,-.12),x);q.knee.lerp(rt.clone().multiplyScalar(k*.5).add(up),go);q.footQ=q.footQ.clone().slerp(base.clone().multiply(eul(-.3,-k*1.1,0)),x);o.pel.addScaledVector(rt,-k*.13*go);o.qc=o.qc.clone().multiply(eul(0,0,k*.3*go))}
      else{const bat=A.kind==='bat',s=bat?'R':k>0?'R':'L',q=o[s],a=bat?(k>0?W(.62,1.72,.2):W(.05,1.72,.0)):W(k*.42,1.34,.12),b=bat?(k>0?W(.82,1.3,-.3):W(-.52,1.36,-.42)):W(k*1.02,1.46,-.2),h=q.hand.clone();q.hand=h.lerp(a.lerp(b,hit),go);if(go>.12){q.gripF=null;q.fist=true;q.elbow=rt.clone().multiplyScalar(s==='R'?.7:-.7).addScaledVector(up,-.3).addScaledVector(bk,.4)}
        o.pel.addScaledVector(rt,k*.07*x);o.qc=o.qc.clone().multiply(eul(-.18*go,k*(.45*x-.25*w),-k*.16*x));if(bat&&go>.12){bp=1;bd=up.clone().addScaledVector(bk,.5).addScaledVector(rt,k>0?.2:.5).normalize().lerp(rt.clone().multiplyScalar(k).addScaledVector(bk,-.35).addScaledVector(up,.05).normalize(),hit).normalize()}}}
    this.m.userData.pose(o);
    // a carried bat is slung across the back, handle over the right shoulder
    if(sim.hasBat){const wp=this.m.userData.wp;if(bp)this.batAt={p:wp('R_Finger2').lerp(wp('R_Finger31'),.5),d:bd};else{const nk=wp('Neck'),tu=nk.clone().sub(wp('Pelvis')).normalize(),tb=rt.clone().cross(tu).normalize();this.batAt={p:nk.addScaledVector(tu,.02).addScaledVector(rt,.17).addScaledVector(tb,.165),d:tu.multiplyScalar(-.86).addScaledVector(rt,-.4).addScaledVector(tb,.06).normalize(),back:true}}}}
  // after a crash the body becomes a loose chain of joints
  startFall(sim){const j=this.m.userData.joints(),v=new V3(sim.vx,sim.vy,-sim.vs);this.f={p:{},l:[]};const R=()=>Math.random()-.5;for(const k in j){const up=clamp((j[k].y-sim.y)*.5,0,1);this.f.p[k]={a:j[k].clone(),o:j[k].clone().addScaledVector(v.clone().multiplyScalar(.78+up*.3).add(new V3(R()*1.2,1.2+R()+up*.8,R()*1.2)),-1/120)}}
    const c=(a,b,k=1,min=0)=>this.f.l.push([a,b,j[a].distanceTo(j[b]),k,min]);for(const s of'LR'){c(s+'UpperArm',s+'Forearm');c(s+'Forearm',s+'Hand');c(s+'Thigh',s+'Calf');c(s+'Calf',s+'Foot');c('Neck',s+'UpperArm');c('Spine2',s+'UpperArm');c('Pelvis',s+'Thigh');c('Spine2',s+'Thigh',.5);c(s+'Hand',s+'UpperArm',1,.18);c(s+'Foot',s+'Thigh',1,.35);c(s+'Calf','Spine2',1,.3)}
    c('LUpperArm','RUpperArm');c('LThigh','RThigh');c('Pelvis','Spine2');c('Spine2','Neck');c('Neck','Head');c('Pelvis','Neck',.7);c('Head','Spine2',.8);this.acc=0;
    this.bk={p:this.b.parent.position.clone(),v:v.clone().multiplyScalar(.75).add(new V3(R()*2,2.2,0)),r:sim.roll,rv:(sim.roll>=0?1:-1)*(3+Math.random()*2),pt:sim.pitch,pv:sim.pr*.5-1,y:sim.yaw,yv:R()*3}}
  fall(dt){this.acc+=dt;const P=this.f.p;while(this.acc>1/120){this.acc-=1/120;for(const k in P){const q=P[k],v=q.a.clone().sub(q.o);q.o.copy(q.a);q.a.add(v.multiplyScalar(.998));q.a.y-=9.81/14400}
      for(let i=0;i<7;i++){for(const[a,b,l,k,min]of this.f.l){const A=P[a].a,Bb=P[b].a,d=Bb.clone().sub(A),L=d.length()||1e-4;let t=l;if(min){if(L>min)continue;t=min}d.multiplyScalar((L-t)/L*.5*k);A.add(d);Bb.sub(d)}
        for(const k in P){const q=P[k],r=k==='Head'?.17:k==='Pelvis'||k==='Spine2'?.13:.07,g=T.h(q.a.x,-q.a.z)+r;if(q.a.y<g){q.a.y=g;q.o.x+=(q.a.x-q.o.x)*.09;q.o.z+=(q.a.z-q.o.z)*.09;q.o.y=q.a.y+(q.a.y-q.o.y)*.0}
          T.near(-q.a.z,o=>{const dx=q.a.x-o.x,dz=-q.a.z-o.s,R=o.r+.1,dd=dx*dx+dz*dz;if(dd<R*R&&q.a.y<o.y+o.h){const l=Math.sqrt(dd)||.01;q.a.x+=dx/l*(R-l);q.a.z-=dz/l*(R-l)}})}}
      const b=this.bk,h=1/120;b.v.y-=9.81*h;b.p.addScaledVector(b.v,h);b.r+=b.rv*h;b.pt+=b.pv*h;b.y+=b.yv*h;const lie=Math.min(1,Math.abs(b.r)/1.45),g=T.g(b.p.x,-b.p.z)+.12*lie-.02;if(b.p.y<g){b.p.y=g;if(b.v.y<0)b.v.y*=-.28;b.v.x*=.975;b.v.z*=.975;b.yv*=.97;b.pv+=(-b.pt*14-b.pv*4)*h;const aim=Math.sign(b.rv||b.r||1)*1.46;b.rv+=((aim-b.r)*46-b.rv*7)*h}}
    const J=k=>P[k].a,o={},lx=J('LThigh').clone().sub(J('RThigh')).normalize(),up=J('Spine2').clone().sub(J('Pelvis')).normalize(),sx=J('LUpperArm').clone().sub(J('RUpperArm')).normalize(),u2=J('Neck').clone().sub(J('Pelvis')).normalize();
    const fr=(l,u)=>{const z=new V3().crossVectors(l,u).normalize(),y=new V3().crossVectors(z,l);return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(l,y,z))};
    o.pel=J('Pelvis').clone();o.qp=fr(lx,up);o.qc=fr(sx,u2);const hu=J('Head').clone().sub(J('Neck')).normalize();o.qh=fr(sx,hu.lerp(u2,.5).normalize());
    for(const s of'LR')o[s]={hand:J(s+'Hand').clone(),elbow:J(s+'Forearm').clone().sub(J(s+'UpperArm')).normalize(),foot:J(s+'Foot').clone(),knee:J(s+'Calf').clone().sub(J(s+'Thigh')).normalize()};
    this.m.userData.pose(o);return this.bk}
}
