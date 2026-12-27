// The bike: two sprung wheels, tyre grip, brakes, weight transfer. Runs 240 times a second.
const BK={a:.638,b:.643,R:.352,m:92,k:8600,travel:.19,mu:1.2};
const TAU=Math.PI*2,turnsOf=a=>Math.round(a/TAU);
class Sim{
  constructor(){this.ev=[];this.hp=100;this.bst=.35;this.style=0;this.reset(-6)}
  reset(s,e=0){if(s<0){this.oops=undefined;this.falls=[];this.assisted=0}const y=T.ang(s),x=T.cx(s)+e/Math.cos(y);Object.assign(this,{s,x,y:T.g(x,s)-.05,vx:0,vs:0,vy:0,yaw:y,yr:0,pitch:Math.atan((T.g(T.cx(s+.6),s+.6)-T.g(T.cx(s-.6),s-.6))/1.2),pr:0,roll:0,steer:0,del:0,
    cf:.05,cr:.05,pf:0,ph:0,nf:0,nr:0,air:0,airMax:0,ground:true,pre:0,lean:0,crash:0,why:'',v:0,vl:0,slip:0,skid:0,rough:0,hit:0,crank:0,spinF:0,spinR:0,ax:0,ay:0,pedal:0,lock:false,safe:s,landed:0,flip:0,flr:0,spin:0,spr:0,tr:0,tk:0,trT:0,wob:0,boosting:false,shield:1.6,last:null,bp:0,held:0,ks:s+1,kicked:'',lip:0,ps:s,high:0,room:0,fall:0,hurtT:0,absorb:0,preT:0,wobT:0,want:0,wantS:0,aut:null,auS:null,fix:0,rate:8.4,fr:1})}
  // where a launch at this climb rate comes down, in metres along the trail
  fly(vy){let x=this.x,s=this.s,y=this.y,vx=this.vx,vs=this.vs;const h=.025;for(let t=0;t<4;t+=h){const q=1-.36*Math.hypot(vx,vs)/BK.m*h;vx*=q;vs*=q;vy-=7.7*h;x+=vx*h;s+=vs*h;y+=vy*h;if(t>.2&&y<T.g(x,s))break}return s}
  left(){let t=.08;for(;t<2.6;t+=.04)if(this.y+this.vy*t-3.85*t*t<T.g(this.x+this.vx*t,this.s+this.vs*t))break;return t} // seconds until landing
  tap(k,now,dir){const a=this[k]===null?Math.round(now/TAU)*TAU:this[k],to=a+dir*TAU,need=Math.abs(to-now)-.9,t=this.left()-.22;if(t<=0||need/t>12.5)return;this[k]=to;this.rate=clamp(need/t,7.4,12.5);this.fix=1}
  // somebody hit us: sideways shove, wobble, damage
  shove(x,s,d,by){if(this.crash||this.shield>0)return false;const lat=Math.sign(x*Math.cos(this.yaw)-s*Math.sin(this.yaw))||1;this.vx+=x;this.vs+=s;this.yr+=lat*.9;this.roll=clamp(this.roll+lat*.32,-1.05,1.05);this.wob=.6;this.wobT=0;this.hit=1;this.shield=.35;this.hp-=d;this.hurtT=3;this.last={by,t:2.6};if(this.hp<=0)this.fail('Knocked off');return true}
  wheel(x,s,sy,cy){const R=BK.R;let m=-1e9;for(let k=-3;k<=3;k++){const d=k*.085,h=T.h(x+sy*d,s+cy*d)-(R-Math.sqrt(R*R-d*d));if(h>m)m=h}return m}
  step(dt,inp){this.ai=inp.ai;
    const B=BK,sy=Math.sin(this.yaw),cy=Math.cos(this.yaw);let v=this.vx*sy+this.vs*cy,vl=this.vx*cy-this.vs*sy;
    const sp=Math.hypot(this.vx,this.vs);this.shield=Math.max(0,this.shield-dt);this.wob=Math.max(0,this.wob-dt*1.5);this.clock=(this.clock||0)+dt;this.hurtT=(this.hurtT||0)-dt;if(this.hurtT<0)this.hp=Math.min(100,this.hp+dt*11);if(this.last&&(this.last.t-=dt)<0)this.last=null;const lev=this.bp||0,held=Math.abs(inp.steer)>.05;this.fr=inp.ai?1:held?Math.max(0,this.fr-dt*12):Math.min(1,this.fr+dt*1.5);const sq=inp.brake&&!(inp.trick&&!this.ground);this.bp=sq?Math.min(inp.soft||1,lev+dt*(lev<.45?9:3.2)):Math.max(0,lev-dt*9);this.held=sq&&this.ground&&this.bp>=1?(this.held||0)+dt:0;this.wobT+=dt;this.steer+=(clamp(inp.steer+Math.sin(this.wobT*13)*this.wob*.5,-1.35,1.35)-this.steer)*Math.min(1,dt*(inp.steer?inp.ai?9:lerp(8.5,5.2,smooth((sp-8)/7)):inp.ai?11:12)); // at speed the bars come round more gently, so a tap is a nudge
    const cp=Math.cos(this.pitch),sp_=Math.sin(this.pitch),leanT=inp.brake?-.09:this.ground?0:0;this.lean+=(leanT-this.lean)*dt*6;
    const a=B.a-this.lean,b=B.b+this.lean,W=[];let up=0,F=0,Lt=0,tq=0,yt=0,gl=0;
    for(const f of[1,0]){const o=(f?a:-b)*cp,wx=this.x+sy*o,ws=this.s+cy*o,h=this.wheel(wx,ws,sy,cy),c=h-(this.y+(f?a:-b)*sp_),pc=f?this.cf:this.cr,cv=pc<=0&&c>0?clamp(-this.vy+(f?-a:b)*this.pr*cp,-5,5):clamp((c-pc)/dt,-5,5);
      let n=0,sl=0,sr=0;if(c>0){n=B.k*c+(cv>0?760:1350)*cv;if(c>B.travel)n+=(c-B.travel)*85000*(cv>0||inp.ai?1:.3)+(cv>0?cv*900:0);/* bottomed out: the stop gives little back, so a heavy landing stays down */n=clamp(n,0,14000);
        sl=clamp((this.wheel(wx+sy*.13,ws+cy*.13,sy,cy)-this.wheel(wx-sy*.13,ws-cy*.13,sy,cy))/.26,-1.25,1.25);sr=clamp((T.g(wx+cy*.35,ws-sy*.35)-T.g(wx-cy*.35,ws+sy*.35))/.7,-1.15,1.15)}
      if(f)this.cf=Math.max(-.02,c);else this.cr=Math.max(-.02,c);W.push({f,n,sl,sr,o,c})}
    const wf=W[0],wr=W[1],on=wf.n+wr.n>0,e=Math.abs(T.e(this.x,this.s)),mu=B.mu*(TRAIL.grip||1)*(e<2.1?1:.78);
    // steering: turns input into front wheel angle, and steers into slides like a rider would
    const beta=Math.atan2(vl,Math.max(2,Math.abs(v))),maxA=10.5,L=B.a+B.b;
    const look=T.ang(this.s+2+v*.42),dA=clamp(look-Math.atan2(this.vx,Math.max(.5,this.vs)),-.7,.7),let_go=Math.max(inp.ai?.5:0,1-Math.abs(this.steer)),free=inp.assist===false?0:let_go*0.88,ft=inp.ai?1:smooth(this.fr); // help fades back in after you let go, so it never undoes your steering
    const te=T.e(this.x,this.s),corr=clamp(-(Math.abs(T.kap(this.s))>.012?Math.sign(te)*Math.max(0,Math.abs(te)-1.5)*2:te)*.05,-.16,.16)*let_go*ft;
    this.td=Math.max(0,(this.td||0)-dt);const soft=inp.ai?0:smooth(this.td/.45); // just landed: the bars settle before they bite, so holding a key through a jump does not spin the bike round
    let want=this.steer*(1-.75*soft)*Math.min(.55,(L*maxA/(v*v+3)+maxA/105)*(1-this.bp*0.6))+(inp.ai?(dA*1.05+corr)*free*Math.min(.5,L/Math.max(2.2,v*.62)):free*(L*T.kap(this.s+v*.12)+(clamp(dA,-.3,.3)*(.15+.45*ft)+corr)*Math.min(.5,L/Math.max(2.2,v*.62)))); // hands off, it follows the curve of the trail and drifts back to the middle
    want+=beta*1.0;want-=this.yr*(inp.ai?.018:.05);this.del+=(clamp(want,-.62,.62)-this.del)*Math.min(1,dt*(inp.ai?22:18));
    this.pedal=0;this.boosting=!!inp.boost&&this.bst>0&&v>1;if(this.boosting)this.bst=Math.max(0,this.bst-dt/2.4);
    // brakes: each wheel gives what its tyre has left after cornering, so you can still steer. Holding on for a moment locks the back wheel.
    this.lock=this.held>.35&&v>2.5;let fb=0,cap=0;
    for(const w of W){if(w.n<=0)continue;const M=mu*w.n;w.fx=0;w.al=Math.atan2(vl+this.yr*w.o,Math.max(1.6,Math.abs(v)))-(w.f?this.del*clamp(v/1.6,-1,1):0);
      if(!w.f){if(inp.pedal&&v<13.8){const p=Math.min(330,820/Math.max(1,v))*(1-smooth((v-10.5)/3.3));w.fx+=p;this.pedal=1}}
      const side=Math.min(M*.75,Math.abs(9.5*w.al*w.n));w.b=this.bp*Math.min(M*.8,Math.sqrt(M*M-side*side))*(w.f?clamp(.4+wr.n/300,.4,1):1);cap+=w.b;fb+=w.fx-w.n*w.sl}
    // never more than it takes to stop dead, so the bike halts and stays put instead of creeping
    const bk=cap>0?clamp((B.m*v/dt+fb)/cap,-1,1):0;
    for(const w of W){if(w.n<=0)continue;const M=mu*w.n,fx=w.fx-w.b*bk,lim=Math.sqrt(Math.max(.05*M*M,M*M-fx*fx))*(!w.f&&this.lock?.6:1);
      const fy=clamp(-9.5*w.al*w.n,-lim,lim);
      F+=fx-w.n*w.sl;Lt+=fy-w.n*w.sr;yt+=fy*w.o;up+=w.n;tq+=w.n*w.o+fx*.5;gl+=fy/B.m-Math.min(w.n,650)*w.sr/B.m;
      if(!w.f)this.skid=lerp(this.skid,Math.abs(fy)>lim*.97||this.lock?1:0,.08)}
    if(!on)this.skid*=.9;if(this.boosting&&(on||this.air<.15))F+=520*(1-smooth((v-18.5)/3));
    // Help the bike roll away on a descent. Fade the extra pull before cornering speed.
    if(on&&v>=0&&sp<12&&e<2.1&&!inp.brake&&!this.bp&&!this.boosting){
      const grade=(T.base(this.s-2)-T.base(this.s+2))*.25*cy;
      const roll=smooth(grade/.035)*(1-smooth((sp-5)/7))*(1-smooth((e-1.5)/.6));
      F+=B.m*roll*(inp.pedal?.32:.92)*(1-smooth((Math.abs(T.kap(this.s+sp))-.012)/.02))
    }
    const d=.36*sp+(on?B.m*9.81*(e<2.1?.026:.055)/Math.max(1,sp):0);F-=d*v;Lt-=d*vl*.6;
    // preload and hop
    if(inp.hop){if(on){this.pre=Math.min(1,this.pre+dt*3.2);this.preT=.15}else if((this.preT-=dt)<=0)this.pre=0}else if(this.pre>0){if(on){this.vy+=1.1+2.3*this.pre;this.pr+=.35}this.pre=this.preT=0}
    // Space held up a ramp: spring off the lip
    const fs=this.s+cy*a;for(const l of TRAIL.lips)if(this.ps<l-.25&&fs>=l-.25&&e<2.6)this.lip=l;if(this.lip&&fs>this.lip+2.4)this.lip=0;if(this.lip&&(on||this.air<.12)&&sp>4){const up=Math.max(this.vy,sp*0.18),lipUp=TRAIL.gaps.some(j=>j[0]+j[1]===this.lip)?1.4:.5,hopUp=this.pre>.1||inp.hop?1.1+1.5*Math.max(.4,this.pre):0,add=lipUp+hopUp;let k=1;
      if(!inp.ai){const j=[...TRAIL.jumps,...TRAIL.gaps].find(j=>j[0]+j[1]===this.lip),far=this.lip+j[3]+j[4]*.8,roll=Math.min(up,sp*(T.g(this.x+sy*.6,this.s+cy*.6)-T.g(this.x-sy*.6,this.s-cy*.6))/1.2);if(this.fly(up+add)>far){let lo=0;for(let i=0,hi=1;i<6;i++){const m=(lo+hi)/2;if(this.fly(lerp(roll,up+add,m))>far)hi=m;else lo=m}k=lo}
        this.vy=lerp(roll,up+add,k)}else // the spring off the lip, or a hop just before it, never throws you past the down slope: at worst you roll off it
      this.vy=up+lipUp+hopUp;this.pre=this.preT=0;this.lip=0}this.ps=fs;
    // low lips and the end of a rut throw you off your line
    if(wf.n>0&&v>5)for(const k of T.kicks){if(this.ks<k.s&&fs>=k.s&&fs<k.s+1){const fe=T.e(this.x+sy*a,fs);if(fe>k.lo&&fe<k.hi){this.vx+=cy*1.9*k.to;this.vs-=sy*1.9*k.to;this.yr+=1.5*k.to;this.vy+=.9;this.wob=1;this.hit=1;this.kicked=k.n}}}this.ks=fs;
    this.ax=F/B.m;this.ay=Lt/B.m;
    this.vx+=(sy*F+cy*Lt)/B.m*dt;this.vs+=(cy*F-sy*Lt)/B.m*dt;this.vy+=(up/B.m-(on?9.81:7.7))*dt;
    this.yr+=(yt/13*(1-.5*soft)-this.yr*(on?3.0+6*soft:.8))*dt;
    if(on&&this.bp>0){const g=.3+.3*Math.abs(this.steer);if(Math.abs(beta)>g&&v>0)this.yr+=(beta-Math.sign(beta)*g)*90*dt;if(sp<4)this.yr*=1-Math.min(.5,dt*9*(1-sp/4))} // a skid swings out, but only so far
    if(cap>0&&sp<.7){const q=Math.max(0,1-6*this.bp*dt/Math.max(1e-6,Math.hypot(this.vx,this.vs)));this.vx*=q;this.vs*=q;this.yr*=q} // parked
    this.yaw+=this.yr*dt;
    if(!on){this.room=this.y-T.g(this.x,this.s)+Math.max(0,this.vy)*.25;if(this.room>.75)this.high=1;const trick=inp.trick&&this.air>.1&&this.high,t=.3,gx=this.x+this.vx*t,gs=this.s+this.vs*t,sl=Math.atan((T.g(gx+sy*.6,gs+cy*.6)-T.g(gx-sy*.6,gs-cy*.6))/1.2),path=Math.atan2(this.vy,Math.max(4,sp)),aim=lerp(path*.75,sl,.6)+(trick||this.fix?0:(inp.brake?.34:0)-(inp.pedal&&inp.nose?.2:0));
      // tricks: flips and spins are turned on top of the normal riding angle, then finish themselves when you let go
      if(this.want){this.tap('aut',this.flip,this.want);this.want=0}if(this.wantS){this.tap('auS',this.spin,this.wantS);this.wantS=0}
      const hand=trick&&!this.fix,fw=hand?(inp.brake?1:0)-(inp.nose?1:0):0,sw=hand&&!fw?Math.sign(Math.abs(inp.steer)>.4?inp.steer:0):0,settle=(q,r)=>{const f=q/TAU,k=Math.floor(f),u=f-k,g=r>1?(u>.36?k+1:k):r<-1?(u<.64?k:k+1):Math.round(f);return clamp((g*TAU-q)*11,-10.5,10.5)};
      this.flr+=((fw?fw*8.4:this.aut!==null?clamp((this.aut-this.flip)*11,-this.rate,this.rate):settle(this.flip,this.flr))-this.flr)*Math.min(1,dt*13);this.spr+=((sw?sw*8.4:this.auS!==null?clamp((this.auS-this.spin)*11,-this.rate,this.rate):settle(this.spin,this.spr))-this.spr)*Math.min(1,dt*13);this.flip+=this.flr*dt;this.spin+=this.spr*dt;
      const pose=hand&&!fw&&!sw;this.tr=clamp(this.tr+(pose?dt*4.5:-dt*6),0,1);if(this.tr>.7)this.trT+=dt;
      tq+=clamp((aim-this.pitch)*260,-140,140)-this.pr*38;const dy=Math.atan2(this.vx,Math.max(1,this.vs))-this.yaw;if(inp.ai)this.yr+=(dy*2.2+this.steer*(trick||this.auS!==null?0:1.0))*dt;else{this.yr+=((clamp(dy,-.8,.8)+this.steer*(trick||this.auS!==null?0:.12))*30-this.yr*9.3)*dt;
        if(!trick&&this.auS===null&&this.air>.12){const k=clamp(inp.steer,-1,1)*2*dt;this.vx+=cy*k;this.vs-=sy*k}}} // and body weight shifts it a little sideways, so a crooked take-off can still be saved // in the air the bike lines up with where it is going, a touch towards the way you steer
    else{this.high=this.want=this.wantS=this.fix=0;this.aut=this.auS=null;tq-=this.pr*130;const q=Math.exp(-dt*12);this.tr=Math.max(0,this.tr-dt*8);if(this.ground){this.flip*=q;this.spin*=q}this.flr=this.spr=0}
    this.pr=clamp(this.pr+tq/15.5*dt,-7,7);this.pitch+=this.pr*dt;
    this.x+=this.vx*dt;this.s+=this.vs*dt;this.y+=this.vy*dt;
    // leaning
    const rt=on?Math.atan2(gl,9.81)*1.02+this.steer*.06+(inp.ai?0:clamp(inp.steer,-1,1)-this.steer)*.14:this.steer*.28;this.roll+=(clamp(rt,-1.05,1.05)-this.roll)*Math.min(1,dt*(on?inp.ai?8:7:3.5)); // the lean starts just before the turn
    // air time and landing
    const gsl=clamp((T.g(this.x+sy*.6,this.s+cy*.6)-T.g(this.x-sy*.6,this.s-cy*.6))/1.2,-1.25,1.25);if(on&&this.absorb>0){const into=inp.ai?1e9:v*gsl-this.vy,q=Math.min(this.absorb,45*dt,Math.max(0,into));this.vy+=q;this.absorb=into>0?this.absorb-q:0} // legs soak up the hit, they never throw the bike back up
    const was=this.ground;this.ground=on;if(!on){this.air+=dt;this.fall=this.vy}else{if(!was&&this.air>.16){this.airMax=this.air;this.td=Math.max(this.td||0,Math.min(.45,this.air*1.5));const rel=this.fall-v*gsl;this.landed=Math.max(.01,-rel);this.touch(-rel)}else if(!was){this.flip-=turnsOf(this.flip)*TAU;this.spin-=turnsOf(this.spin)*TAU}this.air=0}
    this.hit=Math.max(this.hit*Math.exp(-dt*7),clamp((Math.max(wf.c,wr.c)-.13)*8,0,1.4));
    this.rough=lerp(this.rough,on?clamp((Math.abs(wf.n-450)+Math.abs(wr.n-450))/2600,0,1)*Math.min(1,sp/4):0,.03);
    this.v=v;this.vl=vl;this.slip=beta;this.spinF-=v*dt/B.R;if(!this.lock)this.spinR-=v*dt/B.R;
    if(this.pedal)this.crank-=Math.min(11,v/B.R/2.1+2.5)*dt;else{const k=Math.round(this.crank/6.283)*6.283;this.crank+=(k-this.crank)*Math.min(1,dt*7)}
    if(on&&e<1.4&&Math.abs(this.pitch)<.6&&this.s>this.safe+6&&!TRAIL.jumps.some(j=>this.s>j[0]-14&&this.s<j[0]+34)&&!TRAIL.gaps.some(j=>this.s>j[0]-42&&this.s<j[0]+36)&&Math.abs(this.s-TRAIL.drop[0])>12&&!T.hot.some(h=>this.s>h.a-14&&this.s<h.b+8))this.safe=this.s-4;
    // reasons to fall off
    if(on&&!was&&this.air>.3&&Math.abs(this.pitch-Math.atan(gsl))>1.2&&sp>3)this.fail('Landed nose first');
    if(Math.max(wf.c,wr.c)>.42&&sp>3)this.fail(TRAIL.gaps.some(j=>this.s>j[0]&&this.s<j[0]+j[1]+j[3]+4)?'Missed the gap':'Too heavy a landing');
    if(on&&Math.abs(vl)>(inp.ai?11:8.2))this.fail('Lost the tyres');
    if(Math.abs(this.pitch)>1.35)this.fail('Over the bars');
    if(e>26)this.fail('Off the trail');if(T.base(this.s)-this.y>5.5)this.fail(e<3?'Missed the gap':'Over the edge');
    T.near(this.s,o=>{if(this.crash)return;for(const q of[.45,-.3]){const px=this.x+sy*q,ps=this.s+cy*q,dx=px-o.x,dz=ps-o.s,r=o.r+.24,dd=dx*dx+dz*dz;if(dd>r*r||this.y>o.y+o.h)continue;const l=Math.sqrt(dd)||.01,nx=dx/l,nz=dz/l,into=-((this.vx-(o.vx||0))*nx+(this.vs-(o.vs||0))*nz);
      this.x+=nx*(r-l);this.s+=nz*(r-l);if(into>0){if(into>4.2){const again=this.oops===o;if(again&&this.ai)this.safe=Math.max(this.safe,o.s+6);this.oops=o;this.fail(o.why,again?o.s+6:0)} // caught by the same thing twice: start past it
        this.vx+=nx*into*1.15;this.vs+=nz*into*1.15;this.hit=1;this.yr+=(nx*cy-nz*sy)*1.2}}});
    // riders lean on each other rather than pass through
    if(this.others)for(const o of this.others){if(o.crash||o.x===undefined||Math.abs(o.y-this.y)>1)continue;const dx=this.x-o.x,ds=this.s-o.s,lon=dx*sy+ds*cy,lat=dx*cy-ds*sy,w=.62*(1-smooth((Math.abs(lon)-1)/.7));if(Math.abs(lat)>=w)continue;const p=(lat<0?-1:1)*(w-Math.abs(lat))*34*dt;this.vx+=cy*p;this.vs-=sy*p}
    if(!isFinite(this.x+this.y+this.s+this.yaw+this.pitch))this.reset(this.safe||0)}
  // back on the ground: soften it, judge the trick, pay out
  touch(rel){const f=this.flip-turnsOf(this.flip)*TAU,q=this.spin-turnsOf(this.spin)*TAU,nf=turnsOf(this.flip),ns=turnsOf(this.spin);
    if(rel>(this.ai?17:13)){this.fail(!this.ai&&TRAIL.gaps.some(j=>this.s>j[0]+j[1]-1&&this.s<j[0]+j[1]+j[3]+1.5)?'Missed the gap':'Too heavy a landing');return}if(rel>1.8)this.absorb=Math.min(6,(rel-1.8)*0.6);
    if(!this.ai&&rel>6){const k=1-Math.min(.2,(rel-6)*.03);this.vx*=k;this.vs*=k} // a flat, heavy landing costs speed; a clean one down the slope keeps it
    this.flip=f;this.spin=q;if(Math.abs(f)>1.05){this.fail('Did not get the flip round');return}if(Math.abs(q)>1.05){this.fail('Landed sideways');return}
    let p=0;const n=[],x=k=>k>1?['','','Double ','Triple '][Math.min(3,k)]:'';if(nf){p+=500*Math.abs(nf)**1.4;n.push(x(Math.abs(nf))+(nf>0?'Backflip':'Frontflip'))}if(ns){p+=400*Math.abs(ns)**1.4;n.push(Math.abs(ns)*360+' spin')}if(this.trT>.18){p+=Math.min(600,this.trT*450);n.push('Superman')}
    if(!n.length&&this.air>.85){p+=this.air*120;n.push('Big air')}if(n.length){if(n.length>1)p*=1.5;const clean=Math.abs(f)<.3&&Math.abs(q)<.3&&rel<8;if(clean&&(nf||ns)){p*=1.25;n.push('clean landing')}if(this.tr>.6)this.wob=.8;p=Math.round(p/10)*10;this.style+=p;this.bst=Math.min(1,this.bst+p/1100);this.ev.push({k:'trick',n:n.join(' + '),p})}this.trT=0}
  // clear: the first safe spot past something that has now caught you twice
  fail(w,clear=0){
    if(this.crash)return;
    this.crash=.0001;
    this.why=w;
    this.safe=T.past(this.s,this.safe);
    if(!this.ai)this.recoveryPoint(clear);
  }
  // A long slide off the trail should not cost half a minute: start about 35 m
  // back at most, or before the trap or ramp that is there.
  notFarBack(ramps){
    let p=this.s-35;
    for(let i=0;i<8;i++){
      const was=p;
      for(const j of TRAIL.jumps)if(p>j[0]-14&&p<j[0]+34)p=j[0]-14;
      for(const j of TRAIL.gaps)if(p>j[0]-42&&p<j[0]+36)p=j[0]-42;
      for(const h of T.hot)if(p>h.a-14&&p<h.b+8)p=h.a-14;
      if(p===was)break;
    }
    if(p>this.safe)this.safe=p;
    // If backing up crossed a whole obstacle, look for clear ground the
    // rider already reached. Leave space for the next run-up and the crash.
    if(this.s-this.safe>70){
      for(let q=Math.ceil(this.s-35);q<=this.s-6;q++){
        if(Math.abs(q-TRAIL.drop[0])<9||T.hot.some(h=>q>h.a-14&&q<h.b+8)||T.extra.some(h=>Math.abs(q-h.a)<14))continue;
        if(ramps.some(r=>q>r.start-r.approach&&q<r.end+2))continue;
        this.safe=q;break
      }
    }
  }
  // Where to start again after a fall or a stall. The first one at a place gets
  // the normal checkpoint, the next moves you on. Every place is remembered for
  // the whole run, so a fall somewhere else does not wipe it.
  recoveryPoint(clear=0){
    const s=this.s,ramps=[...TRAIL.jumps,...TRAIL.gaps].map(j=>{
      const [start,run,,flat,land]=j,lip=start+run,far=lip+flat;
      return {start,lip,far,end:far+land,approach:TRAIL.gaps.includes(j)?42:14}
    }).sort((a,b)=>a.start-b.start);
    let p=Math.max(s+8,clear),ramp=null;
    for(const r of ramps)if(p>r.start-12&&s<r.end){ramp=r;break}
    const early=!!ramp&&s<ramp.lip-1,key=ramp?(early?'up':'over')+ramp.start:'';
    let f=this.falls.find(f=>f.key===key&&(ramp||Math.abs(f.s-s)<14));
    if(!f)this.falls.push(f={key,s,n:0});
    f.n++;
    if(f.n<2&&!clear)return this.notFarBack(ramps);
    if(early&&f.n<3&&!clear){
      // a second try from the straight before the ramp, if that is somewhere new
      const to=Math.min(s-4,ramp.start-12);
      if(to>this.safe+1){this.safe=to;return}
    }
    let skipped=false;
    for(const r of ramps)if(p>r.start-12&&p<r.end){if(s<r.far)skipped=true;p=r.end+2}
    if(p<=this.safe||p>=T.len-8)return;
    this.safe=T.past(p,p);
    if(skipped&&!this.assisted)this.assisted=1; // moved past a jump: this run cannot be a best time
  }
}
