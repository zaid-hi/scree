// The trail: shape of the hill, corners, jumps, roots and rocks.
// s = metres downhill (world z = -s), x = across, y = up. Everything the bike feels comes from T.h().
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hash(x,y){let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296}
function noise(x,y){const X=Math.floor(x),Y=Math.floor(y),u=smooth(x-X),v=smooth(y-Y);return lerp(lerp(hash(X,Y),hash(X+1,Y),u),lerp(hash(X,Y+1),hash(X+1,Y+1),u),v)*2-1}
const fbm=(x,y)=>noise(x,y)*.55+noise(x*2.1+7,y*2.1)*.3+noise(x*4.3,y*4.3+3)*.15;

const MAPS={
  forest:{name:'Fir Forest',data:['ground','sky','trees','props','shade'],len:1040,
    // corner: from, to, how much it turns (radians, + is right)
    bends:[[48,78,.55],[92,138,-1.12],[152,186,1.02],[232,268,-1.0],[284,318,1.05],[392,404,-.2],[440,478,-.95],[492,530,1.05],[572,604,-.45],[636,664,.9],[672,706,-1.05],[748,778,.8],[800,842,-1.15],[860,896,1.0],[945,972,-.55],[985,1010,.4]],
    // jumps: start, run-up, height, flat, landing. gaps: the flat part is a ravine instead
    jumps:[[204,7,1.35,9,11],[338,7.5,1.7,11,13],[534,7.5,1.8,12,14],[712,7.5,1.9,12,14],[905,8,2.1,13,15]],gaps:[],
    drop:[416,1.55],rollers:[[606,632,.28,8.6]],rootsAt:[[110,120],[166,178],[258,276],[322,331],[448,462],[512,520],[680,690],[780,790],[866,874]],garden:[374,398],bats:[70,300,484,660,850],
    // sneaky things. s = where, e = metres right of the middle (- is left). Always one clean line past. The moving ones live in traps.js
    traps:[{k:'rock',s:62.5,e:1.05,why:'That rock was there first'},{k:'log',s:146,e:-.85,from:1,why:'The log wins'},{k:'rock',s:257,e:-1.05,why:'Inside line was taken'},{k:'rock',s:304.5,e:.8,why:'Greedy'},{k:'branch',s:437,side:1},{k:'lip',s:505,side:1,n:'Tripped by a root'},
      {k:'rock',s:598,e:-1.05,why:'It was hiding from you too'},{k:'log',s:668,e:.85,from:-1,why:'Beaten by firewood'},{k:'rock',s:763,e:1.05,why:'Same trick, new rock'},{k:'rut',s:876,to:887,e:.25,e2:1.4,n:'Stuck in a rut'},{k:'rock',s:1025,e:.85,why:'So close'}],
    sun:[-.95,.98,-.62],sunPx:.614,sunCol:[1,.90,.72],sunI:8.5,haze:[.29,.365,.40],hazeSun:[.60,.58,.45],fog:.0023,sky:[.0,.08,1],skyPx:.6001,shaft:.36,ex:1.62,env:1.45,shade:true,grade:[1.22,.25,.0],shaftCol:[.92,1,.80],cliff:3,rough:.22,
    tint:['.80,.70,.56','.70,.62,.49','.205,.210,.10','.40,.375,.32'],dust:[.40,.31,.22]},
  canyon:{name:'Red Canyon',data:['d_ground','d_sky','d_props'],desert:true,len:1100,
    bends:[[60,98,-.7],[142,186,1.2],[215,255,-1.0],[330,372,.9],[395,440,-1.1],[530,572,1.0],[600,656,-.8],[740,785,.95],[805,864,-.95],[960,1000,.8]],
    jumps:[[104,7.5,1.7,11,13],[262,8,2.2,13,16],[680,8,2.3,13,16],[1010,8.5,2.5,14,17]],gaps:[[450,8.5,2.0,6,18],[884,9,2.3,7,18]],
    drop:[198,1.3],rollers:[[304,328,.4,8],[500,524,.45,8]],rootsAt:[],garden:[926,950],bats:[50,240,385,590,800,950],
    traps:[{k:'rock',s:55,e:-.85,why:'Greedy'},{k:'rock',s:163,e:1.05,why:'Inside line was taken'},{k:'rut',s:222,to:234,e:-.4,e2:-1.5,n:'Stuck in a rut'},{k:'boulder',s:346,from:-1,why:'Boulder had right of way'},{k:'weed',s:383,from:1},{k:'rock',s:547,e:1.25,why:'That rock was there first'},
      {k:'chase',s:598,to:656,why:'Flattened'},{k:'fall',s:763,from:-1},{k:'lip',s:818,side:-1,n:'Mind the step'},{k:'rock',s:977,e:1.05,why:'Same trick, new rock'},{k:'rock',s:1085,e:.9,why:'So close'}],
    sun:[-.72,1.06,-.69],sunPx:.6074,sunCol:[1,.92,.79],sunI:9.5,haze:[.455,.455,.51],hazeSun:[1,.84,.66],fog:.00095,skyPx:.598,shaft:.05,ex:1.22,env:2.6,grade:[.84,.16,.0],shaftCol:[1,.86,.66],cliff:7,rough:.05,
    tint:['1.22,1.02,.80','1.28,1.02,.74','1.35,1.15,.84','1.18,1.04,.86'],dust:[.66,.42,.25]},
  snow:{name:'Snow Peak',data:['s_ground','s_sky','trees','s_trees','props'],snow:true,grip:.9,len:1160,
    bends:[[50,88,.6],[112,158,-1.15],[176,214,1.05],[296,334,-.9],[346,380,.8],[470,512,-.9],[530,570,1.1],[640,684,-1.15],[700,738,1.0],[826,868,-1.05],[884,922,1.15],[1048,1088,-.8]],
    jumps:[[223,8,1.9,11,17],[584,8.5,2.5,15,17],[932,8,2.2,13,16],[990,9,2.8,16,18]],gaps:[[410,8,1.9,5,19],[748,9,2.4,7,18]],
    drop:[455,1.2],rollers:[[274,296,.35,8],[798,822,.4,8]],rootsAt:[],garden:[1096,1114],bats:[60,280,444,632,814,980],
    traps:[{k:'rock',s:66,e:1,why:'Snow hides things'},{k:'log',s:162,e:-.85,from:1,why:'The log wins'},{k:'rock',s:205,e:1.05,why:'Inside line was taken'},{k:'branch',s:336,side:-1},{k:'rock',s:492,e:1.05,why:'That rock was there first'},{k:'lip',s:520,side:1,n:'Tripped by a root'},{k:'boulder',s:556,from:1,why:'Snowball had right of way'},
      {k:'rut',s:660,to:672,e:.4,e2:1.5,n:'Stuck in a rut'},{k:'rock',s:716,e:-1,why:'Greedy'},{k:'chase',s:832,to:884,why:'Flattened by a snowball'},{k:'fall',s:906,from:1},{k:'rock',s:1060,e:.9,why:'Same trick, new rock'},{k:'rock',s:1138,e:-.9,why:'So close'}],
    sun:[-.86,.50,-.66],sunPx:.5996,sunCol:[1,.93,.84],sunI:6.4,haze:[.52,.62,.76],hazeSun:[1,.90,.76],fog:.0025,sky:[-.02,.12,.95],skyPx:.5972,shaft:.20,ex:1.25,cliff:3,rough:.1,env:1.6,grade:[.60,.14,.0],shaftCol:[1,.92,.80],
    tint:['.98,.99,1.03','1.02,1.03,1.06','1.0,1.01,1.04','1.0'],dust:[.85,.90,1.0]}};
// Courses share scenery packs. Each has its own riding line and race records.
MAPS.park={...MAPS.forest,name:'Jump Park',pack:'forest',len:900,description:'Six jumps and banked turns',
  slope:s=>.132+.036*Math.cos((s-18)/29)+.021*Math.sin(s/12),
  bends:[[48,81,-.43],[129,174,.92],[187,227,-.98],[266,296,.49],[355,391,.75],[397,456,-1.45],
    [462,493,.70],[558,602,-.94],[611,656,.94],[704,737,.72],[744,792,-1.26],[795,823,.54]],
  jumps:[[90,7,1.2,8,11],[233,7,1.45,10,12],[310,7.5,1.65,11,14],[502,8,1.9,13,16],[663,7,1.55,11,14],[830,8.5,2.15,14,17]],gaps:[],
  rollers:[[20,46,.18,8.5],[175,187,.16,11],[544,557,.18,12],[867,889,.19,11]],
  drop:[347,.72],rootsAt:[],garden:[0,0],bats:[50,183,282,449,580,765],
  traps:[{k:'rock',s:158,e:1.25},{k:'rock',s:287,e:-1.25},{k:'log',s:417,e:.95,from:-1,why:'The log wins'},
    {k:'rock',s:598,e:1.1},{k:'rock',s:731,e:-1.25}],
  sunCol:[1,.96,.81],haze:[.36,.44,.47],fog:.00195,tint:['.99,.78,.53','.86,.68,.45','.235,.29,.12','.40,.375,.32']};
MAPS.mine={...MAPS.canyon,name:'Iron Mine',pack:'canyon',len:1280,description:'Three galleries and two ravines',
  galleries:[[20,52],[380,420],[870,910]],
  slope:s=>.155+.058*Math.sin((s-80)/67)+.02*Math.cos(s/24),
  bends:[[68,102,.72],[118,170,-1.36],[185,224,.64],[277,323,-.84],[326,366,.84],
    [435,470,-.59],[534,579,1.32],[595,632,-.73],[688,732,-.83],[746,793,1.44],[816,856,-.61],
    [928,967,.72],[1027,1082,-1.45],[1098,1142,.73],[1200,1235,-.42],[1240,1266,.42]],
  jumps:[[231,8,1.55,10,13],[642,8,2.05,13,16],[796,7,1.35,8,10],[1152,8,2.15,14,16]],
  gaps:[[484,8.5,1.9,5,17],[980,9,2.15,6,19]],drop:[571,1.15],rollers:[[266,277,.16,10],[703,730,.22,9]],
  rootsAt:[],garden:[1054,1077],bats:[63,200,347,452,606,768,941,1116,1237],
  traps:[{k:'rock',s:93,e:1.1},{k:'fall',s:157,from:-1},{k:'rock',s:295,e:-1.1},
    {k:'boulder',s:352,from:1,why:'Loose ore'},{k:'rock',s:450,e:.95},{k:'weed',s:615,from:1},
    {k:'rut',s:717,to:728,e:.6,e2:1.6,n:'Caught a rut'},{k:'rock',s:849,e:-1.1},
    {k:'fall',s:938,from:1},{k:'rock',s:1104,e:1.2},{k:'boulder',s:1234,from:-1,why:'Loose ore'}],
  sunCol:[1,.81,.58],sunI:8.5,fog:.0013,haze:[.48,.38,.29],hazeSun:[1,.72,.43],
  tint:['1.04,.95,.83','1.15,.97,.79','.89,.89,.78','.67,.65,.64'],dust:[.52,.33,.18]};
const MAPID=(()=>{let m=new URLSearchParams(location.search).get('m');try{m=m||localStorage.getItem('scree-map')}catch(e){}return Object.hasOwn(MAPS,m)?m:'forest'})(),TRAIL=MAPS[MAPID],PACK=TRAIL.pack||MAPID;
TRAIL.lips=[...TRAIL.jumps,...TRAIL.gaps].map(j=>j[0]+j[1]).sort((a,b)=>a-b);

const T=(()=>{
  const D=TRAIL,S0=-34,S1=D.len+150,ds=.3,N=Math.ceil((S1-S0)/ds)+1;
  const cx=new Float32Array(N),an=new Float32Array(N),ka=new Float32Array(N),ba=new Float32Array(N),bs=new Float32Array(N);
  let x=0,y=0;
  const angle=s=>{let a=0;for(const[p,q,d]of D.bends)a+=d*smooth((s-p)/(q-p));return a};
  for(let i=0;i<N;i++){const s=S0+i*ds;an[i]=angle(s);cx[i]=x;x+=Math.tan(an[i])*ds;ka[i]=(angle(s+.6)-angle(s-.6))/1.2*Math.cos(an[i]);
    let g=D.slope?D.slope(s):.158+.04*Math.sin(s/41)+.025*Math.sin(s/17+2);g=lerp(.03,g,smooth((s+4)/16));if(s>8&&s<30)g+=.07*Math.sin((s-8)/22*Math.PI);g=lerp(g,.0,smooth((s-D.len-4)/38));
    ba[i]=y;y-=g*ds;const[d,h]=D.drop;y-=(smooth((s+ds-d)/.9)-smooth((s-d)/.9))*h}
  for(let i=0;i<N;i++){let a=0,n=0;for(let k=-28;k<=28;k+=4){const j=clamp(i+k,0,N-1);a+=ba[j];n++}bs[i]=a/n}
  const at=(arr,s)=>{const f=clamp((s-S0)/ds,0,N-1.001),i=f|0;return arr[i]+(arr[i+1]-arr[i])*(f-i)};
  const T={len:D.len,S0,S1,ds,N,cx:s=>at(cx,s),ang:s=>at(an,s),kap:s=>at(ka,s),base:s=>at(ba,s)};
  T.e=(x,s)=>(x-T.cx(s))*Math.cos(T.ang(s)); // signed distance from the middle of the trail
  const feature=s=>{let h=0;for(const[a,u,H,t,d]of D.jumps){if(s>a&&s<a+u)h+=H*Math.pow((s-a)/u,1.65);else if(s>=a+u&&s<a+u+t)h+=H-.12*smooth((s-a-u)/t);else if(s>=a+u+t&&s<a+u+t+d)h+=(H-.12)*(1-smooth((s-a-u-t)/d))}
    for(const[a,u,H,t,d]of D.gaps){if(s>a&&s<a+u)h+=H*Math.pow((s-a)/u,1.65);else if(s>=a+u+t&&s<a+u+t+d)h+=(H-1.2)*(1-smooth((s-a-u-t)/d))}
    for(const[a,b,H,w]of D.rollers)if(s>a&&s<b)h+=H*(1-Math.cos((s-a)/w*6.283))/2*smooth((s-a)/4)*smooth((b-s)/4);return h};
  T.feature=feature;
  // ravine under a gap jump, right across the hill
  const ravine=(s,d)=>{let h=0;for(const[a,u,,t]of D.gaps)h=Math.max(h,smooth((s-a-u)/.5)*smooth((a+u+t-s)/.5)*(6.5+noise(d*.2,a)*1.5));return h};
  // canyon: a cliff wall on one side, a long drop on the other, swapping over as you go down
  const canyon=(d,s)=>{const ae=Math.abs(d),sw=clamp(Math.sin(s/75+.9)*3,-1,1),k=(Math.sign(d)*sw+1)/2,n=fbm(s*.05+(d>0?9:0),3.3),n2=fbm(s*.09+(d>0?4:20),7.7),n3=fbm(d*.12,s*.12);
    const wall=smooth((ae-6.4-n*2)/3.4)*7+smooth((ae-13-n2*5)/3.6)*(11+n*5)+smooth((ae-26-n*8)/5)*(15+n2*8)+n3*1.2*smooth((ae-4)/5),
      drop=-smooth((ae-7.4-n2*1.2)/3.6)*10-smooth((ae-13-n*4)/4)*(11+n2*4)+n3*1.6*smooth((ae-6)/6)+smooth((ae-46-n*8)/7)*24+smooth((ae-60)/9)*20;
    return lerp(drop,wall,k)+(smooth((-14-s)/10)+smooth((s-D.len-70)/14))*22*smooth((ae-0)/3+1)};
  const tilt=s=>D.desert?0:.1+.2*Math.sin(s/64+.6);
  function raw(i,d){const s=S0+i*ds,c=Math.cos(an[i]),e=d*c,ae=Math.abs(e),x=cx[i]+d,k=ka[i];
    const B=clamp((Math.abs(k)-.008)*36,0,1.25)*(D===MAPS.park?1.17:1),out=k>0?-e:e; // berm on the outside of the corner
    let tr=ba[i]-.07*(1-smooth(ae/1.1))+noise(x*1.7,s*1.7)*.022+noise(x*.55,s*.55)*.05;
    const wear=Math.exp(-((ae-.36)**2)/.02)*.018;tr-=wear;
    for(const r of D.traps)if(r.k==='rut'&&s>r.s&&s<r.to){const t=(s-r.s)/(r.to-r.s);tr-=.2*Math.exp(-(((e-lerp(r.e,r.e2,t*t))/.22)**2))*smooth(t*5)*smooth((r.to-s)/.6)}
    if(B>0)tr+=B*Math.pow(clamp((out-.1)/2.1,0,1),1.7)*1.05-B*.1*smooth((-out)/1.4);
    tr+=feature(s)*(1-smooth((ae-1.75)/1.7));
    const far=smooth((ae-2)/16),sd=Math.sign(d)*Math.min(Math.abs(d),14+(Math.abs(d)-14)*.55);
    let side=lerp(ba[i],bs[i],smooth((ae-1.6)/2.5))+tilt(s)*sd+fbm(x*.11,s*.11)*(.5+1.5*far)+fbm(x*.031+4,s*.031)*7*far+noise(x*.9,s*.9)*.07+.1;
    const st=B>.05&&out>0?lerp(1.45,2.5,Math.min(1,B)):1.45,bl=1-smooth((ae-st)/(2.1+B));
    if(D.desert)side=lerp(ba[i],bs[i],smooth((ae-1.6)/2.5))+canyon(d,s)+noise(x*.9,s*.9)*.06+fbm(x*.2,s*.2)*.3*smooth((ae-2)/3)+.08;
    return lerp(side,tr,bl)-ravine(s,d)}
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
  const root=(s,x0,len,r,dir,R)=>{const p=[];let X=x0,S=s,a=dir;const n=Math.ceil(len/.28);for(let k=0;k<=n;k++){const t=k/n;p.push({x:X,s:S,r:r*(1-.72*t)*(1+.15*(R()-.5))});a+=(R()-.5)*1.15;a=lerp(a,dir,.12);X+=Math.cos(a)*.28;S+=Math.sin(a)*.28}
    T.roots.push(p);for(let k=0;k<n;k++){const A=p[k],B=p[k+1];put((A.s+B.s)/2,.4,{t:0,A,B})}};
  for(const[a,b]of D.rootsAt)for(let s=a;s<b;s+=.5+R()*1.5){const sd=R()<.5?-1:1,x=T.cx(s)-sd*(1.5+R()*1.3);root(s,x,2.4+R()*2.6,.045+R()*.045,(sd>0?0:Math.PI)+(R()-.5)*1.5,R);if(R()<.4)root(s+.2,x,1.2+R()*1.4,.03+R()*.03,(sd>0?0:Math.PI)+(R()-.5)*1.5,R)}
  // ---- traps. Own random list, so nothing else on the hill moves when these change
  const Rt=rng(905),atE=(s,e)=>T.cx(s)+e/Math.cos(T.ang(s));T.atE=atE;
  T.kicks=[];T.hot=[]; // kicks: low lips that throw you sideways. hot: from, to, and the part of the trail that is blocked
  for(const q of D.traps){const d=q.side||0;let lo=q.e-.75,hi=q.e+.75;
    if(q.k==='lip'){lo=d>0?.35:-2.3;hi=d>0?2.3:-.35;if(!D.desert){T.kicks.push({s:q.s,lo,hi,to:d,n:q.n});root(q.s-.35,atE(q.s-.35,d*2.35),2.4,.125,(d>0?Math.PI:0)-d*.28,Rt);root(q.s-.1,atE(q.s-.1,d*2.5),1.3,.06,(d>0?Math.PI:0)-d*.7,Rt)}}
    if(q.k==='rut'){lo=Math.min(q.e,q.e2)-.4;hi=Math.max(q.e,q.e2)+.4;T.kicks.push({s:q.to,lo:q.e2-.35,hi:q.e2+.35,to:Math.sign(q.e2),n:q.n})}
    if(q.k==='branch'){lo=d>0?.1:-3;hi=d>0?3:-.1}if(q.k==='boulder'||q.k==='fall'){lo=1.5*q.from-.95;hi=lo+1.9}if(q.k==='weed'){lo=.55*q.from-1.05;hi=lo+2.1}if(q.k==='chase'){lo=hi=9}
    T.hot.push({a:q.s,b:q.to||q.s,lo,hi})}
  // a line that misses the traps, for riders that steer themselves
  T.dodge=(s,e)=>{for(const h of T.hot)if(s>h.a-22&&s<h.b+1.5&&e>h.lo-.4&&e<h.hi+.4){const l=h.lo-.4,r=h.hi+.4;return Math.abs(l)<Math.abs(r)?l:r}return e}
  // where to start again after a trap got you: just past it, unless that is in the run-up to a jump
  T.past=(s,safe)=>{const H=[...T.hot,...T.extra.map(h=>({a:h.a,b:h.a}))].filter(h=>h.b-h.a<26),h=H.find(h=>s>h.a-4&&s<h.b+9);if(!h)return safe;let p=h.b+6;for(let i=0;i<4;i++){const k=H.find(k=>p>k.a-7&&p<k.b+5);if(!k)break;p=k.b+6}
    return p>D.len-8||D.jumps.some(j=>p>j[0]-12&&p<j[0]+j[1]+j[3]+j[4])||D.gaps.some(j=>p>j[0]-42&&p<j[0]+j[1]+j[3]+j[4])?safe:Math.max(safe,p)};
  // where riders may put their own traps: not at the start or finish, near a jump, or on top of another trap
  T.shut=[[-99,45],[D.len-14,1e9],[D.drop[0]-9,D.drop[0]+9],...D.jumps.map(j=>[j[0]-9,j[0]+j[1]+j[3]+j[4]+8]),...D.gaps.map(j=>[j[0]-14,j[0]+j[1]+j[3]+j[4]+14]),...D.traps.map(q=>[q.s-13,(q.to||q.s)+13])];
  // Leave the jump gates visible and keep knockout checkpoints out of their way.
  if(D===MAPS.park)for(const [start] of D.jumps)T.shut.push([start-22,start]);
  T.open=(s,taken=[])=>!T.shut.some(z=>s>z[0]&&s<z[1])&&!taken.some(t=>Math.abs(t-s)<13);
  T.fit=(s,taken)=>{for(let d=0;d<D.len;d+=.5)for(const k of[1,-1])if(T.open(s+d*k,taken))return s+d*k;return null};
  T.extra=[]; // the part of the trail each added trap blocks, for computer riders that spot it
  // called once the scanned rocks are loaded, so the tyres ride over their real shape
  T.addStone=o=>{T.stones.push(o);put(o.s,o.rad,{t:1,o})};
  T.placeStones=types=>{const add=(s,x,k,z,sink)=>{const t=types[k],rot=R()*6.283,y=T.g(x,s)-t.h*z*sink;T.addStone({k,s,x,z,rot,y,rad:t.r*z,c:Math.cos(rot),n:Math.sin(rot),t})};
    const[a,b]=D.garden;for(let s=a;s<b;s+=.62){const m=1.5;for(let q=0;q<2;q++){const x=T.cx(s)+(R()*2-1)*m,z=.13+R()*.16;add(s+R()*.5,x,R()*types.length|0,z,.5+R()*.18)}}
    for(let s=30;s<D.len-10;s+=5+R()*9){if([...D.jumps,...D.gaps].some(j=>s>j[0]-6&&s<j[0]+38))continue;const z=.08+R()*.13;add(s,T.cx(s)+(R()*2-1)*1.5,R()*types.length|0,z,.45)}
    for(let s=20;s<D.len+20;s+=.8+R()*1.6){if(D.gaps.some(j=>s>j[0]-1&&s<j[0]+36))continue;const sd=R()<.5?-1:1,z=.1+R()*.42*(R()<.3?2:1),e=2+R()*2.2+z;add(s,D===MAPS.park?atE(s,sd*(e+2)):T.cx(s)+sd*e,R()*types.length|0,z,.35)}
    // rock step under the drop
    for(let q=-2.2;q<=2.2;q+=.55)add(D.drop[0]+.55+R()*.25,T.cx(D.drop[0])+q,R()*types.length|0,.5+R()*.12,.95);
    // Half buried rocks stick up less than a wheel radius. The tyres climb them.
    const by=types.map((t,i)=>i).sort((a,b)=>types[b].h/types[b].r-types[a].h/types[a].r);
    const rock=(s,e,r,out,k)=>{const t=types[by[k%Math.min(3,by.length)]],z=Math.max(r/t.r,(out+.06)/t.h),x=atE(s,e),rot=Rt()*6.283;return{k:by[k%Math.min(3,by.length)],s,x,z,rot,y:T.g(x,s)-t.h*z+out,rad:t.r*z,c:Math.cos(rot),n:Math.sin(rot),t}};let n=0;
    for(const q of D.traps){if(q.k==='rock'){const o=rock(q.s,q.e,.45,.17,n++);o.trap=1;o.base=T.g(o.x,o.s);T.addStone(o)}
      // the only clue to a rut: washed out pebbles along its edges
      if(q.k==='rut')for(let s=q.s+.8;s<q.to+.4;s+=.55+Rt()*.5){const t=(s-q.s)/(q.to-q.s),e=lerp(q.e,q.e2,t*t)+(Rt()<.5?-1:1)*(.26+Rt()*.14);T.addStone(rock(s,e,.05+Rt()*.05,.035+Rt()*.03,n++))}
      if(q.k==='lip'&&D.desert)for(let e=.5;e<2.2;e+=.42)T.addStone(rock(q.s+Rt()*.12+e*.12,q.side*e,.36,.11,n++))}};
  // Round the face of low rocks without a scanned tyre surface. A removable
  // entry lets a rider pick up a placed rock without leaving an invisible bump.
  T.rockBump=(x,s,r,h)=>{
    const q={t:2,x,s,r,h};put(s,r,q);
    return ()=>{for(let b=Math.floor((s-r)/2);b<=Math.floor((s+r)/2);b++){
      const a=bk.get(b),i=a.indexOf(q);if(i>=0)a.splice(i,1)
    }}
  };
  T.bump=(x,s)=>{const l=bk.get(Math.floor(s/2));if(!l)return 0;let m=0;for(const q of l){
      if(q.t===0){const{A,B}=q,dx=B.x-A.x,dz=B.s-A.s,t=clamp(((x-A.x)*dx+(s-A.s)*dz)/(dx*dx+dz*dz),0,1),d=Math.hypot(x-A.x-dx*t,s-A.s-dz*t),r=lerp(A.r,B.r,t);if(d<r*1.35)m=Math.max(m,r*1.25*Math.cos(d/r/1.35*1.5708))}
      else if(q.t===2){const d=((x-q.x)**2+(s-q.s)**2)/(q.r*q.r);if(d<1)m=Math.max(m,q.h*(1-d)*(1-d))}
      else{const o=q.o,dx=x-o.x,dz=-(s-o.s);if(dx*dx+dz*dz>o.rad*o.rad)continue;const u=(dx*o.c-dz*o.n)/o.z,v=(dx*o.n+dz*o.c)/o.z,h=o.t.top(u,v);if(h>0)m=Math.max(m,o.y+h*o.z-(o.base??T.g(x,s)))}}return m};
  T.h=(x,s)=>T.g(x,s)+T.bump(x,s);
  // solid things you can hit
  T.solids=new Map();T.addSolid=o=>{const b=Math.floor(o.s/6);if(!T.solids.has(b))T.solids.set(b,[]);T.solids.get(b).push(o)};
  // Only rock above the axle can stop a wheel. Use exposed height, not model scale.
  T.addRock=o=>{
    const h=o.y+o.h-T.g(o.x,o.s);
    if(h>BK.R)T.addSolid(o);
    else if(h>0)T.rockBump(o.x,o.s,Math.max(o.r,h*2),Math.min(h,.21))
  };
  T.near=(s,f)=>{const b=Math.floor(s/6);for(let k=b-1;k<=b+1;k++){const l=T.solids.get(k);if(l)for(const o of l)f(o)}};
  return T})();
