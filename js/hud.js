// Who is where: a live scoreboard, a small map of the trail, and a big map with names (hold Tab, V keeps it open, tap the small one on a phone).
// Everything drawn here lives in #hd. The look is in hud.css.
class Hud{
  constructor(){
    const mk=(t,id,to)=>{const e=document.createElement(t);if(id)e.id=id;if(to)to.append(e);return e};this.mk=mk;
    const h=this.el=mk('div','hd');this.bigE=mk('div','hd-big',h);this.board=mk('ol','hd-board',h);this.map=mk('div','hd-map',h);mk('p','hd-key',h).textContent='Hold Tab for map';
    this.board.setAttribute('aria-label','Positions');for(const e of[this.map,this.bigE]){e.setAttribute('role','img');e.setAttribute('aria-label','Map of the trail')}
    (document.getElementById('hud')||document.body).prepend(h); // first, so messages stay on top
    this.info=null;this.by=new Map();this.order=[];this.held=this.kept=false;this.t=0;this.cls='';
    // the trail laid out flat, with the overall slope to one side removed (same as the trap map)
    const L=T.len,k=(T.cx(L)-T.cx(0))/L;this.Y=s=>T.cx(s)-k*s;this.lo=1e9;this.hi=-1e9;for(let s=0;s<=L;s+=6){const c=this.Y(s);this.lo=Math.min(this.lo,c);this.hi=Math.max(this.hi,c)}
    addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||!this.live())return;if(e.code==='Tab'){e.preventDefault();if(!e.repeat){this.held=true;this.flip()}}else if(e.code==='KeyV'&&!e.repeat)this.big(!this.kept)});
    addEventListener('keyup',e=>{if(e.code==='Tab'&&this.held){this.held=false;this.flip()}});addEventListener('blur',()=>{this.held=false;this.flip()});addEventListener('resize',()=>this.cls='');
    this.map.onpointerdown=e=>{e.preventDefault();this.big(!this.kept)};this.bigE.onpointerdown=e=>{e.preventDefault();this.big(false)}}
  live(){return!!this.info&&!this.el.hidden&&/\b(ride|watch)\b/.test(document.body.className)&&!document.querySelector('.panel:not([hidden])')}
  show(on){this.el.hidden=!on;this.cls=''}
  big(on){this.kept=on;this.flip()}
  flip(){const on=this.held||this.kept;if(on===this.open)return;this.open=on;this.bigE.classList.toggle('on',on);if(on){this.fresh=true;this.tick=0}}
  // ---- race start. info: {riders:[{id,name,color}], me, knockout, gates:[metres]}
  set(info){this.info=info;this.by.clear();this.order=[];this.outs=0;this.t=0;this.tick=0;this.beat=0;this.foc=null;this.cls='';this.held=this.kept=false;this.flip();const mk=this.mk;
    this.el.classList.toggle('ko',!!info.knockout);this.el.classList.toggle('solo',info.riders.length<2);
    this.board.replaceChildren();this.map.innerHTML=this.bigE.innerHTML='<svg aria-hidden="true"></svg>';
    for(const r of info.riders){const me=r.id===info.me,li=mk('li','',this.board),tag=mk('p'),q={id:r.id,me,li,tag,s:undefined,p:undefined,pt:0,i:0,h:new Float32Array(Math.ceil(T.len/2)+2),txt:{},g:NaN,ly:NaN};
      const fill=e=>{const c=[mk('b','',e),mk('i','',e),mk('span','',e),mk('em','',e)];c[2].textContent=r.name.replace(/ \(you\)$/,'');return c};
      q.c=fill(li);q.l=fill(tag);q.dot=mk('u','',this.map);q.line=mk('s','',this.bigE);q.dot2=mk('u','',this.bigE);this.bigE.append(tag);
      for(const e of[li,tag,q.dot,q.dot2,q.line]){e.style.setProperty('--c',r.color);if(me)e.classList.add('me')}
      this.by.set(r.id,q);this.order.push(q)}}
  // Measure fixed controls on a layout or message change, not on every frame.
  tagZones(){
    const get=id=>document.getElementById(id),pop=get('pop'),show=pop.classList.contains('go');
    const key=[innerWidth,innerHeight,document.body.className,this.el.className,this.open,document.fonts.status,
      get('bat').hidden,get('sp').textContent.length,!!get('vs').textContent,get('gate').textContent,get('note').textContent,
      get('hint').hidden?'':get('hint').textContent,show?pop.textContent:''].join('|');
    if(key===this.zoneKey)return this.zones;
    this.zoneKey=key;
    const zones=this.zones=[];
    // Include the space between the clock, progress line and position.
    const plate=getComputedStyle(get('hud'),'::before');
    if(plate.content!=='none'&&plate.display!=='none'){
      const left=parseFloat(plate.left),top=parseFloat(plate.top);
      zones.push({left,top,right:left+parseFloat(plate.width),bottom:top+parseFloat(plate.height)})
    }
    for(const el of document.querySelectorAll('#tm,#pos,#line,#bars,#speed,#cog,#vs,#gate,#hint,#note,#hd-board,#hd-map,#hd-key,#hd-big.on,#touch button,#watching')){
      const b=el.getBoundingClientRect();if(b.height&&b.width)zones.push(b)
    }
    if(show){
      // Reserve the full scale and upward travel of the pickup animation.
      const w=pop.offsetWidth*1.05,h=pop.offsetHeight,y=pop.offsetTop;
      zones.push({left:(innerWidth-w)/2,right:(innerWidth+w)/2,top:y-18,bottom:y+h*1.05})
    }
    return zones
  }
  // ---- sizes come from the stylesheet, so the same code draws a tall map and a wide one
  layout(){this.cls=document.body.className;const m=this.map.getBoundingClientRect(),b=this.board;this.rh=parseFloat(getComputedStyle(b).lineHeight)||26;this.rows=Math.max(3,Math.floor((b.clientHeight+3)/this.rh));this.fresh=true;this.tick=0;
    this.A=m.width?this.trail(this.map,m.width,m.height,m.width>m.height,false):null;this.B=null;for(const q of this.by.values())q.at=q.at2=q.row=''}
  trail(box,w,h,wide,big){const L=T.len,P=big?26:12,len=(wide?w:h)-P*2,k=len/L,x0=big?w*.28:0,cw=big?Math.min(130,w*.24):wide?h:w,ks=Math.min(k*2.6,(cw-(big?16:20))/(this.hi-this.lo)),mid=x0+cw/2,c=(this.lo+this.hi)/2;
    // going down the page, the rider's right is on the left of the map, as on any real map
    const at=s=>{const a=P+Math.max(-6/k,Math.min(L,s))*k,o=(this.Y(Math.max(0,Math.min(L,s)))-c)*ks;return wide?[a,mid+o]:[mid-o,a]},f=v=>v.toFixed(1);
    let d='';for(let s=0;s<=L;s+=4){const p=at(s);d+=(d?'L':'M')+f(p[0])+' '+f(p[1])}
    const bar=(s,n,t,c)=>{const[x,y]=at(s);return wide?`<path d="M${f(x)} ${f(y-n)}V${f(y+n)}" stroke="${c}" stroke-width="${t}"/>`:`<path d="M${f(x-n)} ${f(y)}H${f(x+n)}" stroke="${c}" stroke-width="${t}"/>`},n=big?17:10,
      flag=()=>{const[x,y]=at(L),z=big?5:3.5,m=4;let o='';for(let i=-m;i<m;i++)for(let j=0;j<2;j++)o+=`<rect ${wide?`x="${f(x+(j-1)*z)}" y="${f(y+i*z)}"`:`x="${f(x+i*z)}" y="${f(y+(j-1)*z)}"`} width="${z}" height="${z}" fill="${(i+j)&1?'#0a0d09':'#f1ece0'}"/>`;return o},
      say=(s,t)=>big?`<text x="${f(x0-16)}" y="${f(at(s)[1]+6)}" text-anchor="end">${t}</text>`:'';
    const g=box.firstChild;g.setAttribute('viewBox',`0 0 ${f(w)} ${f(h)}`);
    g.innerHTML=`<g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${d}" stroke="#0a0d09" stroke-width="${big?15:8}"/><path d="${d}" stroke="#f1ece0" stroke-width="${big?7:3.5}"/></g>${bar(0,n,big?8:6,'#0a0d09')+bar(0,n-1.5,big?4:3,'#f1ece0')+say(0,'Start')}${this.info.gates.map((s,i)=>`<g class="gt">${bar(s,n,big?8:6,'#0a0d09')+bar(s,n-1.5,big?4:3,'#ff9a6e')+say(s,'Checkpoint '+(i+1))}</g>`).join('')}${flag()+say(L,'Finish')}`;
    this.outs=-1;return{at,w,h,wide,big,a:x0+(big?-8:5),b:x0+cw+(big?8:-5),x1:x0+cw+(big?26:0)}}
  // riders on the same spot fan out sideways: each takes the free place nearest the trail, and keeps it while it stays free. You always sit on the trail.
  fan(M,k){const put=[],D=M.big?15:10,o=[...this.order].filter(q=>q.on&&!q.out&&q.s!==undefined).sort((a,b)=>b.me-a.me||(b===this.f)-(a===this.f));for(const q of o){const p=M.at(q.s),X=M.wide?p[1]:p[0],A=M.wide?p[0]:p[1],free=(l,d)=>X+l*D>=M.a&&X+l*D<=M.b&&!put.some(u=>Math.hypot(u[0]-X-l*D,u[1]-A)<d);let l=0;
      if(!q.me){const now=q[k]||0,L=[0,1,-1,2,-2,3,-3,4,-4,5,-5];l=L.find(v=>free(v,D*(Math.abs(v)<Math.abs(now)?1.35:.95)))??L.find(v=>free(v,D*.45))??now;if(now&&Math.abs(l)===Math.abs(now)&&free(now,D*.95))l=now}q[k]=l;put.push([X+l*D,A])}}
  // ---- time gaps: when did the rider in front pass the spot where the one behind is now? Steady, because it does not depend on speed.
  mark(q,s,t){if(s===undefined)return;const H=q.h,p=q.p;if(p!==undefined&&s<p-1)q.i=Math.max(0,Math.min(q.i,Math.ceil(s/2)));while(q.i*2<=s&&q.i<H.length){const u=p===undefined||s<=p?1:(q.i*2-p)/(s-p);H[q.i++]=u>0&&u<1?q.pt+(t-q.pt)*u:t}q.p=s;q.pt=t}
  when(q,s){if(!(s>=0)||!q.i)return NaN;const i=s/2|0;if(i>=q.i)return NaN;const a=q.h[i],e=i+1<q.i,b=e?q.h[i+1]:q.pt,z=e?2:Math.max(.01,q.p-i*2);return a+(b-a)*Math.min(1,(s-i*2)/z)}
  gap(q,f){if(!f||q===f||q.s===undefined||f.s===undefined)return NaN;return q.s<=f.s?this.t-this.when(f,q.s):this.when(q,f.s)-this.t}
  say(q,f){if(q.time!==undefined)return(q.time/60|0)+':'+(q.time%60).toFixed(2).padStart(5,'0');if(q.out)return'Out';if(q.down)return'Down';if(!(Math.abs(q.g)>=0))return'';const g=Math.abs(q.g);return g<.05?'0.0s':(q.g<0?'\u2212':'+')+(g<59.95?g.toFixed(1)+'s':(g/60|0)+':'+String(Math.floor(g%60)).padStart(2,'0'))}
  put(q,k,e,v){if(q.txt[k]!==v){q.txt[k]=v;e.textContent=v}}
  // ---- five times a second: order, gaps, rows
  sort(){const o=this.order,c=q=>q.time!==undefined?0:q.out?2:1,first=(a,b)=>{const x=c(a),y=c(b);if(x!==y)return x<y;if(x===0)return a.time<b.time;if(x===2)return a.outN>b.outN;return(a.s??-99)>(b.s??-99)+.3}; // a third of a metre, so riders side by side do not flicker
    for(let i=1;i<o.length;i++)for(let j=i;j>0&&first(o[j],o[j-1]);j--){this.swap=true;const t=o[j];o[j]=o[j-1];o[j-1]=t}}
  slow(){const f=this.f=this.by.get(this.foc),I=this.info;this.sort();const o=this.order.filter(q=>q.on),n=o.length,R=this.rows,nu=this.beat++%2===0||this.fresh||this.swap,fi=Math.max(0,o.indexOf(f)),all=n<=R,from=all?0:Math.max(1,Math.min(n-R+1,fi-(R-2>>1)));
    let outs=0;for(const q of this.order){if(q.out)outs++;if(!q.on&&q.row!=='off'){q.row='off';q.li.className='off';q.tag.className=q.dot.className=q.dot2.className=q.line.className='off'}}
    if(nu){this.swap=false;let hi=-1e9;o.forEach((q,i)=>{if(q===f){hi=0;return}const g=this.gap(q,f);if(!(Math.abs(g-q.g)<.07))q.g=g;if(i<fi&&q.g>0)q.g=0;if(q.g<hi)q.g=hi;else if(q.g>=hi)hi=q.g})} // rows ahead are never plus, rows behind never minus, and gaps only grow down the list
    o.forEach((q,i)=>{const t=this.say(q,f),p=String(i+1);this.put(q,'n',q.c[0],p);this.put(q,'g',q.c[3],t);if(this.open){this.put(q,'n2',q.l[0],p);this.put(q,'g2',q.l[3],t)}
      const vis=all||i===0||i>=from&&i<from+R-1,slot=all||i===0?i:Math.max(1,Math.min(R-1,i-from+1)),st=(q.me?'me ':'')+(q===f?'foc ':'')+(q.out?'out ':'')+(q.down?'down ':''),row=slot+(vis?'':'x')+st;
      if(q.row!==row){q.row=row;q.li.className=st+(vis?'':'off');q.li.style.transform=`translateY(${slot*this.rh}px)`;q.dot.className=q.dot2.className=q.tag.className=q.line.className=st}});
    if(I.gates.length&&outs!==this.outs){this.outs=outs;for(const m of[this.map,this.bigE])m.querySelectorAll('.gt').forEach((g,i)=>g.style.opacity=i<outs?.4:1)}
    if(this.A)this.fan(this.A,'la');if(this.open&&this.B){this.fan(this.B,'lb');this.names(o)}}
  // names sit in one column beside the trail. Each wants to be level with its dot; bunched ones share the space around their middle and never touch.
  names(o){const B=this.B,H=this.lh,l=o.filter(q=>!q.out&&q.s!==undefined).reverse(),n=l.length,b=[];l.forEach((q,i)=>{b.push([B.at(q.s)[1]-i*H,1]);while(b.length>1&&b[b.length-2][0]>b[b.length-1][0]){const[y,c]=b.pop(),a=b[b.length-1];a[0]=(a[0]*a[1]+y*c)/(a[1]+c);a[1]+=c}});
    let i=0;for(const[y,c]of b){const z=Math.max(H/2+4,Math.min(B.h-(n-.5)*H-4,y));for(let k=0;k<c;k++,i++)l[i].lt=z+i*H}}
  // ---- every frame. st: {foc, t: race clock in seconds, riders:[{id,s,out,time,down}]}
  draw(real,st){if(!this.info||this.el.hidden)return;if(this.cls!==document.body.className){if(this.cls&&this.kept){this.kept=false;this.flip()}this.layout()}
    if(this.open&&!this.B){const r=this.bigE.getBoundingClientRect();this.B=this.trail(this.bigE,r.width,r.height,false,true);this.lh=parseFloat(getComputedStyle(this.bigE).lineHeight)||26;this.tick=0;this.fresh=true;for(const q of this.by.values()){q.at2='';q.tag.style.maxWidth=r.width-this.B.x1-8+'px'}}
    for(const q of this.by.values())q.on=false;let mv=false;
    for(const r of st.riders){const q=this.by.get(r.id);if(!q)continue;q.on=true;if(r.s!==q.s)mv=true;q.s=r.s;q.time=r.time;q.down=r.down;const out=r.out&&r.time===undefined;if(out&&!q.out)q.outN=++this.nOut||(this.nOut=1);q.out=out}
    if(st.t!==undefined)this.t=st.t;else if(mv)this.t+=real;for(const r of st.riders){const q=this.by.get(r.id);if(q&&!q.out)this.mark(q,r.s,this.t)}
    if(st.foc!==this.foc){this.foc=st.foc;this.tick=0;this.fresh=true}
    if((this.tick-=real)<=0){this.tick=.2;this.slow();this.fresh0=this.fresh;this.fresh=false}else this.fresh0=false;
    const e=1-Math.exp(-real*9);
    for(const q of this.order){if(!q.on||q.s===undefined)continue;
      if(this.A){const p=this.A.at(q.s);q.oa=this.fresh0||!(Math.abs(q.oa)>=0)?q.la||0:q.oa+((q.la||0)-q.oa)*e;p[this.A.wide?1:0]+=q.oa*10;const v=`translate(${Math.round(p[0]*4)/4}px,${Math.round(p[1]*4)/4}px)`;if(v!==q.at){q.at=v;q.dot.style.transform=v}}
      if(this.open&&this.B&&!q.out){const p=this.B.at(q.s);q.ob=this.fresh0||!(Math.abs(q.ob)>=0)?q.lb||0:q.ob+((q.lb||0)-q.ob)*e;p[0]+=q.ob*15;const y=q.ly=this.fresh0||!(q.ly>=0)?q.lt:q.ly+(q.lt-q.ly)*e,X=this.B.x1,x=Math.round(p[0]*4)/4,z=Math.round(p[1]*4)/4,ry=Math.round(y*4)/4,v=x+','+z+','+ry;
        if(v!==q.at2){q.at2=v;q.dot2.style.transform=`translate(${x}px,${z}px)`;q.tag.style.transform=`translate(${X}px,${ry}px) translateY(-50%)`;const dx=X-x,dy=ry-z;q.line.style.transform=`translate(${x}px,${z}px) rotate(${Math.atan2(dy,dx).toFixed(4)}rad) scaleX(${Math.hypot(dx,dy).toFixed(1)})`}}}}
}
