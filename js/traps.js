// Traps that move: a log that rolls in, a whippy branch, boulders, loose stones, a tumbleweed.
// Where they are is in MAPS (track.js). They wait for the rider on this computer, do the same thing every time,
// and finish moving with one side of the trail clear. Anything solid is moved through T.solids, so Sim handles the crash.
const KIT=[ // traps you can place yourself
  {k:'rock',n:'Hidden rock',t:'Half buried, on the line you drop it'},{k:'log',n:'Rolling log',t:'Rolls in and stops where you drop it'},{k:'boulder',n:TRAIL.snow?'Giant snowball':'Boulder',t:'Rolls right across the trail'},
  {k:'branch',n:'Whip branch',t:'Swings out from the side you pick'},{k:'fall',n:'Loose stones',t:'Tumble in from the side you pick'}];
// type number, metres down, metres across -> a trap
const kitTrap=(i,s,e,own,name)=>{const K=KIT[i]||KIT[0],d=e<0?-1:1,w=name+(name==='Your own'?' ':"'s ")+K.n.toLowerCase();return{k:K.k,i,s,e:clamp(e,-1.35,1.35),side:d,from:K.k==='log'?-d:d,own,why:w,got:w}};
class Traps{
  constructor(scene,world){this.R=rng(311);this.l=[];for(const q of TRAIL.traps||[])if(['log','branch','boulder','weed','chase','fall'].includes(q.k))this.make(q);
    this.sims=new WeakMap();this.scene=scene;if(scene)this.build(scene).catch(e=>console.warn('traps',e));this.reset()}
  make(q){const R=this.R,S=(x,s,r,h,why)=>{const o={x,s,r,y:0,h,why,own:q.own,vx:0,vs:0};T.addSolid(o);return o};
    // a ball: where it starts (metres across, metres down), how big, and its own clock offset
    const ball=(s,e,r,why)=>{const x=T.atE(s,e);return{s0:s,e0:e,s,e,x,y:0,vy:0,r,why,rx:0,rz:0,o:why?S(x,s,r*.82,r*1.55,why):null}};
    const p={q,t:-1,b:[]};
      if(q.k==='rock'){p.b=[ball(q.s,q.e,.46,q.why)];Object.assign(p.b[0].o,{r:.27,h:.33})}
      if(q.k==='log'){p.b=[ball(q.s,q.from*3.1,.19)];p.o=[-.62,-.2,.2,.62].map(d=>Object.assign(S(p.b[0].x,q.s+d,.17,.34,q.why),{d}))}
      if(q.k==='boulder')p.b=[ball(q.s,q.from*5.2,.62,q.why),ball(q.s-1.2,q.from*4.8,.32,q.got?q.why:'Little ones count too')];
      if(q.k==='chase')p.b=[ball(q.s,4.7,.66,q.why)];
      if(q.k==='fall')for(let i=0;i<6;i++)p.b.push(Object.assign(ball(q.s+(i-2.5)*.55,q.from*(4.2+R()*1.2),.1+R()*.09),{to:q.from*(.95+i%3*.4+R()*.15),d:R()*.35}));
      if(q.k==='weed')p.b=[ball(q.s,q.from*7,.5)];
      if(q.k==='branch'){p.a=1.35;p.av=0;p.x=T.atE(q.s,q.side*3);p.len=2.75}this.l.push(p);return p}
  // traps added by riders. now: starts moving straight away
  add(q,now){const p=this.make(q);p.extra=1;this.ready(p);if(now)p.t=0;if(this.one){this.one(p);this.draw(p,true)}const d=q.side,b=q.k==='boulder'||q.k==='fall'?1.5*q.from:q.e;T.extra.push(p.hot={p,a:q.s,lo:q.k==='branch'?(d>0?.1:-3):b-.95,hi:q.k==='branch'?(d>0?3:-.1):b+.95});return p}
  drop(p){const i=this.l.indexOf(p);if(i<0)return;this.l.splice(i,1);T.extra=T.extra.filter(h=>h!==p.hot);for(const o of[...p.b.map(b=>b.o),...(p.o||[])])if(o){const l=T.solids.get(Math.floor(o.s/6)),k=l?l.indexOf(o):-1;if(k>=0)l.splice(k,1)}for(const m of p.m||[]){this.scene.remove(m);m.traverse(o=>{if(o.isMesh&&!o.userData.keep)o.geometry.dispose()})}}
  clear(){for(const p of this.l.filter(p=>p.extra))this.drop(p)}
  reset(){for(const p of this.l)this.ready(p)}
  ready(p){{p.t=-1;p.said=0;p.stuck=null;p.a=1.35;p.av=0;for(const b of p.b)Object.assign(b,{s:b.s0,e:b.e0,vy:0,ev:0,sv:0,rx:0,rz:0,y:T.g(T.atE(b.s0,b.e0),b.s0)+(p.q.k==='rock'?.27-b.r*.9:b.r*.8)});this.sync(p,0);if(p.q.k==='rock')p.b[0].o.y=T.g(p.b[0].x,p.b[0].s)-.1}}
  // copy positions to the solid things, and work out how fast they moved so a boulder can hit you rather than the other way round
  sync(p,dt){for(const b of p.b){const x=T.atE(b.s,b.e);b.vx=dt?(x-b.x)/dt:0;b.vs=dt?(b.s-b.ps)/dt:0;b.x=x;b.ps=b.s;if(b.o)this.move(b.o,b.x,b.s,b)}
    if(p.o){const b=p.b[0],a=T.ang(b.s)+p.q.from*.4,c=Math.cos(a),n=Math.sin(a);for(const o of p.o)this.move(o,b.x+n*o.d,b.s+c*o.d,b)}}
  move(o,x,s,b){const a=Math.floor(o.s/6);if(a!==Math.floor(s/6)){const l=T.solids.get(a);l.splice(l.indexOf(o),1);o.s=s;T.addSolid(o)}o.x=x;o.s=s;o.y=b.y-b.r*(b.o?.8:1);o.vx=b.vx;o.vs=b.vs}
  // drop, bounce and roll over the real ground
  roll(b,e,s,dt){const g=T.g(T.atE(s,e),s)+b.r*.9;b.vy-=9.8*dt;b.y+=b.vy*dt;if(b.y<g){b.vy=b.vy<-1.6?-b.vy*.32:Math.max(0,(g-b.y)/dt*.12);b.y=g}b.rz-=(e-b.e)/b.r;b.rx-=(s-b.s)/b.r;b.e=e;b.s=s}
  // soft hits knock you about but do not knock you off
  soft(m,o){const k=this.sims.get(m)||0;if(m.clock<k&&k-m.clock<2)return false;this.sims.set(m,m.clock+1.5);if(o.own!==undefined)m.last={by:o.own,t:2.6,trap:1};const c=Math.cos(m.yaw),n=Math.sin(m.yaw);m.vx*=o.slow||1;m.vs*=o.slow||1;m.vx+=c*(o.side||0);m.vs-=n*(o.side||0);m.vy+=o.up||0;m.wob=1;m.hit=1;return true}
  // sims: riders worked out on this computer. me: the one that sets traps off. Gives back what happened: k = sound, n = words, me = it happened to you
  tick(dt,sims,me){const ev=[];if(!me||!(dt>0))return ev;
    for(const m of sims)if(m.kicked){if(m===me)ev.push({k:'knock',n:m.kicked,me:1,v:1});m.kicked=''}
    for(const p of this.l){const q=p.q,see=Math.abs(me.s-q.s)<110,near=see||p.extra&&sims.some(m=>Math.abs(m.s-q.s)<40),n0=ev.length;
      if(p.t<0){const ahead={log:1.5,branch:1.3,boulder:1.8,weed:1.9,chase:.8,fall:1.6}[q.k],hit=m=>!m.crash&&m.s<q.s+3&&m.s>q.s-Math.max(0,m.v)*ahead-4;if(p.extra&&sims.length?sims.some(hit):hit(me)){p.t=0;if(see)ev.push({k:{branch:'whip',weed:'rustle'}[q.k]||'rumble',v:q.k==='fall'?.4:q.k==='log'?.6:1,far:1})}}
      if(p.t>=0&&near){p.t+=dt;const h=Math.min(dt,.04);this['do_'+q.k](p,p.t,h,sims,me,ev);if(p.b.length)this.sync(p,h);if(q.got)for(let i=n0;i<ev.length;i++)if(ev[i].me)ev[i].n=q.got+' got you'}
      if(p.m)this.draw(p,see)}
    return ev}
  // where everything is right now, and putting it back: used by replays
  save(all){const o=[];for(const p of this.l)if(all||p.t>=0)o.push([p,p.a,...p.b.flatMap(b=>[b.x,b.y,b.s,b.rx,b.rz])]);return o}
  load(l){for(const[p,a,...v]of l){p.a=a;p.b.forEach((b,i)=>{[b.x,b.y,b.s,b.rx,b.rz]=v.slice(i*5,i*5+5)});if(p.m)this.draw(p,true)}}
  do_rock(){}
  do_log(p,t,dt){const b=p.b[0],q=p.q,u=clamp(t/1.45,0,1),k=t-1.45;this.roll(b,lerp(b.e0,q.e,u*u*(2.6-1.6*u))+(k>0?Math.sin(k*7)*Math.exp(-k*3.4)*.09*-q.from:0),b.s,dt)}
  do_boulder(p,t,dt){const[b,c]=p.b,f=p.q.from;if(Math.abs(b.e)<14)this.roll(b,b.e0-f*(2*t+2.6*t*t),b.s+dt*1.5,dt);const u=clamp((t-.35)/1.25,0,1);this.roll(c,lerp(c.e0,f*1.45,smooth(u*.5+.5*u*u)),c.s,dt)}
  do_chase(p,t,dt,sims,me,ev){const b=p.b[0],q=p.q;if(Math.abs(b.e)>14){b.sv=b.ev=0;return} // off the side for good
    const off=b.s>q.to-9;// it teeters while you pass, then stays right behind you. Keep above 30 km/h and it never catches you
    const gap=me.s-b.s,want=t<.75?0:off||me.crash||gap<0?12:gap>5?Math.min(15,me.v+(gap-5)*.9):me.v>8.4?me.v-.4:9.5;b.sv=lerp(b.sv,want,1-Math.exp(-dt*(want?3:9)));if(off)b.ev=lerp(b.ev,8,1-Math.exp(-dt*3));else b.ev=clamp((Math.sin(b.s*.22)*.35-b.e)*2.6,-5,5)*smooth((t-.55)/.7);
    this.roll(b,b.e+b.ev*dt,b.s+b.sv*dt,dt);if(!p.said&&t>1.1&&!me.crash&&me.s>b.s+1){p.said=1;ev.push({k:'rumble',n:'Do not look back',v:1})}}
  do_fall(p,t,dt,sims,me,ev){for(const b of p.b){const u=clamp((t-b.d)/1.05,0,1);this.roll(b,lerp(b.e0,b.to,u*(1.7-.7*u)),b.s,dt);
      for(const m of sims)if(!m.crash&&m.ground&&m.v>3)for(const w of[.6,-.6])if(Math.hypot(m.x+Math.sin(m.yaw)*w-b.x,m.s+Math.cos(m.yaw)*w-b.s)<b.r+.2&&this.soft(m,{up:1.3,side:(Math.sign(T.e(m.x,m.s)-b.e)||1)*1.1,slow:.93,own:p.q.own})){if(m===me)ev.push({k:'knock',n:'Rocks have feelings too',me:1,v:.7});break}}}
  do_weed(p,t,dt,sims,me,ev){const b=p.b[0],f=p.q.from,m0=p.stuck;
    if(m0){if(m0.crash||t>p.free){p.stuck=null;p.gone=t;b.vy=2.5}else{const c=Math.cos(m0.yaw),n=Math.sin(m0.yaw);b.s=m0.s+c*.55;b.e=T.e(m0.x+n*.55,m0.s+c*.55);b.y=m0.y+1.25;b.rx-=dt*3;return}}
    // drifts in, dithers on the right hand side of the trail, then blows away
    const go=t<1.7?-(7-.65)/1.7*(1.45-.9*t/1.7):t<3.2?-.25:-3.5;const e=p.gone&&t-p.gone<.6?b.e+f*-3*dt:b.e+f*go*dt;if(Math.abs(e)<13)this.roll(b,e,b.s+dt*.6,dt);if(b.vy===0||b.y<T.g(b.x,b.s)+b.r*.95)b.vy=1.6+Math.sin(t*9)*.5;
    if(!p.said)for(const m of sims)if(!m.crash&&Math.hypot(m.x-b.x,m.s+.4-b.s)<b.r+.3&&Math.abs(m.y+.9-b.y)<1.4){p.said=1;p.stuck=m;p.free=t+1.1;this.soft(m,{slow:.94});if(m===me)ev.push({k:'rustle',n:'Free hat',me:1,v:1});break}}
  do_branch(p,t,dt,sims,me,ev){const q=p.q,d=q.side;for(let i=0;i<3;i++){const h=dt/3;p.av+=(-62*p.a-p.av*3.1)*h;p.a+=p.av*h} // a spring: let go, whips across, settles
    if(p.a>1)return;const an=T.ang(q.s),c=Math.cos(an),n=Math.sin(an);for(const m of sims){if(m.crash||Math.abs(m.s-q.s)>1.6||m.y-T.g(m.x,m.s)>.9)continue;const hx=m.x-p.x,hs=m.s+.15-q.s,ac=-d*(hx*c-hs*n),al=hx*n+hs*c; // rider seen from the root of the branch: how far across, how far down the hill
      const u=clamp(ac*Math.cos(p.a)+al*Math.sin(p.a),0,p.len),ds=Math.hypot(ac-u*Math.cos(p.a),al-u*Math.sin(p.a));if(ds<.34&&u>.3&&this.soft(m,{slow:.84,side:-d*1.3,own:q.own})){p.av+=Math.min(13,m.v*1.1);if(m===me)ev.push({k:'slap',n:'Slapped by a tree',me:1,v:1})}}}
  // ---- what they look like. Uses the rocks, bark and leaves the world has already loaded
  async build(scene){const has=async k=>{const t=typeof TEXS!=='undefined'&&TEXS[k]?await TEXS[k]:null;let m=null;if(t)scene.traverse(o=>{if(!m&&o.isInstancedMesh&&o.material.map===t)m=o});return m},
      merge=l=>{const P=[],N=[],U=[];for(const g0 of l){const g=g0.index?g0.toNonIndexed():g0;P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);U.push(...g.attributes.uv.array)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));return g},
      V=(x,y,z)=>new THREE.Vector3(x,y,z),sh=o=>{o.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true});return o},add=(p,l)=>{p.m=l;for(const m of l){m.visible=false;scene.add(sh(m))}},R=rng(52);
    const src=await has('boulder_b_d.webp')||await has('rock_d.webp')||await has('rock_moss_set_01_d.webp'),small=await has('rock_d.webp')||src,bark=await has('bark_d.webp'),leaf=await has('shrub_03_d.webp');
    const bm=bark?bark.material.clone():new THREE.MeshStandardMaterial({color:'#6b5340',roughness:.95});if(bark)bm.color.set('#cdb99c');
    // a loaded rock, centred and scaled so its average half width is 1
    const stone=s=>{if(!s)return[new THREE.IcosahedronGeometry(1,2),new THREE.MeshStandardMaterial({color:'#9a7c66',roughness:.95})];const g=s.geometry.clone();g.computeBoundingBox();const c=g.boundingBox.getCenter(V()),z=g.boundingBox.getSize(V());g.translate(-c.x,-c.y,-c.z);g.scale(2/z.x*.96,2/z.y*.9,2/z.z*.96);g.computeVertexNormals();return[g,s.material.userData.roll?s.material.userData.roll():s.material]};
    // damp dark streak in the bottom of each rut, so it can be seen by anyone who looks
    {const c=document.createElement('canvas');c.width=64;c.height=8;const g=c.getContext('2d'),a=g.createLinearGradient(0,0,64,0);for(const[t,o]of[[0,0],[.3,.45],[.5,.75],[.7,.45],[1,0]])a.addColorStop(t,`rgba(255,255,255,${o})`);g.fillStyle=a;g.fillRect(0,0,64,8);
     const m=new THREE.MeshStandardMaterial({color:TRAIL.desert?'#3a1d10':'#17110b',map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,roughness:.8,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
     for(const q of TRAIL.traps||[])if(q.k==='rut'){const P=[],U=[],I=[],n=48,w=6;for(let i=0;i<=n;i++){const t=i/n,s=lerp(q.s+.5,q.to-.2,t),r=(s-q.s)/(q.to-q.s),e=lerp(q.e,q.e2,r*r);for(let j=0;j<=w;j++){const x=T.atE(s,e+(j/w-.5)*.62*Math.min(1,t*6));P.push(x,T.g(x,s)+.008,-s);U.push(j/w,t)}if(i)for(let j=0;j<w;j++){const a=(i-1)*(w+1)+j,b=a+w+1;I.push(a,a+1,b,a+1,b+1,b)}}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();const o=new THREE.Mesh(g,m);o.receiveShadow=true;scene.add(o)}}
    // on snow the big round ones are snowballs
    const ball=()=>{const g=new THREE.SphereGeometry(1,56,40),a=g.attributes.position;for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),n=1+noise(x*2.3+z*1.7+9,y*2.3-z*1.1)*.09+noise(x*7+z*3,y*7-z*5)*.04+noise(x*15-z*4,y*15+z*9)*.022;a.setXYZ(i,x*n,y*n,z*n)}g.computeVertexNormals();const m=new THREE.MeshStandardMaterial({color:'#e9eef6',roughness:.9});
      // rolled snow: packed clods, grain, and the needles and dirt it has picked up on the way
      m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('void main() {','varying vec3 vO;\nvoid main() {').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;');s.fragmentShader=s.fragmentShader.replace('void main() {',`varying vec3 vO;
        float bH(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
        float bN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);return mix(mix(mix(bH(i),bH(i+e.yxx),f.x),mix(bH(i+e.xyx),bH(i+e.yyx),f.x),f.y),mix(mix(bH(i+e.xxy),bH(i+e.yxy),f.x),mix(bH(i+e.xyy),bH(i+e.yyy),f.x),f.y),f.z);}
        void main() {`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        {float nr=smoothstep(24.,7.,length(vViewPosition)),c1=bN(vO*4.5),c2=bN(vO*13.),c3=bN(vO*42.),H=(c1*.05+c2*.028+c3*.010);vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),r1=cross(Y,normal),r2=cross(normal,X);float D=dot(X,r1);normal=normalize(abs(D)*normal-sign(D)*(dFdx(H)*r1+dFdy(H)*r2));
         float pit=smoothstep(.30,.62,c1*.55+c2*.45);diffuseColor.rgb*=mix(mix(vec3(.86,.89,.94),vec3(.68,.73,.82),nr),vec3(1.),pit)*(.90+.2*c3);
         float bit=smoothstep(.74,.80,bN(vO*vec3(58.,9.,58.)+3.)*.62+bN(vO*3.1+7.)*.38);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.10,.06),bit*(.25+.6*nr));}`)};m.customProgramCacheKey=()=>'snowball';return[g,m]};
    const one=p=>{const k=p.q.k;
      if(k==='boulder'||k==='chase'||k==='fall'||k==='rock'){const[g,m]=TRAIL.snow&&k!=='fall'&&k!=='rock'?ball():stone(k==='fall'?small:src);add(p,p.b.map((b,i)=>{const o=new THREE.Mesh(g,m),w=new THREE.Group();o.rotation.set(i*2,i*3,i);o.scale.setScalar(b.r);w.add(o);return w}))}
      if(k==='log'){const g=new THREE.CylinderGeometry(.18,.2,1.75,16,10),a=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),r=Math.hypot(x,z);if(r>.1){const n=1+noise(Math.atan2(x,z)*1.6+9,y*2.3)*.13+noise(Math.atan2(x,z)*4,y*7)*.05;a.setX(i,x*n);a.setZ(i,z*n)}uv.setXY(i,uv.getX(i)*.9,uv.getY(i)*1.4)}
        for(const[y,x,l]of[[.35,.1,.24],[-.5,-.12,.17]]){const s=new THREE.CylinderGeometry(.025,.045,l,7);s.rotateZ(x>0?-1.1:1.2);s.translate(x*1.9,y,.03);g.stub=(g.stub||[]).concat(s)}
        g.computeVertexNormals();const all=merge([g,...g.stub]);all.rotateX(Math.PI/2);const cut=new THREE.MeshStandardMaterial({color:'#b08d5f',roughness:.9}),w=new THREE.Group(),i=new THREE.Group();i.add(new THREE.Mesh(all,bm));for(const e of[1,-1]){const c=new THREE.Mesh(new THREE.CircleGeometry(.165,18),cut);c.position.z=e*.879;if(e<0)c.rotation.y=Math.PI;i.add(c)}w.add(i);add(p,[w])}
      if(k==='weed'){const l=[];for(let i=0;i<46;i++){const a=V(R()-.5,R()-.5,R()-.5).normalize(),b=V(R()-.5,R()-.5,R()-.5).cross(a).normalize(),r=.3+R()*.2,A=.9+R()*1.9,pts=[];for(let j=0;j<=7;j++){const t=j/7*A;pts.push(a.clone().multiplyScalar(Math.cos(t)*r).addScaledVector(b,Math.sin(t)*r).multiplyScalar(1+(R()-.5)*.22))}l.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),12,.0045+R()*.005,4))}
        add(p,[new THREE.Mesh(merge(l),new THREE.MeshStandardMaterial({color:'#a98a5c',roughness:.95}))])}
      if(k==='branch'){// six short pieces hinged end to end, so it bends like a green stick
        const w=new THREE.Group(),N=6,L=p.len/N,H=1.18,up=[];const c=new THREE.CatmullRomCurve3([V(1.05,-.45,0),V(.78,.3,.03),V(.4,.82,-.02),V(-.02,H,0)]);up.push(new THREE.TubeGeometry(c,12,.045,8));w.add(new THREE.Mesh(merge(up),bm));let at=w;p.seg=[];
        for(let i=0;i<N;i++){const s=new THREE.Group();s.position.set(i?-L:0,i?0:H-.01,0);s.rotation.z=i?.15:-.5;at.add(s);at=s;p.seg.push(s);const r=j=>.04*(1-.8*j/N),l=[],t=new THREE.CylinderGeometry(r(i),r(i+1),L*1.06,8);t.rotateZ(-Math.PI/2);t.scale(-1,1,-1);t.translate(-L/2,0,0);l.push(t);
          for(let j=0;j<(i?3:1);j++){const n=.28+R()*.35,g=new THREE.CylinderGeometry(.003,.011,n,5);g.translate(0,n/2,0);g.rotateX((R()-.5)*2.6);g.rotateZ(.5+R()*.8);g.translate(-L*R(),0,0);l.push(g)}s.add(new THREE.Mesh(merge(l),bm));
          if(leaf&&i>1)for(let j=0;j<4;j++){const g=new THREE.Mesh(leaf.geometry,leaf.material);g.userData.keep=1;g.scale.setScalar(.8+R()*.6);g.position.set(-L*(j*.25+R()*.2),-.02,(R()-.5)*.06);g.rotation.set((R()-.5)*2.2,R()*6.3,1.2+R()*1.1);s.add(g)}}
        w.position.set(p.x,T.g(p.x,p.q.s),-p.q.s);w.scale.x=p.q.side;w.rotation.y=-T.ang(p.q.s);add(p,[w])}};
    for(const p of this.l)if(!p.m)one(p);this.one=one}
  draw(p,near){const an=T.ang(p.b[0]?p.b[0].s:p.q.s);p.m.forEach((m,i)=>{m.visible=near;if(!near)return;const b=p.b[i];
      if(!b){for(const s of p.seg)s.rotation.y=-p.a/p.seg.length*1.25;return}
      m.position.set(b.x,b.y,-b.s);if(p.q.k==='log'){m.rotation.set(-Math.atan(T.g(b.x,b.s-.5)-T.g(b.x,b.s+.5)),-an-p.q.from*.4,0,'YXZ');m.children[0].rotation.z=b.rz}else{m.rotation.set(b.rx,-an*.5,b.rz,'YXZ');if(b.y<T.g(T.cx(b.s),b.s)-14)m.visible=false}})}
}
