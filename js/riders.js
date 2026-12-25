// Everyone on the hill: you, computer riders and friends share one drawing class. Fighting lives here too.
const VK=['x','s','y','yaw','pitch','roll','cf','cr','del','spinF','spinR','crank','v','vx','vy','vs','steer','bp','hit','pre','flip','spin','tr','hp'];
const TINT=[null,'#1f66c4','#d9a514','#2f8f4a','#7a3cc0','#e8e6df','#12a5a0','#e0569a'],CPUS=['Diesel','Rook','Vex','Moss','Juno','Brick','Echo'];
const snap=(o,q={})=>{for(const k of VK)q[k]=o[k];q.ground=o.ground;q.pedal=o.pedal;return q};
// physics runs in fixed steps; drawing sits between the last two so movement is even on any screen
const between=(a,b,t,v)=>{const cut=Math.abs(a.s-b.s)>2;for(const k of VK){const A=a[k],B=b[k];v[k]=cut||Math.abs(B-A)>3?B:A+(B-A)*t}v.ground=b.ground;v.pedal=b.pedal;return v};
const _u=new V3(),_w=new V3();
const placeRig=(r,o)=>{const f=o.flip||0,p=o.spin||0;r.rotation.set(o.pitch,-o.yaw,-o.roll);r.position.set(o.x,o.y,-o.s);if(Math.abs(f)+Math.abs(p)>.001){_u.set(0,.85,0).applyQuaternion(r.quaternion);r.rotation.set(o.pitch+f,-o.yaw-p,-o.roll);_w.set(0,.85,0).applyQuaternion(r.quaternion);r.position.add(_u).sub(_w)}};

class Racer{
  constructor(scene,id,name){this.scene=scene;this.id=id;this.name=name;this.view={};this.bat=0;this.atk=null}
  wear(b,m){this.bike=b;this.man=m;this.rd=new Rider(b,m);this.rig=new THREE.Group();this.rig.rotation.order='YXZ';b.position.z=-.07;this.rig.add(b);this.scene.add(this.rig,m);this.batM=BAT.clone();this.batM.visible=false;this.scene.add(this.batM);return this}
  async load(){const b=await buildBike(),m=await buildRider();if(this.dead)return;b.userData.tint(TINT[this.id]);m.userData.tint(TINT[this.id]);this.wear(b,m);this.show(false)}
  tagUp(){this.tag=document.createElement('div');this.tag.className='tag';this.tag.textContent=this.name;this.tag.hidden=true;document.body.append(this.tag)}
  // far riders skip the parts nobody can see: tyre knobs, spokes, then shadows
  detail(d){const k=d<16?0:d<40?1:2;if(k===this.lod||!this.rig)return;this.lod=k;for(const r of[this.rig,this.man])r.traverse(m=>{if(!m.isMesh)return;if(m.userData.fine)m.visible=k<1;m.castShadow=k<2})}
  show(v){if(this.rig){this.rig.visible=this.man.visible=v;if(!v)this.batM.visible=false}if(!v&&this.tag)this.tag.hidden=true}
  // o: where the bike is now. crash: is this rider off the bike
  draw(o,crash,dt){if(!this.rd)return;const U=this.bike.userData;
    if(crash){if(!this.rd.f)this.rd.startFall({...o,pr:o.pr||0});const q=this.rd.fall(dt);this.rig.position.copy(q.p);this.rig.rotation.set(q.pt,-q.y,-q.r);U.set(o);this.batM.visible=false;return}
    // In Helmet view keep extreme leans below the rider's eyes. Leave the
    // actual lean and steering intact for physics, other riders and replays.
    if(this.fp&&o===this.view){
      o=Object.assign(this.helmetPose??={},o);
      o.roll=.47*Math.tanh(o.roll/.47);
    }
    this.rd.f=null;placeRig(this.rig,o);U.set({...o,del:clamp(o.del*1.25,-.6,.6)});this.rig.updateMatrixWorld(true);o.atk=this.atk;o.hasBat=this.bat>0;this.rd.ride(o,Math.max(dt,.001));
    const b=this.batM,B=this.rd.batAt;b.visible=this.bat>0&&!!B&&!(this.fp&&B.back);if(b.visible){b.position.copy(B.p);b.quaternion.setFromUnitVectors(_u.set(0,0,-1),B.d)}}
  label(cam){if(!this.tag)return;const t=this.honk>0?this.name+': Ding ding!':this.name;if(t!==this.said){this.tag.textContent=this.said=t;this.tw=0}if(!this.rig||!this.rig.visible){this.tag.hidden=true;return}const p=this.rig.position.clone(),d=p.distanceTo(cam.position);p.y+=2.05;p.project(cam);const v=p.z>-1&&p.z<1&&d<40&&Math.abs(p.x)<1.05&&Math.abs(p.y)<1.05;this.tag.hidden=!v;if(v){this.lx=(p.x*.5+.5)*innerWidth;this.ly=(-p.y*.5+.5)*innerHeight}}
  drop(){this.dead=true;if(this.tag)this.tag.remove();if(this.rig){this.scene.remove(this.rig,this.man,this.batM);for(const r of[this.rig,this.man])r.traverse(m=>{if(m.isMesh){if(m.isInstancedMesh)m.dispose();if(m.isSkinnedMesh)m.skeleton.dispose();[].concat(m.material).forEach(k=>k.dispose())}})}}
}
// steering for computer riders
const botIn=(m,o={})=>{const la=m.s+3+m.v*.38,ln=(o.lane||0)+(o.ai?clamp(((o.lane||0)-T.e(m.x,m.s))*1.6,-1.6,1.6):0),tx=T.cx(la)+ln/Math.cos(T.ang(la)),w=Math.atan2(tx-m.x,la-m.s)-m.yaw,k=Math.max(...[4,9,14,20].map(d=>Math.abs(T.kap(m.s+d)))),G=(o.grip||8.2)*(TRAIL.grip||1);let vm=Math.min(o.top||99,Math.sqrt(G/Math.max(k,.012)));if(o.ai)for(let d=24;d<56;d+=5)vm=Math.min(vm,Math.sqrt(G/Math.max(Math.abs(T.kap(m.s+d)),.012)+6.5*(d-19))); // brake early for what is coming
  return{steer:clamp(w*2.2,-1,1),pedal:m.v<vm-1,brake:m.v>vm+1.5,ai:o.ai,vm}};

class Local extends Racer{ // runs its own physics
  constructor(...a){super(...a);this.sim=new Sim();this.acc=0;this.a=snap(this.sim);this.b=snap(this.sim);between(this.a,this.b,1,this.view)}
  start(e,s){Object.assign(this.sim,{hp:100,bst:.35,style:0,ev:[],clock:0});this.sim.reset(s,e);this.cut();this.bat=0;this.atk=null;this.done=0;this.stuck=0}
  cut(){this.acc=0;snap(this.sim,this.a);snap(this.sim,this.b);between(this.a,this.b,1,this.view);if(this.rd)this.rd.f=null}
  respawn(){const m=this.sim;m.reset(m.safe);m.vs=5*Math.cos(m.yaw);m.vx=5*Math.sin(m.yaw);m.hp=Math.max(m.hp,60);this.bat=0;this.atk=null;this.cut()}
  run(dt,inp){const m=this.sim,H=1/240;this.acc=Math.min(.06,this.acc+dt);while(this.acc>=H&&!m.crash){snap(m,this.a);m.step(H,inp);snap(m,this.b);this.acc-=H}between(this.a,this.b,m.crash?1:clamp(this.acc/H,0,1),this.view);this.view.pr=m.pr}
}
class Cpu extends Local{
  constructor(scene,id){super(scene,id,CPUS[id-1]);this.grip=[8.3,7.7,7.1,8.0,7.4,7.9,6.9][id-1];this.lane=this.home=0;this.calm=1;this.cool=2;this.tagUp();this.ready=this.load();this.seen=new WeakMap()}
  spots(h){if(!this.seen.has(h))this.seen.set(h,Math.random()<(h.p.t>1.5?.75:.4));return this.seen.get(h)} // some of them notice a trap you placed, most do not
  start(e,s){super.start(e,s);this.gone=this.goneT=this.honk=this.gap=0;this.lane=this.home=e;this.cool=2+Math.random()*2}
  think(dt,me,fight,go){const m=this.sim;if(!go)return{steer:0};if(this.done)return rollOut(m);const free=me===m,gap=free?0:m.s-me.s;this.cool-=dt;
    const near=!free&&!me.crash&&Math.abs(gap)<7;const goal=near&&this.cool<.6?clamp(T.e(me.x,me.s)+(T.e(m.x,m.s)<T.e(me.x,me.s)?-.95:.95),-1.7,1.7):m.s<40?this.home*(m.s<6?1:Math.min(1,1.15/Math.abs(this.home||1))):[-.5,.5,0,-.95,.95,-.25,.25][this.id-1];const jump=TRAIL.lips.some(l=>m.s>l-30&&m.s<l+2);let ln=this.fetch(T.dodge(m.s,clamp(goal,-1.25,1.25)*(jump?.3:1)),jump);for(const h of T.extra)if(m.s>h.a-20&&m.s<h.a+1.5&&ln>h.lo-.5&&ln<h.hi+.5&&this.spots(h))ln=Math.abs(h.lo-.55)<Math.abs(h.hi+.55)?h.lo-.55:h.hi+.55;this.lane+=(clamp(ln,-1.7,1.7)-this.lane)*Math.min(1,dt*2.4); // ease around things instead of swerving
    if(this.cool<0&&m.ground)for(const sd of[1,-1]){const f=fight.find(this,sd);if(f){if(f.B instanceof Cpu&&Math.random()<.75){this.cool=1.2;break}fight.swing(this,sd);this.cool=(1.3+Math.random()*2)*this.calm;break}}
    const i=botIn(m,{ai:1,lane:this.lane,grip:this.grip,top:gap>14?gap>32&&!TRAIL.gaps.some(j=>m.s>j[0]-65&&m.s<j[0]+j[1]+j[3])?gap>95?2.8:gap>55?4.6:7:9.5:gap>5?12.5:99}); // far ahead they soft pedal, so there is always somebody to race
    if(gap<-14){m.bst=.5;i.boost=Math.abs(T.kap(m.s+10))<.02&&i.vm>m.v+3}
    this.spend(i,dt,gap,jump);if(jump){i.boost=false;if(m.v>12.8)i.pedal=false;if(m.v>13.8)i.brake=true} // do not overshoot the jumps
    const lip=TRAIL.lips.find(l=>m.s>l-8&&m.s<l+20);if(lip!==this.lip){this.lip=lip;this.plan=lip&&Math.random()<.55?1+(Math.random()*3|0):0}
    if(lip){i.hop=m.s<lip+1;if(!m.ground&&this.plan&&m.high){i.pedal=i.brake=false;if(this.plan===1){i.brake=i.trick=m.flip<4}else if(this.plan===2){i.trick=m.spin<4;i.steer=i.trick?1:0}else i.trick=m.air<.7}}
    this.stuck=m.v<.8?this.stuck+dt:0;if(this.stuck>3)this.respawn();return i}
  respawn(){super.respawn();this.home=this.lane=0}
}
class Ghost extends Racer{ // a friend, drawn a tenth of a second behind so the movement stays smooth
  constructor(scene,id,name){super(scene,id,name);this.sim=this.view;this.buf=[];this.tagUp();this.ready=this.load()}
  clear(){this.buf=[];this.off=undefined;this.gone=this.goneT=this.honk=0;this.atk=null;this.bat=0;for(const k in this.view)delete this.view[k];if(this.rd)this.rd.f=null}
  push(t,d,f){const n=performance.now()-t;this.off=this.off===undefined?n:Math.min(n,this.off+.3);const B=this.buf;if(B.length&&t<=B[B.length-1].t)return;B.push({t,d,f});if(B.length>40)B.shift()}
  tick(dt,show){const B=this.buf,on=!!(show&&B.length&&this.rd&&!(this.gone&&(this.goneT+=dt)>1.6));this.show(on);if(!on)return;
    const rt=performance.now()-this.off-(this.late||110);while(B.length>2&&B[1].t<rt)B.shift();const a=B[0],b=B[1]||a,o=this.view,far=Math.abs(b.d[1]-a.d[1])>5;let k=b===a?0:clamp((rt-a.t)/(b.t-a.t),0,1);if(far)k=k<1?0:1;VK.forEach((n,i)=>o[n]=Math.abs(b.d[i]-a.d[i])>3&&n!=='s'&&n!=='x'?b.d[i]:lerp(a.d[i],b.d[i],k));
    const l=k<1?a:b,ex=clamp((rt-b.t)/1000,0,.25);if(ex>0&&!(b.f&4)){o.x+=o.vx*ex;o.s+=o.vs*ex;if(b.f&1)o.y=Math.max(o.y,T.g(o.x,o.s)-.1)}
    o.ground=!!(l.f&1);o.pedal=l.f&2?1:0;o.crash=l.f&4?1:0;o.cheer=l.f&8?1:0;this.bat=l.f&128?1:0;
    const at=l.f&48;if(at&&!this.was)this.atk=mkAtk(at&32?1:-1,l.f&128?'bat':l.f&64?'kick':'punch');this.was=at;if(this.atk&&(this.atk.t+=dt)>this.atk.d)this.atk=null;this.draw(o,!!o.crash,Math.min(dt,.05))}
}
const mkAtk=(side,kind)=>({side,kind,t:0,d:kind==='punch'?.46:.6,at:kind==='punch'?.15:.22,hit:0});
const flagsOf=(r,ended)=>{const m=r.sim;return(m.ground?1:0)|(m.pedal?2:0)|(m.crash?4:0)|(ended?8:0)|(r.atk?(r.atk.side<0?16:32):0)|(r.atk&&r.atk.kind==='kick'?64:0)|(r.bat>0?128:0)};

// Q hits left, E hits right. Close = punch, further = kick, holding a bat = swing it.
class Fight{
  constructor(on){this.on=on;this.all=[]}
  find(A,side){const m=A.sim,sy=Math.sin(m.yaw),cy=Math.cos(m.yaw);let best=null,bd=9;for(const B of this.all){const o=B.sim;if(B===A||o.crash||o.x===undefined||Math.abs(o.y-m.y)>1.5)continue;const dx=o.x-m.x,ds=o.s-m.s,lon=dx*sy+ds*cy,lat=(dx*cy-ds*sy)*side;if(lon<-1.5||lon>1.9||lat<-.12||lat>(A.bat?2.1:1.85))continue;const d=Math.hypot(lon*.6,lat);if(d<bd){bd=d;best={B,lat,lon}}}return best}
  swing(A,side){if(A.sim.crash||A.atk)return;const f=this.find(A,side),kind=A.bat?'bat':f&&f.lat>1.05?'kick':'punch';A.atk=mkAtk(side,kind);if(f&&f.lat>.8){const m=A.sim,p=Math.min(1.5,(f.lat-.7)*2)*side;m.vx+=Math.cos(m.yaw)*p;m.vs-=Math.sin(m.yaw)*p}this.on.swing(A,kind)}
  tick(A,dt){const k=A.atk;if(!k)return;k.t+=dt;if(!k.hit&&k.t>=k.at){k.hit=1;const f=this.find(A,k.side);if(f){const m=A.sim,[dmg,push]={punch:[26,2.0],kick:[22,3.7],bat:[48,3.2]}[k.kind],x=Math.cos(m.yaw)*k.side*push,s=-Math.sin(m.yaw)*k.side*push;if(k.kind==='bat')A.bat--;this.on.hit(A,f.B,{d:dmg,x,s,k:k.kind})}}if(k.t>k.d)A.atk=null}
}
let BAT=null;
async function buildBat(){const g=(await glb('bat.glb')).scene,m=noBlur(new THREE.MeshStandardMaterial({map:await tex('bat_d.webp',true),normalMap:await tex('bat_n.webp',false),roughness:.5}));m.color.setScalar(1.7);g.traverse(o=>{if(o.isMesh){o.material=m;o.castShadow=o.receiveShadow=true}});BAT=new THREE.Group();g.rotation.x=-Math.PI/2;g.position.set(0,0,-.13);BAT.add(g)} // grip at the middle, barrel pointing forward
// bats lying on the trail
class Pickups{
  constructor(scene){this.l=TRAIL.bats.map((s,i)=>{const e=i%2?.7:-.7,x=T.cx(s)+e,m=BAT.clone();m.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.emissive.set('#ffb060');o.material.emissiveIntensity=.25}});scene.add(m);return{s,x,y:T.g(x,s)+.75,m,on:true}})}
  reset(){for(const p of this.l)p.on=true}
  tick(t,racers,got){for(const p of this.l){p.m.visible=p.on;if(!p.on)continue;p.m.position.set(p.x,p.y+Math.sin(t*2.4+p.s)*.07,-p.s);p.m.rotation.set(.5,t*1.8,0);for(const r of racers){const m=r.sim;if(!m.crash&&!r.bat&&Math.abs(m.s-p.s)<1.3&&Math.abs(m.x-p.x)<1.15&&m.y<p.y+.6){r.bat=4;p.on=false;got(r);break}}}}
}
// Keep each name close to its rider. If both rows are taken, the HUD wins.
const tags=(list,hud)=>{
  const a=list.filter(r=>r.tag&&!r.tag.hidden).sort((p,q)=>q.ly-p.ly);
  if(!a.length)return;
  const zones=hud.tagZones().slice();
  for(const r of a){
    if(!r.tw||r.font!==document.fonts.status){
      r.tw=r.tag.offsetWidth;r.th=r.tag.offsetHeight;r.font=document.fonts.status
    }
    const left=r.lx-r.tw/2,right=left+r.tw;
    let bottom=r.ly,placed=false;
    for(let i=0;i<2;i++,bottom-=r.th+4){
      const top=bottom-r.th;
      if(left<4||right>innerWidth-4||top<4||bottom>innerHeight-4)break;
      if(zones.some(b=>left<b.right+3&&right>b.left-3&&top<b.bottom+3&&bottom>b.top-3))continue;
      zones.push({left,right,top,bottom});
      r.tag.style.transform=`translate(${left}px,${top}px)`;placed=true;break
    }
    if(!placed)r.tag.hidden=true
  }
};
