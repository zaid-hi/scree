// The bike: two sprung wheels, tyre grip, brakes, weight transfer. Runs 240 times a second.
const BK={a:.638,b:.643,R:.352,m:92,k:8600,travel:.19,mu:1.2};
class Sim{
  constructor(){this.reset(-6)}
  reset(s,e=0){const y=T.ang(s),x=T.cx(s)+e/Math.cos(y);Object.assign(this,{s,x,y:T.g(x,s)-.05,vx:0,vs:0,vy:0,yaw:y,yr:0,pitch:Math.atan((T.g(T.cx(s+.6),s+.6)-T.g(T.cx(s-.6),s-.6))/1.2),pr:0,roll:0,steer:0,del:0,
    cf:.05,cr:.05,pf:0,ph:0,nf:0,nr:0,air:0,airMax:0,ground:true,pre:0,lean:0,crash:0,why:'',v:0,vl:0,slip:0,skid:0,rough:0,hit:0,crank:0,spinF:0,spinR:0,ax:0,ay:0,pedal:0,lock:false,safe:s,landed:0})}
  wheel(x,s,sy,cy){const R=BK.R;let m=-1e9;for(let k=-3;k<=3;k++){const d=k*.085,h=T.h(x+sy*d,s+cy*d)-(R-Math.sqrt(R*R-d*d));if(h>m)m=h}return m}
  step(dt,inp){
    const B=BK,sy=Math.sin(this.yaw),cy=Math.cos(this.yaw);let v=this.vx*sy+this.vs*cy,vl=this.vx*cy-this.vs*sy;
    const sp=Math.hypot(this.vx,this.vs);this.bp=inp.brake?Math.min(1,(this.bp||0)+dt*2.6):0;this.steer+=(inp.steer-this.steer)*Math.min(1,dt*(inp.steer?7:9));
    const cp=Math.cos(this.pitch),sp_=Math.sin(this.pitch),leanT=inp.brake?-.09:this.ground?0:0;this.lean+=(leanT-this.lean)*dt*6;
    const a=B.a-this.lean,b=B.b+this.lean,W=[];let up=0,F=0,Lt=0,tq=0,yt=0,gl=0;
    for(const f of[1,0]){const o=(f?a:-b)*cp,wx=this.x+sy*o,ws=this.s+cy*o,h=this.wheel(wx,ws,sy,cy),c=h-(this.y+(f?a:-b)*sp_),pc=f?this.cf:this.cr,cv=clamp((c-pc)/dt,-5,5);
      let n=0,sl=0,sr=0;if(c>0){n=B.k*c+(cv>0?760:1350)*cv;if(c>B.travel)n+=(c-B.travel)*85000+(cv>0?cv*900:0);n=clamp(n,0,14000);
        sl=clamp((this.wheel(wx+sy*.13,ws+cy*.13,sy,cy)-this.wheel(wx-sy*.13,ws-cy*.13,sy,cy))/.26,-1.25,1.25);sr=clamp((T.g(wx+cy*.35,ws-sy*.35)-T.g(wx-cy*.35,ws+sy*.35))/.7,-1.15,1.15)}
      if(f)this.cf=Math.max(-.02,c);else this.cr=Math.max(-.02,c);W.push({f,n,sl,sr,o,c})}
    const wf=W[0],wr=W[1],on=wf.n+wr.n>0,e=Math.abs(T.e(this.x,this.s)),mu=B.mu*(e<2.1?1:.78);
    // steering: turns input into front wheel angle, and steers into slides like a rider would
    const beta=Math.atan2(vl,Math.max(2,Math.abs(v))),maxA=10.5,L=B.a+B.b;
    const look=T.ang(this.s+2+v*.42),dA=clamp(look-Math.atan2(this.vx,Math.max(.5,this.vs)),-.7,.7),free=inp.assist===false?0:(1-Math.abs(this.steer))*.7+.18;
    const corr=clamp((-T.e(this.x,this.s))*.05,-.12,.12)*(1-Math.abs(this.steer));
    let want=this.steer*Math.min(.55,L*maxA/(v*v+3))+(dA*1.05+corr)*free*Math.min(.5,L/Math.max(2.2,v*.62));
    want+=beta*1.0;want-=this.yr*.018;this.del+=(clamp(want,-.62,.62)-this.del)*Math.min(1,dt*16);
    this.lock=false;this.pedal=0;
    for(const w of W){if(w.n<=0)continue;const M=mu*w.n;let fx=0;
      if(!w.f){if(inp.pedal&&v<13.8){const p=Math.min(330,820/Math.max(1,v))*(1-smooth((v-10.5)/3.3));fx+=p;this.pedal=1}}
      if(inp.brake){let q=this.bp*(w.f?Math.min(700,.5*M):620);if(!w.f&&q>M*.9&&this.bp>.8){q=M*.86;this.lock=v>2.5}fx-=q*clamp(v*1.4,-1,1)}
      const vlat=vl+this.yr*w.o,al=Math.atan2(vlat,Math.max(1.6,Math.abs(v)))-(w.f?this.del:0),lim=Math.sqrt(Math.max(.05*M*M,M*M-fx*fx))*(!w.f&&this.lock?.72:1);
      const fy=clamp(-9.5*al*w.n,-lim,lim);
      F+=fx-w.n*w.sl;Lt+=fy-w.n*w.sr;yt+=fy*w.o;up+=w.n;tq+=w.n*w.o+fx*.5;gl+=fy/B.m-w.n*w.sr/B.m;
      if(!w.f)this.skid=lerp(this.skid,Math.abs(fy)>lim*.97||this.lock?1:0,.08)}
    if(!on)this.skid*=.9;
    const d=.36*sp+(on?B.m*9.81*(e<2.1?.026:.055)/Math.max(1,sp):0);F-=d*v;Lt-=d*vl*.6;
    // preload and hop
    if(on&&inp.hop)this.pre=Math.min(1,this.pre+dt*3.2);else if(this.pre>0){if(on&&!inp.hop){this.vy+=1.1+2.3*this.pre;this.pr+=.35}this.pre=0}
    this.ax=F/B.m;this.ay=Lt/B.m;
    this.vx+=(sy*F+cy*Lt)/B.m*dt;this.vs+=(cy*F-sy*Lt)/B.m*dt;this.vy+=(up/B.m-9.81)*dt;
    this.yr+=(yt/13-this.yr*(on?4.5:.8))*dt;this.yaw+=this.yr*dt;
    if(!on){const t=.3,gx=this.x+this.vx*t,gs=this.s+this.vs*t,sl=Math.atan((T.g(gx+sy*.6,gs+cy*.6)-T.g(gx-sy*.6,gs-cy*.6))/1.2),path=Math.atan2(this.vy,Math.max(4,sp)),aim=lerp(path*.75,sl,.6)+(inp.brake?.34:0)-(inp.pedal&&inp.nose?.3:0);
      tq+=clamp((aim-this.pitch)*260,-140,140)-this.pr*38;const dy=Math.atan2(this.vx,Math.max(1,this.vs))-this.yaw;this.yr+=(dy*2.2+this.steer*1.0)*dt}
    else tq-=this.pr*130;
    this.pr=clamp(this.pr+tq/15.5*dt,-7,7);this.pitch+=this.pr*dt;
    this.x+=this.vx*dt;this.s+=this.vs*dt;this.y+=this.vy*dt;
    // leaning
    const rt=on?Math.atan2(gl,9.81)*1.02+this.steer*.06:this.roll*.985+this.steer*.004;this.roll+=(clamp(rt,-1.05,1.05)-this.roll)*Math.min(1,dt*8);
    // air time and landing
    const was=this.ground;this.ground=on;if(!on){this.air+=dt;this.fall=this.vy}else{if(!was&&this.air>.16){this.airMax=this.air;this.landed=Math.max(.01,-(this.fall-v*wr.sl))}this.air=0}
    this.hit=Math.max(this.hit*Math.exp(-dt*7),clamp((Math.max(wf.c,wr.c)-.1)*9,0,1.5));
    this.rough=lerp(this.rough,on?clamp((Math.abs(wf.n-450)+Math.abs(wr.n-450))/2600,0,1)*Math.min(1,sp/4):0,.03);
    this.v=v;this.vl=vl;this.slip=beta;this.spinF-=v*dt/B.R;if(!this.lock)this.spinR-=v*dt/B.R;
    if(this.pedal)this.crank-=Math.min(11,v/B.R/2.1+2.5)*dt;else{const k=Math.round(this.crank/6.283)*6.283;this.crank+=(k-this.crank)*Math.min(1,dt*7)}
    if(on&&e<1.4&&Math.abs(this.pitch)<.6&&this.s>this.safe+6&&!TRAIL.jumps.some(j=>this.s>j[0]-14&&this.s<j[0]+24)&&Math.abs(this.s-TRAIL.drop[0])>12)this.safe=this.s-4;
    // reasons to fall off
    if(on&&!was&&Math.abs(this.pitch-Math.atan((wf.sl+wr.sl)/2))>1.1&&sp>3)this.fail('Landed nose first');
    if(Math.max(wf.c,wr.c)>.36&&sp>3)this.fail('Too heavy a landing');
    if(on&&Math.abs(vl)>6.2)this.fail('Lost the tyres');
    if(Math.abs(this.pitch)>1.35)this.fail('Over the bars');
    if(e>26)this.fail('Off the trail');
    T.near(this.s,o=>{if(this.crash)return;for(const q of[.45,-.3]){const px=this.x+sy*q,ps=this.s+cy*q,dx=px-o.x,dz=ps-o.s,r=o.r+.24,dd=dx*dx+dz*dz;if(dd>r*r||this.y>o.y+o.h)continue;const l=Math.sqrt(dd)||.01,nx=dx/l,nz=dz/l,into=-(this.vx*nx+this.vs*nz);
      this.x+=nx*(r-l);this.s+=nz*(r-l);if(into>0){if(into>4.2)this.fail(o.why);this.vx+=nx*into*1.15;this.vs+=nz*into*1.15;this.hit=1;this.yr+=(nx*cy-nz*sy)*1.2}}});
    // riders lean on each other rather than pass through
    if(this.others)for(const o of this.others){if(o.crash||o.x===undefined||Math.abs(o.y-this.y)>1)continue;const dx=this.x-o.x,ds=this.s-o.s,lon=dx*sy+ds*cy,lat=dx*cy-ds*sy,w=.62*(1-smooth((Math.abs(lon)-1)/.7));if(Math.abs(lat)>=w)continue;const p=(lat<0?-1:1)*(w-Math.abs(lat))*34*dt;this.vx+=cy*p;this.vs-=sy*p}
    if(!isFinite(this.x+this.y+this.s+this.yaw+this.pitch))this.reset(this.safe||0)}
  fail(w){if(!this.crash){this.crash=.0001;this.why=w}}
}
