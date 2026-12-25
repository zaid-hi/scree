// Boost cans: small ones near the riding line, bigger bottles where you have to work for them.
// Where they sit is worked out from the trail with a fixed random list, so every player gets the same ones.
const CAN={small:.45,back:4,burst:.8}; // how much a small one fills, seconds until it is back, seconds of free push from a big one
const canSpots=()=>{const R=rng(733),L=[],D=TRAIL;
  const room=s=>Math.min(...T.shut.map(z=>s<z[0]?z[0]-s:s>z[1]?s-z[1]:-1)); // metres to the nearest trap, jump or drop zone
  const apart=(s,l)=>Math.min(999,...l.map(c=>Math.abs(c.s-s))),ok=s=>T.open(s)&&!D.bats.some(b=>Math.abs(b-s)<12);
  // nothing solid at the can or on the way through it, and no rock poking up under it
  const clear=(s,e)=>{const x=T.atE(s,e),ride=clamp(e,-1.25,1.25);let good=true;T.near(s,o=>{if(Math.hypot(o.x-x,o.s-s)<o.r+(Math.abs(e)>1.5?1.1:.6))good=false});
    for(let d=-8;d<=6&&good;d+=.5){const X=T.atE(s+d,ride);T.near(s+d,o=>{if(Math.hypot(o.x-X,o.s-s-d)<o.r+.6)good=false})}
    for(const o of T.stones)if(good&&o.rad>.3&&Math.hypot(o.x-x,o.s-s)<o.rad+.15)good=false;return good};
  // how early you spot it: from behind the bike your own back hides whatever is dead ahead, so a can across a bend shows best
  const seen=(s,e)=>[40,30,20].filter(d=>{const a=Math.atan2(T.atE(s,e)-T.cx(s-d),d)-T.ang(s-d);return Math.abs(a)>.15&&Math.abs(a)<.62}).length;
  const pick=(es,gap,like)=>{let best=null,top=-1e9;for(let s=60;s<=D.len-34;s++)for(const v of es){const e=R()<.5?v:-v,r=R()*2;if(!ok(s)||room(s)<12||apart(s,L)<gap||s>D.garden[0]&&s<D.garden[1])continue;const q=like(s)+seen(s,e)*4+r;if(q>top&&clear(s,e)){top=q;best={s,e}}}return best};
  // big ones in the air: you only reach them with a proper jump off the lip (Space held up the ramp)
  const J=D.jumps.map(j=>j[0]+j[1]),air=l=>{const s=l+8,e=(R()<.5?-1:1)*.7;L.push({s,e,big:1,air:1,x:T.atE(s,e),y:T.g(T.cx(l-.1),l-.1)+2.65})};air(J[1]);air(J[3]);
  for(let i=0;i<6;i++){const p=pick([.5,.75,1],22,s=>Math.min(130,apart(s,L))/5);if(p)L.push(p)} // small ones, spread out down the hill
  for(let i=0;i<2;i++){const p=pick([1.95,2.1],16,s=>Math.min(200,apart(s,L.filter(c=>c.big)))/10);if(p)L.push({...p,big:1})} // big ones right on the edge of the trail
  if(L.length<10)air(J[2]);
  for(const c of L)if(!c.air){c.x=T.atE(c.s,c.e);c.y=T.g(c.x,c.s)+(c.big?.85:.75)}
  return L.sort((p,q)=>p.s-q.s)};

// ---- how they look: brushed metal, a printed band, a brass valve on the big one
function canModel(big){const H=big?.60:.36,r=big?.104:.088,W=512,h=512,R=rng(big?52:51),mk=()=>{const c=document.createElement('canvas');c.width=W;c.height=h;return[c,c.getContext('2d')]},[cc,g]=mk(),[co,o]=mk();
  const body=big?'#0f3470':'#c3c6c8',Y=v=>h*(1-v); // v: 0 at the bottom, 1 at the top
  g.fillStyle=body;g.fillRect(0,0,W,h);o.fillStyle=big?'rgb(0,95,120)':'rgb(0,84,255)';o.fillRect(0,0,W,h); // green = how rough, blue = how much metal
  for(let i=0;i<(big?70:360);i++){const y=R()*h,a=R();g.fillStyle=a<.5?`rgba(255,255,255,${.03+R()*.05})`:`rgba(20,24,30,${.03+R()*.05})`;g.fillRect(0,y,W,.6+R()*1.2);o.fillStyle=`rgba(0,${a<.5?60:135},${big?120:255},.35)`;o.fillRect(0,y,W,.6+R()*1.6)}
  const band=(a,b,c,ro)=>{g.fillStyle=c;g.fillRect(0,Y(b),W,Y(a)-Y(b));o.fillStyle=`rgb(0,${ro},0)`;o.fillRect(0,Y(b),W,Y(a)-Y(b))};
  const text=(t,v,px,c)=>{g.fillStyle=c;g.font=`800 ${px}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`;g.textAlign='center';g.textBaseline='middle';for(const x of[.25,.75]){g.save();g.translate(W*x,Y(v));g.scale(big?.8:.86,1);g.fillText(t,0,0);g.restore()}};
  if(big){band(.27,.60,'#e9e7df',110);band(.245,.262,'#d8a021',100);band(.608,.625,'#d8a021',100);text('BOOST',.455,104,'#12305f');text('FULL CHARGE',.325,34,'#12305f')}
  else{band(.20,.68,'#df5a16',115);band(.20,.235,'#1b1c1e',120);band(.645,.68,'#1b1c1e',120);text('BOOST',.465,126,'#f6f1e6');text('PRESSURISED  0.45 L',.30,26,'#f6f1e6')}
  for(let i=0;i<46;i++){const x=R()*W,y=R()*h,l=6+R()*26;g.strokeStyle=`rgba(${big?'210,214,220':'70,70,72'},${.12+R()*.3})`;g.lineWidth=.6+R()*1.2;g.beginPath();g.moveTo(x,y);g.lineTo(x+(R()-.5)*l,y+(R()-.5)*l);g.stroke()} // knocks and scratches
  const tx=(c,s)=>{const t=new THREE.CanvasTexture(c);if(s)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.anisotropy=4;return t},map=tx(cc,1),orm=tx(co);
  const mat=new THREE.MeshStandardMaterial({map,roughnessMap:orm,metalnessMap:orm,metalness:1,roughness:1,emissive:'#ffffff',emissiveMap:map,emissiveIntensity:.2,envMapIntensity:1.5});
  // outline from the bottom up, spun round
  const P=big?[[0,.012],[.62,0],[.94,.016],[1,.05],[1,.70],[.97,.76],[.84,.825],[.6,.87],[.3,.892],[.3,.92],[0,.92]]:[[0,.03],[.72,.02],[.86,0],[1,.035],[1,.80],[1.05,.81],[1.05,.835],[.96,.85],[.72,.905],[.42,.935],[.30,.94],[.30,1],[0,1]];
  const lathe=(p,seg)=>{const G=new THREE.LatheGeometry(p.map(([a,b])=>new THREE.Vector2(a*r,b*H)),seg),u=G.attributes.uv,q=G.attributes.position;for(let i=0;i<u.count;i++)u.setY(i,q.getY(i)/H);G.translate(0,-H/2,0);return G};
  const parts=[[lathe(P,big?20:18),mat]];
  if(big){const brass=new THREE.MeshStandardMaterial({color:'#c79a45',metalness:1,roughness:.32,envMapIntensity:1.6,emissive:'#6b4a12',emissiveIntensity:.25}),at=(G,x,y,z)=>G.translate(x,y-H/2,z);
    parts.push([at(new THREE.CylinderGeometry(.025,.032,.1,10),0,H*.92+.04,0),brass]);const k=new THREE.CylinderGeometry(.014,.014,.085,8);k.rotateZ(Math.PI/2);parts.push([at(k,.04,H*.92+.045,0),brass]);
    const w=new THREE.TorusGeometry(.05,.011,6,14);w.rotateX(Math.PI/2);parts.push([at(w,0,H*.92+.098,0),new THREE.MeshStandardMaterial({color:'#a3201a',metalness:.2,roughness:.45,emissive:'#a3201a',emissiveIntensity:.15})])}
  const G=new THREE.Group();for(const[g,m]of parts){const o=new THREE.Mesh(g,m);o.castShadow=o.receiveShadow=true;G.add(o)}G.rotation.order='YXZ';return G}

class Boosts{
  constructor(scene,world){this.eye=world.dome.position;this.t=0;this.P=[];
    const kinds=[canModel(0),canModel(1)],dot=document.createElement('canvas');dot.width=dot.height=64;const g=dot.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.18,'rgba(255,255,255,.42)');q.addColorStop(.5,'rgba(255,255,255,.09)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64);const soft=new THREE.CanvasTexture(dot);
    // (far cans are also drawn a little bigger than they are, or they would only be a few pixels)
    // the sun catching the metal as it turns. Only from further off, so it is a glint and not a glow
    const glint=big=>{const m=new THREE.SpriteMaterial({map:soft,color:new THREE.Color(...(big?[2.6,3.2,4.4]:[4.6,3.2,1.9])),transparent:true,depthWrite:false,fog:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});return new THREE.Sprite(m)};
    // a soft shadow on the ground right under each one, so it is clear where it hangs
    const flat=new THREE.PlaneGeometry(.62,.62);flat.rotateX(-Math.PI/2);const under=new THREE.MeshBasicMaterial({map:soft,color:0,transparent:true,opacity:.62,depthWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
    this.l=canSpots().map((c,i)=>{const m=kinds[c.big?1:0].clone(),f=glint(c.big);m.position.set(c.x,c.y,-c.s);m.visible=f.visible=false;
      const n=T.normal(c.x,c.s,.4),b=new THREE.Mesh(flat,under);b.position.set(c.x+n[0]*.02,T.g(c.x,c.s)+.02,-c.s+n[2]*.02);b.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...n).normalize());b.visible=false;scene.add(m,f,b);return{...c,i,m,f,b,on:true,at:0}});T.cans=this.l;
    // a short puff of vapour
    const G=new THREE.BufferGeometry(),n=this.n=28;G.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));G.setAttribute('p',new THREE.BufferAttribute(new Float32Array(n*2),2));this.puffs=new THREE.Points(G,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{m:{value:soft},c:{value:new THREE.Color(...(TRAIL.snow?[.62,.68,.78]:TRAIL.desert?[.95,.9,.85]:[.55,.58,.58]))}},
      vertexShader:'attribute vec2 p;varying float a;void main(){vec4 q=modelViewMatrix*vec4(position,1.);a=p.y*smoothstep(.8,2.2,-q.z);gl_Position=projectionMatrix*q;gl_PointSize=min(260.,p.x*projectionMatrix[1][1]*420./max(.3,-q.z));}',
      fragmentShader:'uniform sampler2D m;uniform vec3 c;varying float a;void main(){gl_FragColor=vec4(c,texture2D(m,gl_PointCoord).a*a);}'}));this.puffs.frustumCulled=false;this.puffs.visible=false;scene.add(this.puffs)}
  reset(){for(const p of this.l)p.on=true;this.P.length=0}
  puff(p,m){for(let i=0;i<(p.big?28:18);i++){const a=Math.random()*6.283,v=.6+Math.random()*1.5;this.P[i]={x:p.x,y:p.y,z:-p.s,vx:m.vx*.55+Math.cos(a)*v,vy:.3+Math.random()*1.1,vz:-m.vs*.55+Math.sin(a)*v,t:0,l:.28+Math.random()*.3,k:p.big?.2:.15}}}
  // racers: everyone worked out on this computer. got(racer, 'small' or 'big')
  tick(t,racers,got){const dt=clamp(t-this.t,0,.05);this.t=t;
    for(const p of this.l){if(!p.on&&t>=p.at)p.on=true;const d=Math.hypot(p.x-this.eye.x,-p.s-this.eye.z),v=p.on&&d<95;p.m.visible=v;p.f.visible=v&&d>7;p.b.visible=v&&d<45;
      if(v){const y=p.y+Math.sin(t*1.7+p.i)*.05,a=t*1.1+p.i*1.7,k=smooth((d-7)/18)*(1-smooth((d-70)/25)),b=.5+.5*Math.sin(t*2.2+p.i)**3;p.m.position.y=y;p.m.rotation.set(.22,a,0);p.f.position.set(p.x,y+.06,-p.s);p.m.scale.setScalar((p.big?.6:.8)*(1+smooth((d-6)/30)*1.5));p.f.scale.setScalar((p.big?1:.85)*(.4+d/34));p.f.material.opacity=k*b*(TRAIL.snow?.7:.42);const near=d<34;if(p.near!==near){p.near=near;p.m.traverse(o=>{o.castShadow=near})}}
      if(p.on)for(const r of racers){const m=r.sim;if(m.crash||Math.abs(m.s-p.s)>1.4||Math.abs(m.x-p.x)>(p.big?.95:1.15)||(p.air?Math.abs(m.y+.85-p.y)>.95:m.y>p.y+.6))continue;
        const had=m.bst;m.bst=p.big?1:Math.min(1,had+CAN.small);if(r instanceof Cpu)r.fuel=(r.fuel||0)+m.bst-had;else if(p.big)r.free=CAN.burst;p.on=false;p.at=t+CAN.back;if(d<60)this.puff(p,m);got(r,p.big?'big':'small');break}}
    // the free push from a big one: starts once the wheels are down, and Shift costs nothing while it lasts
    for(const r of racers)if(r.free>0){const m=r.sim;if(m.clock!==r.ck){r.ck=m.clock;r.shift=m.boosting}if(m.crash||m.clock<.5){r.free=0;continue}if(!m.ground)continue;r.free-=dt;if(r.shift)m.bst=Math.min(1,m.bst+dt/2.4);else if(m.v>1){const a=5.6*(1-smooth((m.v-18.5)/3))*dt;m.vx+=Math.sin(m.yaw)*a;m.vs+=Math.cos(m.yaw)*a;m.boosting=true}}
    const P=this.P,G=this.puffs.geometry.attributes;if(P.length){for(let i=0;i<this.n;i++){const c=P[i];if(!c||c.t>c.l){G.p.setXY(i,0,0);continue}c.t+=dt;const f=Math.exp(-dt*3),k=c.t/c.l;c.vx*=f;c.vy*=f;c.vz*=f;c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt;G.position.setXYZ(i,c.x,c.y,c.z);G.p.setXY(i,c.k*(1+k*2.6),.5*(1-k)*Math.min(1,k*10))}G.position.needsUpdate=G.p.needsUpdate=true;if(P.every(c=>!c||c.t>c.l))P.length=0}this.puffs.visible=P.length>0}
}

// ---- computer riders
// lean over for a can that is close to the line they are on anyway
Cpu.prototype.fetch=function(ln,jump){const m=this.sim;if(m.bst<.9&&!jump)for(const c of T.cans||[])if(c.on&&!c.big&&c.s>m.s&&c.s<m.s+26&&Math.abs(c.e-ln)<1.7)return clamp(ln,c.e-.55,c.e+.55);return ln};
// spend what the cans gave them, only on an open straight with nothing coming up, and never to run away from you
Cpu.prototype.spend=function(i,dt,gap,jump){const m=this.sim;if(m.clock<.5)this.fuel=0;if(!(this.fuel>0)||i.boost)return;const s=m.s;
  if(m.ground&&!jump&&gap<4&&i.vm>m.v+3&&m.bst>0&&Math.abs(i.steer)<.35&&m.v>5&&m.v<15.5&&![4,12,20,28].some(d=>Math.abs(T.kap(s+d))>.02)&&!TRAIL.lips.some(l=>l>s&&l<s+48)&&!T.hot.some(h=>h.b>s-2&&h.a<s+26)&&Math.abs(s-TRAIL.drop[0])>20){i.boost=true;this.fuel-=dt/2.4}};
