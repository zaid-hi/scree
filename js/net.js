// Rooms: one person hosts, friends join with a code. Browsers talk to each other directly; PeerJS's free public service only introduces them.
const MAXR=8,ABC='ABCDEFGHJKLMNPQRSTUVWXYZ',PRE='scree-ride-5-';
// one rider's state as 60 bytes of text: positions exact, the rest to a thousandth
const WIDE=['x','s','y','spinF','spinR','crank'],PK=new DataView(new ArrayBuffer(60));
const pack=o=>{let p=0;for(const k of VK){const v=+o[k]||0;if(WIDE.includes(k)){PK.setFloat32(p,v);p+=4}else{PK.setInt16(p,clamp(Math.round(v*(k==='hp'?100:1000)),-32768,32767));p+=2}}return btoa(String.fromCharCode(...new Uint8Array(PK.buffer)))};
const unpack=t=>{if(typeof t!=='string'||t.length!==80)return null;let b;try{b=atob(t)}catch(e){return null}const q=new DataView(Uint8Array.from(b,c=>c.charCodeAt(0)).buffer);let p=0;return VK.map(k=>{if(WIDE.includes(k)){p+=4;return q.getFloat32(p-4)}p+=2;return q.getInt16(p-2)/(k==='hp'?100:1000)})};
const cleanName=(n,i)=>String(n||'').replace(/[^\p{L}\p{M}\p{N} ._'-]/gu,'').trim().slice(0,14)||'Rider '+(i+1);

const cleanTrap=q=>Array.isArray(q)&&q.length>=3&&q.slice(0,3).every(Number.isFinite)?[clamp(q[0]|0,0,4),clamp(q[1],0,T.len),clamp(q[2],-1.35,1.35)]:null;
class Net{
  constructor(on){this.on=on;this.reset()}
  reset(){this.peer=null;this.isHost=false;this.id=0;this.code='';this.list=[];this.con=new Map();this.racing=false;this.up=null;this.box=new Map();this.sent=0;this.ko=false;this.traps=new Map();this.dropT=new Map();this.soon=0;this.open=true;clearTimeout(this.goT);clearInterval(this.hb)}
  get live(){return!!this.code}
  async lib(){if(window.Peer)return;await new Promise((y,x)=>{const s=document.createElement('script');s.src='vendor/peerjs.js';s.onload=y;s.onerror=()=>x(new Error('Could not load the online part of the game. Check your internet and try again.'));document.body.append(s)})}
  peerOpen(id){return new Promise((y,x)=>{const p=new Peer(id,{debug:0}),t=setTimeout(()=>{p.destroy();x(new Error('Could not reach the room service. Check your internet and try again.'))},12000);const bad=e=>{clearTimeout(t);p.destroy();x(e)};p.once('open',()=>{clearTimeout(t);p.off('error',bad);y(p)});p.once('error',bad)})}
  beat(){this.hb=setInterval(()=>{const n=performance.now();for(const c of this.isHost?this.con.values():[this.up])if(c){this.tx(c,{k:'p'});if(n-c.seen>15000)this.lost(c)}},2000)}
  tx(c,m){try{if(c.open)c.send(m)}catch(e){}}
  all(m,but){for(const c of this.con.values())if(c!==but&&c.rid)this.tx(c,m)}
  async host(name,want,tries=1){this.leave();await this.lib();const me=this.tok={};let p,code;
    // a code we want, so old invites keep working. The room service can take a few seconds to let go of it
    for(let i=0;want&&!p;i++){try{p=await this.peerOpen(PRE+want);code=want}catch(e){if(e.type!=='unavailable-id')throw this.say(e);if(i>=tries-1)throw Object.assign(new Error('That room is busy. Try again.'),{busy:1});await new Promise(r=>setTimeout(r,1300))}if(this.tok!==me){if(p)p.destroy();return}}
    for(let i=0;!p;i++){code=Array.from(crypto.getRandomValues(new Uint8Array(5)),v=>ABC[v%24]).join('');try{p=await this.peerOpen(PRE+code)}catch(e){if(e.type!=='unavailable-id'||i>4)throw this.say(e)}}
    if(this.tok!==me){p.destroy();return}this.peer=p;this.code=code;this.isHost=true;this.list=[[0,cleanName(name,0),0,0,this.won(name)]];this.beat();
    p.on('connection',c=>{c.seen=performance.now();c.on('data',m=>this.fromGuest(c,m));c.on('close',()=>this.lost(c));c.on('error',()=>this.lost(c));this.con.set(c.connectionId,c)});
    p.on('disconnected',()=>setTimeout(()=>{if(this.peer===p&&!p.destroyed)p.reconnect()},1500));p.on('error',e=>{if(e.type==='unavailable-id'&&this.peer===p&&this.list.length<2){const me=this.list[0];this.leave();this.on.move(code,1,[[0,'Somebody else',0,0,0],me],false)}});this.on.list()}
  fromGuest(c,m){c.seen=performance.now();if(!m||typeof m!=='object')return;
    if(m.k==='hi'&&!c.rid){if(m.m!==MAPID){this.tx(c,{k:'map',m:MAPID});return}const id=[1,2,3,4,5,6,7].find(i=>!this.list.some(r=>r[0]===i));if(!id){this.tx(c,{k:'full'});return}c.rid=id;this.list.push([id,cleanName(m.n,id),0,0,this.won(m.n,id)]);this.list.sort((a,b)=>a[0]-b[0]);this.tx(c,{k:'ok',i:id});this.sendList();return}
    if(!c.rid)return;if(m.k==='s'){this.relay(c.rid,m);this.take({...m,i:c.rid});return}if(m.k==='tr'){this.setTrap(c.rid,cleanTrap(m.q));return}if(m.k==='rdy'){this.mark(c.rid,m.v|0);return}
    if(m.k==='drop'){const n=performance.now();if(!cleanTrap(m.q)||n-(this.dropT.get(c.rid)||-1e5)<4500)return;this.dropT.set(c.rid,n)}
    if(['fin','hit','ko','drop','horn','quit'].includes(m.k)){m={...m,i:c.rid};this.all(m,c);this.take(m)}}
  setTrap(i,q){if(q)this.traps.set(i,q);else this.traps.delete(i);const r=this.list.find(r=>r[0]===i);if(r)r[2]=q?1:0;this.sendList()}
  myTrap(q){if(this.isHost)this.setTrap(0,q);else this.out({k:'tr',q})}
  mode(ko){this.ko=ko;this.sendList()}
  // where each rider is: 0 in the lobby, 1 ready, 2 on the hill, 3 looking at the results
  mark(i,v){const r=this.list.find(r=>r[0]===i);if(!r||r[3]===v)return;r[3]=clamp(v,0,3);this.sendList()}
  ready(v){if(this.isHost)this.mark(0,v);else{const r=this.list.find(r=>r[0]===this.id);if(r&&r[3]===v)return;if(r)r[3]=v;this.out({k:'rdy',v});this.on.list()}}
  get mine(){const r=this.list.find(r=>r[0]===this.id);return r?r[3]|0:0}
  // everyone ready: off you go in three seconds, unless somebody changes their mind or walks in
  check(){const all=this.list.length>1&&this.list.every(r=>r[3]===1);if(all&&!this.goT){this.soon=1;this.goT=setTimeout(()=>{this.goT=0;this.start()},3000)}else if(!all&&this.goT){clearTimeout(this.goT);this.goT=0;this.soon=0}}
  keep(){try{sessionStorage.setItem('scree-wins',JSON.stringify({...JSON.parse(sessionStorage.getItem('scree-wins')||'{}'),...Object.fromEntries(this.list.map(r=>[r[1],r[4]|0]))}))}catch(e){}}
  won(n,i=0){let w={};try{w=JSON.parse(sessionStorage.getItem('scree-wins')||'{}')||{}}catch(e){}return w[cleanName(n,i)]|0}
  win(i){const r=this.list.find(r=>r[0]===i);if(r)r[4]=(r[4]|0)+1;this.keep()}
  // the host picks another map: everybody loads it and meets again in the same room
  setMap(m){if(!this.isHost||!MAPS[m]||m===MAPID)return;this.all({k:'map',m});this.on.map(this.code,m,true)}
  // the host gathers everyone's movement and sends it round in one parcel, about 23 times a second
  relay(i,m){this.box.set(i,[i,m.t,m.d,m.f]);const n=performance.now();if(n-this.sent<40)return;this.sent=n;this.all({k:'S',l:[...this.box.values()]});this.box.clear()}
  sendList(){this.check();this.all({k:'list',l:this.list,r:this.racing,ko:this.ko,s:this.soon,o:this.open?1:0});this.on.list()}
  lost(c){if(this.isHost){if(!this.con.delete(c.connectionId))return;try{c.close()}catch(e){}if(c.rid){this.list=this.list.filter(r=>r[0]!==c.rid);this.traps.delete(c.rid);this.sendList()}}else if(c===this.up&&this.code){const code=this.code,l=this.list.filter(r=>r[0]!==0),me=this.id,ko=this.ko,op=this.open;this.keep();this.leave();this.on.move(code,l.findIndex(r=>r[0]===me),l,ko,op)}}
  say(e){const t=e&&e.type;return t==='peer-unavailable'?Object.assign(new Error('Nobody is in that room right now. Check the code, or open your own.'),{none:1}):t?new Error('Could not reach the room service. Check your internet and try again.'):e}
  // get into a room by its code: join it if somebody is there, open it if nobody is
  async enter(code,name){const my=this.bk={};for(let i=0;i<4;i++){try{return await this.host(name,code)}catch(e){if(!e.busy||this.bk!==my)throw e}try{return await this.join(code,name)}catch(e){if(!e.none||this.bk!==my)throw e}await new Promise(r=>setTimeout(r,700))}throw new Error('Could not get into that room. Try again.')}
  // the room is moving to somebody else or loading another map: keep knocking
  async back(code,name,secs=150){let k=0;const t=performance.now(),my=this.bk={};for(;;){try{return await this.join(code,name,k++%2?20000:8000)}catch(e){if(this.bk!==my)return;if(performance.now()-t>secs*1e3)throw e;await new Promise(r=>setTimeout(r,1200))}if(this.bk!==my)return}}
  // we lost the host: the next rider opens the same code, the others knock. If nobody has it after a while the one after that opens it. The room service holds the code of a host who vanished for about 100 seconds
  async regroup(code,name,i,secs=140){const t=performance.now(),my=this.bk={};for(let k=0;;k++){const s=(performance.now()-t)/1e3;if(s>=i*5)try{return await this.host(name,code)}catch(e){if(this.bk!==my)return;if(!e.busy&&s>secs)throw e}
    if(this.bk!==my)return;try{return await this.join(code,name,k%2?20000:8000)}catch(e){if(this.bk!==my)return;if(s>secs)throw e}await new Promise(r=>setTimeout(r,1000));if(this.bk!==my)return}}
  stop(){this.bk=null;this.leave()}
  async join(code,name,ms=20000){this.leave();await this.lib();const me=this.tok={};let p;try{p=await this.peerOpen(undefined)}catch(e){throw this.say(e)}
    if(this.tok!==me){p.destroy();return}
    try{await new Promise((y,x)=>{const t=setTimeout(()=>x(new Error('Found the room but could not connect. A strict office or mobile network can block this. Try another Wi-Fi.')),ms),fin=f=>v=>{clearTimeout(t);f(v)};
      p.on('error',e=>fin(x)(this.say(e)));const c=p.connect(PRE+code,{serialization:'json'});this.up=c;c.seen=performance.now();
      c.on('open',()=>this.tx(c,{k:'hi',n:name,m:MAPID}));c.on('close',()=>{fin(x)(new Error('The room closed.'));this.lost(c)});
      c.on('data',m=>{c.seen=performance.now();if(!m||typeof m!=='object')return;if(m.k==='map'&&MAPS[m.m])this.on.map(code,m.m);else if(m.k==='full')fin(x)(new Error('That room is full. It holds '+MAXR+' riders.'));else if(m.k==='ok'){this.id=m.i|0;this.code=code;this.peer=p;fin(y)()}else if(m.k==='list'){this.list=(Array.isArray(m.l)?m.l:[]).slice(0,MAXR).map(r=>[clamp(r[0]|0,0,MAXR-1),cleanName(r[1],r[0]|0),r[2]?1:0,clamp(r[3]|0,0,3),clamp(r[4]|0,0,999)]);this.racing=!!m.r;this.ko=!!m.ko;this.soon=m.s?1:0;this.open=m.o!==0;this.on.list()}else this.take(m)})})}
    catch(e){p.destroy();this.up=null;throw e}
    if(this.tok!==me){p.destroy();return}this.beat();this.on.list()}
  take(m){const i=m.i|0;if(m.k==='go'&&Array.isArray(m.l))this.on.go(m.l.map(Number).filter(i=>i>=0&&i<MAXR).slice(0,MAXR),(Array.isArray(m.tr)?m.tr:[]).slice(0,MAXR).filter(r=>Array.isArray(r)&&cleanTrap(r[1])).map(r=>[r[0]|0,cleanTrap(r[1])]),!!m.ko);else if(m.k==='S'&&Array.isArray(m.l)){for(const r of m.l.slice(0,MAXR))if(Array.isArray(r)&&r[0]!==this.id)this.take({k:'s',i:r[0],t:r[1],d:r[2],f:r[3]})}else if(m.k==='fin'&&isFinite(m.t))this.on.fin(i,+m.t);else if(m.k==='hit'&&[m.d,m.x,m.s].every(Number.isFinite))this.on.hit(i,m.to|0,{d:clamp(m.d,0,50),x:clamp(m.x,-5,5),s:clamp(m.s,-5,5),k:m.h==='bat'?'bat':m.h==='kick'?'kick':'punch'});else if(m.k==='ko')this.on.ko(m.b|0,i,!!m.w);else if(m.k==='out')this.on.out(m.o|0);else if(m.k==='horn')this.on.horn(i);else if(m.k==='quit')this.on.quit(i);else if(m.k==='drop'&&cleanTrap(m.q))this.on.drop(i,cleanTrap(m.q));
    else if(m.k==='s'&&isFinite(m.t)){const d=unpack(m.d);if(d&&d.every(Number.isFinite))this.on.state(i,+m.t,d,m.f|0)}}
  start(){const l=this.list.map(r=>r[0]),at=[],tr=[];for(const[i,q]of this.traps){const s=T.fit(q[1],at);if(s!==null&&l.includes(i)){at.push(s);tr.push([i,[q[0],s,q[2]]])}} // two riders picked the same spot: slide one along
    this.traps.clear();clearTimeout(this.goT);this.goT=0;this.soon=0;for(const r of this.list){r[2]=0;r[3]=2}this.racing=true;this.all({k:'go',l,tr,ko:this.ko});this.on.go(l,tr,this.ko);this.sendList()}
  out(m){m.i=this.id;if(this.isHost)this.all(m);else if(this.up)this.tx(this.up,m)}
  state(o,f){const m={k:'s',t:Math.round(performance.now()),d:pack(o),f};if(this.isHost)this.relay(0,m);else this.out(m)}
  leave(){this.tok=null;const p=this.peer;this.reset();if(p)p.destroy()}
}
