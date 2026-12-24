// Rooms: one person hosts, friends join with a code. Browsers talk to each other directly; PeerJS's free public service only introduces them.
const NETF=['x','s','y','yaw','pitch','roll','cf','cr','del','spinF','spinR','crank','v','vx','vy','vs','steer','bp','hit','pre'];
const TINT=[null,'#1f66c4','#d9a514','#2f8f4a'],MAXR=4,ABC='ABCDEFGHJKLMNPQRSTUVWXYZ',PRE='scree-forest-1-';
const cleanName=(n,i)=>String(n||'').replace(/[^\p{L}\p{N} ._'-]/gu,'').trim().slice(0,14)||'Rider '+(i+1);

class Net{
  constructor(on){this.on=on;this.reset()}
  reset(){this.peer=null;this.isHost=false;this.id=0;this.code='';this.list=[];this.con=new Map();this.racing=false;this.up=null;clearInterval(this.hb)}
  get live(){return!!this.code}
  async lib(){if(window.Peer)return;await new Promise((y,x)=>{const s=document.createElement('script');s.src='vendor/peerjs.js';s.onload=y;s.onerror=()=>x(new Error('Could not load the online part of the game. Check your internet and try again.'));document.body.append(s)})}
  peerOpen(id){return new Promise((y,x)=>{const p=new Peer(id,{debug:0}),t=setTimeout(()=>{p.destroy();x(new Error('Could not reach the room service. Check your internet and try again.'))},12000);p.once('open',()=>{clearTimeout(t);y(p)});p.once('error',e=>{clearTimeout(t);p.destroy();x(e)})})}
  beat(){this.hb=setInterval(()=>{const n=performance.now();for(const c of this.isHost?this.con.values():[this.up])if(c){this.tx(c,{k:'p'});if(n-c.seen>15000)this.lost(c)}},2000)}
  tx(c,m){try{if(c.open)c.send(m)}catch(e){}}
  all(m,but){for(const c of this.con.values())if(c!==but&&c.rid)this.tx(c,m)}
  async host(name){this.leave();await this.lib();const me=this.tok={};let p,code;
    for(let i=0;!p;i++){code=Array.from(crypto.getRandomValues(new Uint8Array(5)),v=>ABC[v%24]).join('');try{p=await this.peerOpen(PRE+code)}catch(e){if(e.type!=='unavailable-id'||i>4)throw this.say(e)}}
    if(this.tok!==me){p.destroy();return}this.peer=p;this.code=code;this.isHost=true;this.list=[[0,cleanName(name,0)]];this.beat();
    p.on('connection',c=>{c.seen=performance.now();c.on('data',m=>this.fromGuest(c,m));c.on('close',()=>this.lost(c));c.on('error',()=>this.lost(c));this.con.set(c.connectionId,c)});
    p.on('disconnected',()=>setTimeout(()=>{if(this.peer===p&&!p.destroyed)p.reconnect()},1500));p.on('error',()=>{});this.on.list()}
  fromGuest(c,m){c.seen=performance.now();if(!m||typeof m!=='object')return;
    if(m.k==='hi'&&!c.rid){const id=[1,2,3].find(i=>!this.list.some(r=>r[0]===i));if(!id){this.tx(c,{k:'full'});return}c.rid=id;this.list.push([id,cleanName(m.n,id)]);this.list.sort((a,b)=>a[0]-b[0]);this.tx(c,{k:'ok',i:id});this.sendList();return}
    if(!c.rid)return;if(m.k==='s'||m.k==='fin'){m={...m,i:c.rid};this.all(m,c);this.take(m)}}
  sendList(){this.all({k:'list',l:this.list,r:this.racing});this.on.list()}
  lost(c){if(this.isHost){if(!this.con.delete(c.connectionId))return;try{c.close()}catch(e){}if(c.rid){this.list=this.list.filter(r=>r[0]!==c.rid);this.sendList()}}else if(c===this.up&&this.code){this.leave();this.on.end('The host left the room.')}}
  say(e){const t=e&&e.type;return t==='peer-unavailable'?new Error('No room with that code. Check it with your friend.'):t?new Error('Could not reach the room service. Check your internet and try again.'):e}
  async join(code,name){this.leave();await this.lib();const me=this.tok={};let p;try{p=await this.peerOpen(undefined)}catch(e){throw this.say(e)}
    if(this.tok!==me){p.destroy();return}
    try{await new Promise((y,x)=>{const t=setTimeout(()=>x(new Error('Found the room but could not connect. A strict office or mobile network can block this. Try another Wi-Fi.')),20000),fin=f=>v=>{clearTimeout(t);f(v)};
      p.on('error',e=>fin(x)(this.say(e)));const c=p.connect(PRE+code,{serialization:'json'});this.up=c;c.seen=performance.now();
      c.on('open',()=>this.tx(c,{k:'hi',n:name}));c.on('close',()=>{fin(x)(new Error('The room closed.'));this.lost(c)});
      c.on('data',m=>{c.seen=performance.now();if(!m||typeof m!=='object')return;if(m.k==='full')fin(x)(new Error('That room is full. It holds '+MAXR+' riders.'));else if(m.k==='ok'){this.id=m.i|0;this.code=code;this.peer=p;fin(y)()}else if(m.k==='list'){this.list=(Array.isArray(m.l)?m.l:[]).slice(0,MAXR).map(r=>[clamp(r[0]|0,0,3),cleanName(r[1],r[0]|0)]);this.racing=!!m.r;this.on.list()}else this.take(m)})})}
    catch(e){p.destroy();this.up=null;throw e}
    if(this.tok!==me){p.destroy();return}this.beat();this.on.list()}
  take(m){const i=m.i|0;if(m.k==='go')this.on.go(m.l.map(Number));else if(m.k==='fin'&&isFinite(m.t))this.on.fin(i,+m.t);else if(m.k==='s'&&Array.isArray(m.d)&&m.d.length===NETF.length&&m.d.every(Number.isFinite)&&isFinite(m.t))this.on.state(i,+m.t,m.d,m.f|0)}
  start(){const l=this.list.map(r=>r[0]);this.racing=true;this.all({k:'go',l});this.on.go(l);this.sendList()}
  out(m){m.i=this.id;if(this.isHost)this.all(m);else if(this.up)this.tx(this.up,m)}
  state(o,ended){this.out({k:'s',t:Math.round(performance.now()),d:NETF.map(k=>+(+o[k]||0).toFixed(3)),f:(o.ground?1:0)|(o.pedal?2:0)|(o.crash?4:0)|(ended?8:0)})}
  leave(){this.tok=null;const p=this.peer;this.reset();if(p)p.destroy()}
}

// A friend's rider, drawn a tenth of a second behind so the movement stays smooth
class Ghost{
  constructor(scene,id,name){this.id=id;this.name=name;this.scene=scene;this.o={crash:0};this.buf=[];this.tag=document.createElement('div');this.tag.className='tag';this.tag.textContent=name;document.body.append(this.tag);this.tag.hidden=true;this.ready=this.load()}
  async load(){const b=await buildBike(),m=await buildRider();if(this.dead)return;b.userData.tint(TINT[this.id]);m.userData.tint(TINT[this.id]);this.rig=new THREE.Group();this.rig.rotation.order='YXZ';b.position.z=-.07;this.rig.add(b);this.bike=b;this.man=m;this.rd=new Rider(b,m);this.rig.visible=m.visible=false;this.scene.add(this.rig,m)}
  clear(){this.buf=[];this.off=undefined;this.o={crash:0};if(this.rd)this.rd.f=null}
  push(t,d,f){const n=performance.now()-t;this.off=this.off===undefined?n:Math.min(n,this.off+.3);const B=this.buf;if(B.length&&t<=B[B.length-1].t)return;B.push({t,d,f});if(B.length>40)B.shift()}
  tick(dt,show){const B=this.buf,on=!!(show&&B.length&&this.rd);if(this.rig)this.rig.visible=this.man.visible=on;if(!on){this.tag.hidden=true;return}
    const rt=performance.now()-this.off-110;while(B.length>2&&B[1].t<rt)B.shift();const a=B[0],b=B[1]||a,o=this.o,far=Math.abs(b.d[1]-a.d[1])>5;let k=b===a?0:clamp((rt-a.t)/(b.t-a.t),0,1);if(far)k=k<1?0:1;NETF.forEach((n,i)=>o[n]=lerp(a.d[i],b.d[i],k));
    const l=k<1?a:b,ex=clamp((rt-b.t)/1000,0,.25);if(ex>0&&!(b.f&4)){o.x+=o.vx*ex;o.s+=o.vs*ex;if(b.f&1)o.y=Math.max(o.y,T.g(o.x,o.s)-.1)}
    o.ground=!!(l.f&1);o.pedal=l.f&2?1:0;o.ended=!!(l.f&8);const c=!!(l.f&4);if(!c&&o.crash){o.crash=0;this.rd.f=null}
    if(c){if(!this.rd.f)this.rd.startFall({...o,pr:0});o.crash=1;const q=this.rd.fall(Math.min(dt,.05));this.rig.position.copy(q.p);this.rig.rotation.set(q.pt,-q.y,-q.r);this.bike.userData.set(o)}
    else{this.rig.position.set(o.x,o.y,-o.s);this.rig.rotation.set(o.pitch,-o.yaw,-o.roll);this.bike.userData.set({...o,del:clamp(o.del*1.25,-.6,.6)});this.rig.updateMatrixWorld(true);this.rd.ride(o,Math.max(dt,.001))}}
  label(cam){if(!this.rig||!this.rig.visible){this.tag.hidden=true;return}const p=this.rig.position.clone();const d=p.distanceTo(cam.position);p.y+=2.05;p.project(cam);const v=p.z<1&&d<90&&Math.abs(p.x)<1.05&&Math.abs(p.y)<1.05;this.tag.hidden=!v;if(v)this.tag.style.transform=`translate(${(p.x*.5+.5)*innerWidth}px,${(-p.y*.5+.5)*innerHeight}px) translate(-50%,-100%)`}
  drop(){this.dead=true;this.tag.remove();if(this.rig){this.scene.remove(this.rig,this.man);for(const r of[this.rig,this.man])r.traverse(m=>{if(m.isMesh){m.geometry.dispose();[].concat(m.material).forEach(k=>k.dispose())}})}}
}
