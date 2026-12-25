// Your own best run rides beside you as a pale shape, and the clock says how far ahead or behind it you are. Kept on this device only.
const GK=['x','s','y','yaw','pitch','roll','cf','cr','del','steer','v','vy','bp','flip','spin','tr'],GQ=[.02,.02,.01,.001,.001,.001,.001,.001,.001,.001,.01,.01,.01,.002,.002,.01],GW=GK.length+1,GHZ=20;
// past the line: roll on gently, then stop before the trees. Anywhere else (won a knockout half way down): just stop
const rollOut=m=>m.s>=TRAIL.len&&m.s<TRAIL.len+25?{steer:0,brake:m.v>2.5,soft:.3+.5*clamp((m.s-TRAIL.len-8)/14,0,1)}:{steer:0,brake:true,soft:.8};
class Run{ // writes down where you are, 20 times a second
  constructor(){this.clear()}
  clear(){this.a=[];this.n=0}
  push(t,v,crash){while(this.n<=t*GHZ&&this.n<GHZ*300){for(let k=0;k<GK.length;k++)this.a.push(clamp(Math.round(((v[GK[k]]||0)-(k===1?650:0))/GQ[k]),-32768,32767));this.a.push((v.ground?1:0)|(v.pedal?2:0)|(crash?4:0));this.n++}}
}
class Best extends Racer{
  constructor(scene,map){super(scene,-1,'Your best');this.key='scree-run-'+map;this.t=0;this.on=false;this.c=0;this.i=0;try{const o=JSON.parse(localStorage.getItem(this.key)||'null');if(o&&o.w===GW&&o.t>0){const b=atob(o.d),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);this.d=new Int16Array(u.buffer);this.t=o.t}}catch(e){}}
  keep(run,t){if(this.t&&t>=this.t)return false;this.d=Int16Array.from(run.a);this.t=t;const u=new Uint8Array(this.d.buffer);let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));try{localStorage.setItem(this.key,JSON.stringify({w:GW,t,d:btoa(s)}))}catch(e){}return true}
  // see-through without sorting trouble: every part is mixed in by the same amount
  async load(){if(this.busy||this.rig)return;this.busy=true;await super.load();for(const r of[this.rig,this.man])r.traverse(m=>{if(!m.isMesh)return;m.castShadow=m.receiveShadow=false;for(const k of[].concat(m.material)){Object.assign(k,{transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.ConstantAlphaFactor,blendDst:THREE.OneMinusConstantAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,blendAlpha:.6});if(k.emissive){k.emissive.set(MAPID==='snow'?'#ff6a1f':'#8fc8ff');k.emissiveIntensity=MAPID==='snow'?.55:.5;if(k.map)k.emissiveMap=null}}});this.tagUp()}
  detail(){}
  start(){this.c=this.i=0;this.on=!!(this.d&&this.rig);if(this.rd)this.rd.f=null;this.view={crank:0,spinF:0,spinR:0}}
  at(i,k){return this.d[i*GW+k]*GQ[k]+(k===1?650:0)}
  // how many seconds behind your best you are at this spot. Below zero is ahead
  gap(s,t){if(!this.d)return NaN;const n=this.d.length/GW;while(this.i<n-1&&this.at(this.i,1)<s)this.i++;while(this.i>1&&this.at(this.i-1,1)>s&&this.at(this.i-1,1)-s<30)this.i--;if(this.i<1||this.i>=n-1)return NaN;const a=this.at(this.i-1,1),b=this.at(this.i,1);return t-(this.i-1+(b>a?clamp((s-a)/(b-a),0,1):0))/GHZ}
  frame(on,t,dt,cam,you){if(!this.on||!on){if(this.rig&&this.rig.visible)this.show(false);return}const n=this.d.length/GW,f=t*GHZ,i=Math.min(n-2,f|0);if(f>=n-1){this.on=false;this.show(false);return}const o=this.view,k=f-i,far=Math.abs(this.at(i+1,1)-this.at(i,1))>3;
    for(let q=0;q<GK.length;q++){const A=this.at(i,q),B=this.at(i+1,q);o[GK[q]]=far||q>2&&Math.abs(B-A)>3?A:A+(B-A)*k}const g=this.d[i*GW+GK.length];o.ground=g&1;o.pedal=g&2;o.vx=o.v*Math.sin(o.yaw);o.vs=o.v*Math.cos(o.yaw);o.hit=o.pre=0;
    o.spinF-=o.v*dt/BK.R;o.spinR=o.spinF;if(o.pedal)o.crank-=Math.min(11,o.v/BK.R/2.1+2.5)*dt;else o.crank+=(Math.round(o.crank/6.283)*6.283-o.crank)*Math.min(1,dt*7);
    const d=Math.hypot(o.x-you.x,o.s-you.s),c=Math.hypot(o.x-cam.position.x,-o.s-cam.position.z),a=.62*smooth((d-.7)/2)*smooth((c-1.6)/2),v=a>.02&&d<120&&!(g&4);this.show(v);if(!v)return;if(Math.abs(a-(this.al||0))>.01){this.al=a;for(const r of[this.rig,this.man])r.traverse(m=>{if(m.isMesh)for(const k of[].concat(m.material))k.blendAlpha=a})}this.draw(o,false,Math.max(dt,.001));this.batM.visible=false}
}
// One short line of help at the moment it is useful. Each is shown twice at most, and never again once you have done it.
class Hints{
  constructor(el,seen,save,touch){Object.assign(this,{el,seen:seen&&typeof seen==='object'?seen:{},save,k:'',t:0,rest:0});this.L=touch?{go:'Lean with the arrows. You pedal by yourself.',brake:'Brake before the bend',hop:'Hold Jump, let go at the edge',flip:'In the air: Brake for a backflip, Boost for a frontflip',fight:'Hit L and Hit R to fight',boost:'Boost is ready',up:'Jump to get up'}:{go:'W to pedal, A and D to steer',brake:'S to brake before the bend',hop:'Hold Space, let go at the edge',flip:'In the air: S for a backflip, W for a frontflip',fight:'Q hits left, E hits right',boost:'Shift to boost',back:'R puts you back on the trail',up:'Space to get up'};el.hidden=true}
  ask(k){if(!this.L[k]||this.k||this.rest>0||(this.seen[k]||0)>=2)return;this.k=k;this.t=0;this.seen[k]=(this.seen[k]||0)+1;this.save(this.seen);this.el.textContent=this.L[k];this.el.hidden=false}
  did(k){if(this.k===k)this.t=Math.max(this.t,2.2);if((this.seen[k]||0)<9){this.seen[k]=9;this.save(this.seen)}}
  off(){if(this.k){this.k='';this.rest=1.5;this.el.hidden=true}}
  tick(dt){this.rest-=dt;if(this.k&&(this.t+=dt)>3.4)this.off()}
}
