// Placing your own trap: a small map of the whole trail, and the real trail seen from above. Drag a trap onto either one.
const ICON={rock:'<path d="M4 23 8 13l7-5 8 4 5 11z"/>',log:'<rect x="3" y="11" width="22" height="10" rx="5"/><ellipse cx="24.5" cy="16" rx="4" ry="5.6" fill="#0e110d" stroke="currentColor" stroke-width="2"/>',boulder:'<circle cx="16" cy="16" r="11"/>',
  branch:'<path d="M4 28C6 14 14 7 28 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><ellipse cx="15" cy="7" rx="5" ry="2.4" transform="rotate(-50 15 7)"/><ellipse cx="22" cy="12" rx="5" ry="2.4" transform="rotate(40 22 12)"/><ellipse cx="9" cy="13" rx="4" ry="2" transform="rotate(-80 9 13)"/>',fall:'<circle cx="8" cy="21" r="5"/><circle cx="19" cy="23" r="4"/><circle cx="15" cy="12" r="4.5"/><circle cx="26" cy="14" r="3.4"/>'};
class Plant{
  // x: scene, cam, fx, world, traps, changed(q)
  constructor(x){this.x=x;this.q=null;this.vs=60;this.to=60;this.on=false;this.finger=null;const $=i=>document.getElementById(i);this.$=$;
    // ---- the map: the trail laid on its side, start on the left
    const L=T.len,tilt=(T.cx(L)-T.cx(0))/L,Y=this.Y=s=>T.cx(s)-tilt*s;let lo=1e9,hi=-1e9;for(let s=0;s<=L;s+=6){const c=Y(s);lo=Math.min(lo,c);hi=Math.max(hi,c)}const pad=34,H=hi-lo+pad*2,d=(a,b)=>{let o='';for(let s=a;s<b+3;s+=3)o+=(o?'L':'M')+Math.min(s,b).toFixed(1)+' '+(Y(Math.min(s,b))-lo+pad).toFixed(1);return o};
    this.lo=lo-pad;const m=$('mini');m.setAttribute('viewBox',`-40 0 ${L+80} ${H.toFixed(0)}`);const shut=[...T.shut].map(z=>[Math.max(0,z[0]),Math.min(L,z[1])]).sort((a,b)=>a[0]-b[0]);
    const jump=[...TRAIL.jumps,...TRAIL.gaps].map(j=>{const s=j[0]+j[1];return`<path d="M${s-9} ${Y(s)-this.lo-17}h18l-4 -11z" fill="#c3beb0"/>`}).join('');
    m.innerHTML=`<path d="${d(0,L)}" fill="none" stroke="#0a0d09" stroke-width="22" stroke-linejoin="round" stroke-linecap="round"/><path d="${d(0,L)}" fill="none" stroke="#f1ece0" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/>${shut.map(z=>`<path d="${d(z[0],z[1])}" fill="none" stroke="#6d6a5f" stroke-width="12"/>`).join('')}${jump}<g id="m-eye"><circle r="19" fill="none" stroke="#f1ece0" stroke-width="3"/></g><g id="m-pin" cursor="grab"><circle r="24" fill="#e2592a"/><g id="m-ico" transform="translate(-16 -16)" fill="#140a05" color="#140a05"></g></g>`;
    $('kit').replaceChildren(...KIT.map((k,i)=>{const b=document.createElement('button');b.innerHTML=`<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">${ICON[k.k]}</svg>`;const t=document.createElement('span');t.textContent=k.n;b.append(t);b.onpointerdown=e=>this.grab(e,i);b.onclick=e=>{if(!e.detail)this.set(i,...this.here())};return b}));
    this.ring=new THREE.Mesh(new THREE.RingGeometry(.78,.9,48),new THREE.MeshBasicMaterial({color:'#ff7a3c',transparent:true,opacity:.95,depthTest:false,toneMapped:false}));this.ring.rotation.x=-Math.PI/2;this.ring.renderOrder=9;this.ring.visible=false;x.scene.add(this.ring);
    m.addEventListener('pointerdown',e=>{e.preventDefault();const pin=this.q&&e.target.closest('#m-pin');this.follow(e,v=>{const s=this.mapS(v);if(pin)this.move(s,this.q[2]);else this.to=clamp(s,20,L-10)},()=>pin&&this.settle())});
    $('c').addEventListener('pointerdown',e=>{if(!this.on)return;e.preventDefault();const g=this.ground(e);if(this.q&&g&&Math.hypot(g[0]-this.q[1],g[1]-this.q[2])<2.6)this.follow(e,v=>{const g=this.ground(v);if(g)this.move(...g)},()=>this.settle());else{let y=e.clientY;this.follow(e,v=>{this.to=clamp(this.to+(v.clientY-y)*.05,20,L-10);y=v.clientY},()=>{})}});
    $('c').addEventListener('wheel',e=>{if(this.on)this.to=clamp(this.to-e.deltaY*.04,20,L-10)},{passive:true})}
  // one finger drags at a time, and other fingers cannot move or drop what it holds
  follow(e,mv,up){if(this.finger!==null)return;const id=this.finger=e.pointerId,m=v=>{if(v.pointerId===id&&this.finger===id)mv(v)},u=v=>{if(v.pointerId!==id)return;removeEventListener('pointermove',m);removeEventListener('pointerup',u);removeEventListener('pointercancel',u);if(this.finger===id){this.finger=null;up(v)}};addEventListener('pointermove',m);addEventListener('pointerup',u);addEventListener('pointercancel',u);mv(e)}
  // take a trap from the tray
  grab(e,i){e.preventDefault();if(this.finger!==null)return;const g=this.$('ghost'),was=this.q&&[...this.q],x0=e.clientX,y0=e.clientY;let far=false,ok=false;g.innerHTML=`<svg viewBox="0 0 32 32" fill="currentColor">${ICON[KIT[i].k]}</svg>`;
    this.follow(e,v=>{if(!far&&Math.hypot(v.clientX-x0,v.clientY-y0)<8)return;far=true;g.hidden=false;g.style.transform=`translate(${v.clientX}px,${v.clientY}px)`;const r=this.$('mini').getBoundingClientRect(),at=this.over(v,r)?[this.mapS(v),was?was[2]:.6]:document.elementFromPoint(v.clientX,v.clientY)===this.$('c')?this.ground(v):null;ok=!!at;if(at){if(!this.q||this.q[0]!==i){this.q=[i,at[0],at[1]];this.lift()}this.move(...at)}},
      ()=>{g.hidden=true;if(!far)this.set(i,...(this.q?this.q.slice(1):this.here()));else if(ok)this.settle();else if(was)this.set(...was);else this.clear()})}
  over(v,r){return v.clientX>r.left-10&&v.clientX<r.right+10&&v.clientY>r.top-6&&v.clientY<r.bottom+10}
  here(){return[this.vs,this.q?this.q[2]:.6]}
  mapS(v){const m=this.$('mini'),p=new DOMPoint(v.clientX,v.clientY).matrixTransform(m.getScreenCTM().inverse());let b=0,bd=1e9;for(let s=0;s<=T.len;s+=4){const d=(s-p.x)**2+(this.Y(s)-this.lo-p.y)**2;if(d<bd){bd=d;b=s}}return b}
  // the spot on the trail under the pointer
  ground(v){const c=this.x.cam,o=c.position,d=new V3(v.clientX/innerWidth*2-1,1-v.clientY/innerHeight*2,.5).unproject(c).sub(o).normalize();for(let t=1;t<70;t+=.25){const x=o.x+d.x*t,y=o.y+d.y*t,s=-(o.z+d.z*t);if(y<T.g(x,s))return[s,T.e(x,s)]}return null}
  move(s,e){const f=T.fit(clamp(s,0,T.len));if(f===null)return;this.q[1]=f;this.q[2]=clamp(e,-1.35,1.35);if(Math.abs(f-this.vs)>9)this.to=f;this.lift();this.show()}
  lift(){if(this.p){this.x.traps.drop(this.p);this.p=null}}
  settle(){if(!this.q)return;this.lift();this.to=this.q[1];const e=this.q[2];if(Math.abs(e)<.12)this.q[2]=e<0?-.12:.12;this.p=this.x.traps.add(kitTrap(...this.q,-1,'Your own'));this.wait=.35;this.show();this.x.changed([...this.q])}
  set(i,s,e){this.lift();this.q=[i,s,e];this.move(s,e);this.settle()}
  clear(tell=true){this.lift();this.q=null;this.show();if(tell)this.x.changed(null)}
  show(){const q=this.q,$=this.$,P=s=>`translate(${s.toFixed(1)} ${(this.Y(s)-this.lo).toFixed(1)})`;$('m-pin').style.display=q?'':'none';if(q){$('m-pin').setAttribute('transform',P(q[1]));$('m-ico').innerHTML=ICON[KIT[q[0]].k]}
    $('pl-info').textContent=q?`${KIT[q[0]].n}, ${Math.round(q[1])} m down, ${Math.abs(q[2])<.35?'in the middle':q[2]<0?'on the left':'on the right'}. ${KIT[q[0]].t}.`:'Grey parts of the map are off limits: the start, jumps and spots that already have something.';
    $('pl-del').hidden=!q;$('pl-ok').textContent=q?'Hide it':'Back';[...$('kit').children].forEach((b,i)=>b.setAttribute('aria-pressed',!!q&&q[0]===i))}
  open(q){this.on=true;this.mb=this.x.fx.mb;this.x.fx.mb=0;this.q=q?[...q]:null;this.vs=this.to=q?q[1]:T.fit(T.len*.3);this.cut=true;this.x.world.place(this.vs,true);if(q)this.settle();else this.show()}
  close(){if(!this.on)return;this.on=false;this.finger=null;this.x.fx.mb=this.mb;this.lift();this.ring.visible=false;this.$('ghost').hidden=true}
  key(c){const d={ArrowRight:[4,0],ArrowLeft:[-4,0],ArrowUp:[0,-.25],ArrowDown:[0,.25]}[c];if(!d)return false;if(!this.q){this.to=clamp(this.to+d[0]*2,20,T.len-10);return true}let s=this.q[1]+d[0];if(d[0])for(let i=0;i<40&&!T.open(s);i++)s+=Math.sign(d[0])*2;this.move(s,this.q[2]+d[1]);this.settle();return true}
  draw(real){const{cam,fx,world,traps}=this.x,h=Math.min(real,.04);this.vs=this.cut?this.to:lerp(this.vs,this.to,1-Math.exp(-real*7));const s=this.vs,p=this.p;
    if(p){if(this.wait>0)this.wait-=real;else if(p.q.k!=='rock'){if(p.t<0)p.t=0;p.t+=h;if(p.t<4.5){traps['do_'+p.q.k](p,p.t,h,[],{s:-99,v:0,crash:0},[]);if(p.b.length)traps.sync(p,h)}}if(p.m)traps.draw(p,true)}
    const g=T.g(T.cx(s),s),a=T.ang(s),tall=innerHeight>innerWidth,H=tall?9:6.6,B=tall?6:5.4;cam.position.set(T.cx(s)-Math.sin(a)*B,g+H,-(s-Math.cos(a)*B));cam.up.set(0,1,0);cam.lookAt(T.cx(s)+Math.sin(a)*1.2,g,-(s+Math.cos(a)*1.2));cam.fov=52;cam.setViewOffset(innerWidth,innerHeight,0,innerHeight*(tall?.2:.17),innerWidth,innerHeight);cam.updateProjectionMatrix();cam.updateMatrixWorld();
    const r=this.ring;r.visible=!!this.q;if(this.q){const x=T.atE(this.q[1],this.q[2]);r.position.set(x,T.g(x,this.q[1])+.12,-this.q[1]);r.scale.setScalar(1+.06*Math.sin(uTime.value*4))}
    this.$('m-eye').setAttribute('transform',`translate(${s.toFixed(1)} ${(this.Y(s)-this.lo).toFixed(1)})`);if(this.cut){fx.cut();this.cut=false}return s}
}
