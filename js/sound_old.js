// The older sound, made in code with no recordings. Maps listed in OLDS keep it until their new sound is good enough
const OLDS=[];
const SndOld=(()=>{
// Sound: a soft tune that follows the ride. Chords and plucked notes open up with speed, lift in the air and calm down when you stop.
// Under it sits a quiet low rumble from the tyres. No hiss, nothing sharp: every sound fades in and out and the top end is rolled off.
const TUNES={ // notes are MIDI numbers. chords: bass note, then the held notes. scale fits over every chord, so any plucked note sounds right
  forest:{bpm:76,swing:.1,scale:[2,4,6,9,11],root:60,bell:true,chords:[[38,57,61,64,66],[35,57,62,64,66],[43,59,62,66,69],[33,57,59,62,64],[40,55,59,62,66],[42,57,61,64,66],[43,59,62,64,69],[33,59,62,64,67]]},
  canyon:{bpm:88,swing:0,scale:[0,2,4,7,9],root:48,bell:false,chords:[[33,55,60,64,71],[41,57,60,64,67],[36,55,59,62,64],[43,55,59,62,64],[38,53,57,60,64],[33,55,60,64,67],[41,57,60,64,67],[40,55,59,62,67]]},
  snow:{bpm:66,swing:.14,scale:[0,2,5,7,9],root:60,bell:true,chords:[[41,57,60,65,67],[38,57,60,65,67],[34,57,60,62,65],[36,55,60,62,67],[33,57,60,65,67],[38,57,60,62,65],[43,57,60,62,65],[36,55,60,65,67]]}};
const hz=n=>440*2**((n-69)/12);
class Snd{
  start(ctx){if(this.c){this.c.resume();return}if(!ctx)try{ctx=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}const c=this.c=ctx,sr=c.sampleRate,G=(v,to)=>{const g=c.createGain();g.gain.value=v;if(to)g.connect(to);return g},F=(type,f,q,to)=>{const k=c.createBiquadFilter();k.type=type;k.frequency.value=f;k.Q.value=q;if(to)k.connect(to);return k};this.G=G;this.F=F;
    // groups -> gentle top end roll off -> compressor -> master. Master is last because the compressor boosts whatever it is given.
    this.master=G(0,c.destination);const co=c.createDynamicsCompressor();co.threshold.value=-20;co.knee.value=20;co.ratio.value=3;co.attack.value=.012;co.release.value=.3;co.connect(this.master);this.out=G(.8,F('lowpass',4200,.5,F('lowpass',4800,.5,co)));this.bike=G(1,this.out);this.air=G(1,this.out);this.mus=G(1,this.out);
    // a room made of fading soft noise, for space around the notes
    const n=sr*2.4|0,ir=c.createBuffer(2,n,sr);for(let q=0;q<2;q++){const d=ir.getChannelData(q);let l=0;for(let i=0;i<n;i++){const t=i/n;l+=(Math.random()*2-1-l)*(.5-.42*t);d[i]=l*Math.min(1,i/(sr*.012))*Math.exp(-5.2*t)*(1-t)}}
    const rev=c.createConvolver();rev.buffer=ir;rev.connect(G(.55,this.out));this.rev=rev;this.wetM=G(.5,rev);this.mus.connect(this.wetM);this.wetB=G(.4,rev);this.wetA=G(.7,rev);
    // echo for the plucks
    this.dly=c.createDelay(1.5);const fb=G(.34),dl=F('lowpass',1700,.3,fb);this.dly.connect(dl);fb.connect(this.dly);dl.connect(G(.5,this.mus));
    // deep noise for tyres and wind. The end is blended into the start so the loop has no click
    const len=sr*4,x=sr>>1,b=c.createBuffer(1,len,sr),d=b.getChannelData(0),raw=new Float32Array(len+x);let l=0,m=0;for(let i=0;i<len+x;i++){l=l*.985+(Math.random()*2-1)*.12;m+=(l-m)*.0008;raw[i]=l-m}for(let i=0;i<len;i++)d[i]=i<x?raw[i]*Math.sqrt(i/x)+raw[len+i]*Math.sqrt(1-i/x):raw[i];this.nb=b;
    const loop=(f,to,type='lowpass',q=.4)=>{const s=c.createBufferSource();s.buffer=b;s.loop=true;const g=G(0,to),k=F(type,f,q,g);s.connect(k);s.start(0,Math.random()*3);return{g:g.gain,f:k.frequency}};
    this.low=loop(130,F('lowpass',300,.4,this.bike));this.skid=loop(330,this.bike,'bandpass',.6);this.wind=loop(260,F('lowpass',700,.3,this.air));
    // held chords share one filter. bend pulls every held note flat for a moment when you crash
    this.padG=G(0,this.mus);this.padF=F('lowpass',400,.3,this.padG);this.bend=c.createConstantSource();this.bend.offset.value=0;this.bend.start();
    this.lift=[7,14].map((k,i)=>{const o=c.createOscillator(),g=G(0,this.mus);o.type='sine';this.bend.connect(o.detune);o.connect(g);o.start();return{o,g:g.gain,k:i}});
    this.tune=TUNES[TRAIL.desert?'canyon':TRAIL.snow?'snow':'forest'];this.sd=30/this.tune.bpm;this.dly.delayTime.value=this.sd*1.5;this.next=c.currentTime+.08;this.n=0;this.en=0;this.airT=0;this.call=4;this.ks={};this.mot=[];this.set(this.cfg)}
  set(o){this.cfg=o;if(!this.c)return;const t=this.c.currentTime,S=(g,v)=>g.gain.setTargetAtTime(v,t,.04),mu=o.music===undefined?.8:o.music;S(this.master,o.mute?0:o.vol*o.vol*1.7);S(this.bike,o.bike*o.bike);S(this.air,o.air*o.air);S(this.mus,mu*mu*1.65);S(this.wetB,o.bike*o.bike*.4);S(this.wetA,o.air*o.air*.7)}
  // one note: fades in over a, dies away over d
  note(f,t,v,a,d,to,type='sine',f2){const c=this.c,o=c.createOscillator(),g=this.G(0,to);o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d*.45);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.setTargetAtTime(0,t+a,d/5);o.connect(g);o.start(t);o.stop(t+a+d*1.8);return o}
  puff(t,v,a,d,f,to,q=.4,type='lowpass'){const c=this.c,s=c.createBufferSource(),g=this.G(0,to),k=this.F(type,f,q,g);s.buffer=this.nb;s.connect(k);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.setTargetAtTime(0,t+a,d/5);s.start(t,Math.random()*2,a+d*1.8);return k.frequency}
  deg(i){const s=this.tune.scale,n=s.length;return this.tune.root+s[((i%n)+n)%n]+12*Math.floor(i/n)}
  // thumb piano in the forest and the snow, nylon string in the canyon
  pluck(n,t,v,to,wet){const f=hz(n),c=this.c;
    if(this.tune.bell){for(const[k,a,d]of[[1,1,1.5],[2.003,.16,.6],[5.4,.035,.09]])if(f*k<4600)this.note(f*k,t,v*a,.006,d,to);if(wet)this.note(f,t,v*.8,.006,1.5,wet);return}
    if(!this.ks[n]){const sr=c.sampleRate,N=Math.round(sr/f),L=sr*2|0,b=c.createBuffer(1,L,sr),d=b.getChannelData(0);let l=0,h=0;for(let i=0;i<N*3;i++){l+=(Math.random()*2-1-l)*.24;h+=(l-h)*.3;d[i%N]=h}let m=0,e=0;for(let i=0;i<N;i++)m+=d[i]/N;for(let i=0;i<N;i++)e+=(d[i]-m)**2/N;e=.42/Math.sqrt(e);for(let i=0;i<N;i++)d[i]=(d[i]-m)*e;const k=.9965-.0012*(f/440);for(let i=N;i<L;i++)d[i]=k*(.5*d[i-N]+.5*d[i-N-(i>N?1:0)]);for(let i=0;i<L;i++)d[i]*=Math.min(1,i/(sr*.007))*Math.min(1,(L-i)/(sr*.2));this.ks[n]={b,r:f/(sr/(N+.5))}}
    const k=this.ks[n],s=c.createBufferSource(),g=this.G(v*1.15,to);s.buffer=k.b;s.playbackRate.value=k.r;s.connect(g);if(wet)g.connect(wet);s.start(t)}
  chord(){return this.tune.chords[(this.n>>4)%this.tune.chords.length]}
  // one eighth note of music
  beat(t){const T_=this.tune,n=this.n,i=n%16,e=this.en,ch=this.chord(),sd=this.sd,fly=this.airT>.2,c=this.c;
    if(i===0){const L=sd*16;for(const[j,p]of ch.slice(1).entries())for(const s of[-1,1]){const o=c.createOscillator(),g=this.G(0),pn=c.createStereoPanner();o.type=j%2?'triangle':'sawtooth';o.frequency.value=hz(p);o.detune.value=s*(4+j);this.bend.connect(o.detune);pn.pan.value=s*.5;o.connect(g);g.connect(pn);pn.connect(this.padF);const v=j%2?.085:.042;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+1.5);g.gain.setValueAtTime(v,t+L-.2);g.gain.setTargetAtTime(0,t+L-.2,.55);o.start(t);o.stop(t+L+3)}
      this.lift.forEach((l,j)=>l.o.frequency.setTargetAtTime(hz(ch[3+j]+12),t,.06))}
    // tune: a short phrase that repeats and slowly changes. Quiet riding plays its main notes, fast riding fills in the rest
    if(n%64===0){let p=4+(Math.random()*3|0);for(let k=0;k<16;k++){if(this.mot[k]&&Math.random()<.45)continue;p=clamp(p+(Math.random()*5|0)-2,1,9);this.mot[k]={d:p,r:Math.random()*.55+(k%4?k%2?.42:.2:0)}}}
    if(this.sad>0)return;
    const q=this.mot[i],at=t+(i%2?sd*T_.swing:0);if(q&&!fly&&q.r<.16+e*.68)this.pluck(this.deg(q.d+((n>>4)%4===3?1:0)),at,(.1+.05*e)*(i%4?.75:1)*(.85+Math.random()*.3),this.mus,this.dly);
    if(e>.22){const g=Math.min(1,(e-.22)*2.2);if(i===0||i===6||i===10&&e>.6)this.note(hz(ch[0]+(ch[0]<36?12:0)),at,.2*g,.02,i?1:1.7,this.mus,'triangle');if(i===8)this.note(hz(ch[0]+(ch[0]<36?12:0)+7),at,.13*g,.02,1,this.mus,'triangle')}
    if(e>.45&&!fly){const g=Math.min(1,(e-.45)*2.4);if(i===0||i===7||i===10)this.note(100,at,.34*g,.005,.3,this.mus,'sine',46);if(i===4||i===12){this.note(392,at,.05*g,.004,.09,this.mus,'sine',300);this.puff(at,.12*g,.006,.12,900,this.mus)}}}
  // ---- things that happen. All in tune with whatever chord is playing
  trick(p=200){if(!this.c)return;const t=this.c.currentTime+.01,ch=this.chord().slice(1),k=Math.min(7,3+(p/260|0)),l=[...ch,...ch.map(v=>v+12)];for(let i=0;i<k;i++){const n=l[Math.min(l.length-1,i+1)]+12,s=t+i*.085;for(const[m,a,d]of[[1,1,1.6],[2.001,.2,.7]])if(hz(n)*m<4500)this.note(hz(n)*m,s,.15*a*(.7+.3*i/k),.008,d,this.bike);this.note(hz(n),s,.1,.008,1.6,this.wetB)}this.note(hz(ch[0]),t,.12,.02,1.6,this.bike,'triangle')}
  land(f){this.hit(Math.min(1,.2+f*.08),70)}
  ko(){if(!this.c)return;const t=this.c.currentTime+.01,ch=this.chord();[ch[2]+12,ch[4]+12].forEach((n,i)=>{this.note(hz(n),t+i*.13,.17,.008,.9,this.bike,'triangle');this.note(hz(n),t+i*.13,.1,.008,1.2,this.wetB)})}
  horn(v=1){if(!this.c||v<=0)return;const t=this.c.currentTime+.01;for(const[a,d]of[[0,.13],[.19,.34]])for(const[f,k]of[[349,.12],[277,.12],[175,.06]])this.note(f,t+a,k*v,.012,d,this.bike,'sawtooth',f*.94)}
  boost(on){this.bo=on?1:0}
  // rumble: something heavy is moving. whip, slap, knock, rustle: see traps.js
  trap(k,v=1){if(!this.c)return;const t=this.c.currentTime+.01;if(k==='rumble')this.puff(t,.95*v,.35,2.4,150,this.bike);else if(k==='whip'){const f=this.puff(t,.5*v,.07,.3,300,this.air,.7,'bandpass');f.linearRampToValueAtTime(800,t+.12);f.linearRampToValueAtTime(260,t+.4)}else if(k==='rustle')for(let i=0;i<4;i++)this.puff(t+i*.09,.28*v*(1-i*.15),.03,.12,750,this.air,.5,'bandpass');
    if(k==='slap'||k==='knock'){this.hit(.55*v,130);this.note(330,t,.16*v,.005,.2,this.bike,'triangle',196);this.note(262,t+.13,.11*v,.005,.22,this.bike,'triangle',165)}}
  hit(v,f=110){if(!this.c)return;const t=this.c.currentTime+.005;if(f>=700){this.trick(v*600);return}
    if(f>=300){const k=this.puff(t,v*1.5,.07,.22,320,this.bike,.6,'bandpass');k.linearRampToValueAtTime(640,t+.1);k.linearRampToValueAtTime(260,t+.32);return} // a swing: soft whoosh
    const b=clamp(f,52,140);this.note(b*1.7,t,v*.55,.006,.34,this.bike,'sine',b*.72);this.puff(t,v*.7,.006,.16,b*4.2,this.bike)}
  tick(o,dt){if(!this.c)return;const t=this.c.currentTime,S=(p,v,k=.08)=>p.setTargetAtTime(v,t,k),v=Math.abs(o.v||0),k=Math.min(1,v/15),g=o.ground&&!o.crash?1:0,bo=o.boosting||this.bo?1:0;
    // energy follows speed slowly, so the music swells and settles rather than jumping about
    const want=o.crash?0:clamp((v-1.5)/12,0,1)+bo*.15;this.en+=(want-this.en)*(1-Math.exp(-dt*(want>this.en?.9:.55)));const e=this.en;
    if(o.ground===false&&!o.crash)this.airT+=dt;else{if(this.airT>.45&&!o.crash)this.note(hz(this.chord()[0]+12),t+.01,.2,.012,1.6,this.mus,'triangle');this.airT=0;this.run=0}
    const fly=this.airT>.2?Math.min(1,(this.airT-.2)*2.5):0;this.sad=o.crash?1.1:Math.max(0,(this.sad||0)-dt);S(this.bend.offset,o.crash?-260:0,o.crash?.22:.35);
    S(this.padF.frequency,o.crash?230:420+e*620+fly*1100+bo*350,o.crash?.12:.25);S(this.padG.gain,.62+.2*e+.14*fly,.4);this.lift.forEach((l,i)=>S(l.g,(bo*.035+fly*.03)*(i?.6:1),bo||fly?.18:.35));
    // while you fly, notes climb the chord. The longer the jump the higher they go
    if(fly>0){if(!this.run){this.run=1;this.up=t+.03}while(this.up<t+.05&&this.run<10){const ch=this.chord().slice(1),i=this.run-1;this.pluck(ch[i%4]+12*(i/4|0),this.up,.085,this.mus,this.dly);this.run++;this.up+=.125}}
    if(this.next<t-.2)this.next=t+.05;while(this.next<t+.16){this.beat(this.next);this.n++;this.next+=this.sd}
    S(this.low.g,g*k*(.055+Math.min(1,o.rough||0)*.11));S(this.low.f,95+v*6+(o.rough||0)*60);S(this.skid.g,g*(o.skid||0)*Math.min(1,v/5)*.24,.07);S(this.wind.g,Math.min(.1,v*v*.0004)+fly*.09,.2);S(this.wind.f,190+v*12+fly*120,.2);
    // now and then something far away: a bird in the forest, a long flute note in the canyon and the snow
    this.call-=dt;if(this.call<0){const d=TRAIL.desert||TRAIL.snow;this.call=(d?9:4)+Math.random()*(d?10:7);const p=this.c.createStereoPanner();p.pan.value=Math.random()*1.4-.7;p.connect(this.air);p.connect(this.wetA);
      if(d){const f=hz(this.deg(10+(Math.random()*4|0)));this.note(f,t+.02,.03,.35,2.2,p);this.note(f*1.1225,t+.75,.022,.25,2,p)}else{const b=this.deg(15+(Math.random()*5|0)),m=2+Math.random()*3|0;for(let i=0;i<m;i++){const f=hz(b)*(i%2?1.12:1);this.note(f,t+.02+i*.17,.016,.03,.16,p,'sine',f*.9)}}}}
}
// a soft breath of air and two rising notes from the chord that is playing. The big one gets a third note and some weight under it
Snd.prototype.can=function(big,v=1){if(!this.c)return;const t=this.c.currentTime+.01,ch=this.chord(),l=big?[ch[2],ch[3],ch[4]]:[ch[2],ch[4]];const f=this.puff(t,.42*v,.035,.34,380,this.bike,.5,'bandpass');f.linearRampToValueAtTime(980,t+.16);f.linearRampToValueAtTime(420,t+.5);
  l.forEach((n,i)=>{const s=t+.03+i*.075;this.note(hz(n+12),s,.1*v,.012,.7,this.bike,'triangle');this.note(hz(n+12),s,.07*v,.012,1.1,this.wetB)});if(big)this.note(hz(ch[0]+12),t,.2*v,.03,.9,this.bike,'triangle')};
Object.assign(Snd.prototype,{crash(v){this.hit(v,60)},count(){},finish(){this.ko()}});
return Snd})();
