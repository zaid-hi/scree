// Fresh tyre marks in the snow: a thin line behind every bike that slowly fills in again. One mesh for everybody.
class Tracks{
  constructor(scene,max=9,len=70){this.len=len;this.max=max;this.R=new Map();const n=max*len*3,G=this.g=new THREE.BufferGeometry(),ix=[];
    G.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage));G.setAttribute('a',new THREE.BufferAttribute(new Float32Array(n*2),2).setUsage(THREE.DynamicDrawUsage));
    for(let r=0;r<max;r++)for(let i=1;i<len;i++){const o=(r*len+i)*3,p=o-3;for(let j=0;j<2;j++)ix.push(p+j,p+j+1,o+j,p+j+1,o+j+1,o+j)}G.setIndex(ix);
    // darkens what is under it: deepest in the middle, a lighter lip of pushed-up snow at the edges
    const m=this.m=new THREE.Mesh(G,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,blending:THREE.CustomBlending,blendSrc:THREE.DstColorFactor,blendDst:THREE.ZeroFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
      vertexShader:'attribute vec2 a;varying vec2 v;varying vec2 w;void main(){v=a;w=position.xz;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;varying vec2 w;void main(){float e=abs(v.x),t=.82+.18*sin(w.x*41.+sin(w.y*37.)*2.)*sin(w.y*46.),k=smoothstep(.86,.30,e)*t,l=smoothstep(.55,.80,e)*smoothstep(1.,.80,e);gl_FragColor=vec4(mix(vec3(1.),vec3(.52,.60,.74),k*v.y)+vec3(.10)*l*v.y,1.);}'}));
    m.frustumCulled=false;m.renderOrder=1;scene.add(m)}
  slot(m){let t=this.R.get(m);if(!t){if(this.R.size>=this.max)return null;t={i:this.R.size,P:[],up:1};this.R.set(m,t)}return t}
  clear(){for(const t of this.R.values())t.P.length=0;this.R.clear();this.g.attributes.a.array.fill(0);this.g.attributes.a.needsUpdate=true}
  // sims: everyone on a bike right now
  tick(now,sims){let any=false;const A=this.g.attributes.position,B=this.g.attributes.a;
    for(const m of sims){const t=this.slot(m);if(!t)continue;const P=t.P,x=m.x-Math.sin(m.yaw)*.62,s=m.s-Math.cos(m.yaw)*.62,on=m.ground&&!m.crash,l=P[P.length-1];
      if(l&&Math.hypot(l.x-x,l.s-s)>6)P.length=0;const k=P[P.length-1];if(!k||Math.hypot(k.x-x,k.s-s)>.30){P.push({x,s,on,t:now,w:.040+(m.skid||0)*.035});if(P.length>this.len)P.shift()}
      const L=[...P,{x,s,on,t:now,w:.040+(m.skid||0)*.035}].slice(-this.len),o0=t.i*this.len*3;any=true;
      for(let i=0;i<this.len;i++){const p=L[Math.min(i,L.length-1)],q=L[Math.min(i+1,L.length-1)],r=L[Math.max(0,Math.min(i,L.length-1)-1)];let dx=q.x-r.x,ds=q.s-r.s;const d=Math.hypot(dx,ds)||1;dx/=d;ds/=d;const f=i>=L.length||!p.on?0:Math.min(1,i/14)*(1-smooth((now-p.t)/9));
        for(let j=0;j<3;j++){const c=(j-1)*p.w*2,X=p.x+ds*c,S=p.s-dx*c,o=o0+i*3+j;A.setXYZ(o,X,T.g(X,S)+.012,-S);B.setXY(o,(j-1),f)}}}
    this.m.visible=any;if(any)A.needsUpdate=B.needsUpdate=true}
}
