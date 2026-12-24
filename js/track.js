// The trail: shape of the hill, corners, jumps, roots and rocks.
// s = metres downhill (world z = -s), x = across, y = up. Everything the bike feels comes from T.h().
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hash(x,y){let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296}
function noise(x,y){const X=Math.floor(x),Y=Math.floor(y),u=smooth(x-X),v=smooth(y-Y);return lerp(lerp(hash(X,Y),hash(X+1,Y),u),lerp(hash(X,Y+1),hash(X+1,Y+1),u),v)*2-1}
const fbm=(x,y)=>noise(x,y)*.55+noise(x*2.1+7,y*2.1)*.3+noise(x*4.3,y*4.3+3)*.15;

const TRAIL={len:640,
  // corner: from, to, how much it turns (radians, + is right)
  bends:[[48,78,.55],[92,138,-1.12],[152,186,1.02],[232,268,-1.0],[284,318,1.05],[392,404,-.2],[440,478,-.95],[492,530,1.05],[556,590,-.45]],
  // table-top jumps: start, run-up, height, flat, landing
  jumps:[[204,6,1.0,5,8],[338,6.5,1.25,7,9],[540,6.5,1.35,8,10]],
  drop:[416,1.55],rollers:[[606,632,.28,8.6]],
  rootsAt:[[110,120],[166,178],[258,276],[322,331],[448,462],[512,520]],
  garden:[366,398]};

const T=(()=>{
  const D=TRAIL,S0=-34,S1=D.len+150,ds=.3,N=Math.ceil((S1-S0)/ds)+1;
  const cx=new Float32Array(N),an=new Float32Array(N),ka=new Float32Array(N),ba=new Float32Array(N),bs=new Float32Array(N);
  let x=0,y=0;
  const angle=s=>{let a=0;for(const[p,q,d]of D.bends)a+=d*smooth((s-p)/(q-p));return a};
  for(let i=0;i<N;i++){const s=S0+i*ds;an[i]=angle(s);cx[i]=x;x+=Math.tan(an[i])*ds;ka[i]=(angle(s+.6)-angle(s-.6))/1.2*Math.cos(an[i]);
    let g=.158+.04*Math.sin(s/41)+.025*Math.sin(s/17+2);g=lerp(.03,g,smooth((s+4)/16));if(s>8&&s<30)g+=.07*Math.sin((s-8)/22*Math.PI);g=lerp(g,.0,smooth((s-D.len-4)/38));
    ba[i]=y;y-=g*ds;const[d,h]=D.drop;y-=(smooth((s+ds-d)/.9)-smooth((s-d)/.9))*h}
  for(let i=0;i<N;i++){let a=0,n=0;for(let k=-28;k<=28;k+=4){const j=clamp(i+k,0,N-1);a+=ba[j];n++}bs[i]=a/n}
  const at=(arr,s)=>{const f=clamp((s-S0)/ds,0,N-1.001),i=f|0;return arr[i]+(arr[i+1]-arr[i])*(f-i)};
  const T={len:D.len,S0,S1,ds,N,cx:s=>at(cx,s),ang:s=>at(an,s),kap:s=>at(ka,s),base:s=>at(ba,s)};
  T.e=(x,s)=>(x-T.cx(s))*Math.cos(T.ang(s)); // signed distance from the middle of the trail
  const feature=s=>{let h=0;for(const[a,u,H,t,d]of D.jumps){if(s>a&&s<a+u)h+=H*Math.pow((s-a)/u,1.65);else if(s>=a+u&&s<a+u+t)h+=H-.12*smooth((s-a-u)/t);else if(s>=a+u+t&&s<a+u+t+d)h+=(H-.12)*(1-smooth((s-a-u-t)/d))}
    for(const[a,b,H,w]of D.rollers)if(s>a&&s<b)h+=H*(1-Math.cos((s-a)/w*6.283))/2*smooth((s-a)/4)*smooth((b-s)/4);return h};
  T.feature=feature;
  const tilt=s=>.1+.2*Math.sin(s/64+.6);
  function raw(i,d){const s=S0+i*ds,c=Math.cos(an[i]),e=d*c,ae=Math.abs(e),x=cx[i]+d,k=ka[i];
    const B=clamp((Math.abs(k)-.008)*36,0,1.25),out=k>0?-e:e; // berm on the outside of the corner
    let tr=ba[i]-.07*(1-smooth(ae/1.1))+noise(x*1.7,s*1.7)*.022+noise(x*.55,s*.55)*.05;
    const wear=Math.exp(-((ae-.36)**2)/.02)*.018;tr-=wear;
    if(B>0)tr+=B*Math.pow(clamp((out-.1)/2.1,0,1),1.7)*1.05-B*.1*smooth((-out)/1.4);
    tr+=feature(s)*(1-smooth((ae-1.75)/1.7));
    const far=smooth((ae-2)/16),sd=Math.sign(d)*Math.min(Math.abs(d),14+(Math.abs(d)-14)*.55);
    let side=lerp(ba[i],bs[i],smooth((ae-1.6)/2.5))+tilt(s)*sd+fbm(x*.11,s*.11)*(.5+1.5*far)+fbm(x*.031+4,s*.031)*7*far+noise(x*.9,s*.9)*.07+.1;
    const st=B>.05&&out>0?lerp(1.45,2.5,Math.min(1,B)):1.45,bl=1-smooth((ae-st)/(2.1+B));
    return lerp(side,tr,bl)}
  const off=[];for(let o=0;o<=3.01;o+=.2)off.push(o);let w=.28,o=3;while(o<78){o+=w;w*=1.135;off.push(o)}
  const O=[...off.slice(1).reverse().map(v=>-v),...off].map(v=>+v.toFixed(3)),C=O.length,H=new Float32Array(N*C);
  for(let i=0;i<N;i++)for(let j=0;j<C;j++)H[i*C+j]=raw(i,O[j]);
  const LUT=new Uint16Array(1600);for(let i=0,j=0;i<1600;i++){const d=-80+i*.1;while(j<C-2&&O[j+1]<=d)j++;LUT[i]=j}
  T.g=(x,s)=>{const f=clamp((s-S0)/ds,0,N-1.001),i=f|0,v=f-i,d=x-(cx[i]+(cx[i+1]-cx[i])*v);let j=LUT[clamp((d+80)*10|0,0,1599)];while(j<C-2&&O[j+1]<d)j++;
    const u=clamp((d-O[j])/(O[j+1]-O[j]),0,1),k=i*C+j;return lerp(lerp(H[k],H[k+1],u),lerp(H[k+C],H[k+C+1],u),v)};
  Object.assign(T,{cxA:cx,O,C,H,anA:an});
  T.normal=(x,s,q=.25)=>{const a=(T.g(x+q,s)-T.g(x-q,s))/(2*q),b=(T.g(x,s+q)-T.g(x,s-q))/(2*q),l=Math.hypot(a,1,b);return[-a/l,1/l,b/l]}; // world: z=-s

  // Things on the trail the tyres can feel, in 2 m buckets
  const R=rng(41),bk=new Map(),put=(s,r,o)=>{for(let b=Math.floor((s-r)/2);b<=Math.floor((s+r)/2);b++){if(!bk.has(b))bk.set(b,[]);bk.get(b).push(o)}};
  T.roots=[];T.stones=[];
  const root=(s,x0,len,r,dir)=>{const p=[];let X=x0,S=s,a=dir;const n=Math.ceil(len/.28);for(let k=0;k<=n;k++){const t=k/n;p.push({x:X,s:S,r:r*(1-.72*t)*(1+.15*(R()-.5))});a+=(R()-.5)*1.15;a=lerp(a,dir,.12);X+=Math.cos(a)*.28;S+=Math.sin(a)*.28}
    T.roots.push(p);for(let k=0;k<n;k++){const A=p[k],B=p[k+1];put((A.s+B.s)/2,.4,{t:0,A,B})}};
  for(const[a,b]of D.rootsAt)for(let s=a;s<b;s+=.5+R()*1.5){const sd=R()<.5?-1:1,x=T.cx(s)-sd*(1.5+R()*1.3);root(s,x,2.4+R()*2.6,.045+R()*.045,(sd>0?0:Math.PI)+(R()-.5)*1.5);if(R()<.4)root(s+.2,x,1.2+R()*1.4,.03+R()*.03,(sd>0?0:Math.PI)+(R()-.5)*1.5)}
  // called once the scanned rocks are loaded, so the tyres ride over their real shape
  T.addStone=o=>{T.stones.push(o);put(o.s,o.rad,{t:1,o})};
  T.placeStones=types=>{const add=(s,x,k,z,sink)=>{const t=types[k],rot=R()*6.283,y=T.g(x,s)-t.h*z*sink;T.addStone({k,s,x,z,rot,y,rad:t.r*z,c:Math.cos(rot),n:Math.sin(rot),t})};
    const[a,b]=D.garden;for(let s=a;s<b;s+=.62){const m=1.5;for(let q=0;q<2;q++){const x=T.cx(s)+(R()*2-1)*m,z=.17+R()*.2;add(s+R()*.5,x,R()*types.length|0,z,.5+R()*.18)}}
    for(let s=30;s<D.len-10;s+=2.6+R()*5){if(D.jumps.some(j=>s>j[0]-3&&s<j[0]+30))continue;const z=.08+R()*.13;add(s,T.cx(s)+(R()*2-1)*1.5,R()*types.length|0,z,.45)}
    for(let s=20;s<D.len+20;s+=.8+R()*1.6){const sd=R()<.5?-1:1,z=.1+R()*.42*(R()<.3?2:1);add(s,T.cx(s)+sd*(2.0+R()*2.2+z),R()*types.length|0,z,.35)}
    // rock step under the drop
    for(let q=-2.2;q<=2.2;q+=.55)add(D.drop[0]+.55+R()*.25,T.cx(D.drop[0])+q,R()*types.length|0,.5+R()*.12,.95)};
  T.bump=(x,s)=>{const l=bk.get(Math.floor(s/2));if(!l)return 0;let m=0;for(const q of l){
      if(q.t===0){const{A,B}=q,dx=B.x-A.x,dz=B.s-A.s,t=clamp(((x-A.x)*dx+(s-A.s)*dz)/(dx*dx+dz*dz),0,1),d=Math.hypot(x-A.x-dx*t,s-A.s-dz*t),r=lerp(A.r,B.r,t);if(d<r*1.35)m=Math.max(m,r*1.25*Math.cos(d/r/1.35*1.5708))}
      else{const o=q.o,dx=x-o.x,dz=-(s-o.s);if(dx*dx+dz*dz>o.rad*o.rad)continue;const u=(dx*o.c-dz*o.n)/o.z,v=(dx*o.n+dz*o.c)/o.z,h=o.t.top(u,v);if(h>0)m=Math.max(m,o.y+h*o.z-T.g(x,s))}}return m};
  T.h=(x,s)=>T.g(x,s)+T.bump(x,s);
  // solid things you can hit
  T.solids=new Map();T.addSolid=o=>{const b=Math.floor(o.s/6);if(!T.solids.has(b))T.solids.set(b,[]);T.solids.get(b).push(o)};
  T.near=(s,f)=>{const b=Math.floor(s/6);for(let k=b-1;k<=b+1;k++){const l=T.solids.get(k);if(l)for(const o of l)f(o)}};
  return T})();
