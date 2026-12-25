// Sound: real recordings only (data/snd.js for every map plus data/snd_<map>.js, credits in README.md). Nothing here is made by an oscillator or a noise maker.
// The tune and the place lead. Tyres and wind are a soft bed under them: at 40 km/h 10 dB (forest), 12 dB (canyon) and 15 dB (snow) quieter than the tune.
// Every map has its own ground, wind, background and tunes: warm guitar and ukulele with birds in the forest, dry solo guitar in the canyon, piano in the snow.
// ALL numbers per map. Every recording is packed at the same loudness, so 1 = as recorded, .5 = 6 dB quieter
//   tyre  [level, extra on rough ground, tone in Hz (what is above gets softer), tone per m/s, playing speed standing still, faster per m/s]
//   loose  [always, on rough ground, in a skid, tone in Hz]   stones, gravel, powder
//   wind  [level, tone in Hz, tone per m/s]     place  [first, second recording, tone in Hz]     tune  [first, second]     note  trick notes     land  landings
//   flick [level, how many a second at 40 km/h, extra on rough ground]   single small stones thrown up by the tyres
//   can   the notes of a boost can: [which take, playing speed]. The small one plays the first two
//   call  [level, shortest wait in s, longest wait]   something far away now and then
const MIX={
  forest:{tyre:[.33,.34,1400,220,.9,.012],loose:[0,.05,.3,2600],wind:[.2,700,60],place:[.3,0,4200],tune:[.8,.8],note:.42,land:.32,flick:[.03,.3,1.2],call:null,can:[[0,1],[0,1.5],[0,2]]},
  canyon:{tyre:[.33,.3,1150,210,.86,.014],loose:[0,.05,.28,2600],wind:[.18,700,60],place:[.34,0,2400],tune:[.8,.8],note:.32,land:.32,flick:null,call:[.22,20,45],can:[[0,1],[0,1.5],[0,2]]},
  snow:{tyre:[.3,.26,1150,150,.88,.012],loose:[0,.03,.08,1100],wind:[.06,480,40],place:[.08,0,1500],rum:.45,tune:[.62,.62],note:.36,land:.2,flick:null,call:null,can:[[0,1],[1,1],[3,1]]}};
class Snd{
  start(ctx){if(this.c){this.c.resume();return}if(!ctx)try{ctx=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}const c=this.c=ctx,G=(v,to)=>{const g=c.createGain();g.gain.value=v;if(to)g.connect(to);return g};this.G=G;
    // groups -> volume -> limiter -> master. The limiter only works when the volume is turned far up. It makes everything 3.4 dB louder by itself, master takes that back
    this.master=G(.676,c.destination);const co=c.createDynamicsCompressor();co.threshold.value=-6;co.knee.value=0;co.ratio.value=20;co.attack.value=.003;co.release.value=.2;co.connect(this.master);
    this.vol=G(0,co);this.bike=G(1,this.vol);this.air=G(1,this.vol);this.dk=G(1,this.vol);this.mus=G(1,this.dk);this.b={};this.sets={};this.last={};this.heat={};this.live=0;this.L={};this.rest=3;this.call=9;this.fl=1;this.co=0;this.tn=Math.random()*2|0;this.m=MIX[TRAIL.desert?'canyon':TRAIL.snow?'snow':'forest'];this.set(this.cfg);this.ready=this.load()}
  set(o){this.cfg=o;if(!this.c||!o)return;const t=this.c.currentTime,S=(g,v)=>g.gain.setTargetAtTime(v,t,.04),mu=o.music===undefined?.8:o.music;S(this.vol,o.mute||!o.vol?0:.95*(o.vol/.4)**1.4);S(this.bike,o.bike*o.bike);S(this.air,o.air*o.air);S(this.mus,mu*mu)}
  // ---- getting the recordings ready
  decode(n){const s=atob((window.SND||{})[n]||''),a=new Uint8Array(s.length);for(let i=0;i<a.length;i++)a[i]=s.charCodeAt(i);return new Promise((y,x)=>{const p=this.c.decodeAudioData(a.buffer,y,x);if(p&&p.catch)p.catch(()=>{})})}
  async load(){await window.SNDREADY;const loops=['tyre','grit','wind','hub','amb','amb2'].filter(n=>(window.SND||{})[n]),shots=Object.keys(window.SND||{}).filter(n=>/\d$/.test(n)&&!/^(tune|amb)/.test(n)),m=this.m,L=this.L;
    await Promise.all([...shots.map(async n=>{try{this.b[n]=await this.decode(n);const k=n.replace(/\d+$/,'');(this.sets[k]=this.sets[k]||[]).push(n)}catch(e){}}),...loops.map(async n=>{try{this.b[n]=this.wrap(await this.decode(n),n==='hub'?.15:.7)}catch(e){}})]);
    for(const k in this.sets)this.sets[k].sort();if(this.sets.land)this.sets.bump=this.sets.land.slice(0,3);
    L.tyre=this.loop('tyre',this.bike,m.tyre[2]);L.grit=this.loop('grit',this.bike,m.loose[3]);L.wind=this.loop('wind',this.air,m.wind[1],[-.5,.5]);L.hub=this.loop('hub',this.bike,2400);
    // the place: a stereo recording as it is, a mono one from two places left and right
    const st=n=>this.b[n]&&this.b[n].numberOfChannels>1?[0]:[-.4,.4];L.amb=this.loop('amb',this.air,m.place[2],st('amb'));L.amb2=this.loop('amb2',this.air,m.place[2],st('amb2'))}
  // blends the end of a recording into its start, so it can go round without a click or a gap. The first and last 0.08 s are mp3 padding
  wrap(b,x){const r=b.sampleRate,k=r*.08|0,X=r*x|0,n=b.length-2*k-X,o=this.c.createBuffer(b.numberOfChannels,n,r);for(let h=0;h<b.numberOfChannels;h++){const a=b.getChannelData(h),d=o.getChannelData(h);for(let i=0;i<n;i++)d[i]=i<X?a[k+i]*Math.sin(i/X*Math.PI/2)+a[k+n+i]*Math.cos(i/X*Math.PI/2):a[k+i]}return o}
  pan(v,to){const c=this.c;if(!c.createStereoPanner)return to;const p=c.createStereoPanner();p.pan.value=v;p.connect(to);return p}
  // plays a recording round and round. at: where it sits, -1 left to 1 right. Two places: two different moments of the same recording, for width.
  // Always at the same speed: two copies at two speeds slide past each other, and that makes a whoosh
  loop(n,to,f,at=[0]){const b=this.b[n],c=this.c;if(!b)return null;const g=this.G(0,to),k=c.createBiquadFilter(),h=Math.random();k.type='lowpass';k.frequency.value=f;k.Q.value=.5;k.connect(g);const s=at.map((p,i)=>{const s=c.createBufferSource();s.buffer=b;s.loop=true;s.connect(p?this.pan(p,k):k);s.start(0,(h+i*.43)%1*b.duration);return{p:s.playbackRate,q:1}});return{g:g.gain,f:k.frequency,s}}
  // one short sound. Never the same take or the same pitch twice in a row, at most five at once, and quieter when the same thing keeps happening
  shot(k,v,o={}){const c=this.c,l=c&&this.sets[k],t=c&&c.currentTime;if(!l||v<=.01||this.live>=5&&!o.small)return;const m=this.last[k]||{t:-9,h:0,r:1},at=t+.005+(o.at||0);if(Math.abs(at-m.t)<.07)return;let i=Math.random()*l.length|0;if(o.i!==undefined)i=o.i%l.length;else if(l.length>1&&i===m.i)i=(i+1)%l.length;
    let r=1;if(!o.tune&&!o.small){do r=.93+Math.random()*.14;while(Math.abs(r-m.r)<.025)}const h=o.tune||o.small?0:m.h*Math.exp(-(t-m.t)/3);this.last[k]={i,r,t:at,h:h+1};
    const s=c.createBufferSource(),g=this.G(0,this.pan(o.pan||0,o.to||this.bike));s.buffer=this.b[l[i]];s.playbackRate.value=r*(o.r||1);s.connect(g);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(v/(1+.35*h),at+.006);const w=o.small?0:1;this.live+=w;s.onended=()=>{this.live-=w;g.disconnect()};s.start(at)}
  // ---- things that happen
  hit(v,f=110){if(!this.c)return;const p=Math.random()*.4-.2;
    if(f>=700)this.trick(v*600);else if(f>=300)this.shot('swing',v*1.5,{r:f>400?.85:1.05,pan:p});else if(f>=180)this.shot('bat',v,{pan:p});else if(f>=130)this.shot('punch',v*.32,{r:.74,pan:p});
    else if(f===70){const w=this.m.land*v**1.1;if(v<.45)this.shot('tap',1.5*w,{pan:p*.5});else{this.shot('land',1.05*w,{pan:p*.5});this.shot('tap',.5*w,{pan:-p*.5,at:.01})}}else this.crash(v,p)}
  // somebody comes off: the body, then the bike clattering along behind. tick() turns the tune down for a moment when it is you
  crash(v=1,p=Math.random()*.4-.2){if(!this.c)return;this.shot('fall',v,{pan:p*.5});this.shot('tap',v*.6,{at:.06});this.shot('clat',v*.3,{at:.14,r:.8,pan:p+.15})}
  // start and finish, on the instrument of the map
  count(go){this.shot(this.note,this.m.note*(go?1.1:.7),{tune:1,i:0,r:go?1.5:1})}
  finish(){const v=this.m.note*2;[1,1.5,2].forEach((r,k)=>this.shot(this.note,v,{tune:1,i:0,r,at:k*.16}));this.shot('boost',.4,{to:this.air})}
  land(f){this.hit(Math.min(1,.2+f*.08),70)}
  // short notes out of the tune that is on (or comes next), so they are always the same instrument and always in key
  get note(){return this.tn&&this.sets.b?'b':'a'}
  trick(p=200){const v=this.m.note,r=1;this.shot(this.note,v,{tune:1,r});if(p>=600)this.shot(this.note,v*.8,{tune:1,r,at:.2})}
  ko(){this.shot(this.note,this.m.note,{tune:1,r:4/3})}
  // boost can: a soft whoosh, with two quiet plucks going up on the instrument of the map. The big one is louder and has three
  can(big,v=1){const n=this.sets.c?'c':'a';this.m.can.slice(0,big?3:2).forEach(([i,r],k)=>this.shot(n,v*.09,{tune:1,r,at:.04+k*.12,i}));this.shot('boost',v*(big?.42:.3),{r:1.25,to:this.air})}
  // horn: a bicycle bell. Your own key always sounds (main.js sends .8). Others are much quieter and heard at most every 25 s
  horn(v=.8){const t=this.c?this.c.currentTime:0;if(v!==.8){if(t-(this.ht||-99)<25)return;this.ht=t}this.shot('horn',v*(v===.8?.24:.09),{pan:Math.random()*.5-.25})}
  boost(on){this.bo=on?1:0}
  // rumble: something heavy is moving. whip, slap, knock, rustle: see traps.js
  trap(k,v=1){if(k==='rumble')this.shot('rumble',v*(this.m.rum||.7));else if(k==='whip'){this.shot('swing',v*.42,{r:.7});this.shot('rustle',v*.34,{r:.85,at:.05})}else if(k==='rustle')this.shot('rustle',v*.6);else if(k==='knock')this.shot('knock',v*.8);else if(k==='slap'){this.shot('rustle',v*.6,{r:1.1});this.shot('punch',v*.9)}}
  // ---- a tune that fades out, a few seconds of only the ride, then the other tune
  async tune(){this.rest=1e9;const n='tune'+this.tn;try{const b=await this.decode(n),s=this.c.createBufferSource(),g=this.G(this.m.tune[this.tn],this.mus),e=this.c.currentTime+b.duration;s.buffer=b;s.connect(g);g.gain.setValueAtTime(g.gain.value,e-2.8);g.gain.linearRampToValueAtTime(0,e-.05);s.onended=()=>{g.disconnect();this.tn^=1;this.rest=2.5+Math.random()*2.5};s.start()}catch(e){}}
  // ---- every frame
  tick(o,dt){if(!this.c)return;const t=this.c.currentTime,L=this.L,v=Math.abs(o.v||0),k=Math.min(1,v/12),cr=o.crash?1:0,g=o.ground&&!cr?1:0,ro=Math.min(1,o.rough||0),sk=(o.skid||0)*Math.min(1,v/4),bo=o.boosting||this.bo?1:0,S=(p,x,q=.08)=>p.setTargetAtTime(x,t,q);
    const P=(l,r)=>{for(const s of l.s)S(s.p,s.q*r,.15)};if((this.rest-=dt)<0&&this.L.wind)this.tune();if(!L.tyre||!L.wind||!L.hub||!L.amb||!L.grit)return;const{tyre:ty,loose:gr,wind:wi,place:am}=this.m;
    // the ground fades out over about a third of a second when you leave it and back in when you land. Speed changes the level and the tone, hardly the pitch, so nothing whines. It also swells a little, so it is never one flat noise
    // your ears get used to a steady noise, so the ride settles back after a few seconds at speed and comes up again a little after a jump or a skid
    const wake=!g||sk>.15;this.ad=(this.ad||0)+((wake?k*.55:k)-(this.ad||0))*(1-Math.exp(-dt/(wake?.8:2.2)));const ad=1-.56*this.ad;
    const br=ad*(.85+.3*Math.sin(t*1.1)*Math.sin(t*.37+1));S(L.tyre.g,g*Math.min(1,v/2)*k**.5*(ty[0]+ty[1]*(ro-.15))*br,g?.05:.12);S(L.tyre.f,ty[2]+v*ty[3],.4);P(L.tyre,ty[4]+v*ty[5]);
    S(L.grit.g,g*(k*(gr[0]+gr[1]*ro)+sk*gr[2]),.12);S(L.grit.f,gr[3],.4);P(L.grit,1);
    const fk=this.m.flick;if(fk&&g&&(this.fl-=dt*k*(fk[1]+fk[2]*Math.max(ro,sk)))<0){this.fl=-Math.log(1-Math.random()*.98);const z=Math.random();this.shot('flick',fk[0]*(.35+.65*z*z),{small:1,r:.8+Math.random()*.5,pan:Math.random()*1.2-.6})}
    S(this.dk.gain,cr?.4:1,cr?.08:.5);const up=!o.ground&&!cr?1:0;S(L.wind.g,Math.min(1.1,(v/12)**1.3)*wi[0]*(1+.25*up+.25*bo)*(.4+.6*ad)*(cr?.5:1),.35);S(L.wind.f,wi[1]+v*wi[2]+bo*120,.5);
    // freehub: ticks when you roll without pedalling, also in the air. Settles down after a moment so it never nags
    const free=o.pedal!==undefined&&!o.pedal&&v>1.5&&!cr;this.co=free?this.co+dt:0;S(L.hub.g,free?Math.min(1,v/7)*(.035+.05*Math.exp(-this.co/1.2)):0,.08);P(L.hub,.8+v*.022);
    // the suspension working: small soft knocks, more of them the faster and rougher it gets
    if(g&&v>3&&(this.bp=(this.bp||0)-dt*k*(.8+8*ro))<0){this.bp=-Math.log(1-Math.random()*.97);const z=Math.random();this.shot('bump',.12*(.25+.75*z*z)*(.5+1.6*ro)*ad,{small:1,r:.55+Math.random()*.35,pan:Math.random()*.4-.2})}
    const q=1-.55*Math.min(1,v/14);S(L.amb.g,am[0]*q,.8);if(L.amb2)S(L.amb2.g,am[1]*q,.8);
    if(bo&&!this.wb&&t-(this.bt||-9)>1.5){this.bt=t;this.shot('boost',.6,{to:this.air})}this.wb=bo;
    // something far away now and then
    const cl=this.m.call;if(cl&&(this.call-=dt)<0){this.call=cl[1]+Math.random()*(cl[2]-cl[1]);this.shot('call',cl[0]*(.7+Math.random()*.3),{to:this.air,pan:Math.random()*1.4-.7})}}
}
