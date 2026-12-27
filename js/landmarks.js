// Course furniture outside the racing line. Batch the beams, lights and printed panels.
function buildLandmarks(scene,noiseMap){
  const park=TRAIL===MAPS.park,R=rng(651),beams=[],lights=[],up=new THREE.Vector3(0,1,0);
  const point=(s,x,y)=>new THREE.Vector3(T.cx(s)+x,T.base(s)+y,-s);
  const foot=(s,x)=>new THREE.Vector3(T.cx(s)+x,T.g(T.cx(s)+x,s)-.32,-s);
  const beam=(a,b,width,color,depth=width,lit=false)=>{
    const axis=b.clone().sub(a),scale=new THREE.Vector3(width,axis.length(),depth);
    const q=new THREE.Quaternion().setFromUnitVectors(up,axis.normalize());
    const m=new THREE.Matrix4().compose(a.clone().lerp(b,.5),q,scale);
    const dirt=axis.y>.95?Math.min(.34,T.g(a.x,-a.z)-a.y):-1;
    (lit?lights:beams).push([m,new THREE.Color(color),dirt])
  };
  // One strip of printed panels. The bottom of each banner clears the chase camera.
  const atlas=document.createElement('canvas');atlas.width=1024;atlas.height=1024;
  const g=atlas.getContext('2d'),xyz=[],uv=[],indices=[];
  function banner(s,y,w,h,text,row,angle=0){
    const dark=park?'#072e39':'#292522',accent=park?'#18dbcb':'#ffb635';
    g.save();g.translate(0,row*128);g.fillStyle=dark;g.fillRect(0,0,1024,128);
    g.fillStyle=accent;
    for(let i=0;i<3;i++)for(const d of [-1,1]){
      const x=d<0?165-i*66:859+i*66;
      g.beginPath();g.moveTo(x,4);g.lineTo(x-d*42,4);g.lineTo(x-d*42+d*56,124);g.lineTo(x+d*56,124);g.fill()
    }
    g.fillStyle='#fff6dc';g.font='italic 900 92px "Barlow Condensed",Arial,sans-serif';
    g.textAlign='center';g.textBaseline='middle';g.fillText(text,512,66,590);g.restore();
    // Reverse the print as well as the winding so the back reads correctly.
    for(const face of [1,-1]){
      const offset=xyz.length/3;
      for(const v of [0,1])for(const u of [0,1]){
        const dx=face*(u-.5)*w,p=point(s,dx*Math.cos(angle),y+(v-.5)*h);
        xyz.push(p.x,p.y,p.z+dx*Math.sin(angle)+.22);uv.push(u,1-(row+.988-.976*v)/8)
      }
      for(const i of [0,1,2,2,1,3])indices.push(offset+i)
    }
  }
  if(park){
    const blue='#057e89',orange='#f55222',white='#d2cbba',black='#1b2629';
    // Start corral and padded towers before each tabletop. Use cross-sections
    // perpendicular to the approach even on traverses across the hillside.
    for(const [i,[s]] of [[26],...TRAIL.jumps].entries()){
      const a=s-10,entry=i===0,h=entry?5.6:5.2;
      const side=(e,y)=>{
        const p=point(a,0,y),angle=T.ang(a);
        p.x+=e*Math.cos(angle);p.z+=e*Math.sin(angle);return p
      };
      for(const d of [-1,1]){
        const x=d*3.32,p=side(x,0),f=foot(-p.z,p.x-T.cx(-p.z));
        beam(f,side(x,h),.32,black);
        beam(f,side(x,1.65),.55,orange);
        beam(side(x,1.65),side(x,h-.25),.52,blue);
        for(const y of [1.45,1.7,h-.45])beam(side(x,y),side(x,y+.1),.56,white);
        for(const dist of [0,4,8,12]){
          const at=s+dist,e=d*2.64,b=T.atE(at,e),y=T.g(b,at);
          const pin=h=>new THREE.Vector3(b,y+h,-at);
          beam(pin(-.15),pin(1.35),.065,black);
          beam(pin(.78),pin(1.29),.14,dist===8?orange:white);
        }
      }
      beam(side(-3.62,h),side(3.62,h),.34,black);
      banner(a,h-.38,6.5,.96,entry?'JUMP PARK':'JUMP  0'+i,i,T.ang(a));
    }
    // Low two-tone rails outline the roller straight and the finish sprint.
    for(const [a,b] of [[5,45],[864,896]])for(const d of [-1,1]){
      const rail=(s,h)=>{const p=foot(s,d*3);p.y+=h+.32;return p};
      for(let s=a;s<=b;s+=4){
        beam(rail(s,-.3),rail(s,1.05),.11,black);
        if(s<b)for(const y of [.45,.86])beam(rail(s,y),rail(s+4,y),.19,(s-a)%8?white:blue,.12)
      }
    }
  }else{
    const steel='#3d4142',rust='#a34320',gold='#d58b21',timber=()=>new THREE.Color('#825439').multiplyScalar(.65+R()*.58);
    // Keep speed through the gap. Striped posts mark the takeoff on both sides.
    for(const [i,[s,run]] of TRAIL.gaps.entries()){
      const a=s-11;
      banner(a,4.85,6.6,1,'GAP  0'+(i+1),3+i,T.ang(a));
      for(const d of [-1,1]){
        const p=point(a,d*3.25*Math.cos(T.ang(a)),5.34);p.z+=d*3.25*Math.sin(T.ang(a));
        beam(foot(-p.z,p.x-T.cx(-p.z)),p,.28,steel);
        for(const at of [s,s+run]){
          const x=T.atE(at,d*2.48),y=T.g(x,at);
          const stake=h=>new THREE.Vector3(x,y+h,-at);
          for(let j=-1;j<6;j++)beam(stake(j*.27),stake((j+1)*.27),.15,j%2?gold:steel)
        }
      }
    }
    for(const [i,[a,b]] of TRAIL.galleries.entries()){
      const roof=5.75,span=3.75;
      banner(a,roof-.44,7.1,.98,['IRON MINE','SHAFT  02','SHAFT  03'][i],i);
      for(let s=a;s<=b;s+=4){
        const at=(x,h)=>point(s,x,h),next=(x,h)=>point(s+4,x,h);
        beam(at(-4.25,roof),at(4.25,roof),.38,timber());
        for(const d of [-1,1]){
          const x=d*span;
          beam(foot(s,x),at(x,roof+.2),.38,timber());
          beam(at(x,roof-1.6),at(x-d*1.4,roof),.24,timber());
          for(const h of [.45,roof-1.8])beam(at(x,h),at(x,h+.22),.42,steel);
          if(s===a)for(let j=0;j<4;j++)beam(at(x,.7+j*.39),at(x,.9+j*.39),.41,gold);
          if(s===b)continue;
          beam(at(x,.3),next(x,roof-.4),.14,steel);
          for(const h of [.6,1,1.4])beam(at(x,h),next(x,h),.26,timber(),.15);
          beam(at(x,roof-.2),next(x,roof-.2),.25,timber());
          // Caged amber work lights.
          beam(at(x*.66,roof),at(x*.66,roof-.56),.06,steel);
          beam(at(x*.66,roof-.5),at(x*.66,roof-.66),.46,steel);
          beam(at(x*.66,roof-.66),at(x*.66,roof-.97),.26,'#ffcc69',.26,true)
        }
        if(s<b)for(let j=-5;j<=5;j++)beam(at(j*.76,roof+.28),next(j*.76,roof+.28),.72,timber(),.17);
      }
      // Cross-braced winding tower and cable wheel beside the entrance.
      const d=i===1?-1:1,x=d*6.6;
      for(const t of [a+1,a+5]){
        // The two footings can be metres apart in height on the canyon wall.
        const leg=(k,f)=>foot(t,x+k*2.2).lerp(point(t,x+k*.86,11),f);
        for(const k of [-1,1]){
          beam(leg(k,0),leg(k,1),.34,steel);
          beam(leg(k,.14),leg(-k,.78),.19,rust)
        }
        beam(point(t,x-2.1,9.4),point(t,x+2.1,9.4),.46,steel)
      }
      for(const k of [-1,1])beam(point(a+1,x+k*.86,10.8),point(a+5,x+k*.86,10.8),.38,steel);
      const center=point(a+.55,x,11),rim=j=>center.clone().add(new THREE.Vector3(Math.cos(j*Math.PI/12)*2.4,Math.sin(j*Math.PI/12)*2.4,0));
      for(let j=0;j<24;j++){beam(rim(j),rim(j+1),.29,rust);if(j%3===0)beam(center,rim(j),.17,gold)}
      beam(center,point(a+1,x,11),.75,steel);
    }
  }
  // Reuse the trail noise. Sampling along each beam keeps grain on the wood
  // when a brace tilts, and gives each painted rail its own worn patches.
  const finish=new THREE.MeshStandardMaterial({roughness:.82});
  finish.onBeforeCompile=shader=>{
    shader.uniforms.wear={value:noiseMap};
    shader.vertexShader='attribute float dirtLine;varying vec3 vWear;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float h=(position.y+.5)*length(instanceMatrix[1].xyz);
      vec2 offset=fract(instanceMatrix[3].xz*vec2(.147,.313)+instanceMatrix[3].y*vec2(.23,.41));
      vWear=vec3(offset+vec2(uv.x*${park?'.32':'.93'},h*${park?'.48':'.17'}),h-dirtLine);`);
    shader.fragmentShader='uniform sampler2D wear;varying vec3 vWear;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec4 grain=texture2D(wear,vWear.xy);
        float dirt=1.-smoothstep(-.14,.47,vWear.z+(grain.a-.5)*.5);
        diffuseColor.rgb*=.68+.46*grain.r+.12*grain.a;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.093,.054,.029)*(.6+grain.r),dirt*.82);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(.57+.36*grain.a,.97,dirt);`)
  };
  const box=new THREE.BoxGeometry(1,1,1);
  box.setAttribute('dirtLine',new THREE.InstancedBufferAttribute(Float32Array.from(beams,b=>b[2]),1));
  for(const parts of [beams,lights]){
    if(!parts.length)continue;
    const lit=parts===lights,mat=lit?new THREE.MeshBasicMaterial({color:new THREE.Color(3.6,3.2,2.4)}):finish;
    const mesh=new THREE.InstancedMesh(box,mat,parts.length);
    parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
    mesh.name=lit?'Work lights':'Course structures';mesh.castShadow=mesh.receiveShadow=!lit;scene.add(mesh)
  }
  const paint=new THREE.CanvasTexture(atlas);paint.colorSpace=THREE.SRGBColorSpace;paint.anisotropy=4;
  const geo=new THREE.BufferGeometry();geo.setIndex(indices);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();
  // Let some sunlight through the fabric and keep ink legible in deep shade.
  const fabric=new THREE.MeshStandardMaterial({map:paint,roughness:1});
  fabric.onBeforeCompile=shader=>{
    shader.uniforms.bannerSun={value:SUN};
    shader.fragmentShader='uniform vec3 bannerSun;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 toSun=mat3(viewMatrix)*bannerSun;
        normal=normalize(normal-1.36*min(dot(normal,toSun),0.)*toSun);`)
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*.14;')
  };
  const panels=new THREE.Mesh(geo,fabric);
  panels.castShadow=panels.receiveShadow=true;
  panels.name='Course banners';scene.add(panels)
}
