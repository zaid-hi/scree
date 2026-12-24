// Replays. The last few seconds of everyone's ride are always kept. When somebody falls or gets hit, that bit is saved
// if it beats the best one so far. Nothing plays until you ask for it on the results screen.
class Reel{
  constructor(){this.N=560;this.W=VK.length+7;this.R=8;this.buf=new Float32Array(this.N*this.W*this.R);this.at=new Float64Array(this.N);this.tr=Array(this.N);this.clear()}
  clear(){this.n=0;this.t=0;this.acc=1;this.best={};this.wait={};this.was=new Map();this.sp=new Map();this.who=[]}
  // racers: everyone on the hill. dt is game time
  push(dt,racers,traps){this.t+=dt;this.acc+=dt;if(this.acc<1/62)return;this.acc=0;const{N,W,R,buf}=this,i=this.n++%N;this.at[i]=this.t;this.who=racers.slice(0,R);this.tr[i]=traps.save();
    for(let r=0;r<R;r++){const c=racers[r],o=(i*R+r)*W;if(!c||!c.rig||c.view.s===undefined||c.gone){buf[o+W-1]=0;continue}const v=c.view,cr=c.sim.crash?1:0;for(let k=0;k<VK.length;k++)buf[o+k]=v[VK[k]]||0;
      let q=o+VK.length;buf[q++]=v.ground?1:0;buf[q++]=v.pedal?1:0;buf[q++]=cr;buf[q++]=c.atk?c.atk.side*(1+['punch','kick','bat'].indexOf(c.atk.kind)):0;buf[q++]=c.atk?c.atk.t:0;buf[q++]=c.bat>0?1:0;buf[q]=1;
      if(cr&&!this.was.get(c)){const v0=Math.max(this.speed(c),this.sp.get(c)||0),h=Math.max(0,v.y-T.g(v.x,v.s)),tr=Math.abs(v.flip)>.6||Math.abs(v.spin)>.6;this.mark('crash',c,null,v0+h*14+(tr?22:0)+(r===0?12:0),{why:c.sim.why||'',v:v0})}this.was.set(c,cr);this.sp.set(c,cr?0:this.speed(c))}
    for(const k in this.wait){const w=this.wait[k];if(this.t>w.t+1.9)this.keep(k,w)}}
  speed(c){return Math.hypot(c.view.vx||0,c.view.vs||0)*3.6}
  mark(k,who,by,score,info){const top=Math.max((this.best[k]||{score:0}).score,(this.wait[k]||{score:0}).score);if(score>top)this.wait[k]={t:this.t,who,by,score,info}}
  end(){for(const k in this.wait)this.keep(k,this.wait[k])}
  keep(k,w){delete this.wait[k];const{N,W,R}=this,l=[];for(let j=Math.max(0,this.n-N);j<this.n;j++){const t=this.at[j%N];if(t>=w.t-2.6&&t<=w.t+1.9)l.push(j%N)}if(l.length<40)return;
    const f=new Float32Array(l.length*W*R);l.forEach((i,a)=>f.set(this.buf.subarray(i*W*R,(i+1)*W*R),a*W*R));this.best[k]={...w,f,at:l.map(i=>this.at[i]),tr:l.map(i=>this.tr[i]),riders:this.who.slice(),n:l.length}}
  // read one rider out of a clip, sitting between two saved moments
  read(c,r,t,o){let i=0;while(i<c.n-2&&c.at[i+1]<=t)i++;const W=this.W,a=(i*this.R+r)*W,b=((i+1)*this.R+r)*W,f=c.f,k=clamp((t-c.at[i])/Math.max(1e-4,c.at[i+1]-c.at[i]),0,1);if(!f[a+W-1])return null;const ok=f[b+W-1]&&Math.abs(f[b+1]-f[a+1])<3;
    for(let q=0;q<VK.length;q++){const A=f[a+q],B=f[b+q];o[VK[q]]=!ok||Math.abs(B-A)>3?A:A+(B-A)*k}const q=a+VK.length;o.ground=!!f[q];o.pedal=f[q+1];o.crash=f[q+2]>0;const s=f[q+3];o.kick=s?{side:Math.sign(s),kind:['punch','kick','bat'][Math.abs(s)-1],t:f[q+4]}:null;o.bat=f[q+5];o.i=i;return o}
}
// what the results screen shows while a clip plays
class Player{
  constructor(reel,x){this.reel=reel;this.x=x;this.c=null;this.o=Array.from({length:8},()=>({}));this.p=new V3();this.cp=new V3()}
  open(kind){const c=this.reel.best[kind];if(!c)return false;if(!this.c)this.keep=this.x.traps.save(true);this.kind=kind;this.c=c;this.t=c.at[0];this.stop=0;this.side();this.rewind();return true}
  rewind(){this.t=this.c.at[0];this.hold=0;this.cut=true;this.hit=false;for(const r of this.c.riders)if(r&&r.rd)r.rd.f=null}
  close(){if(!this.c)return;this.finish();for(const r of this.c.riders)if(r&&r.rd){r.rd.f=null;r.atk=null}this.x.traps.load(this.keep);this.c=null}
  // look at it from wherever the fewest trees and rocks are in the way
  side(){const c=this.c,o={},R=c.riders.indexOf(c.who);let best=1e9;this.reel.read(c,Math.max(0,R),c.t,o);const yaw=o.yaw||0;for(const a of[2.3,-2.3,1.5,-1.5,.7,-.7,2.8,-2.8]){let n=Math.abs(Math.abs(a)-2)*.6;for(const d of[-1.2,-.5,0,.7]){this.reel.read(c,Math.max(0,R),c.t+d,o);const ang=yaw+a+d*.12;for(let q=1;q<5;q++){const x=o.x+Math.sin(ang)*q,s=o.s+Math.cos(ang)*q;T.near(s,w=>{if(Math.hypot(w.x-x,w.s-s)<w.r+.25&&w.h>.6)n++});if(T.g(x,s)>o.y+1.5)n+=.7}c.riders.forEach((w,j)=>{if(!w||j===R||!this.reel.read(c,j,c.t+d,this.o[j]))return;const O=this.o[j],dx=O.x-o.x,ds=O.s-o.s,al=dx*Math.sin(ang)+ds*Math.cos(ang),ac=Math.abs(dx*Math.cos(ang)-ds*Math.sin(ang));if(al>.4&&al<5&&ac<.9)n+=1.6})}if(n<best){best=n;this.a=yaw+a}}}
  draw(real){const c=this.c,x=this.x,d=this.t-c.t,k=1-.8*smooth((d+.4)/.2)*(1-smooth((d-.7)/.4)),end=c.at[c.n-1];let dt=Math.min(real,.05)*k;if(this.t+dt>=end){dt=0;this.hold+=real;if(this.hold>.7){if(this.rec)this.finish();this.rewind()}}this.t+=dt;
    if(!this.hit&&d>=0){this.hit=true;x.snd.hit(.8,c.who&&this.kind==='hit'?200:90)}
    let sub=null,i=0;for(let r=0;r<8;r++){const m=c.riders[r];if(!m||m.dead||!m.rd)continue;const o=this.reel.read(c,r,this.t,this.o[r]);if(o)i=o.i;if(!o){m.show(false);continue}m.show(true);m.atk=o.kick?{...mkAtk(o.kick.side,o.kick.kind),t:o.kick.t}:null;const bat=m.bat;m.bat=o.bat;m.draw(o,o.crash,Math.max(dt,1e-4));m.bat=bat;if(m===c.who)sub=o}
    x.traps.load(c.tr[i]);if(!sub)sub=this.o[0];
    const w=c.who,P=sub.crash&&w.man?w.man.userData.wp('Pelvis'):this.p2||(this.p2=new V3());if(!sub.crash)P.set(sub.x,sub.y+.9,-sub.s);if(this.cut)this.p.copy(P);else this.p.lerp(P,1-Math.exp(-Math.min(real,.05)*14));
    const a=this.a+d*.12,r=this.kind==='hit'?4.1:3.7,q=this.cp.set(this.p.x+Math.sin(a)*r,this.p.y+.35,this.p.z-Math.cos(a)*r);q.y=Math.max(q.y,T.g(q.x,-q.z)+.5);const cam=x.cam;cam.clearViewOffset();cam.position.copy(q);cam.up.set(0,1,0);cam.lookAt(this.p);cam.fov=innerWidth<innerHeight?62:46;cam.updateProjectionMatrix();if(this.cut){x.fx.cut();this.cut=false}return sub}
  // save the clip as a video file: play it once from the top while recording the picture and sound
  async save(canvas,name,done){if(this.rec||!window.MediaRecorder||!canvas.captureStream)return false;const type=['video/mp4;codecs=avc1.4D0028,mp4a.40.2','video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));if(!type)return false;
    const st=canvas.captureStream(60),S=this.x.snd;let out=null;if(S.c){out=S.c.createMediaStreamDestination();S.master.connect(out);for(const t of out.stream.getAudioTracks())st.addTrack(t)}
    const rec=new MediaRecorder(st,{mimeType:type,videoBitsPerSecond:12e6}),parts=[];rec.ondataavailable=e=>e.data.size&&parts.push(e.data);
    rec.onstop=()=>{for(const t of st.getTracks())t.stop();if(out)try{S.master.disconnect(out)}catch(e){}const b=new Blob(parts,{type:type.split(';')[0]}),u=URL.createObjectURL(b),l=document.createElement('a');l.href=u;l.download=name+(type.includes('mp4')?'.mp4':'.webm');document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),20000);this.last={size:b.size,type};done(b)};
    this.rewind();this.rec=rec;rec.start();return true}
  finish(){const r=this.rec;this.rec=null;if(r&&r.state!=='inactive')r.stop()}
}
