// Puts it together: loading, controls, camera, timing, rooms.
const $=i=>document.getElementById(i),QS=new URLSearchParams(location.search),test=QS.has('t');
(async()=>{try{
  const MAP=TRAIL,parts=[...MAP.data,'rider','bat',],get=n=>new Promise((y,x)=>{const s=document.createElement('script');s.src='data/'+n+'.js?d=3';s.onload=()=>y();s.onerror=()=>x(new Error('Could not load '+n));document.body.append(s)});let k=0;const say=t=>{$('msg').textContent=t;return new Promise(r=>setTimeout(r,20))},bar=v=>$('bar').style.width=v*100+'%';
  $('where').textContent=MAP.name+' \u00b7 '+(MAP.len/1000).toFixed(2).replace(/0$/,'')+' km'+(MAP.description?' \u00b7 '+MAP.description:'');document.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===MAPID));
  await say('Loading '+MAP.name);
  await Promise.all(parts.map(n=>get(n).then(()=>bar(++k/parts.length*.6))));window.SNDREADY=OLDS.includes(PACK)?0:Promise.all(['snd','snd_'+PACK].map(n=>get(n).catch(()=>{}))); // nothing makes a sound before the first click, so the recordings come last
  const ren=new THREE.WebGLRenderer({canvas:$('c'),antialias:false,powerPreference:'high-performance',stencil:false});ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFSoftShadowMap;ren.toneMapping=THREE.NoToneMapping;ren.info.autoReset=false;
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(66,1,.06,620);let st=.6;
  // Pick the initial detail before decoding the first trail texture.
  let saved={};try{saved=JSON.parse(localStorage.getItem('scree-real')||'{}')||{}}catch(e){}
  const touch=matchMedia('(pointer:coarse)').matches;
  let auto=![0,1,2].includes(saved.q),q=auto?(touch?0:2):saved.q;
  const world=await buildWorld(ren,scene,async t=>{await say(t);bar(st+=.05)},q);
  // the graphics card needs a program for every kind of surface. Asking for all of them at once lets it work on many side by side, and none is left for the first ride
  const fx=new FX(ren,scene,cam,world.sun),warm=()=>{ren.setRenderTarget(fx.a);ren.compile(scene,cam);ren.setRenderTarget(null)};warm();
  // A later quality change must only resize targets owned by the new context.
  let recovering=false;
  ren.domElement.addEventListener('webglcontextlost',()=>{
    recovering=true;
    fx.ao.depthMipAtlas.releaseTarget();
    for(const pass of [fx,fx.ao,fx.bloom,world.sun.shadow]){
      for(const t of Object.values(pass).flat())if(t?.isWebGLRenderTarget)t.dispose()
    }
  });
  ren.domElement.addEventListener('webglcontextrestored',async()=>{
    await world.textureReady;fx.cut();recovering=false
  });
  await say('Getting on the bike');await buildBat();const bike=await buildBike(),man=await buildRider();
  const bits=new Bits(scene),snd=new(OLDS.includes(PACK)?SndOld:Snd)(),me=new Local(scene,0,'You').wear(bike,man),sim=me.sim,rd=me.rd,V=me.view,bats=new Pickups(scene),boosts=new Boosts(scene,world),tracks=TRAIL.snow?new Tracks(scene):null,traps=new Traps(scene,world),reel=new Reel(),player=new Player(reel,{cam,snd,fx,traps}),rank=new Hud(),run=new Run(),best=new Best(scene,MAPID);let foc=me; // foc: whoever the camera follows
  // ---- saved choices
  const cfg={vol:.4,music:.8,bike:1,air:.8,shake:.5,sens:1,blur:.6,mute:false,ghost:true};
  let inn='';try{inn=sessionStorage.getItem('scree-in')||''}catch(e){}
  const save=o=>{Object.assign(saved,o);try{localStorage.setItem('scree-real',JSON.stringify(saved))}catch(e){}};if(!saved.snd3)for(const k of['vol','music','bike','air','mute'])delete saved[k];if(saved.v2)for(const k in cfg)if(typeof saved[k]===typeof cfg[k])cfg[k]=saved[k];for(const k of['vol','music','bike','air','mute'])if(typeof saved[k]===typeof cfg[k])cfg[k]=saved[k];save({v2:1,snd3:1});
  let mode='menu',view=saved.view>0&&saved.view<4?saved.view|0:0,time=0,ended=0,fails=0,topV=0,airBest=0,rivals=[0,3,7].includes(saved.rivals)?saved.rivals:saved.rivals===false?0:3,scale=1,slow=0,sh=0,open=false,demo=0,ts=1,slowT=0,cd=0,clk=0;const keys={};let letGo=()=>{};snd.cfg=cfg; // letGo: forget every held button, so nothing stays pressed once the buttons are gone
  const fmt=t=>(t/60|0)+':'+(t%60).toFixed(2).padStart(5,'0'),bestK='best_'+MAPID;
  // ---- fastest times and open rooms (js/hub.js). With ?t=1 a separate practice board is used
  const hub=new Hub({space:test?QS.get('space')||'scree-test':undefined,onScores:m=>{if(m===MAPID)times.draw()},onRooms:()=>{if(!$('room').hidden)lobby()}}),times=new Board($('board'),hub,MAPID,{title:'Fastest on '+MAP.name,onName:n=>{save({name:n});$('nm').value=n}});
  for(const m in MAPS)if(saved['best_'+m])hub.submit(m,{name:saved.name,t:saved['best_'+m]});hub.start();if(saved.name)times.setName(saved.name);
  const size=()=>{const w=innerWidth,h=innerHeight,p=Math.min(devicePixelRatio||1,q>1?1.5:1)*scale*(q?1:.8);ren.setPixelRatio(p);ren.setSize(w,h,false);cam.aspect=w/h;fx.size(w*p,h*p)};
  const setQ=(n,a)=>{q=n;world.textureQuality(n);fx.quality(n);const s=n>1?4096:n?2048:1024;if(world.sun.shadow.mapSize.x!==s){world.sun.shadow.mapSize.set(s,s);if(world.sun.shadow.map){world.sun.shadow.map.dispose();world.sun.shadow.map=null}}world.lite=n<1;world.lv=n;world.place(sim.s,true);document.querySelectorAll('[data-q]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.q==n));if(!a)save({q:n});size()};
  document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{auto=false;scale=1;setQ(+b.dataset.q)});
  const VIEWS=['Behind the rider','Helmet','Further back','Close behind'],FAR=[0,0,1.1,-.75],first=()=>view===1&&mode==='ride'&&!sim.crash;let shown=null;const heads=()=>{const v=!first();if(v!==shown){shown=v;man.userData.showHead(v);rd.fp=!v}};
  const setV=v=>{view=v;fx.cut();camCut=true;save({view:v});$('view').textContent=VIEWS[v]};
  document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{if(b.dataset.m===MAPID)return;try{localStorage.setItem('scree-map',b.dataset.m)}catch(e){}QS.set('m',b.dataset.m);QS.delete('r');location.search=QS});
  const setRiv=v=>{rivals=v;if(!v&&ko)setKo(false);save({rivals:v});document.querySelectorAll('[data-n]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.n===v));if(v)hire()};document.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>setRiv(+b.dataset.n));
  const seg=(id,v)=>document.querySelectorAll(id+' [data-k2]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.k2===+v)),setKo=v=>{ko=v;save({ko:v});seg('#modes',v);if(v&&!rivals)setRiv(3)};let ko=!!saved.ko;
  // ---- messages on screen
  $('pop').onanimationend=()=>$('pop').classList.remove('go');
  const pop=(t,sub='')=>{const p=$('pop');p.replaceChildren(document.createTextNode(t));if(sub){const s=document.createElement('small');s.textContent=sub;p.append(s)}p.classList.remove('go');void p.offsetWidth;p.classList.add('go')};
  // ---- who is riding
  let cpus=[],field=[],race=false,starting=false,racers=[],goAt=0,sendAcc=0,hostWait=0;const ghosts=new Map(),results=new Map(),kos=new Map();
  const hire=()=>{for(let i=cpus.length;i<rivals;i++)cpus.push(new Cpu(scene,i+1))};
  const nameOf=i=>race?(net.list.find(r=>r[0]===i)||[0,'Rider'])[1]+(i===net.id?' (you)':''):i?CPUS[i-1]:'You',myId=()=>race?net.id:0;
  const racerOf=i=>i===myId()?me:field.find(f=>f.id===i),heard=r=>Math.max(0,1-Math.hypot((r.sim.x||0)-(foc.sim.x||0),(r.sim.s||0)-(foc.sim.s||0))/45),laugh=r=>{r.honk=1.6;if(r===me)snd.horn(.8);else if(ghosts.has(r.id))snd.horn(heard(r))};
  const credit=(by,vic,tr)=>{if(by===vic)return;kos.set(by,(kos.get(by)||0)+1);const a=racerOf(by),v=racerOf(vic);if(v&&(a||tr))reel.mark('hit',v,a||null,100+(v.sim.v||0)*3,{ko:1,tr});
    if(by===myId()){pop((tr?'Your trap got ':'Knocked off ')+nameOf(vic),'+300');snd.ko();sim.style+=300;sim.bst=Math.min(1,sim.bst+.45);if(!race&&mode==='ride')slowT=.55}else{if(vic===myId()&&!tr)$('note').textContent=nameOf(by)+' knocked you off';if(a instanceof Cpu&&!tr&&Math.random()<.5)laugh(a)}};
  const fell=r=>{const m=r.sim,l=m.last,o=m.oops,v=r===me?myId():r.id,t=o&&o.own!==undefined&&m.why===o.why?{by:o.own,trap:1}:l;if(!t||t.by===undefined||t.by<0||t.by===v)return;if(race)net.out({k:'ko',b:t.by,w:t.trap?1:0});credit(t.by,v,!!t.trap)};
  const thump=(r,h)=>{const m=r.sim,near=Math.hypot(m.x-foc.sim.x,m.s-foc.sim.s);if(near<25)snd.hit((h.k==='bat'?1:.75)*Math.max(.2,1-near/25),h.k==='bat'?260:150);for(let i=0;i<9;i++)bits.dust(m.x+(Math.random()-.5)*.4,m.y+1+Math.random()*.4,-m.s+(Math.random()-.5)*.4,m.vx*.7+h.x*.4+(Math.random()-.5)*2,.4+Math.random(),-m.vs*.7+(Math.random()-.5)*2,.1,.3)};
  const fight=new Fight({swing:(a,k)=>{if(a===me||Math.hypot(a.sim.x-foc.sim.x,a.sim.s-foc.sim.s)<12)snd.hit(a===me?.22:.12,k==='bat'?420:320)},hit:(a,b,h)=>{const by=a===me?myId():a.id;thump(b,h);if(a===me){kick=.5;hitText=.5}if(b instanceof Ghost){net.out({k:'hit',to:b.id,d:h.d,x:+h.x.toFixed(2),s:+h.s.toFixed(2),h:h.k});clip(b,a,h)}else if(b.sim.shove(h.x,h.s,h.d*(b===me&&!race?.7:1),by)){clip(b,a,h);if(b===me)kick=1}}}),clip=(b,a,h)=>{if(started())reel.mark('hit',b,a,h.d+(b.sim.v||0)*2,{k:h.k})};let kick=0,hitText=0;
  // ---- starting a run
  const go=()=>{if(race&&!starting)return;stopReplay();shutPlant();snd.start();const lane=race?racers.indexOf(net.id):0,ln=i=>[-.6,.6,-1.75,1.75][i%4],row=i=>-5-(i>>2)*3.4;me.start(ln(lane),row(lane)); // two rows of four
    if(race)field=[...ghosts.values()].filter(g=>racers.includes(g.id));else{hire();field=cpus.slice(0,rivals);racers=[0,...field.map(c=>c.id)];cpus.forEach((c,i)=>{c.start(ln(i+1),row(i+1));c.calm=rivals>3?1.8:1;c.show(false)});results.clear()}
    if(tracks)tracks.clear();kos.clear();reel.clear();outs.length=0;far.clear();gi=0;dropped=[];dropCd=0;me.gone=me.goneT=me.honk=0;me.show(true);if(!race){hidden=plan?[[...plan,0]]:[];kot=ko&&rivals>0;if(plan&&rivals){const c=1+(Math.random()*rivals|0),s=T.fit(60+Math.random()*(T.len-90),[plan[1]]);if(s!==null)hidden.push([Math.random()*5|0,s,(Math.random()<.5?-1:1)*(.3+Math.random()*.8),c])}}lay();traps.reset();gateUp();bats.reset();boosts.reset();fight.all=[me,...field];for(const r of fight.all)if(!(r instanceof Ghost))r.sim.others=fight.all.filter(o=>o!==r).map(o=>o.sim);
    mode='ride';foc=me;time=clk=0;ended=0;up=heldR=endT=0;me.view.cheer=0;cpus.forEach(c=>c.view.cheer=0);run.clear();if(race)best.on=false;else best.start();$('vs').textContent='';fails=0;topV=0;airBest=0;cd=race?0:rivals?2.4:.8;ts=1;slowT=0;world.place(sim.s,true);snapCam();document.body.className='ride';$('note').textContent=$('pos').textContent=$('gate').textContent='';hints.off();rank.set({riders:racers.map(i=>({id:i,name:nameOf(i),color:col(i)})),me:myId(),knockout:kot,gates});document.activeElement&&document.activeElement.blur()};
  const again=()=>{up=0;me.respawn();$('note').textContent='';snapCam();if(sim.assisted===1){sim.assisted=2;pop('Moved past the jump','This run will not count as a best time')}};
  const toMenu=()=>{letGo();stopReplay();shutPlant();foc=me;if(net.live){net.leave();endRace()}kot=false;hidden=[];traps.clear();gateUp();me.gone=0;me.show(true);mode='menu';document.body.className='menu';me.start(0,-4);fight.all=[me];sim.others=null;for(const c of cpus)c.show(false);fx.cut()};
  $('go').onclick=go;$('re').onclick=()=>net.live?toLobby():go();$('view').onclick=()=>setV((view+1)%4);$('menu').onclick=toMenu;
  let up=0,heldR=0,endT=0,vsT=0,rumT=0;const hints=new Hints($('hint'),saved.hints,h=>save({hints:h}),matchMedia('(pointer:coarse)').matches);
  let allDone=0,moving='',pub=saved.pub!==false;
  const toLobby=()=>{letGo();stopReplay();shutPlant();allDone=0;foc=me;me.gone=0;me.show(true);mode='menu';document.body.className='menu';me.start(0,-4);sim.others=null;fight.all=[me];for(const r of field)r.show(false);if(!race){traps.clear();gateUp()}snapCam();net.ready(0);roomOpen(true)};
  const gaveUp=i=>{if(outs.includes(i)||results.has(i))return;outs.push(i);const r=racerOf(i);if(r&&r!==me){r.gone=1;r.goneT=0;fight.all=fight.all.filter(f=>f!==r);if(sim.others)sim.others=sim.others.filter(s=>s!==r.sim)}board()};
  // ---- knockout: at every checkpoint the last rider is out, and the last two race to the line
  const outs=[],far=new Map(),arches=[];let kot=false,gates=[],gi=0,gateT=0;
  const isOut=i=>outs.includes(i)&&!results.has(i),alive=()=>racers.filter(i=>!isOut(i)&&(!race||net.list.some(r=>r[0]===i)));
  const gateUp=()=>{gates=[];if(kot)for(let i=1;i<racers.length-1;i++)gates.push(T.fit(T.len*i/(racers.length-1)));for(let i=0;i<Math.max(arches.length,gates.length);i++){if(arches[i]&&(!gates[i]||Math.abs(arches[i].at-gates[i])>.1)){arches[i].visible=false;if(gates[i]){scene.remove(arches[i]);arches[i].traverse(m=>{if(!m.isMesh)return;m.geometry.dispose();if(m.material.userData.own){m.material.map.dispose();m.material.dispose()}});arches[i]=null}}if(gates[i]){if(!arches[i]){arches[i]=world.gate(gates[i],'CHECKPOINT '+(i+1));arches[i].at=gates[i]}arches[i].visible=true}}$('gate').textContent=''};
  const at=i=>{const r=racerOf(i);if(!r)return-99;if(r instanceof Ghost)return r.buf.length?r.buf[r.buf.length-1].d[1]:-99;return r.sim.s};
  const koTick=()=>{if(!kot||mode==='menu'&&!race||!started())return;let a=alive();for(const i of a)far.set(i,Math.max(far.get(i)??-99,at(i)));const back=l=>[...l].sort((x,y)=>far.get(x)-far.get(y));
    if(!race||net.isHost){if(a.some(i=>results.has(i)))back(a.filter(i=>!results.has(i))).forEach(i=>out(i,true));else if(a.length>2&&gates[gi]!==undefined&&a.filter(i=>far.get(i)>=gates[gi]).length>=a.length-1)out(back(a)[0]);a=alive()}
    if(a.length===1&&a[0]===myId()&&!ended&&racers.length>1){ended=1;finish()}};
  const out=(i,line)=>{if(!kot||outs.includes(i)||i===myId()&&ended)return;outs.push(i);gi++;if(race&&net.isHost)net.out({k:'out',o:i});const r=racerOf(i),n=alive().length;
    if(r){r.gone=1;r.goneT=0;r.done=1;fight.all=fight.all.filter(f=>f!==r);for(const f of[me,...field])if(f.sim.others)f.sim.others=f.sim.others.filter(s=>s!==r.sim)}
    if(i===myId()){ended=1;$('note').textContent='You are out';$('rt').textContent='Out';$('rs').textContent=(line?'Beaten to the line.':`Last at checkpoint ${gi}.`)+` ${sim.style} trick points. ${fails?fails+(fails>1?' falls':' fall'):'No falls'}. Watch the others and you can drop traps on them.`;board();toEnd()}else if(!line&&(mode==='ride'||mode==='watch'))pop(nameOf(i)+' is out',n>2?n+' left':'Final two. First to the line wins');board()};
  setInterval(()=>{if(race&&document.hidden)koTick()},400);
  const gateLine=()=>{if(!kot||mode!=='ride'||ended||!started())return'';const a=alive(),g=gates[gi],last=a.every(i=>i===myId()||at(i)>sim.s);return g===undefined||a.length<3?'First to the line wins':sim.s>g?'Through the checkpoint':`Checkpoint in ${Math.round(g-sim.s)} m${last?'. You are last':''}`};
  // ---- traps you hide before the start, and traps you drop on people once you are done
  let plan=null,hidden=[],dropped=[],dropCd=0,from2=null;
  const lay=()=>{traps.clear();dropped=[];for(const[i,s,e,o]of hidden)traps.add(kitTrap(i,s,e,o,o===myId()?'Your own':nameOf(o)))};
  const plant=new Plant({scene,cam,fx,world,traps,changed:q=>{plan=q;if(net.live)net.myTrap(q);planText()}}),planText=()=>{for(const i of['plant-go','plant-lob','plant-again'])$(i).textContent=plan?'Move your trap':'Place a trap'};
  const openPlant=()=>{from2=$('room').hidden?mode:'room';if(from2==='room')$('room').hidden=true,$('start').inert=false;traps.clear();for(const r of[me,...field])r.show(false);mode='plant';document.body.className='plant';heads();plant.open(plan);$('pl-ok').focus({preventScroll:true})};
  const shutPlant=()=>{if(mode!=='plant')return;plant.close();lay();me.show(true);mode=from2==='end'?'end':'menu';document.body.className=mode;world.place(foc.view.s,true);snapCam();$('c').style.cursor=''},closePlant=()=>{shutPlant();if(from2==='room')roomOpen(true);else $(mode==='end'?'plant-again':'plant-go').focus()};
  $('plant-go').onclick=$('plant-lob').onclick=$('plant-again').onclick=openPlant;$('pl-ok').onclick=closePlant;$('pl-del').onclick=()=>{plant.clear();$('pl-ok').focus()};
  const drop=k=>{const r=foc,m=r.sim;if(mode!=='watch'||dropCd>0||m.crash||r.gone||results.has(r.id)||m.s===undefined)return;let s=m.s+Math.max(5,m.v||0)*(race?2.4:2)+8;const s0=s;while(!T.open(s)&&s<s0+60)s+=.5;if(!T.open(s))return;dropCd=7;const q=[k,+s.toFixed(1),+(clamp(T.e(m.x,m.s),-1.2,1.2)+(Math.random()-.5)*.3||.1).toFixed(2)];if(k!==1&&Math.random()<.5)q[2]*=-1;if(race)net.out({k:'drop',q});land(myId(),q);snd.trap('rumble',.7);dropBar()};
  const land=(i,q)=>{dropped.push(traps.add(kitTrap(...q,i,i===myId()?'Your own':nameOf(i))));if(dropped.length>12)traps.drop(dropped.shift())};
  const dropBar=()=>document.querySelectorAll('#w-drop button').forEach(b=>b.disabled=dropCd>0||!!foc.gone||!!foc.sim.crash||results.has(foc.id));
  document.querySelectorAll('#w-drop button').forEach(b=>{b.onclick=()=>drop(+b.dataset.t);if(TRAIL.snow&&b.dataset.t==='2')b.lastChild.textContent=' Snowball'});
  let honkCd=0;const honk=()=>{if(honkCd>0||!(riding()||mode==='watch'))return;honkCd=1;laugh(me);if(race)net.out({k:'horn'})};
  // ---- replays: only when asked for
  let from3='end';const clips=()=>document.querySelectorAll('[data-c]').forEach(b=>{b.hidden=!reel.best[b.dataset.c];b.setAttribute('aria-pressed',mode==='replay'&&player.kind===b.dataset.c)}),short=i=>nameOf(i).replace(' (you)','').replace('You','you'),capt=t=>t[0].toUpperCase()+t.slice(1);
  const playClip=k=>{const c=reel.best[k];if(!c)return;if(mode!=='replay')from3=mode;snd.start();if(!player.open(k))return;mode='replay';document.body.className='replay';heads();fx.hurt=0;const id=r=>r===me?myId():r.id,v=short(id(c.who)),b=c.by&&short(id(c.by)),I=c.info||{};
    $('r-name').textContent=capt(k==='crash'?`${v}, ${Math.round(I.v)} km/h${I.why?'. '+I.why:''}`:I.tr?`${b?(b==='you'?'your':b+"'s")+' trap':'a trap'} got ${v}`:`${b||'someone'} ${I.ko?'knocked '+v+' off':I.k==='bat'?'hit '+v+' with a bat':(I.k==='kick'?'kicked ':'punched ')+v}`);clips()};
  const stopReplay=()=>{if(mode!=='replay')return;player.close();me.show(true);mode=from3;document.body.className=mode;world.place(foc.view.s,true);snapCam();clips()};
  document.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>playClip(b.dataset.c));$('r-back').onclick=()=>{const k=player.kind;stopReplay();const b=document.querySelector(`#clips [data-c="${k}"]`);b&&b.focus()};
  // ---- riding with friends
  const col=i=>TINT[i]||'#b5383f',nth=n=>n+(['','st','nd','rd'][n]||'th');
  const net=new Net({list:()=>{const ids=new Set(net.list.map(r=>r[0]));for(const[i,g]of ghosts)if(!ids.has(i)){if(race&&racers.includes(i)&&!results.has(i)&&!outs.includes(i))outs.push(i);g.drop();ghosts.delete(i);field=field.filter(f=>f!==g);fight.all=fight.all.filter(f=>f!==g);if(sim.others)sim.others=sim.others.filter(o=>o!==g.sim);for(const k in reel.best)if(reel.best[k].who===g){if(player.c===reel.best[k])stopReplay();delete reel.best[k]}for(const k in reel.wait)if(reel.wait[k].who===g)delete reel.wait[k]}for(const[i,n]of net.list)if(i!==net.id&&!ghosts.has(i))ghosts.set(i,new Ghost(scene,i,n));tintMe();lobby();board();announce()},go:(l,tr,k)=>startRace(l,tr,k),out:i=>{if(race){out(i,results.size>0)}},quit:i=>{if(race)gaveUp(i)},horn:i=>{const r=racerOf(i);if(race&&r)laugh(r)},drop:(i,q)=>{if(race){land(i,q);const r={sim:{x:T.cx(q[1]),s:q[1]}};snd.trap('rumble',heard(r)*.6)}},fin:(i,t)=>{results.set(i,t);board()},state:(i,t,d,f)=>{const g=ghosts.get(i);if(g)g.push(t,d,f)},
    hit:(i,to,h)=>{if(!race)return;const g=ghosts.get(to);if(to===net.id){if(mode==='ride'&&!ended&&sim.shove(h.x,h.s,h.d,i)){thump(me,h);kick=1;clip(me,racerOf(i),h)}}else if(g&&g.sim.x!==undefined){thump(g,h);clip(g,racerOf(i),h)}},ko:(by,v,t)=>{if(race){credit(by,v,t);board()}},map:(code,m,host)=>{try{sessionStorage.setItem('scree-join',code);if(host)sessionStorage.setItem('scree-host',JSON.stringify([code,net.ko]))}catch(e){}QS.set('m',m);QS.set('r',code);moving='Loading '+MAPS[m].name;lobby();setTimeout(()=>{location.search=QS},host?500:0)},
    move:async(code,i,l,ko0,op=true)=>{if(!op)pub=false;if(i<0){net.on.end('The host left the room.');return}letGo();shutPlant();endRace();moving=`The host left. ${i?l[0][1]+' is':'You are'} the host now. Getting the room back can take a minute or two.`;foc=me;mode='menu';document.body.className='menu';me.gone=0;me.show(true);me.start(0,-4);if(open)settings(false);snapCam();roomOpen(true);
      try{await net.regroup(code,l[i][1],i);if(net.live&&net.isHost&&ko0)net.mode(ko0);if(net.live&&plan)net.myTrap(plan);moving='';lobby()}catch(e){moving='';net.stop();lobby();$('err').textContent='The room closed. Open your own, or pick another.'}},
    end:m=>{const pl=mode==='plant'&&from2==='room';endRace();if(pl)closePlant();moving='';if(!$('room').hidden){lobby();$('err').textContent=m}else if(mode==='ride'){$('note').textContent=m;setTimeout(()=>{if($('note').textContent===m)$('note').textContent=''},4000)}else if(mode==='end')$('rb').textContent=m}});
  const tintMe=()=>{const c=net.live?TINT[net.id]:null;bike.userData.tint(c);man.userData.tint(c)};
  const endRace=()=>{stopReplay();if(mode==='watch')unwatch();race=false;kot=false;cd=-2;reel.clear();gateUp();clips();sim.others=null;for(const g of ghosts.values())g.drop();ghosts.clear();results.clear();racers=[0];field=[];fight.all=[me];rank.set({riders:[{id:0,name:'You',color:col(0)}],me:0,knockout:false,gates:[]});$('pos').textContent='';$('res').replaceChildren();allDone=0;$('re').textContent='Ride again';$('re').disabled=false;$('menu').textContent='Menu';tintMe();announce()};
  const startRace=(l,tr,k)=>{if(!l.includes(net.id))return;stopReplay();shutPlant();hidden=tr.map(([i,q])=>[...q,i]);plan=null;planText();kot=k&&l.length>1;roomOpen(false);if(open)settings(false);racers=l;results.clear();allDone=0;race=true;for(const c of cpus)c.show(false);for(const g of ghosts.values()){g.clear();g.late=l.length>4?150:110}starting=true;go();starting=false;goAt=performance.now()+3600;hostWait=goAt+150000;board()};
  const li=(i,...t)=>{const e=document.createElement('li');if(t[t.length-1]==='Ready')e.className='on';e.style.setProperty('--c',col(i));for(const x of t){const s=document.createElement('span');s.textContent=x;e.append(s)}return e};
  const STATE=['Not ready','Ready','Riding','At the results'],hostName=()=>{const h=net.list.find(r=>r[0]===0);return h?h[1]:'Rider'},names=l=>l.length>3?l.length+' riders':l.length>1?l.slice(0,-1).join(', ')+' and '+l[l.length-1]:l[0]||'';
  const dropR=()=>{if(QS.has('r')){QS.delete('r');try{history.replaceState(null,'',location.pathname+(QS+''?'?'+QS:'')+location.hash)}catch(e){}}};
  function announce(){if(net.live)dropR();try{net.live&&!net.isHost?sessionStorage.setItem('scree-in',net.code):sessionStorage.removeItem('scree-in')}catch(e){}if(net.isHost)net.open=pub;hub.announce(net.live&&net.isHost&&pub?{code:net.code,name:hostName(),map:MAPID,n:net.list.length,max:MAXR,racing:net.racing,ko:net.ko}:null)}
  function roomList(){const l=hub.rooms(),st=hub.roomState;const say_=JSON.stringify(l)+$('host').disabled;if($('rooms').said!==say_){$('rooms').said=say_;$('rooms').replaceChildren(...l.map(r=>{const e=document.createElement('li'),b=document.createElement('b'),s=document.createElement('small'),n=document.createElement('span'),j=document.createElement('button');b.textContent=r.name+"'s room";s.textContent=(MAPS[r.map]?MAPS[r.map].name:'')+(r.ko?', knockout':'')+(r.racing?'. Racing now':'. In the lobby');n.textContent=r.n+' of '+r.max;j.type='button';j.textContent=r.n>=r.max?'Full':'Join';j.disabled=r.n>=r.max||$('host').disabled;j.setAttribute('aria-label','Join '+b.textContent);j.onclick=()=>pick(r);e.append(b,s,n,j);return e}))}
    $('norooms').textContent=l.length||invite?'':st==='connecting'?'Looking for open rooms.':st==='on'?'Nobody has a room open right now. Open yours and it shows up here for everyone.':'Could not get the list of rooms. Invite links and codes still work.'}
  function lobby(){const on=net.live,mv=!!moving;$('enter').hidden=on||mv;$('lobby').hidden=!on||mv;$('moving').hidden=!mv;$('mv').textContent=moving;$('rh').textContent=on&&!mv?hostName()+"'s room":invite&&!mv?'You are invited':'Ride with friends';if(mv)return;if(!on){roomList();return}
    const me0=net.list.find(r=>r[0]===net.id)||[],alone=net.list.length<2,riding=net.list.some(r=>r[3]===2)&&(!race||performance.now()<hostWait),wait=net.list.filter(r=>r[3]!==1&&r[0]!==net.id).map(r=>r[1]);$('code').textContent=net.code;
    $('who').replaceChildren(...net.list.map(r=>li(r[0],r[1]+(r[0]===net.id?' (you)':''),r[2]?'Trap set':'',r[4]?r[4]+(r[4]>1?' wins':' win'):'',STATE[r[3]|0])));
    $('ready').textContent=me0[3]===1?'Not ready yet':'I am ready';$('ready').setAttribute('aria-pressed',me0[3]===1);$('start-race').hidden=!net.isHost;$('start-race').disabled=alone||riding;$('watch-lob').hidden=!race||!live().length;
    seg('#lob-mode',net.ko);document.querySelectorAll('#lob-map button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m2===MAPID));document.querySelectorAll('#lob-pub button').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.p==='1')===pub));document.querySelectorAll('#lob-mode button,#lob-map button').forEach(b=>b.disabled=!net.isHost||riding&&!!b.dataset.m2);$('lob-pub').hidden=$('pub-l').hidden=!net.isHost;
    $('wait').textContent=net.soon?'Everyone is ready. Starting in 3 seconds.':alone?(pub?'Your room is in the list, so anyone can join. Or send a friend the invite link.':'Send a friend the invite link. It stays the same every time.'):riding?'A race is on. You are in the next one.':me0[3]!==1?'It starts by itself once everyone is ready.':wait.length?'Waiting for '+names(wait)+'.':''}
  function board(){$('watch').hidden=!live().length;clips();const solo=!race;if(solo&&racers.length<2){$('res').replaceChildren();return}const ps=i=>i===myId()?sim.s:((field.find(f=>f.id===i)||{sim:{s:-99}}).sim.s??-99),here=racers.filter(i=>solo||net.list.some(r=>r[0]===i)||results.has(i)),s=here.sort((a,b)=>isOut(a)-isOut(b)||(isOut(a)?outs.indexOf(b)-outs.indexOf(a):0)||(results.get(a)??1e9)-(results.get(b)??1e9)||ps(b)-ps(a));
    $('res').replaceChildren(...s.map(i=>{const n=kos.get(i)||0;return li(i,nameOf(i),n?n+(n>1?' knockouts':' knockout'):'',results.has(i)?fmt(results.get(i)):isOut(i)?'Out':'Still riding')}));const all=s.every(i=>results.has(i)||isOut(i)),mine=myId();if(results.has(mine)||isOut(mine))$('rb').textContent=kot&&s[0]===mine?'You win':`You came ${nth(s.indexOf(mine)+1)} of ${s.length}`;if(solo)return;
    if(all&&!allDone)allDone=performance.now();const left=allDone?Math.max(0,12-Math.floor((performance.now()-allDone)/1000)):0;$('re').textContent=all&&mode==='end'?`Back to the lobby (${left})`:'Back to the lobby';$('re').disabled=false;$('menu').textContent='Leave room';if(all&&net.isHost&&net.racing){net.racing=false;if(!isOut(s[0]))net.win(s[0]);net.sendList()}if(all&&mode==='end'&&!left)toLobby()}
  setInterval(()=>{if(mode==='end')board()},1000);
  const place=()=>{const n=myId(),on=field.filter(f=>f.sim.s!==undefined&&!f.gone);return nth(1+on.filter(f=>results.has(f.id)||f.sim.s>sim.s).length)+' of '+(field.filter(f=>!f.gone).length+1)};
  // ---- watching the others after your own run
  const live=()=>field.filter(f=>f.rig&&f.sim.s!==undefined&&!results.has(f.id)&&!f.gone);let doneT=0,barT=0;
  const watch=r=>{if(mode!=='watch')$('pop').classList.remove('go');foc=r;doneT=barT=0;if(me.gone)me.show(false);mode='watch';document.body.className='watch';snapCam()};
  const unwatch=()=>{foc=me;me.show(true);mode='end';document.body.className='end';snapCam();board();$('re').focus()};
  const step1=d=>{const l=live(),n=field.length;if(!l.length){if(mode==='watch')unwatch();return}let i=field.indexOf(foc);if(i<0)i=d>0?-1:0;do i=(i+d+n)%n;while(!l.includes(field[i]));watch(field[i])};
  const watchTick=dt=>{if(!field.includes(foc)){step1(1);return}if((results.has(foc.id)||foc.gone)&&(doneT+=dt)>1.8){step1(1);return}if((barT-=dt)>0)return;barT=.2;dropBar();const o=[me,...field].filter(f=>f.sim.s!==undefined&&!f.gone).sort((a,b)=>(results.get(a===me?myId():a.id)??1e9)-(results.get(b===me?myId():b.id)??1e9)||b.sim.s-a.sim.s);$('w-name').textContent=nameOf(foc.id);$('w-name').style.setProperty('--c',col(foc.id));$('w-pos').textContent=foc.gone?'Out':results.has(foc.id)?'Finished '+nth(o.indexOf(foc)+1):`${nth(o.indexOf(foc)+1)} of ${o.length}, ${foc.sim.crash?0:Math.round(Math.abs(foc.sim.v||0)*3.6)} km/h`;const one=live().length<2;$('w-prev').disabled=$('w-next').disabled=one};
  $('watch').onclick=()=>{const l=live().sort((a,b)=>b.sim.s-a.sim.s);if(l[0])watch(l[0])};$('w-prev').onclick=()=>step1(-1);$('w-next').onclick=()=>step1(1);$('w-back').onclick=unwatch;
  const roomOpen=v=>{$('room').hidden=!v;$('start').inert=v;if(v){lobby();$('err').textContent='';$(moving?'mv-leave':net.live?'ready':saved.name?'host':'nm').focus()}};
  setInterval(()=>{if(!$('room').hidden)lobby()},1000);
  const busy=async(t,f)=>{const n=$('nm').value.trim();save({name:n});times.setName(n);$('err').textContent=t;$('host').disabled=$('join').disabled=true;try{await f(n)}catch(e){net.stop();$('err').textContent=e.message||'Something went wrong. Try again.'}$('host').disabled=$('join').disabled=false;if(net.live){$('err').textContent='';if(plan)net.myTrap(plan)}lobby()};
  $('friends').onclick=()=>roomOpen(true);$('back').onclick=()=>{net.stop();if(invite){invite='';$('host').textContent='Open my room'}roomOpen(false);$('friends').focus()};let invite='';$('host').onclick=()=>busy(invite?'Joining':'Opening your room',async n=>{if(invite){const c=invite;await net.enter(c,n);if(net.live){invite='';$('host').textContent='Open my room';if(net.isHost)net.mode(ko)}return}if(saved.code)await net.enter(saved.code,n);else await net.host(n);if(net.live&&net.isHost){save({code:net.code});net.mode(ko)}});
  const pick=r=>{if(r.map!==MAPID){save({name:$('nm').value.trim()});net.on.map(r.code,r.map);return}busy('Joining',n=>net.join(r.code,n))};
  $('enter').onsubmit=e=>{e.preventDefault();if($('join').disabled)return;const c=$('cd').value.toUpperCase().replace(/[^A-Z]/g,'');if(c.length!==5){$('err').textContent='Room codes are 5 letters.';return}busy('Joining',n=>net.join(c,n))};
  $('leave').onclick=$('mv-leave').onclick=()=>{moving='';net.stop();endRace();lobby();$('host').focus()};$('ready').onclick=()=>net.ready(net.mine===1?0:1);$('watch-lob').onclick=()=>{const l=live().sort((a,b)=>b.sim.s-a.sim.s);if(l[0]){roomOpen(false);watch(l[0])}};
  document.querySelectorAll('#lob-map button').forEach(b=>b.onclick=()=>net.setMap(b.dataset.m2));document.querySelectorAll('#lob-pub button').forEach(b=>b.onclick=()=>{pub=b.dataset.p==='1';save({pub});announce();net.sendList()});$('start-race').onclick=()=>net.start();document.querySelectorAll('#modes [data-k2]').forEach(b=>b.onclick=()=>setKo(b.dataset.k2==='1'));document.querySelectorAll('#lob-mode [data-k2]').forEach(b=>b.onclick=()=>{if(net.isHost)net.mode(b.dataset.k2==='1')});
  $('copy').onclick=async()=>{const u=(/github\.io$|^localhost$/.test(location.hostname)?location.origin+location.pathname:'https://zaid-hi.github.io/scree/')+'?m='+MAPID+'&r='+net.code;try{await navigator.clipboard.writeText(u);$('copy').textContent='Copied'}catch(e){$('copy').textContent=u}setTimeout(()=>$('copy').textContent='Copy invite link',2500)};
  addEventListener('pagehide',()=>{hub.announce(null);net.leave()});addEventListener('pageshow',e=>{if(e.persisted&&race){endRace();toMenu()}});$('nm').value=saved.name||'';
  // ---- settings
  const setMute=m=>{cfg.mute=m;snd.set(cfg);save({mute:m});$('mute').textContent=m?'Off':'On'};setMute(cfg.mute);$('mute').onclick=()=>setMute(!cfg.mute);
  for(const k of['vol','music','bike','air','shake','sens','blur']){const i=$('s-'+k),o=i.nextElementSibling,show=()=>o.textContent=i.value+'%';i.value=Math.round(cfg[k]*100);show();i.oninput=()=>{cfg[k]=i.value/100;show();save({[k]:cfg[k]});fx.mb=cfg.blur;if(!['vol','music','bike','air'].includes(k))return;if(cfg.mute)setMute(false);snd.start();snd.set(cfg);demo=1.6}} // demo: play riding noise so the level can be judged
  fx.mb=cfg.blur;fx.fin.material.uniforms.ex.value=MAP.ex;fx.vk=MAP.shaft;
  let from=null;const settings=v=>{if(v===open||v&&mode==='ride'&&ended)return;open=v;demo=0;letGo();$('set').hidden=!v;for(const i of['start','end','cog','hud','touch'])$(i).inert=v;$('quit').hidden=mode!=='ride';$('over').hidden=mode!=='ride'||race;$('quit').textContent=race?'Leave race':'Quit to menu';$('done').textContent=mode==='ride'?'Keep riding':'Done';if(v){from=document.activeElement;$('done').focus({preventScroll:true})}else if(mode==='ride')document.activeElement.blur();else if(from)from.focus()};
  $('open').onclick=$('cog').onclick=()=>settings(true);$('done').onclick=()=>settings(false);$('over').onclick=()=>{settings(false);go()};const setGhost=v=>{cfg.ghost=v;$('best-run').textContent=v?'Show':'Hide'};setGhost(cfg.ghost);$('best-run').onclick=()=>{setGhost(!cfg.ghost);save({ghost:cfg.ghost})};$('quit').onclick=()=>{settings(false);if(!race){toMenu();return}if(!ended){ended=1;net.out({k:'quit'});gaveUp(net.id)}toLobby()};
  document.addEventListener('visibilitychange',()=>{if(document.hidden){letGo();if(mode==='ride'&&!race)settings(true);snd.c&&snd.c.suspend()}else snd.c&&snd.c.resume()});
  // ---- controls
  const map={KeyA:'l',ArrowLeft:'l',KeyD:'r',ArrowRight:'r',KeyW:'p',ArrowUp:'p',KeyS:'b',ArrowDown:'b',Space:'h',ShiftLeft:'x',ShiftRight:'x'},riding=()=>mode==='ride'&&!ended&&!open&&started();
  const hitKey=s=>{if(riding()){fight.swing(me,s);hints.did('fight')}},press=k=>{if(riding()&&!sim.ground&&!sim.crash&&!keys[k]){if(k==='b'){sim.want=1;keys.nb=1}if(k==='p'||k==='x'&&touch){sim.want=-1;keys.n=1}if((k==='l'||k==='r')&&keys.h)sim.wantS=k==='r'?1:-1;if(k==='h'&&keys.l!==keys.r&&(keys.l||keys.r))sim.wantS=keys.r?1:-1}keys[k]=1},lift=k=>{keys[k]=0;if(k==='p'||k==='x')keys.n=0;if(k==='b')keys.nb=0};
  addEventListener('keydown',e=>{if(!$('room').hidden){if(e.code==='Escape'&&!net.live)$('back').click();return}if(e.ctrlKey||e.metaKey||e.altKey)return;if(e.code==='KeyM'&&!e.repeat)setMute(!cfg.mute);if(e.code==='Escape'&&!e.repeat&&(open||mode==='ride'&&!ended)){settings(!open);return}if(open)return;
    if(mode==='plant'){if(e.code==='Escape')closePlant();else if((e.code==='Delete'||e.code==='Backspace')&&plan)plant.clear();else if(plant.key(e.code))e.preventDefault();return}
    if(mode==='replay'){const o=player.kind==='crash'?'hit':'crash';if(e.code==='Escape')$('r-back').click();else if(/^(Arrow(Left|Right)|Key[AD])$/.test(e.code)&&!e.repeat)playClip(o);return}
    if(e.code==='KeyH'&&!e.repeat)honk();if(mode==='watch'&&!e.repeat){const k={Digit1:1,Digit2:2,Digit3:4,Numpad1:1,Numpad2:2,Numpad3:4}[e.code];if(k){drop(k);return}}
    if((mode==='watch'||mode==='end')&&$('room').hidden){const d={ArrowRight:1,KeyD:1,ArrowLeft:-1,KeyA:-1}[e.code];if(d){e.preventDefault();if(!e.repeat)step1(d);return}if(mode==='watch'){if(e.code==='Escape')unwatch();return}}
    if(map[e.code]){if(!e.repeat)press(map[e.code]);if(mode!=='menu')e.preventDefault()}if(e.repeat)return;if(e.code==='KeyQ')hitKey(-1);if(e.code==='KeyE')hitKey(1);if(e.code==='KeyC'){setV((view+1)%4);if(mode==='ride')pop(VIEWS[view])}if(mode==='ride'&&!ended&&sim.crash>.3&&(e.code==='Space'||e.code==='Enter'||e.code==='KeyR'))up=1;else if(e.code==='KeyR'&&riding()){heldR=race?0:.001;hints.did('back');if(sim.s>3){fails++;again()}}if(e.code==='Escape'&&mode==='end')toMenu();if(e.code==='Enter'&&mode!=='ride'&&document.activeElement===document.body)go()});
  addEventListener('keyup',e=>{if(e.code==='KeyR')heldR=0;if(map[e.code])lift(map[e.code])});addEventListener('blur',()=>letGo());
  // Each finger holds one button. A thumb on the arrows steers to the side it is on, so it can slide across without lifting.
  const fingers=new Map(),hold=(id,k)=>{const was=fingers.get(id);if(was===k)return;if(k)fingers.set(id,k);else fingers.delete(id);if(was&&![...fingers.values()].includes(was))lift(was);if(k)press(k)};
  letGo=()=>{fingers.clear();heldR=0;for(const k in keys)keys[k]=0};
  document.querySelectorAll('#touch button').forEach(b=>b.onpointerdown=e=>{e.preventDefault();const k=b.dataset.k;if(k==='q'||k==='e')hitKey(k==='q'?-1:1);else if(k==='horn')honk();else{if(k==='h'&&sim.crash>.3)up=1;hold(e.pointerId,k)}});
  const arrow=k=>document.querySelector(`#touch [data-k=${k}]`).getBoundingClientRect();
  addEventListener('pointermove',e=>{const k=fingers.get(e.pointerId);if(k==='l'||k==='r')hold(e.pointerId,e.clientX<(arrow('l').right+arrow('r').left)/2?'l':'r')});
  for(const n of['pointerup','pointercancel'])addEventListener(n,e=>hold(e.pointerId));
  addEventListener('contextmenu',e=>e.preventDefault());addEventListener('resize',size);
  const pb={};
  const pad=()=>(navigator.getGamepads?[...navigator.getGamepads()]:[]).find(p=>p&&p.connected),
    padUp=()=>{const g=pad(),a=!!(g&&g.buttons[0]&&g.buttons[0].pressed);if(a&&!pb.a&&sim.crash>.3)up=1;pb.a=a}; // A gets you up after a fall, like Space
  const input=()=>{const g=pad(),o={steer:((keys.r?1:0)-(keys.l?1:0))*cfg.sens,pedal:!!keys.p,brake:!!keys.b&&!(keys.nb&&sim.ground),hop:!!keys.h,nose:!!keys.n,boost:!!keys.x};
    if(g){const x=g.axes[0]||0,y=g.axes[1]||0,B=i=>!!(g.buttons[i]&&g.buttons[i].pressed);if(Math.abs(x)>.12)o.steer=Math.sign(x)*(Math.abs(x)-.12)/.88*cfg.sens;o.pedal=o.pedal||B(7);o.brake=o.brake||B(6);o.hop=o.hop||B(0);o.boost=o.boost||B(5);pb.a=B(0);if(!sim.ground){const d=y>.7?1:y<-.7?-1:0;if(d&&pb.y!==d)sim.want=d;pb.y=d;const w=B(0)&&Math.abs(x)>.7?Math.sign(x):0;if(w&&pb.x!==w)sim.wantS=w;pb.x=w}for(const[i,s]of[[2,-1],[1,1]]){if(B(i)&&!pb[i])hitKey(s);pb[i]=B(i)}}
    if(touch&&!keys.b&&!o.brake)o.pedal=true;o.trick=o.hop;return o};
  let bot=null;const started=()=>race?performance.now()>=goAt:cd<=0;
  // ---- camera: flies behind like the drones that film real races. It swings wide in corners, banks, floats, and already looks into the next bend
  const FP=[.115,.075,-.24,83]; // helmet camera: back, up, tilt, field of view
  const E3=new THREE.Euler(0,0,0,'YXZ'),Q3=new THREE.Quaternion(),ease=(k,dt)=>1-Math.exp(-dt*k),cp=new V3(),look=new V3(),rel=new V3(),off=new V3(),C={yaw:0,y:0,vy:0,r:3.4,pit:0,rol:0,hd:0,cy:0,sl:0,vs:0,ar:0,bk:0,ld:0},wr=a=>Math.atan2(Math.sin(a),Math.cos(a));let camCut=true,fov=66;
  // real knocks: every change in the bike's fall speed pushes a sprung head, so landings, roots and holes are felt and smooth ground is not
  const J={v:0,p:0,pv:0,y:0,yv:0,r:0,rv:0},knock=(V,dt)=>{const d0=camCut||trickOn(V)?0:clamp((V.vy||0)-J.v,-6,6),d=Math.abs(d0)>2?Math.sign(d0)*(2+(Math.abs(d0)-2)*.45):d0;J.v=V.vy||0;if(V.ground)J.pv-=d*.2,J.yv-=d*.8,J.rv+=d*.17*Math.sign(noise(uTime.value*5,21));
    // Dampen the second bounce on landing when looking through the rider's eyes.
    const damping=first()?24:15,n=Math.max(1,Math.ceil(dt/.006)),h=dt/n;
    for(let i=0;i<n;i++)for(const k of['p','y','r']){J[k+'v']+=(-250*J[k]-damping*J[k+'v'])*h;J[k]+=J[k+'v']*h}J.p=clamp(J.p,-.05,.05);J.y=clamp(J.y,-.16,.12);J.r=clamp(J.r,-.03,.03);if(foc.sim.crash||!(dt>0))J.pv=J.yv=J.rv=J.p=J.y=J.r=0},trickOn=V=>Math.abs(V.flip||0)+Math.abs(V.spin||0)>.05;
  const snapCam=()=>{const sim=foc.sim;camCut=true;C.yaw=sim.yaw;C.y=sim.y;C.vy=0;C.pit=sim.pitch;C.rol=C.bk=C.ar=C.ld=0;C.r=3.4;C.hd=C.yaw;C.cy=C.y;C.vs=Math.abs(sim.v||0);C.sl=hill(sim.s);cp.set(sim.x-Math.sin(C.yaw)*3.4,sim.y+1.8,-sim.s+Math.cos(C.yaw)*3.4);look.set(sim.x,sim.y+1,-sim.s);fx.cut()};
  const hill=s=>clamp((T.g(T.cx(s+7),s+7)-T.g(T.cx(s-3),s-3))/10,-.6,.15);
  // In a quick reversal the low grip can drop below the frame. Crouch just enough
  // to clear the bottom edge, then rise gently without tilting the horizon.
  const steer=bike.userData.P.steer,grips=[GRIPS.L,GRIPS.R];
  let crouch=0;
  function frameBars(dt,trick,roll){
    if(camCut||trick>.05)crouch=0;
    if(trick>.05)return;
    const slope=.85*Math.tan(fov*(innerWidth<innerHeight?1.12:1)*Math.PI/360);
    Q3.copy(cam.quaternion).invert();
    const side=slope*cam.aspect;
    let drop=0,left=-Infinity,right=Infinity;
    for(const grip of grips){
      off.copy(grip).applyMatrix4(steer.matrixWorld).sub(cam.position).applyQuaternion(Q3);
      drop=Math.max(drop,off.z*slope-off.y);
      left=Math.max(left,off.x+off.z*side);
      right=Math.min(right,off.x-off.z*side);
    }
    // Lean forward with the crouch to keep the shoulders behind the lens.
    // This also brings the grips closer, so allow for that in the drop.
    const forward=.28;
    crouch=Math.min(.24,Math.max(drop/(1-forward*slope),crouch*Math.exp(-9*dt)));
    // Fit both grips horizontally too. On narrow screens move back a little
    // if there isn't room on both sides at once.
    const lean=crouch*.42*clamp(roll*3,-1,1);
    const shift=clamp(left>right?(left+right)*.5:clamp(lean,left,right),-.21,.21);
    const back=Math.max(-forward*crouch,(drop-crouch)/slope,(left-shift)/side,(shift-right)/side);
    cam.translateY(-crouch).translateZ(Math.min(.18,back)).translateX(shift);
  }
  function camera(dt){const V=foc.view,sim=foc.sim,man=foc.man,v=Math.abs(V.v||0),vsm=dt>0?ease(9,dt):0;kick=Math.max(0,kick-dt*3);sh=lerp(sh,(sim.ground&&!sim.crash?(sim.rough||0)*.15:0)+(sim.hit||0)*.22+(sim.boosting?.18:0),ease(6,dt));const sk=(sh+kick*1.6)*cfg.shake*2,n=(f,s)=>noise(uTime.value*f,s)*sk;heads();me.fp=first();
    if(mode==='menu'){const a=.28+1.5*Math.sin(uTime.value*.055),r=3.05;cam.position.set(V.x+Math.sin(a)*r,0,-V.s+Math.cos(a)*r);cam.position.y=Math.max(T.g(cam.position.x,-cam.position.z)+.35,V.y+.95+Math.sin(a*.7)*.2);cam.lookAt(V.x,V.y+.82,-V.s);cam.fov=46;if(innerWidth>760)cam.setViewOffset(innerWidth,innerHeight,-innerWidth*.17,0,innerWidth,innerHeight);else cam.setViewOffset(innerWidth,innerHeight,0,innerHeight*.2,innerWidth,innerHeight);cam.updateProjectionMatrix();return}
    cam.clearViewOffset();knock(V,dt);const kn=cfg.shake*2,trick=Math.abs(V.flip)+Math.abs(V.spin);
    C.vy=lerp(C.vy,V.vy||0,ease(7,dt));C.y=camCut?V.y:lerp(C.y,V.y+clamp(C.vy,-7,5)/9,ease(9,dt));C.pit=lerp(C.pit,V.pitch||0,ease(6,dt));C.rol=lerp(C.rol,V.roll||0,ease(7,dt));
    if(first()){const h=man.userData.wp('Head').sub(me.rig.position);if(camCut)rel.copy(h);else{rel.lerp(h,ease(trick>.05?130:13,dt));const d=rel.distanceTo(h);if(d>.09)rel.lerp(h,1-.09/d)} // never further than a hand from your head, however hard the knock
       // fixed to the bike, so it cannot trail behind your head
      const y=V.yaw+rd.look*.3;cam.position.copy(me.rig.position).add(rel).add(off.set(0,FP[1],FP[0]).applyEuler(E3.set(V.flip||0,-(y+(V.spin||0)),0)));if(trick<.05){cam.position.y+=(C.y-V.y)*.4+J.y*.45*kn;
        // leaning, the bar swings out from under your head: follow it halfway, so both hands stay in the picture
        const cy=Math.cos(V.yaw),sy=Math.sin(V.yaw),d=(Math.sin(C.rol)*1.02-rel.x*cy-rel.z*sy)*.42*(1-trick*20);cam.position.x+=cy*d;cam.position.z+=sy*d} // the step back and up turns over with you in a flip, or it lands inside your own chest
      // Let the bike lean under a steadier horizon. Camera shake at zero keeps the horizon level.
      C.bk=C.rol*.46*cfg.shake;
      // Follow the downhill grade, but let the bars rise into view as the front wheel climbs a ramp.
      const pitch=C.pit*.8-Math.max(0,C.pit+.12)*.5;
      E3.set(FP[2]+pitch+(V.flip||0)+J.p*kn+n(7,1)*.012,-(y+(V.spin||0))+n(6,7)*.005,-C.bk+J.r*kn+n(7,4)*.012);Q3.setFromEuler(E3);if(camCut||trick>.05)cam.quaternion.copy(Q3);else cam.quaternion.slerp(Q3,ease(14,dt));fov=lerp(fov,Math.min(90,FP[3]+v*.4+(sim.boosting?6:0)),ease(3,dt));
      frameBars(dt,trick,V.roll);
      // keep the outside camera just behind the helmet, so a crash pulls back from here and not from where it was last used
      C.yaw=C.hd=V.yaw;C.r=1.7;C.cy=V.y;C.sl=hill(V.s);C.vs=v;C.ld=0;C.fp=true;cp.set(cam.position.x-Math.sin(V.yaw)*1.2,cam.position.y+.5,cam.position.z+Math.cos(V.yaw)*1.2);look.set(cam.position.x+Math.sin(V.yaw),cam.position.y-.25,cam.position.z-Math.cos(V.yaw))}
    else{if(C.fp){C.fp=false;fx.cut()}const cr=!!sim.crash,slide=Math.atan2(V.vx,V.vs)-V.yaw,dir=V.yaw+(cr?0:wr(slide)*smooth((v-1)/2.5)),fl=cfg.shake*2,dr=(f,s)=>noise(uTime.value*f,s)*fl;C.yaw+=wr(dir-C.yaw)*ease(cr?4.6:3.6,dt);C.hd+=wr(dir-C.hd)*ease(6.5,dt);C.ld=lerp(C.ld,cr?0:clamp(wr(T.ang(V.s+5+v*.8)-T.ang(V.s)),-.6,.6)*smooth((v-2)/4)*.42,ease(3,dt));C.sl=lerp(C.sl,cr?0:hill(V.s),ease(2.5,dt));C.vs=lerp(C.vs,v,ease(1.5,dt));C.ar=lerp(C.ar,sim.ground?0:1,ease(4,dt));C.bk=lerp(C.bk,cr?0:C.rol*.34,ease(4,dt));C.cy=camCut?V.y:lerp(C.cy,V.y+clamp(C.vy,-7,5)/7*(.88-.5*C.ar),ease(7,dt));const tg=cr?man.userData.wp('Pelvis'):new V3(V.x,C.cy,-V.s);if(cr)C.y=C.cy=tg.y;C.r=lerp(C.r,cr?4.2:2.9+FAR[view]+v*.035+clamp((v-C.vs)*.16,-.35,.6)+(sim.boosting?.5:0)+(!sim.ground&&sim.high?.7:0),ease(3,dt));
      const w=new V3(tg.x-Math.sin(C.yaw)*C.r,tg.y+(cr?1.7:1.86+FAR[view]*.3-C.sl*C.r*.6+dr(.33,12)*.07),tg.z+Math.cos(C.yaw)*C.r);if(!cr){const a=dr(.37,11)*.11;w.x+=Math.cos(C.yaw)*a;w.z+=Math.sin(C.yaw)*a}w.y=Math.max(w.y,T.g(w.x,-w.z)+.7);if(camCut)cp.copy(w);else if(cr||C.back>0){const e=ease(cr?3:12,dt);cp.lerp(w,e)}else{cp.x=w.x;cp.z=w.z;cp.y=lerp(cp.y,w.y,ease(14,dt))}C.back=cr?.5:Math.max(0,(C.back||0)-dt);
      T.near(-cp.z,o=>{const dx=cp.x-o.x,dz=-cp.z-o.s,r=o.r+.3,dd=dx*dx+dz*dz;if(dd<r*r&&cp.y<o.y+o.h)cp.y=lerp(cp.y,Math.min(o.y+o.h+.3,cp.y+1.2),ease(20,dt))});
      const ah=cr?0:6.5,hy=C.hd+C.ld,l=new V3(tg.x+Math.sin(hy)*ah,tg.y+(cr?.2:.84+C.sl*ah*.75),tg.z-Math.cos(hy)*ah);if(cr)look.lerp(l,ease(12,dt));else look.copy(l);cam.position.copy(cp);cam.position.x+=n(6,2)*.03;cam.position.y+=n(7,5)*.03+(cr?0:J.y*.7*kn);cam.up.set(0,1,0);cam.lookAt(look);if(!cr)cam.rotateX(J.p*.42*kn);cam.rotateZ(-C.bk+dr(.41,13)*.012+n(6,9)*.007+(cr?0:J.r*.4*kn));fov=lerp(fov,cr?66:62+v*.8+(sim.boosting?5:0),ease(3,dt))}
    camCut=false;cam.fov=fov*(innerWidth<innerHeight?1.12:1);cam.updateProjectionMatrix()}
  function dusts(m,dt,mine){const v=Math.abs(m.v);if(m.landed){const f=m.landed;if(mine){snd.hit(Math.min(1,.2+f*.08),70);kick=Math.min(.8,f*.07);if(m.airMax>airBest)airBest=m.airMax}for(let i=0;i<Math.min(16,4+f*2);i++)bits.dust(m.x+(Math.random()-.5)*.5,m.y+.05,-m.s+(Math.random()-.5)*1.2,m.vx*.35+(Math.random()-.5)*2,.4+Math.random(),-m.vs*.35+(Math.random()-.5)*2,.3,.32);m.landed=0}
    if(m.ground&&v>4){const pw=TRAIL.snow?2:1.25,rx=m.x-Math.sin(m.yaw)*.62,rz=-m.s+Math.cos(m.yaw)*.62,y=T.h(rx,-rz),k=(mine?1:.5)*pw,p=dt*(v*.9+m.skid*60+(m.boosting?50:0))*k;if(Math.random()<p)bits.dust(rx,y+.05,rz,m.vx*.25+(Math.random()-.5),.35+Math.random()*.5,-m.vs*.25+(Math.random()-.5),.13+.05*pw+m.skid*.14,.06+.06*pw+m.skid*.22);if(Math.random()<dt*(v*.6+m.skid*50)*k)bits.clod(rx,y+.04,rz,m.vx*.55+(Math.random()-.5)*2,(1.2+Math.random()*2.2)*(TRAIL.snow?.8:1),-m.vs*.55+(Math.random()-.5)*2)}}
  const was={x:0,s:0},BACK='Back on the trail';let idle=0,cueT='';const cue=t=>{$('note').textContent=t;if(t!==cueT){cueT=t;if(t)snd.count(t==='Go')}};
  function step(dt){uTime.value+=dt;
    if(mode==='menu'){sim.reset(-4);sim.y=T.g(sim.x,sim.s)-.045;me.cut();me.draw(V,false,dt);bats.tick(uTime.value,[],()=>{});return}
    const goOn=started();
    if(mode==='ride'&&!ended){if(race){const w=(performance.now()-goAt)/1000;time=Math.max(0,w);if(w<0)cue(w<-3?'':String(Math.ceil(-w)));else if(w<1.2&&!sim.crash)cue(w<.9?'Go':'')}else if(cd>-1){cd-=dt;if(!sim.crash)cue(cd>0?'Ready':cd>-.8?'Go':'');if(goOn)time+=dt}else time+=dt;if(field.length)$('pos').textContent=place()}
    if(kot&&(gateT-=dt)<0){gateT=.1;const t=gateLine();if($('gate').textContent!==t)$('gate').textContent=t}
    if(!race&&goOn&&!(mode==='ride'&&cd>0))clk+=dt;
    // you
    if(!sim.crash){if(goOn){const inp=ended?rollOut(sim):bot?bot===true?botIn(sim):bot(sim):input();me.run(dt,inp);
      // wedged against a tree, or going nowhere off the trail: put the rider back
      if(ended||sim.crash||inp.brake||Math.hypot(sim.x-was.x,sim.s-was.s)>.9||!(inp.pedal||Math.abs(T.e(sim.x,sim.s))>2.1)){was.x=sim.x;was.s=sim.s;idle=0}else if((idle+=dt)>2.6){idle=0;sim.recoveryPoint();again();$('note').textContent=BACK;setTimeout(()=>{if($('note').textContent===BACK)$('note').textContent=''},1600)}
      if(!ended){topV=Math.max(topV,sim.v);if(sim.s>=T.len){ended=1;finish()}}dusts(sim,dt,true);fight.tick(me,dt);if(!ended&&!race)run.push(time,me.view,0)}
      while(sim.ev.length){const e=sim.ev.shift();pop(e.n,'+'+e.p);snd.trick(e.p)}}
    if(sim.crash){if(!me.downed){me.downed=true;snd.hit(1,60);fails++;$('note').textContent=sim.why;fell(me);me.bat=0;me.atk=null;kick=1;for(let i=0;i<14;i++)bits.dust(sim.x,sim.y+.2,-sim.s,sim.vx*.4+(Math.random()-.5)*3,1+Math.random(),-sim.vs*.4+(Math.random()-.5)*3,.35,.35)}
      if(mode==='ride'&&!ended)padUp();sim.crash+=dt;if(!ended&&!race)run.push(time,me.view,1);me.draw(V,true,dt);if(sim.crash>2.6||up&&sim.crash>.8)again()}
    if(!sim.crash){me.downed=false;me.draw(V,false,dt)}
    // computer riders
    if(!race)for(const c of field){const m=c.sim;if(c.gone&&(c.goneT+=dt)>1.6){c.show(false);continue}const g=m.s-sim.s;if(c.gap<-.5&&g>.5&&Math.random()<.3&&!ended&&goOn&&m.s>30)laugh(c);if(Math.abs(g)>.5)c.gap=g;if(!m.crash){if(goOn||m.s>0){c.run(dt,c.think(dt,!ended?sim:foc===me?m:foc.sim,fight,goOn));fight.tick(c,dt)}m.ev.length=0;if(!c.done&&m.s>=T.len){c.done=c.view.cheer=1;results.set(c.id,clk)}const nr=Math.abs(m.s-foc.sim.s)<130;if(nr)dusts(m,dt,false);else m.landed=0;c.show(nr);if(nr)c.draw(c.view,false,dt)}
      if(m.crash){if(m.crash<.001){fell(c);if(heard(c)>.05)snd.crash(.7*heard(c))}m.crash+=dt;const nr=Math.abs(m.s-foc.sim.s)<130;c.show(nr);if(nr)c.draw(c.view,true,dt);if(m.crash>2.6)c.respawn()}}
    for(const g of ghosts.values()){g.tick(dt,race&&racers.includes(g.id));const d=race&&g.sim.crash?1:0;if(d&&!g.wasDown&&heard(g)>.05)snd.crash(.7*heard(g));g.wasDown=d}
    if(race&&(sendAcc+=dt)>.045){sendAcc=0;net.state(sim,flagsOf(me,ended))}
    if(goOn){reel.push(dt,[me,...field],traps);for(const e of traps.tick(dt,[...(me.gone?[]:[sim]),...field.filter(c=>c.sim.s!==undefined&&!c.gone).map(c=>c.sim)],mode==='watch'?foc.sim:sim)){if(e.k)snd.trap(e.k,e.v);if(mode!=='ride')continue;if(e.n&&!sim.crash)pop(e.n);if(e.me)kick=Math.max(kick,.6)}}
    bats.tick(uTime.value,goOn?[me,...(race?[]:field)]:[],r=>{if(r===me)pop('Bat','4 swings')});
    if(tracks)tracks.tick(uTime.value,[me,...field].filter(c=>!c.gone&&!c.dead&&(c.sim||c.view)).map(c=>c.sim||c.view));
    boosts.tick(uTime.value,goOn?[me,...(race?[]:field)]:[],(r,k)=>{if(r===me){pop('Boost',sim.bst>.99?'full':'+45%');snd.can(k==='big')}});
    fx.hurt=lerp(fx.hurt,sim.crash?.8:sim.hp<40?.45:kick*.5,ease(5,dt))}
  // the ghost, the gap to it, holding R, and help at the right moment
  function extras(dt,real){const on=mode==='ride'&&!race&&cfg.ghost&&started();if(ended)endT+=dt;if((rumT-=real)<0&&kick>.35&&mode==='ride'&&cfg.shake>0){rumT=.3;const g=(navigator.getGamepads?[...navigator.getGamepads()]:[]).find(p=>p&&p.connected&&p.vibrationActuator&&p.vibrationActuator.playEffect);if(g)try{g.vibrationActuator.playEffect('dual-rumble',{duration:130,strongMagnitude:Math.min(1,kick),weakMagnitude:.35}).catch(()=>{})}catch(e){}}best.frame(on,time+endT,dt,cam,me.view);
    if(on&&!ended&&best.on&&(vsT-=dt)<0){vsT=.2;const g=sim.s>12&&!sim.crash?best.gap(sim.s,time):NaN,t=Math.abs(g)<60?Math.abs(g).toFixed(1)+(g<=0?' s ahead':' s behind'):'';if($('vs').textContent!==t){$('vs').textContent=t;$('vs').className=g<=0?'up':''}}
    if(heldR&&mode==='ride'&&!ended&&!race&&(heldR+=real)>.75){heldR=0;go();return}
    hints.tick(real);if(mode!=='ride'||ended||!started()||bot){if(mode!=='ride'||ended)hints.off();return}
    if(sim.crash){if(sim.crash>.8)hints.ask('up');return}const v=sim.v;if(keys.p&&time>.6)hints.did('go');if(keys.b&&sim.ground)hints.did('brake');if(keys.x)hints.did('boost');if(Math.abs(sim.flip)>1)hints.did('flip');
    const lip=TRAIL.lips.find(l=>l>sim.s&&l-sim.s<v*1.5);if(keys.h&&(lip||!sim.ground))hints.did('hop');
    if(time<6&&v<8)hints.ask('go');else if(Math.abs(T.e(sim.x,sim.s))>4&&v<2)hints.ask('back');else if(fight.find(me,1)||fight.find(me,-1))hints.ask('fight');else if(lip&&sim.ground)hints.ask((hints.seen.hop||0)<2?'hop':'flip');
    else if(sim.ground&&[1,1.4,1.8].some(k=>Math.sqrt(8.4/Math.max(.012,Math.abs(T.kap(sim.s+v*k))))<v-1))hints.ask('brake');else if(sim.bst>.6&&time>14&&v>6&&Math.abs(T.kap(sim.s+v))<.01)hints.ask('boost')}
  function finish(){snd.finish();const old=saved[bestK]||0,nb=sim.s>=T.len&&!sim.assisted&&(!old||time<old);if(nb&&!bot){save({[bestK]:time});hub.submit(MAPID,{name:saved.name,t:time})}results.set(myId(),time);if(race)net.out({k:'fin',t:+time.toFixed(3)});pop(fmt(time),nb&&old?(old-time).toFixed(2)+' s faster than your best':old&&!nb&&time>=old?(time-old).toFixed(2)+' s off your best':'');me.view.cheer=1;if(!race&&!bot&&!sim.assisted&&sim.s>=T.len&&best.keep(run,time))best.load().then(()=>{best.show(false);warm()}).catch(()=>{});hints.off();$('vs').textContent='';$('rt').textContent=fmt(time);$('rb').textContent=nb?'Your best run so far':old?'Best '+fmt(old):'';$('rs').textContent=`${sim.style} trick points. Top speed ${Math.round(topV*3.6)} km/h. ${fails?fails+(fails>1?' falls':' fall'):'No falls'}. Longest jump ${airBest.toFixed(1)} s.${nb&&field.length?' New best time.':''}${sim.assisted?' Not counted as a best time, because you were moved past a jump.':''}`;board();toEnd()}
  function toEnd(){letGo();setTimeout(()=>{if(ended&&mode==='ride'){letGo();document.body.className='end';mode='end';if(net.live)net.ready(3);board();$('re').focus()}},2600)}
  let lt=0,trial={a:0,was:0,t:0,lim:0,s:1,q:2};const S={fps:0};function frame(now){requestAnimationFrame(frame);let dt=(now-lt)/1000;lt=now;if(!(dt>0))return;if(dt>.25)dt=.016;S.fps=lerp(S.fps||60,1/dt,.05);
    if(window.__hold||recovering)return;draw(Math.min(dt,.05));
    // step quality down if the computer is struggling
    if(auto&&document.hasFocus()){trial.a=lerp(trial.a||dt,dt,.03);if(trial.t>0){if((trial.t-=dt)<=0){if(trial.a>trial.was*.93){trial.lim=trial.was*1.3;scale=trial.s;if(q!==trial.q)setQ(trial.q,true);size()}slow=0}}
      else{if(dt>Math.max(1/42,trial.lim))slow+=dt;else slow=Math.max(0,slow-dt*1.5);if(slow>2.5&&(scale>.75||q>0)){slow=0;trial={a:trial.a,was:trial.a,t:3,lim:trial.lim,s:scale,q};if(scale>.75)scale-=.13;else{scale=1;setQ(q-1,true)}size()}}}}
  let hud='';
  // looking at a replay or placing a trap: the ride itself waits
  // which way the camera looks along the trail, so the scenery goes where you can see it
  const lookBack=s=>{const e=cam.matrixWorld.elements,a=T.ang(s),d=e[10]*Math.cos(a)-e[8]*Math.sin(a);world.back=d<(world.back?.05:-.2)};
  function side(real){uTime.value+=real;const s=mode==='plant'?plant.draw(real):null,o=s===null?player.draw(real):{x:T.cx(s),s,y:T.g(T.cx(s),s),yaw:T.ang(s)};world.aimSun(o.x+Math.sin(o.yaw)*(s===null?2:0),o.y+1,-o.s-Math.cos(o.yaw)*(s===null?2:0));lookBack(o.s);world.place(Math.max(0,o.s-(s===null?6:2)));world.dome.position.copy(cam.position);bits.tick(real,cam.position,fx.h/(2*Math.tan(cam.fov*Math.PI/360)));
    if(s===null)for(const r of player.c.riders)if(r&&r!==me&&r.rig&&!r.dead)r.detail(r.rig.position.distanceTo(cam.position));snd.tick(s===null?{rough:.2,skid:0,bp:0,...o,v:(o.v||0)*.5}:{v:0,ground:1,rough:0,skid:0,bp:0,pedal:0},real);ren.info.reset();fx.render(real);for(const r of field)if(r.tag)r.tag.hidden=true}
  // Keep a narrow sightline to the jersey. Leave a little more space on
  // the way out so a trailing rider at the edge doesn't flicker in and out.
  function blocksRider(r){
    const p=r.rig.position,a=cam.position,b=foc.rig.position;
    const dx=b.x-a.x,dz=b.z-a.z,x=p.x-a.x,z=p.z-a.z;
    const near=Math.hypot(x,z)<(mode==='watch'?1.8:1.15)&&Math.abs(p.y+1-a.y)<1.6;
    const t=(x*dx+z*dz)/(dx*dx+dz*dz||1);
    const y=a.y+(b.y+1.12-a.y)*t-p.y;
    r.behind=!first()&&t>0&&t<1&&y>0&&y<1.95&&Math.hypot(x-t*dx,z-t*dz)<(r.behind?.65:.5);
    return near||r.behind
  }
  function draw(real){if(honkCd>0)honkCd-=real;if(dropCd>0)dropCd-=real;for(const r of field)if(r.honk>0)r.honk-=real;koTick();if(mode==='replay'||mode==='plant'){side(real);return}if(mode==='watch')watchTick(real);const V=foc.view,held=open&&mode==='ride'&&!race;slowT=Math.max(0,slowT-real);ts=lerp(ts,slowT>0&&!race?.3:1,Math.min(1,real*12));const dt=real*ts;if(!held)step(dt);camera(held?0:dt);extras(held?0:dt,real);if(mode!=='menu')for(const r of field)if(r.rig&&r.rig.visible){const p=r.rig.position;r.detail(p.distanceTo(cam.position));if(r!==foc&&blocksRider(r))r.show(false)}
    const v=mode==='menu'?0:12;world.aimSun(V.x+Math.sin(V.yaw)*v,V.y+2,-V.s-Math.cos(V.yaw)*v);lookBack(V.s);world.place(V.s);world.dome.position.copy(cam.position);bits.tick(held?0:dt,cam.position,fx.h/(2*Math.tan(cam.fov*Math.PI/360)));demo-=real;snd.tick(open?{v:demo>0?11:0,ground:1,rough:.35,skid:0,bp:0,pedal:1}:foc===me||foc instanceof Local?foc.sim:{rough:.2,skid:0,air:foc.view.ground?0:.4,...foc.view},real);ren.info.reset();fx.render(real);for(const r of field){r.label(cam);if(r===foc)r.tag.hidden=true}if(best.tag)best.label(cam);
    if(mode==='ride'||mode==='watch')rank.draw(real,{foc:foc===me?myId():foc.id,t:race?(performance.now()-goAt)/1000:clk,riders:racers.filter(i=>racerOf(i)||results.has(i)).map(i=>{const m=(racerOf(i)||{sim:{s:T.len}}).sim;return{id:i,s:m.s,out:isOut(i),time:results.get(i),down:!!m.crash}})});
    if(mode==='ride'){const h=[sim.crash?0:Math.round(Math.abs(sim.v)*3.6),fmt(time)].join();if(h!==hud){hud=h;$('sp').textContent=h.split(',')[0];$('tm').textContent=h.split(',')[1]}$('pg').style.transform=`scaleX(${clamp(sim.s/T.len,0,1)})`;$('hp').style.transform=`scaleX(${clamp(sim.hp/100,0,1)})`;$('bst').style.transform=`scaleX(${sim.bst})`;$('bat').hidden=!me.bat}
    tags(best.tag?[...field,best]:field,rank)}
  setQ(q,true);setV(view);setRiv(rivals);setKo(ko);toMenu();world.place(-4,true);
  // Include the trail ruts and moving obstacles in the shader warm-up.
  await traps.modelsReady;warm();await say('Painting the trail');{const P=ren.info.programs,t0=performance.now();for(;;){const n=P.filter(p=>p.isReady()).length;bar(st+(.97-st)*n/P.length);if(n===P.length||performance.now()-t0>9000)break;await new Promise(r=>setTimeout(r,40))}}
  // one hidden picture with the rivals in it, so their first appearance costs nothing
  await Promise.all(cpus.map(c=>c.ready));if(best.d){await best.load();warm()}cpus.forEach((c,i)=>{c.start([.7,-.7,1.6][i%3],-1-i*.6);c.draw(c.view,false,.016);c.show(true)});draw(.016);for(const c of cpus)c.show(false);draw(.016);bar(1);$('load').classList.add('off');setTimeout(()=>$('load').hidden=true,test?0:450);
  const rc=(QS.get('r')||inn).toUpperCase().replace(/[^A-Z]/g,'').slice(0,5);if(rc.length===5){let j='',h=null;try{j=sessionStorage.getItem('scree-join');h=JSON.parse(sessionStorage.getItem('scree-host')||'null');sessionStorage.removeItem('scree-join');sessionStorage.removeItem('scree-host')}catch(e){}$('cd').value=rc;const n=$('nm').value,go2=async(f,t='Getting everyone back together')=>{moving=t;roomOpen(true);try{await f()}catch(e){moving='';net.stop();lobby();$('err').textContent=e.message;return}moving='';lobby();if(net.live){if(plan)net.myTrap(plan);$('ready').focus()}};
    if(h&&h[0]===rc)go2(async()=>{await net.host(n,rc,20);if(net.live&&h[1])net.mode(true)});else if(j===rc)go2(()=>net.back(rc,n));else if(inn===rc)go2(()=>net.back(rc,n,30),'Getting you back into the room'); // the page was refreshed
    else{invite=rc;roomOpen(true);lobby();$('host').textContent='Join the room';$(n?'host':'nm').focus()}}lt=performance.now();requestAnimationFrame(frame);
  if(test)window.__g={run,best,hints,J,VIEWS,get view(){return view},set up(v){up=v},hub,times,reel,player,plant,traps,playClip,stopReplay,openPlant,closePlant,drop,honk,koTick,outs,far,out,fell,get gates(){return gates},get gi(){return gi},get plan(){return plan},get hidden(){return hidden},get dropped(){return dropped},get kot(){return kot},set dropCd(v){dropCd=v},FP,net,ghosts,results,kos,snd,cfg,sim,me,fight,bats,boosts,credit,S,ren,scene,cam,fx,world,rd,bike,man,go,setV,setQ,draw,T,bot:v=>bot=v,jump:s=>{sim.reset(s);sim.vs=11*Math.cos(sim.yaw);sim.vx=11*Math.sin(sim.yaw);cd=-2;me.cut();world.place(s,true);snapCam()},get cpus(){return cpus},get field(){return field},get mode(){return mode},get foc(){return foc},step1,get time(){return time},get fails(){return fails},get scale(){return scale},get q(){return q},keys,again,get ended(){return ended}};
}catch(e){console.error(e);$('load').hidden=false;$('msg').textContent='This browser could not start the game. '+(e&&e.message||e)}})();
