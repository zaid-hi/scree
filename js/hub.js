// Fastest times and the list of open rooms, with no server of our own and no account.
// Times: each player signs their own row (the key is made in the browser) and leaves it on five public Nostr relays. A copied row still
//   counts, so anyone who opens the game puts back rows a relay has lost, but nobody can change someone else's.
// Rooms: the host calls out every few seconds on two public MQTT brokers. A room not heard from for 25 seconds is gone.
// Everything here fails quietly. Without internet the game plays as before and the times saved on this computer still show.
(()=>{
const FLOOR={forest:30,canyon:32,snow:34},SLOWEST=900; // seconds. The quickest a bike with endless boost got down was 50, 46 and 43
const RELAYS=['wss://nos.lol','wss://relay.primal.net','wss://nostr-01.yakihonne.com','wss://relay.ditto.pub','wss://relay.nostr.net']; // all five still had rows from two years ago when picked (December 2026)
const BROKERS=['wss://broker.hivemq.com:8884/mqtt','wss://broker.emqx.io:8084/mqtt'];
const HIDE=new Set([]); // ids of rows nobody should see (a rude name, a faked time)
const KIND=30078,KEEP=50,PAGE=500,GONE=25000,BEAT=6000,ABC=/^[A-HJ-NP-Z]{5}$/;
const te=new TextEncoder,td=new TextDecoder,own=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
const tidy=n=>Array.from((typeof n==='string'?n:'').slice(0,200).normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._'-]/gu,'').replace(/ +/g,' ').trim()).slice(0,14).join('').trim()||'Rider';
const okTime=(map,t)=>typeof t==='number'&&Number.isFinite(t)&&t>=FLOOR[map]&&t<=SLOWEST;

// ---- signing a row (BIP 340, which is what the relays check)
const P=2n**256n-2n**32n-977n,N=0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141n,G=[0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798n,0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8n,1n];
const md=(a,m=P)=>{const r=a%m;return r<0n?r+m:r},inv=a=>{let x=md(a),y=P,u=1n,v=0n;while(x>1n){const q=y/x;[x,y]=[y-q*x,x];[u,v]=[v-q*u,u]}return md(u)};
const dbl=([x,y,z])=>{const a=md(x*x),b=md(y*y),c=md(b*b),d=md(2n*((x+b)*(x+b)-a-c)),e=3n*a,X=md(e*e-2n*d);return[X,md(e*(d-X)-8n*c),md(2n*y*z)]};
const add=(p,q)=>{if(!p)return q;const[a,b,c]=p,[d,e,f]=q,s=md(c*c),t=md(f*f),u=md(a*t),h=md(d*s-u),v=md(b*f*t),r=md(e*c*s-v),hh=md(h*h),hhh=md(h*hh),w=md(u*hh),X=md(r*r-hhh-2n*w);return[X,md(r*(w-X)-v*hhh),md(c*f*h)]};
const mul=k=>{let r=null,b=G;for(;k;k>>=1n){if(k&1n)r=add(r,b);b=dbl(b)}const i=inv(r[2]),j=md(i*i);return[md(r[0]*j),md(r[1]*j*i)]};
const hex=b=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join(''),un=h=>Uint8Array.from(h.match(/../g),x=>parseInt(x,16)),num=b=>BigInt('0x'+hex(b)),h64=n=>n.toString(16).padStart(64,'0'),rnd=n=>crypto.getRandomValues(new Uint8Array(n));
const sha=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b)),cat=(...a)=>Uint8Array.from(a.flatMap(x=>[...x])),tagged=async(t,...m)=>{const h=await sha(te.encode(t));return sha(cat(h,h,...m))};
const pubOf=sk=>h64(mul(num(un(sk)))[0]),newKey=()=>{for(;;){const b=rnd(32),n=num(b);if(n>0n&&n<N)return hex(b)}};
async function sign(sk,kind,tags,content,at){
  const d0=num(un(sk)),[x,y]=mul(d0),d=y&1n?N-d0:d0,pubkey=h64(x),px=un(pubkey),id=await sha(te.encode(JSON.stringify([0,pubkey,at,kind,tags,content])));
  const k0=num(await tagged('BIP0340/nonce',un(h64(d^num(await tagged('BIP0340/aux',rnd(32))))),px,id))%N,[rx,ry]=mul(k0),k=ry&1n?N-k0:k0,e=num(await tagged('BIP0340/challenge',un(h64(rx)),px,id))%N;
  return{id:hex(id),pubkey,created_at:at,kind,tags,content,sig:h64(rx)+h64((k+e*d)%N)}}

// ---- a websocket that comes back by itself, waiting longer each time it fails
class Line{
  constructor(url,proto,on){this.url=url;this.proto=proto;this.on=on;this.tries=0;this.up=this.dead=false;this.go()}
  go(){clearTimeout(this.t);if(this.dead)return;let w;try{w=this.w=this.proto?new WebSocket(this.url,this.proto):new WebSocket(this.url)}catch(e){this.w=null;this.again();return}
    w.binaryType='arraybuffer';this.t=setTimeout(()=>w.close(),12000);this.heard=Date.now();
    w.onopen=()=>{if(this.w===w)this.on.open(this)};w.onmessage=e=>{if(this.w!==w)return;this.heard=Date.now();try{this.on.msg(this,e.data)}catch(x){}};
    w.onclose=()=>{if(this.w!==w)return;clearTimeout(this.t);this.w=null;if(this.up&&Date.now()-this.at>30000)this.tries=0;this.up=false;this.again();this.on.change()}}
  ready(){clearTimeout(this.t);this.up=true;this.at=Date.now();this.on.change()}
  again(){if(!this.dead)this.t=setTimeout(()=>this.go(),Math.min(60000,2500*2**this.tries++)*(.75+Math.random()*.5))}
  now(){if(!this.w&&!this.dead){this.tries=0;this.go()}}
  send(d){try{if(this.w&&this.w.readyState===1)this.w.send(d)}catch(e){}}
  stop(){this.dead=true;clearTimeout(this.t);const w=this.w;this.w=null;this.up=false;if(w)try{w.close()}catch(e){}}
}

// ---- just enough MQTT 3.1.1: connect with a last will, subscribe, publish, ping
const str=t=>{const b=te.encode(t);return[b.length>>8,b.length&255,...b]},pack=(h,b)=>{const l=[];let n=b.length;do{l.push(n%128|(n>127?128:0));n>>=7}while(n);return Uint8Array.from([h,...l,...b])};
const mqtt={hello:(id,will)=>pack(16,[...str('MQTT'),4,6,0,120,...str(id),...str(will),0,0]),sub:t=>pack(130,[0,1,...str(t),0]),pub:(t,m)=>pack(48,[...str(t),...te.encode(m)]),ping:Uint8Array.of(192,0)};
// cut what arrived into whole packets; a packet can come in pieces
function packets(l,data,f){if(!(data instanceof ArrayBuffer))return;let b=new Uint8Array(data);if(l.rest&&l.rest.length)b=cat(l.rest,b);if(b.length>65536){l.rest=null;l.w.close();return}let o=0;
  for(;;){let n=0,m=1,p=o+1,v=128;while(v&128&&p<b.length&&p<o+5){v=b[p++];n+=(v&127)*m;m*=128}if(p>b.length||v&128){if(p>=o+5){l.rest=null;l.w.close();return}break}if(p+n>b.length)break;f(b[o],b.subarray(p,p+n));o=p+n}l.rest=b.slice(o)}

class Hub{
  constructor({onScores,onRooms,space}={}){this.onScores=onScores||(()=>{});this.onRooms=onRooms||(()=>{});
    this.space=/^[\w-]{3,40}$/.test(space||'')?space:'scree-1'; // change to scree-2 to start everyone on an empty board
    this.box='scree-hub:'+this.space;this.rows={};this.mine={};this.name='Rider';this.sk='';this.id='';this.job=Promise.resolve();this.lines=[];this.brk=[];this.wait={};
    for(const m in FLOOR)this.rows[m]=new Map();this.open=new Map();this.room=null;this.cid=hex(rnd(6));this.shown='off[]';this.load();this.keep()}
  get on(){return this.lines.length>0}
  way(l){return l.some(x=>x.up)?'on':!l.length||l.every(x=>x.tries>0)?'off':'connecting'}
  get state(){return this.way([...this.lines,...this.brk])}
  get scoreState(){return this.way(this.lines)}
  get roomState(){return this.way(this.brk)}

  start(){if(this.on)return;
    const change=()=>this.stateChanged();
    this.lines=RELAYS.map(u=>new Line(u,null,{change,open:l=>this.askTimes(l),msg:(l,d)=>this.fromRelay(l,d)}));
    this.brk=BROKERS.map((u,i)=>{const l=new Line(u,'mqtt',{change,open:l=>{l.rest=null;l.send(mqtt.hello('scree'+this.cid,this.space+'/room/'+this.cid))},msg:(l,d)=>packets(l,d,(h,b)=>this.fromBroker(l,h,b))});l.i=i;return l});
    this.clock=setInterval(()=>this.tick(),2000);
    if(!this.bound){this.bound=true;addEventListener('online',()=>{for(const l of[...this.lines,...this.brk])l.now()});addEventListener('pagehide',()=>{if(this.on){this.stop();this.slept=true}});addEventListener('pageshow',e=>{if(e.persisted&&this.slept)this.start()})}
    this.slept=false;for(const m in FLOOR)this.post(m)}
  stop(){this.announce(null);clearInterval(this.clock);clearTimeout(this.mendT);for(const l of[...this.lines,...this.brk])l.stop();this.lines=[];this.brk=[];this.open.clear();this.stateChanged()}
  stateChanged(){if(this.scoreState!==this.was){this.was=this.scoreState;for(const m in FLOOR)this.tell(m)}this.tellRooms()}

  // ---- times saved on this computer
  load(){let o={};try{o=JSON.parse(localStorage.getItem(this.box)||'{}')||{}}catch(e){}
    if(/^[0-9a-f]{64}$/.test(o.sk||'')&&o.sk!==this.sk){this.sk=o.sk;try{this.id=pubOf(o.sk)}catch(e){this.sk=''}}if(!this.sk){this.sk=newKey();this.id=pubOf(this.sk)}
    if(typeof o.name==='string')this.name=tidy(o.name);
    for(const m in FLOOR){const t=o.mine&&o.mine[m];if(okTime(m,t)&&!(this.mine[m]<=t))this.mine[m]=t;for(const ev of Array.isArray(o.rows&&o.rows[m])?o.rows[m].slice(0,KEEP+1):[]){const r=this.read(m,ev);if(r)this.put(m,r)}}}
  keep(){const rows={};for(const m in FLOOR)rows[m]=[...this.rows[m].values()].map(r=>r.ev);try{localStorage.setItem(this.box,JSON.stringify({sk:this.sk,name:this.name,mine:this.mine,rows}))}catch(e){}}
  // tell the page and save, at most a few times a second
  tell(map,save){if(save)this.dirty=true;if(this.wait[map])return;this.wait[map]=setTimeout(()=>{this.wait[map]=0;if(this.dirty){this.dirty=false;const n=this.name;this.load();this.name=n;this.keep()}try{this.onScores(map)}catch(e){console.error(e)}},150)}

  // ---- the leaderboard
  // a row from outside: checked piece by piece, null if anything is off
  read(map,ev){if(!ev||typeof ev!=='object'||ev.kind!==KIND||!/^[0-9a-f]{64}$/.test(ev.pubkey)||!/^[0-9a-f]{64}$/.test(ev.id)||!/^[0-9a-f]{128}$/.test(ev.sig)||HIDE.has(ev.pubkey))return null;
    if(!Number.isInteger(ev.created_at)||ev.created_at<1.7e9||ev.created_at>Date.now()/1000+86400||typeof ev.content!=='string'||ev.content.length>160||!Array.isArray(ev.tags)||ev.tags.length>6||JSON.stringify(ev.tags).length>400)return null;
    if(!ev.tags.some(t=>Array.isArray(t)&&t[0]==='d'&&t[1]===this.space+'/'+map))return null;let c;try{c=JSON.parse(ev.content)}catch(e){return null}if(!c||typeof c!=='object'||!okTime(map,c.t))return null;
    const{id,pubkey,created_at,kind,tags,content,sig}=ev;return{id:pubkey,name:tidy(c.n),t:Math.round(c.t*1000)/1000,at:created_at,ev:{id,pubkey,created_at,kind,tags,content,sig}}}
  // keep the newest row of each player and the fastest 50 players
  put(map,r){const R=this.rows[map],old=R.get(r.id);if(old&&old.at>=r.at)return false;if(r.id===this.id&&!(this.mine[map]<=r.t))this.mine[map]=r.t;R.set(r.id,r);
    if(R.size>KEEP+1){let w=null;for(const x of R.values())if(x.id!==this.id&&(!w||x.t>w.t))w=x;R.delete(w.id);return w!==r}return true}
  all(map){const l=[...this.rows[map].values()].filter(r=>r.id!==this.id).map(({id,name,t})=>({id,name,t}));if(this.mine[map])l.push({id:this.id,name:this.name,t:this.mine[map]});return l.sort((a,b)=>a.t-b.t||(a.id<b.id?-1:1))}
  scores(map){return own(FLOOR,map)?this.all(map).slice(0,10):[]}
  // your own row {place,name,t}, or null. place is 0 when you are outside the fastest 50
  best(map){if(!own(FLOOR,map)||!this.mine[map])return null;const i=this.all(map).findIndex(r=>r.id===this.id)+1;return{place:i>KEEP?0:i,name:this.name,t:this.mine[map]}}
  submit(map,{name,t}={}){if(!own(FLOOR,map)||!okTime(map,t))return false;t=Math.round(t*1000)/1000;this.load();if(name!==undefined)this.rename(name);const better=!(this.mine[map]<=t);if(better)this.mine[map]=t;this.keep();this.tell(map);this.post(map);return better}
  rename(name){name=tidy(name);if(name===this.name)return;this.name=name;this.keep();for(const m in FLOOR)if(this.mine[m]){this.tell(m);this.post(m)}}
  // sign your row if it changed and send it out
  post(map){this.job=this.job.then(async()=>{const t=this.mine[map],old=this.rows[map].get(this.id);if(!t||old&&old.t<=t&&old.name===this.name)return;
      const ev=await sign(this.sk,KIND,[['d',this.space+'/'+map],['t',this.space+'-'+map]],JSON.stringify({n:this.name,t}),Math.max(Math.floor(Date.now()/1000),old?old.at+1:0)),r=this.read(map,ev);
      if(!r)return;this.put(map,r);this.tell(map,true);for(const l of this.lines)if(l.up)l.send(JSON.stringify(['EVENT',ev]))}).catch(()=>{})}
  askTimes(l){l.no=0;l.has={};l.pg={};l.ready();for(const m in FLOOR){l.has[m]=new Map();this.askPage(l,m,0)}}
  askPage(l,map,n,until){l.pg[map]={n,got:0,old:until||Infinity};l.send(JSON.stringify(['REQ',map+'.'+n,{kinds:[KIND],'#t':[this.space+'-'+map],limit:PAGE,...until?{until}:{}}]))}
  fromRelay(l,d){if(typeof d!=='string'||d.length>4000)return;const m=JSON.parse(d);if(!Array.isArray(m))return;
    if(m[0]==='OK'){if(m[2]===false&&!/^(dup|repl)/.test(m[3]))l.no=/rate|ban|slow/.test(m[3])?9:l.no+1;return}
    if(typeof m[1]!=='string')return;const[map,n]=m[1].split('.');if(!own(FLOOR,map))return;const g=l.pg[map];
    if(m[0]==='EVENT'){const ev=m[2];if(+n===g.n){g.got++;if(ev&&Number.isInteger(ev.created_at))g.old=Math.min(g.old,ev.created_at)}const r=this.read(map,ev);if(r){if(!(l.has[map].get(r.id)>=r.at))l.has[map].set(r.id,r.at);if(this.put(map,r))this.tell(map,true)}}
    else if(m[0]==='EOSE'&&+n===g.n){if(g.n)l.send(JSON.stringify(['CLOSE',m[1]]));if(g.got>=100&&g.n<5)this.askPage(l,map,g.n+1,g.old);else{l.has[map].full=true;this.mend(l,map,true);clearTimeout(this.mendT);this.mendT=setTimeout(()=>{for(const x of this.lines)if(x.up&&x.has)for(const m in FLOOR)if(x.has[m].full)this.mend(x,m)},2500)}}}
  // give a relay the rows it has lost: yours at once, the ten fastest when everyone has answered, so rows from a slow relay count too
  mend(l,map,me){const top=[...this.rows[map].values()].sort((a,b)=>a.t-b.t).filter((r,i)=>r.id===this.id||i<10&&!me);for(const r of top)if(l.no<3&&!(l.has[map].get(r.id)>=r.at)){l.has[map].set(r.id,r.at);l.send(JSON.stringify(['EVENT',r.ev]))}}

  // ---- open rooms
  announce(r){if(!r){if(this.room){this.room=null;for(const l of this.brk)if(l.up)l.send(mqtt.pub(this.space+'/room/'+this.cid,''))}return}
    const was=this.room,born=was&&was.code===r.code?was.born:Date.now(),o=this.readRoom(JSON.stringify({c:r.code,n:tidy(r.name),m:r.map,p:r.n,x:r.max,r:!!r.racing,k:!!r.ko,a:0}));if(!o)return;const same=was&&['code','name','map','n','max','racing','ko'].every(k=>was[k]===o[k]);
    if(same)return;this.room={...o,born};if(!was)for(const l of this.brk)if(l.up)l.send(mqtt.sub(this.space+'/ask'));this.beat()}
  beat(l){const r=this.room;if(!r)return;if(!l)this.beatAt=Date.now();const m=mqtt.pub(this.space+'/room/'+this.cid,JSON.stringify({c:r.code,n:r.name,m:r.map,p:r.n,x:r.max,r:r.racing,k:r.ko,a:Math.round((Date.now()-r.born)/1000)}));for(const x of l?[l]:this.brk)if(x.up)x.send(m)}
  readRoom(t){if(t.length>240)return null;let o;try{o=JSON.parse(t)}catch(e){return null}if(!o||typeof o!=='object'||typeof o.c!=='string'||!ABC.test(o.c)||!own(FLOOR,o.m)||!Number.isInteger(o.x)||o.x<2||o.x>16||!Number.isInteger(o.p)||o.p<1||o.p>o.x)return null;
    return{code:o.c,name:tidy(o.n),map:o.m,n:o.p,max:o.x,racing:o.r===true,ko:o.k===true,born:Date.now()-1000*(Number.isFinite(o.a)?Math.min(86400,Math.max(0,o.a)):0)}}
  fromBroker(l,h,b){const k=h>>4;if(k===2){if(b[1]){l.w.close();return}l.pinged=Date.now();l.ready();l.send(mqtt.sub(this.space+'/room/+'));if(this.room)l.send(mqtt.sub(this.space+'/ask'));this.beat(l);l.send(mqtt.pub(this.space+'/ask','1'));return}
    if(k!==3||h&6||b.length<2)return;const n=b[0]<<8|b[1];if(n>120||2+n>b.length)return;const top=td.decode(b.subarray(2,2+n)),body=b.subarray(2+n),pre=this.space+'/room/';
    if(top===this.space+'/ask'){if(this.room&&Date.now()-this.beatAt>1000)this.beat();return} // someone just opened the game: answer at once
    if(!top.startsWith(pre))return;const id=top.slice(pre.length);if(!/^[0-9a-f]{12}$/.test(id)||id===this.cid)return;let o=this.open.get(id);
    if(!body.length){if(o){o.seen[l.i]=0;this.tellRooms()}return}if(body.length>400)return;const r=this.readRoom(td.decode(body));if(!r)return;
    if(!o){if(this.open.size>=60)return;this.open.set(id,o={seen:BROKERS.map(()=>0)})}const born=o.r&&o.r.code===r.code?o.r.born:r.born;o.r={...r,born};o.seen[l.i]=Date.now();this.tellRooms()}
  tick(){const n=Date.now();if(this.room&&n-this.beatAt>=BEAT)this.beat();let quiet=false;
    for(const[id,o]of this.open){const s=Math.max(...o.seen);if(n-s>GONE)this.open.delete(id);else if(n-s>12000)quiet=true}
    for(const l of this.brk)if(l.up){if(n-l.heard>150000){l.w.close();continue}if(n-l.pinged>30000){l.pinged=n;l.send(mqtt.ping)}if(quiet)l.send(mqtt.pub(this.space+'/ask','1'))} // a host in a hidden tab has slow timers but still answers
    this.tellRooms()}
  rooms(){const n=Date.now(),by=new Map();for(const o of this.open.values())if(n-Math.max(...o.seen)<=GONE&&!by.has(o.r.code))by.set(o.r.code,o.r);return[...by.values()].sort((a,b)=>b.born-a.born).map(({born,...r})=>r)}
  tellRooms(){const s=this.roomState+JSON.stringify(this.rooms());if(s===this.shown)return;this.shown=s;try{this.onRooms()}catch(e){console.error(e)}}
}
Hub.sign=sign;Hub.pubOf=pubOf;

// ---- the leaderboard on the home page: the five fastest, then you if you are further down
class Board{
  constructor(el,hub,map,{title='Fastest times',onName}={}){this.hub=hub;this.map=map;const m=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};this.m=m;el.classList.add('board');
    this.list=m('ol');this.note=m('p','b-note');this.note.setAttribute('role','status');this.form=m('form');const lb=m('label','','Your name'),i=this.input=m('input');i.id='b-name';lb.htmlFor=i.id;i.maxLength=14;i.autocomplete='off';i.spellcheck=false;i.placeholder='Rider';i.value=hub.name==='Rider'?'':hub.name;
    const done=()=>{const v=i.value.trim();if(v||hub.name!=='Rider')hub.rename(v);i.value=hub.name==='Rider'?'':hub.name;if(onName)onName(i.value)};i.onchange=done;i.onkeydown=i.onkeyup=e=>e.stopPropagation(); // typing a name must not steer the game
    this.form.onsubmit=e=>{e.preventDefault();i.blur()};this.form.append(lb,i);el.replaceChildren(m('h2','',title),this.list,this.note,this.form);this.draw()}
  static time(t){return(t/60|0)+':'+(t%60).toFixed(2).padStart(5,'0')}
  row(p,name,t,me){const m=this.m,li=m('li',me?'me':''),n=m('span','',name);n.dir='auto';li.append(m('b','',p?String(p):''),n);if(me)n.append(' (you)');li.append(m('time','',Board.time(t)));return li}
  draw(){const h=this.hub,s=h.scores(this.map),top=s.slice(0,5),b=h.best(this.map),l=top.map((r,i)=>this.row(i+1,r.name,r.t,r.id===h.id));if(b&&!top.some(r=>r.id===h.id)){const li=this.row(b.place,b.name,b.t,true);li.classList.add('far');l.push(li)}
    this.list.replaceChildren(...l);this.list.hidden=!l.length;const st=h.scoreState,n=st==='on'?s.length?'':'No times yet. Finish a run and yours goes here.':st==='connecting'?s.length?'':'Getting the times':'Could not get the latest times.'+(s.length?' These are saved on this computer.':'');if(this.note.textContent!==n)this.note.textContent=n}
  setName(n){this.input.value=n;this.hub.rename(n)}
}
window.Hub=Hub;window.Board=Board;
})();
