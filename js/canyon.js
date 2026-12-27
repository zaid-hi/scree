// Red Canyon: rock walls, desert floor and plants. Only for the eye: nothing here is read by the bike.
// Loaded before world.js, which calls CANYON.look (ground shader), CANYON.dress (plants, boulders) and CANYON.edges (the trail's edges).
const CANYON=(()=>{
  const D=MAPS.canyon,CL=D.cliff.toFixed(1),SUNV=(l=>D.sun.map(v=>(v/l).toFixed(4)).join(','))(Math.hypot(...D.sun));
  // layers of rock: the same everywhere, so a wall, the next wall and a cliff further off all show the same beds at the same height.
  // sy = height, bent a little and dipping gently. band = colour of the bed, SD = how far a hard bed sticks out compared with just above it
  const STRATA=(wp,gnd)=>`float sy=vWp.y+${wp}+dot(q,vec2(.03,.017));vec4 SB=texture2D(nl,vec2(.618,sy/41.)),SC=texture2D(nl,vec2(.137,sy/6.1));${gnd?'float syw=fwidth(sy),SD=0.;if(wall>0.)SD=(textureLod(nl,vec2(.137,(sy+.14)/6.1),log2(syw*42.)).r-SC.r)*wall*mix(1.,.16,smoothstep(.46,.66,SB.r));':'float SD=texture2D(nl,vec2(.137,(sy+.14)/6.1)).r-SC.r;'}
      vec3 band=mix(vec3(.84,.54,.375),vec3(1.03,.72,.49),smoothstep(.25,.75,SB.r));band=mix(band,vec3(1.12,.92,.71),smoothstep(.62,.70,SB.a)*.45)*mix(.92,1.04,SC.a);`;
  const look={rutN:1.35,nor:1.7,
    // which ground goes where. al = metres from the middle of the worn line, sl = how steep, rk = bare rock
    map:`
      vec2 q=vWp.xz;vec3 Ng=normalize(vWn),px=dFdx(vWp),py=dFdy(vWp);float sl=1.-Ng.y;vec2 u0=q/2.1,u1=mat2(.8,.6,-.6,.8)*q/1.5,u2=mat2(.6,-.8,.8,.6)*q/2.7;
      vec4 N1=texture2D(nl,q/4.3),N2=texture2D(nl,q.yx/.83+.37),RT=texture2D(nt,vec2(vMix.x/3.2+.5,vTr.x/38.)),RL=texture2D(nl,vec2(vMix.x/11.+.31,vTr.x/97.));
      float al=abs(vMix.x),en=(N1.r-.5)*1.5+(N2.r-.5)*.6,hw=mix(.50,1.45,vTr.z),line=1.-smoothstep(hw-.15,hw+.6,al+en*.7);
      // rock wherever sand could not lie, and as bare slabs here and there on the flat
      float rk=max(smoothstep(.17,.31,sl+(N2.r-.5)*.08)*max(smoothstep(1.7,3.2,al),smoothstep(.50,.68,sl)),smoothstep(.57,.70,vMac*.6+N1.a*.4)*smoothstep(3.5,7.,al));rk=smoothstep(.12,.88,rk);
      float rut=RT.g*(1.-smoothstep(.6,2.,al))*vTr.w,rill=RL.g*smoothstep(1.3,2.6,al)*(1.-smoothstep(8.,13.,al))*(1.-rk);
      float sand=clamp(line*.9*smoothstep(.40,.66,N1.a)+smoothstep(.56,.72,N1.r*.6+N2.r*.4)*(1.-line)*.8,0.,1.),crust=smoothstep(.55,.85,vMix.y+en*.5)*(1.-sand)*smoothstep(2.4,5.,al);
      vec4 w=vec4(1.-sand-crust,sand,crust,0.)*(1.-rk);w.w=rk;vec2 dx=px.xz,dy=py.xz,a,b;vec3 h0=vec3(0.),h1=h0,h2=h0,h3=h0,c0=h0,c1=h0,c2=h0,c3=h0,n0=h0,n1=h0,n2=h0,rkP=h0,t;
      if(w.x>=.02){a=dx/2.1;b=dy/2.1;vec3 u=vec3(u0,0);h0=textureGrad(gh,u,a,b).rgb;c0=textureGrad(gd,u,a,b).rgb*vec3(${D.tint[0]});n0=textureGrad(gn,u,a,b).xyz*2.-1.;}
      if(w.y>=.02){a=mat2(.8,.6,-.6,.8)*dx/1.5;b=mat2(.8,.6,-.6,.8)*dy/1.5;vec3 u=vec3(u1,1);h1=textureGrad(gh,u,a,b).rgb;c1=textureGrad(gd,u,a,b).rgb*vec3(${D.tint[1]});n1=textureGrad(gn,u,a,b).xyz*2.-1.;}
      if(w.z>=.02){a=mat2(.6,-.8,.8,.6)*dx/2.7;b=mat2(.6,-.8,.8,.6)*dy/2.7;vec3 u=vec3(u2,2);h2=textureGrad(gh,u,a,b).rgb;c2=textureGrad(gd,u,a,b).rgb*vec3(${D.tint[2]});n2=textureGrad(gn,u,a,b).xyz*2.-1.;}
      // the rock is laid on from above where it is flat and from the two sides where it is steep, mixed where they meet, so it never stretches and no join shows
      if(w.w>=.02){float wt=smoothstep(.42,.30,sl);vec2 an=abs(Ng.xz);float bx=smoothstep(-.16,.16,(an.x-an.y)/(an.x+an.y+.0001));vec3 pw=vec3(wt,(1.-wt)*bx,(1.-wt)*(1.-bx));pw*=step(.03,pw);pw/=pw.x+pw.y+pw.z;
        if(pw.x>0.){vec3 u=vec3(q/5.2+.37,3);a=dx/5.2;b=dy/5.2;c3+=textureGrad(gd,u,a,b).rgb*pw.x;t=textureGrad(gn,u,a,b).xyz*2.-1.;rkP+=vec3(t.x,0.,-t.y)*pw.x;}
        if(pw.y>0.){vec3 u=vec3(vWp.zy/${CL},3);a=px.zy/${CL};b=py.zy/${CL};c3+=textureGrad(gd,u,a,b).rgb*pw.y;t=textureGrad(gn,u,a,b).xyz*2.-1.;rkP+=vec3(0.,-t.y,t.x*sign(Ng.x))*pw.y;}
        if(pw.z>0.){vec3 u=vec3(vWp.xy/${CL},3);a=px.xy/${CL};b=py.xy/${CL};c3+=textureGrad(gd,u,a,b).rgb*pw.z;t=textureGrad(gn,u,a,b).xyz*2.-1.;rkP+=vec3(-t.x*sign(Ng.z),-t.y,0.)*pw.z;}
        float l3=dot(c3,vec3(.4,.4,.2));h3=vec3(clamp(l3*1.6,0.,1.),.9,.55+.45*smoothstep(.06,.34,l3));c3*=vec3(${D.tint[3]});} // the rock's height and hollows are read off its colour: one picture fewer to fetch per pixel
      vec4 hh=vec4(h0.r,h1.r*.9,h2.r,h3.r)+w*2.6;hh*=step(.02,w);float mxh=max(0.,max(max(hh.x,hh.y),max(hh.z,hh.w))-.42);hh=max(hh-mxh,0.);w=hh/(hh.x+hh.y+hh.z+hh.w);
      float mac=.62+.76*vMac,rg=mix(max(h0.g*w.x+h1.g*w.y+h2.g*w.z,.86),.96,w.w),ao=h0.b*w.x+h1.b*w.y+h2.b*w.z+h3.b*w.w,wall=smoothstep(.3,.6,sl);
      ${STRATA('(textureLod(nl,q/113.+.4,3.5).r-.5)*5.',1)}
      // dark streaks where water runs down the face
      float streak=0.;if(sl>.4)streak=smoothstep(.52,.78,textureLod(nl,vec2((q.x+q.y)/2.9,sy/70.),log2(max(fwidth(q.x+q.y)*88.,syw*3.7))).a)*smoothstep(.4,.7,sl);
      vec3 rock=c3*band*mix(1.,.52,streak*.7)*mix(1.,.7,smoothstep(.0,.045,SD)*.45)*mix(1.,mac,.3);
      vec3 soil=(c0*w.x+c1*w.y+c2*w.z)/max(1.-w.w,.001)*mix(1.,mac,.6);
      // dry cracks in the hard packed line and in bare sand
      float pxs=length(dx)+length(dy),ckm=clamp(line*.9+w.y*.8-rut*2.,0.,1.)*smoothstep(.40,.58,N1.r)*clamp(.026/pxs-.3,0.,1.),ck=0.;
      if(ckm>.07){vec2 vg=(q+(N2.rg-.5)*.22)*6.3,ip=floor(vg),fp=fract(vg);float d1=8.,d2=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(float(i),float(j)),p=ip+o,r=o+fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453)-fp;float d=dot(r,r);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}
        ck=(1.-smoothstep(.02,.09,sqrt(d2)-sqrt(d1)))*ckm;}
      soil*=mix(1.,.66,rut)*mix(1.,.42,ck);soil=mix(soil,vec3(.52,.35,.225)*(.66+.6*N2.r),line*(1.-rut)*.30*smoothstep(.2,.6,N1.r+.15));
      // channels washed out by rain run down beside the trail
      soil*=mix(vec3(1.),vec3(.70,.60,.54),min(1.,rill*1.6));
      // sand and dirt lying up on the rock are made of that rock
      soil*=mix(vec3(1.),min(band,vec3(1.,.74,.52))*1.05,smoothstep(4.,9.,al)*.6)*mix(vec3(1.),vec3(.84,.74,.68),w.y/max(1.-w.w,.001)*(1.-line));
      diffuseColor.rgb=(soil*(1.-w.w)+rock*w.w)*mix(.55,1.,ao);totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.06,.09,.16)*(.5+.5*Ng.y)+vec3(.15,.085,.05)*(1.-Ng.y)*.6);`,
    norm:`
      vec3 nn=n0*w.x;n1.xy=n1.xy*mat2(.8,.6,-.6,.8);n2.xy=n2.xy*mat2(.6,-.8,.8,.6);nn+=n1*w.y+n2*w.z;vec3 sd_=vec3(sqrt(1.-vTr.y*vTr.y),0.,vTr.y);
      vec3 nb=normalize(Ng+vec3(nn.x,0.,-nn.y)*1.7+rkP*w.w*1.5-vec3(0.,SD*6.2*w.w,0.)+sd_*((RT.b-.5)*step(.001,rut)*1.35*min(1.,rut*3.)+(RL.b-.5)*step(.001,rill)*1.2*min(1.,rill*3.)));
      normal=normalize((viewMatrix*vec4(mix(Ng,nb,smoothstep(-.05,.22,dot(Ng,vec3(${SUNV})))*.85+.15),0.)).xyz);`};

  // ---- small helpers for shapes made here
  const nrm=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l]},crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  // one picture holds every leaf: 0 sagebrush, 1 juniper, 2 rabbitbrush in flower, 3 bare dead twigs, and a strip of bark down the right edge
  const TS=244/512,TU=i=>[(i%2)*248/512,(i>>1)*248/512],BARK=[498/512,510/512];
  const atlas=()=>{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d',{willReadFrequently:true}),R=rng(4410),pick=l=>l[R()*l.length|0];g.lineCap='round';
    const tile=(i,fn)=>{g.save();g.translate((i%2)*248,(i>>1)*248);g.beginPath();g.rect(0,0,244,244);g.clip();fn();g.restore()};
    const twig=(x,y,a,L,w,col,leaf,d=0)=>{const n=Math.max(3,L/9|0);for(let k=0;k<n;k++){const nx=x+Math.cos(a)*L/n,ny=y+Math.sin(a)*L/n;g.strokeStyle=col;g.lineWidth=Math.max(.9,w*(1-k/n*.6));g.beginPath();g.moveTo(x,y);g.lineTo(nx,ny);g.stroke();x=nx;y=ny;a+=(R()-.5)*.4;if(leaf)leaf(x,y,a,d,k/n);
        if(d<2&&k>0&&R()<(d?.5:.75))twig(x,y,a+(R()<.5?-1:1)*(.45+R()*.7),L*(.38+R()*.3)*(1-k/n*.5),w*.6,col,leaf,d+1)}};
    tile(0,()=>{const G=['#7f856a','#6d7459','#8d9076','#5f674e','#9b9c82'];for(let s=0;s<11;s++)twig(122+(R()-.5)*30,246,-1.5708+(R()-.5)*1.5,120+R()*110,3.4,'#6f6050',(x,y,a,d,t)=>{if(t<.12&&!d)return;for(let l=0;l<5;l++){const ll=8+R()*11;g.fillStyle=pick(G);g.save();g.translate(x+(R()-.5)*7,y+(R()-.5)*7);g.rotate(a+(R()-.5)*2.4);g.beginPath();g.ellipse(ll/2,0,ll/2,1.9+R()*1.6,0,0,7);g.fill();g.restore()}})});
    tile(1,()=>{const G=['#34432a','#42522f','#2a3822','#4c5a34','#3a4a2b','#566238'];for(let s=0;s<9;s++)twig(122+(R()-.5)*26,246,-1.5708+(R()-.5)*1.45,125+R()*105,3.2,'#5a4a3c',(x,y,a,d,t)=>{if(t<.1&&!d)return;for(let l=0;l<5;l++){const la=a+(R()-.5)*2.2,ll=7+R()*9,X=x+(R()-.5)*6,Y=y+(R()-.5)*6;g.strokeStyle=pick(G);g.lineWidth=3.2+R()*2.6;g.beginPath();g.moveTo(X,Y);g.lineTo(X+Math.cos(la)*ll,Y+Math.sin(la)*ll);g.stroke()}if(R()<.03){g.fillStyle='#7f8ea0';g.beginPath();g.arc(x,y,2.4,0,7);g.fill()}})});
    tile(2,()=>{const G=['#6f7c44','#84894e','#5f6d3a','#8f8c50'],Y=['#c9a02a','#d9b43a','#b08a1e','#e0bf4a','#bf9624'];for(let s=0;s<34;s++){let x=122+(R()-.5)*34,y=246,a=-1.5708+(R()-.5)*1.25;const L=130+R()*100,n=9;for(let k=0;k<n;k++){const nx=x+Math.cos(a)*L/n,ny=y+Math.sin(a)*L/n;g.strokeStyle=pick(G);g.lineWidth=2.1;g.beginPath();g.moveTo(x,y);g.lineTo(nx,ny);g.stroke();x=nx;y=ny;a+=(R()-.5)*.12;if(k>2&&R()<.5){g.fillStyle=pick(G);g.save();g.translate(x,y);g.rotate(a+(R()<.5?-1:1)*.6);g.beginPath();g.ellipse(6,0,6,1.3,0,0,7);g.fill();g.restore()}}
        for(let l=0;l<6;l++){g.fillStyle=pick(Y);g.beginPath();g.arc(x+(R()-.5)*15,y+(R()-.5)*11,2.2+R()*2.6,0,7);g.fill()}}});
    tile(3,()=>{for(let s=0;s<8;s++)twig(122+(R()-.5)*24,246,-1.5708+(R()-.5)*1.5,120+R()*110,3.6,pick(['#93857a','#7c6f63','#a59a8e','#6c6157']),null)});
    {const R2=rng(77);g.fillStyle='#b9aa9a';g.fillRect(494,0,18,512);for(let i=0;i<260;i++){g.strokeStyle=pick(['#8f8072','#d6cabc','#a3907c','#6f6257','#c4b5a2']);g.lineWidth=.8+R2()*1.6;const x=494+R2()*18,y=R2()*512;g.beginPath();g.moveTo(x,y);g.lineTo(x+(R2()-.5)*3,y+12+R2()*50);g.stroke()}}
    // where nothing is drawn, keep the plant's own colour, so no dark rim shows when it is seen small
    const im=g.getImageData(0,0,512,512),d=im.data,base=[[118,124,100],[58,72,44],[122,128,66],[140,126,112]];for(let y=0;y<512;y++)for(let x=0;x<512;x++){const i=(y*512+x)*4,a=d[i+3];if(x>=494){d[i+3]=255;continue}const b=base[(x>=248?1:0)+(y>=248?2:0)];if(a<255){const f=a/255;d[i]=d[i]*f+b[0]*(1-f);d[i+1]=d[i+1]*f+b[1]*(1-f);d[i+2]=d[i+2]*f+b[2]*(1-f)}d[i+3]=Math.min(255,a*1.35)}
    const t=new THREE.DataTexture(new Uint8Array(d.buffer),512,512,THREE.RGBAFormat);t.colorSpace=THREE.SRGBColorSpace;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t};
  // a card of leaves: root at p, growing along ax
  const card=(S,R,p,ax,sz,ti,N,col,k0,k1,cross)=>{const[u0,v0]=TU(ti);let w=nrm(crs(ax,nrm([R()-.5,R()-.5,R()-.5])));for(let c=0;c<(cross?2:1);c++){const h=sz*.5,V=(o,f,u,v,k)=>S.v(p[0]+ax[0]*sz*f+w[0]*h*o,p[1]+ax[1]*sz*f+w[1]*h*o,p[2]+ax[2]*sz*f+w[2]*h*o,...N,u0+u*TS,v0+v*TS,k,...col),A=V(-1,-.12,0,1,k0),B=V(1,-.12,1,1,k0),C=V(-1,.88,0,0,k1),E=V(1,.88,1,0,k1);S.f(A,B,C,B,E,C);w=crs(ax,w)}};
  // a round mass of leaves: n cards on a dome of radius r about c. up: how much the cards stand up instead of pointing out
  const blob=(S,R,c,r,n,sz,ti,{up=.5,sq=1,col=[1,1,1],k0=.5,k1=1.05,cross=.5,lo=-.1}={})=>{for(let i=0;i<n;i++){const y=lo+R()*(1-lo),a=R()*6.283,h=Math.sqrt(Math.max(.05,1-y*y)),d=[Math.cos(a)*h,y,Math.sin(a)*h],rr=r*(.4+.6*R()),p=[c[0]+d[0]*rr,c[1]+d[1]*rr*sq,c[2]+d[2]*rr],kk=.8+R()*.4;
      card(S,R,p,nrm([d[0],d[1]+up,d[2]]),sz*(.75+R()*.5),ti,nrm([d[0]*.8,d[1]*.8+.6,d[2]*.8]),col,k0*kk*(.6+.4*Math.max(0,y)),k1*kk,R()<cross)}};
  // a stem or trunk through the points P, radius rad at each
  const tube=(S,R,P,rad,n,col,k=1)=>{let pr=null,e=null;P.forEach((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],d=nrm([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);if(!e)e=nrm(crs(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0]));else{const q=e[0]*d[0]+e[1]*d[1]+e[2]*d[2];e=nrm([e[0]-d[0]*q,e[1]-d[1]*q,e[2]-d[2]*q])}const f=crs(d,e),ring=[];
      for(let j=0;j<=n;j++){const t=j/n*6.283,c=Math.cos(t),s=Math.sin(t),N=[e[0]*c+f[0]*s,e[1]*c+f[1]*s,e[2]*c+f[2]*s],r=rad[i]*(1+.18*Math.sin(t*3+i*1.7));ring.push(S.v(p[0]+N[0]*r,p[1]+N[1]*r,p[2]+N[2]*r,...N,lerp(BARK[0],BARK[1],j/n),.02+.96*i/(P.length-1),k*(.8+.4*R()),...col))}
      if(pr)for(let j=0;j<n;j++)S.f(pr[j],ring[j],pr[j+1],pr[j+1],ring[j],ring[j+1]);pr=ring})};
  const limb=(R,from,dir,L,n,wig=.25)=>{const P=[from];let d=dir.slice();for(let i=1;i<=n;i++){const q=P[i-1];d=nrm([d[0]+(R()-.5)*wig,d[1]+(R()-.5)*wig*.7,d[2]+(R()-.5)*wig]);P.push([q[0]+d[0]*L/n,q[1]+d[1]*L/n,q[2]+d[2]*L/n])}return P};
  const PLANT={
    // sagebrush: a low grey-green dome on a few woody stems. About 0.7 m tall at size 1
    sage(R,dead=0){const S=Shape(),n=5+(R()*3|0);for(let i=0;i<n;i++){const a=i/n*6.283+R(),P=limb(R,[Math.cos(a)*.03,-.04,Math.sin(a)*.03],nrm([Math.cos(a)*.8,.62,Math.sin(a)*.8]),.30+R()*.14,3,.5);tube(S,R,P,[.018,.014,.01,.006],4,[.36,.30,.25],.9)}
      if(dead)blob(S,R,[0,.30,0],.36,15,.36,3,{up:.6,sq:.8,k0:.7,k1:1,cross:.7});else{blob(S,R,[0,.23,0],.41,58,.205,0,{up:.55,sq:.80,k0:.40,cross:.6});blob(S,R,[0,.11,0],.47,34,.19,0,{up:.3,sq:.40,k0:.34,k1:.95,cross:.35});blob(S,R,[0,.22,0],.22,9,.24,3,{up:.4,sq:.7,k0:.6,k1:.9,cross:.2})}return S.done()},
    // rabbitbrush: upright green stems under a cap of yellow flowers
    rabbit(R){const S=Shape();for(let i=0;i<5;i++){const a=i/5*6.283+R(),P=limb(R,[0,-.04,0],nrm([Math.cos(a)*.5,1,Math.sin(a)*.5]),.3,2,.3);tube(S,R,P,[.014,.01,.006],4,[.40,.36,.24],.9)}blob(S,R,[0,.20,0],.34,36,.36,2,{up:1.5,sq:.7,k0:.5,k1:1.1,cross:.6,lo:.0});return S.done()},
    // juniper: a short twisted trunk, a few heavy limbs, dark masses of leaves and a bare grey limb or two. About 1.6 tall and wide at size 1
    juniper(R){const S=Shape(),bark=[.47,.40,.34],lean=[(R()-.5)*.5,1,(R()-.5)*.5],T0=limb(R,[0,-.16,0],nrm(lean),.62+R()*.2,4,.45),top=T0[T0.length-1];tube(S,R,T0,[.118,.10,.088,.076,.06],7,bark);
      const nl_=3+(R()*2|0),leaf=(c,r,n)=>blob(S,R,c,r*.9,n*1.45|0,.245,1,{up:.35,sq:.8,k0:.30,k1:1.05,cross:.7,lo:-.4});
      for(let i=0;i<nl_;i++){const a=i/nl_*6.283+R()*.9,st=T0[1+(R()*3|0)],L=.34+R()*.3,P=limb(R,st,nrm([Math.cos(a),.35+R()*.6,Math.sin(a)]),L,4,.5),e=P[P.length-1],m=P[2];tube(S,R,P,[.05,.042,.034,.026,.014],5,bark);leaf(e,.30+R()*.12,17);leaf([m[0],m[1]+.12,m[2]],.24+R()*.08,10);
        if(R()<.7){const P2=limb(R,m,nrm([Math.cos(a+1.1),.7,Math.sin(a+1.1)]),.34,2,.4);tube(S,R,P2,[.026,.02,.01],4,bark);leaf(P2[2],.26,12)}}
      const P=limb(R,top,nrm([lean[0]*.6,1,lean[2]*.6]),.42,3,.4);tube(S,R,P,[.055,.042,.03,.014],5,bark);leaf(P[3],.34+R()*.08,20);leaf([top[0],top[1]+.05,top[2]],.3,12);
      for(let i=0;i<1+(R()*2|0);i++){const a=R()*6.283,P=limb(R,T0[1+(R()*2|0)],nrm([Math.cos(a),.2+R()*.5,Math.sin(a)]),.55+R()*.35,4,.6);tube(S,R,P,[.036,.028,.02,.012,.004],4,[.72,.68,.63]);const P2=limb(R,P[2],nrm([Math.cos(a+.9),.5,Math.sin(a+.9)]),.28,2,.5);tube(S,R,P2,[.014,.01,.003],3,[.72,.68,.63])}
      return S.done()},
    // a dead juniper: bare silver limbs
    snag(R){const S=Shape(),col=[.70,.66,.61],T0=limb(R,[0,-.16,0],nrm([(R()-.5)*.6,1,(R()-.5)*.6]),.8,4,.5);tube(S,R,T0,[.10,.085,.07,.05,.03],6,col);for(let i=0;i<5;i++){const a=i/5*6.283+R(),P=limb(R,T0[1+(R()*3|0)],nrm([Math.cos(a),.3+R()*.8,Math.sin(a)]),.4+R()*.5,4,.7);tube(S,R,P,[.04,.03,.022,.013,.004],4,col);const P2=limb(R,P[2],nrm([Math.cos(a+1),.6,Math.sin(a+1)]),.3,2,.6);tube(S,R,P2,[.016,.01,.003],3,col)}return S.done()}};

  let PM=null; // the plants' material and shapes, made once
  const plants=(X)=>{if(PM)return PM;const R=rng(6127),at=atlas(),mk=(sway,a,b,k=1)=>X.tinted(X.leafy(new THREE.MeshStandardMaterial({map:at,vertexColors:true,side:THREE.DoubleSide,alphaTest:.36,alphaToCoverage:true,roughness:.86,metalness:0}),sway,k),a,b);
    return PM={sageM:mk(.012,'1.08,.98,.84','1.42,1.28,1.08',.82),rabM:mk(.02,'.80,.82,.72','1.0,.98,.84',.8),junM:mk(.004,'.80,.88,.78','1.08,1.04,.90',.85),deadM:mk(.006,'.80,.78,.74','1.08,1.04,.98'),
      sage:[0,1,2].map(()=>PLANT.sage(R)),dead:[0,1].map(()=>PLANT.sage(R,1)),rabbit:[0,1].map(()=>PLANT.rabbit(R)),juniper:[0,1].map(()=>PLANT.juniper(R)),snag:[PLANT.snag(R)]}};

  // ---- boulders, sagebrush and junipers. The random list R is shared with the forest and snow maps and decides where the solid things are:
  // every R() below is drawn in the same order as it always was, and every solid is added with the same place and size
  const BIG=[],free=(x,s,m=.9)=>BIG.every(b=>(b[0]-x)**2+(b[1]-s)**2>(b[2]*m)**2); // where the boulders are, so nothing grows out of them
  function dress(X){const{R,W,nc,c0,CELL,mk,G_,mtx,tilted,rnd,rocks,scene,batch}=X,PL=plants(X);
    for(const n of['bush_d.webp','bush_n.webp','quiver_a_leaf_d.webp','quiver_a_leaf_n.webp','quiver_a_trunk_d.webp','quiver_a_trunk_n.webp','quiver_b_d.webp','quiver_b_n.webp','cliff_a_d.webp','cliff_a_n.webp','cliff_b_d.webp','cliff_b_n.webp'])ASSETS[n]=null; // scans no longer used
    const bo=['boulder_a','boulder_b','boulder_c'].map(n=>({n,b:mk(n,90,true)})),bush=PL.sage.map(g=>({b:batch([{g,mat:PL.sageM}],520,true)})),qv=PL.juniper.map(g=>({b:batch([{g,mat:PL.junM}],130,true)})),flat=(x,s)=>T.normal(x,s,.9)[1],
      // how deep a boulder sits: it meets the ground at its broad part, never on a point. Measured on the turned shape
      E1=new THREE.Euler(),q1=new THREE.Quaternion(),v1=new THREE.Vector3(),seat=(b,x,s,ry,z,rx,rz,n)=>{const p=b.b.ms[0].geometry.attributes.position,st=Math.max(1,p.count/500|0),B=new Float32Array(14),P=[];q1.setFromEuler(E1.set(rx,ry,rz));let lo=9,hi=-9,wide=0,k=0;
        for(let i=0;i<p.count;i+=st){v1.fromBufferAttribute(p,i).multiplyScalar(z).applyQuaternion(q1);const r=Math.hypot(v1.x,v1.z);P.push([v1.y,r]);lo=Math.min(lo,v1.y);hi=Math.max(hi,v1.y);wide=Math.max(wide,r)}
        for(const[y,r]of P){const j=Math.min(13,(y-lo)/(hi-lo+1e-6)*14|0);B[j]=Math.max(B[j],r)}while(k<6&&B[k]<wide*.86)k++;
        BIG.push([x,s,wide]);return Math.max((.22+.5*(1-n[1]))*z,lo+(hi-lo)*k/14+wide*Math.sqrt(Math.max(0,1-n[1]*n[1]))*.35)},gap=s=>TRAIL.gaps.some(j=>s>j[0]-4&&s<j[0]+42);
    for(let i=0;i<nc;i++){const c=W.cells[i],a=c0+i*CELL,sc=(n,lo,hi,p,fn)=>{for(let q=0;q<n;q++){if(q>n-1&&R()>n-q)break;const s=a+R()*CELL,sd=R()<.5?-1:1,e=lo+Math.pow(R(),p)*(hi-lo),x=T.cx(s)+sd*e/Math.cos(T.ang(s));if(!gap(s)&&!(e<5.2&&TRAIL.galleries?.some(([a,b])=>s>a-2&&s<b+2)))fn(x,s,e)}};
      sc(2.4,5,55,1.3,(x,s,e)=>{if(flat(x,s)<.72)return;const k=rnd(bo,R()),z=(.45+R()*.9)*(k===2?1.6:1)*(e>16?1.7:1),ry=R()*6.28,rx=(R()-.5)*.3,rz=(R()-.5)*.3,n=T.normal(x,s,.9),tx=rx+Math.asin(clamp(n[2],-1,1))*.8,tz=rz-Math.asin(clamp(n[0],-1,1))*.8;
        // drawn sunk into the ground and leaning with it, so no open underside shows on a slope
        G_(c,'o'+k,mtx(x,T.g(x,s)-seat(bo[k],x,s,ry,z,tx,tz,n),s,ry,z,z,tx,tz));if(e<20)T.addRock({x,s,r:[.85,1.05,.5][k]*z,y:T.g(x,s)-.3,h:[.8,1.7,.5][k]*z,why:'Hit a boulder'})});
      sc(26,2.3,50,1.5,(x,s)=>{if(flat(x,s)<.75||fbm(x*.1+3,s*.1)<-.15)return;const k=rnd(bush,R()),ry=R()*6.28,z=.6+R()*.9;if(free(x,s))G_(c,'u'+k,tilted(x,s,ry,z*1.05,.02))});
      sc(1.7,4.6,48,1.2,(x,s,e)=>{if(flat(x,s)<.8)return;const k=R()<.5?0:1,z=k?1.7+R()*1.4:1.3+R()*.9;G_(c,'q'+k,mtx(x,T.g(x,s)-.08,s,R()*6.28,z,z,(R()-.5)*.1,(R()-.5)*.1));if(e<20)T.addSolid({x,s,r:.13*z,y:T.g(x,s),h:1.5*z,why:'Hit a tree'})});
      sc(.55,17,58,1,()=>{R();R();R()}); // loose pieces of cliff used to stand here, and some hung in the air
      sc(16,1.9,26,1.6,(x,s)=>{if(flat(x,s)<.7)return;G_(c,'r'+rnd(rocks,R()),tilted(x,s,R()*6.28,.1+R()*R()*.6,.03))})}
    return{groups:[['r',rocks],['o',bo],['u',bush],['q',qv]],RNG:{r:60,o:190,u:120,q:240}}}

  // ---- the edges of the trail and the open ground beside it. Own random list K: can be ridden through, nothing here is solid
  function edges(X){const{K,add,sow,V,W,nc,c0,CELL,G_,mtx,tilted,grassM,line,wide,seen,pit,lim}=X,PL=plants(X),stoneM=(a,b)=>{const m=X.stoneM(a,b);m.envMapIntensity=.35;return m}; // a dark stone must not shine with the sky
    add('T',[0,1,2].map(i=>LIGHT.tuft(K,{n:62,h:.36,r:.09,w:.0032,lean:.62,root:[.26,.19,.10],tip:[.62,.49,.25]})),grassM('.78,.72,.62','1.10,1.02,.74'),760,46);
    add('A',[0,1].map(i=>LIGHT.tuft(K,{n:92,h:.44,r:.15,w:.0040,lean:1.0,root:[.22,.17,.10],tip:[.50,.44,.25]})),grassM('.78,.78,.70','1.20,1.08,.66'),420,84,true);
    add('S',[0,1].map(i=>LIGHT.stone(K,.5,.6)),stoneM('.30,.17,.10','.50,.31,.19'),2400,34,true);add('U',[0,1,2].map(i=>LIGHT.stone(K,.55,.5+i*.12)),stoneM('.28,.155,.095','.48,.30,.185'),900,80,true);add('G',[0,1].map(i=>LIGHT.stone(K,.5,.6)),stoneM('.30,.17,.10','.50,.31,.19'),2200,30); // G: trail gravel, too small to throw a shadow worth drawing
    add('R',PL.rabbit,PL.rabM,300,110,true);add('D',PL.dead,PL.deadM,160,100,true);add('N',PL.snag,PL.deadM,40,230,true);
    // hollows: where the ground is lower than the ground around it, water gathers and more grows
    const dip=(x,s)=>(T.g(x+2.5,s)+T.g(x-2.5,s)+T.g(x,s+2.5)+T.g(x,s-2.5))/4-T.g(x,s),clump=(x,s,f,o)=>fbm(x*f+o,s*f);
    for(let i=0;i<nc;i++){const c=W.cells[i],a=c0+i*CELL;
      sow(c,a,70,1.75,22,2.1,1,(x,s,e,sd,r,q)=>{if(clump(x,s,.12,5)>-.18)V(c,'T',q*3|0,x,s,(.6+r*.9)*(e<2.6?.7:1),q*7)});sow(c,a,9,1.0,2.0,1,0,(x,s,e,sd,r,q)=>V(c,'T',q*3|0,x,s,.26+r*.16,q*7));
      sow(c,a,26,2.0,28,1.7,1,(x,s,e,sd,r,q)=>{if(clump(x,s,.09,15)>-.22)V(c,'A',q*3|0,x,s,(.5+r*1.1)*(e<2.8?.6:1),q*7)});
      // sagebrush: more of it, in clumps, small beside the trail, thick in hollows
      sow(c,a,29,2.1,46,1.5,1,(x,s,e,sd,r,q)=>{const d=dip(x,s);if(clump(x,s,.07,31)+d*1.4>.0&&free(x,s))G_(c,'u'+(q*3|0),tilted(x,s,q*44,(.45+r*1.0+Math.min(.4,Math.max(0,d)))*(e<3?.55:1),.02))});
      sow(c,a,12,2.0,40,1.4,1,(x,s,e,sd,r,q)=>{const d=dip(x,s);if(clump(x,s,.05,57)+d*2>.12&&free(x,s))V(c,'R',q*2|0,x,s,(.7+r*.9)*(e<3?.6:1),q*7,.02)});
      sow(c,a,5,2.2,44,1.3,1,(x,s,e,sd,r,q)=>{if(clump(x,s,.08,77)>-.1)V(c,'D',q*2|0,x,s,(.5+r*.9)*(e<3?.6:1),q*7,.02)});
      // junipers and the odd dead one further out, where a tree was never solid anyway
      sow(c,a,1.3,21,60,1.1,1,(x,s,e,sd,r,q)=>{if(T.normal(x,s,.9)[1]<.84)return;const z=1.5+r*1.9;if(q<.13)G_(c,'N0',mtx(x,T.g(x,s)-.08,s,q*99,z*.8,z*.8,(r-.5)*.2,(q-.5)*.2));else G_(c,'q'+(q*7&1),mtx(x,T.g(x,s)-.08,s,q*99,z,z,(r-.5)*.1,(q-.5)*.1))});
      // small sharp stones: all over the edges, and swept into rows along both sides of the worn line
      sow(c,a,120,.55,8,1.5,0,(x,s,e,sd,r,q)=>{const z=e<2.3?.018+r*r*.046:.03+r*r*.12;V(c,z<.045?'G':'S',q*3|0,x,s,z,q*7,.004)});
      for(let n=0;n<64;n++){const s=a+K()*CELL,sd=K()<.5?-1:1,r=K(),q=K(),hw=lerp(.5,2,wide(s)),e=line(s)+sd*(hw+.02+Math.pow(K(),1.7)*1.0);if(pit(s)||!seen(s,e)||Math.abs(e)>3.4)continue;V(c,'G',q*3|0,T.atE(s,e),s,.012+r*r*.04,q*7,.003)}
      sow(c,a,64,2.15,18,1.6,1,(x,s,e,sd,r,q)=>{if(clump(x,s,.15,8)>-.22)V(c,'U',q*3|0,x,s,(.06+r*r*r*.26)*(e<2.8?.7:1),q*7,.02)});
      // fallen rock lies at the foot of every steep face
      sow(c,a,36,2.6,40,1.25,1,(x,s,e,sd,r,q)=>{const up=T.normal(T.atE(s,sd*(e+2.4)),s,.8)[1],dn=T.normal(T.atE(s,sd*(e-2.4)),s,.8)[1];if(Math.min(up,dn)>.74)return;for(let j=0;j<3;j++){const X2=x+(K()-.5)*1.6,S2=s+(K()-.5)*1.6,z=K();if(T.normal(X2,S2,.5)[1]>.7)V(c,'U',q*3+j|0,X2,S2,(.07+z*z*.34)*(e<3.2?.5:1),q*7+j,.03)}})}}
  return{look,dress,edges}})();
