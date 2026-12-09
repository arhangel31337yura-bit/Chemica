import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { applyReflections, brushedMetal } from './surfaces.js';

const material = (color, roughness=.55, metalness=.22) => new T.MeshStandardMaterial({color,roughness,metalness});
const paint = material(0x405554);
const alloy = material(0xa6b8b7,.25,.58);
const dark = material(0x152122);
const rubber = material(0x182122,.85,0);
const gold = material(0xdcb279,.39,.45);
const blue = material(0x48a7bd,.32,.15);
const mint = new T.MeshStandardMaterial({color:0x9fffe2,emissive:0x4af5ca,emissiveIntensity:1.55});
const warm = new T.MeshStandardMaterial({color:0xf9a760,emissive:0xff7432,emissiveIntensity:1});
const glass = new T.MeshPhysicalMaterial({color:0xa9dfe8,transparent:true,opacity:.23,roughness:.13,metalness:.1,side:T.DoubleSide,depthWrite:false});
const water = new T.MeshPhysicalMaterial({color:0x39b3cd,transparent:true,opacity:.72,roughness:.23,depthWrite:false});

function mesh(parent,geometry,mat,x,y,z) {
  const part = new T.Mesh(geometry,mat);
  part.position.set(x,y,z);
  part.castShadow = !mat.transparent;
  part.receiveShadow = !mat.transparent;
  parent.add(part);
  return part;
}
const box = (p,w,h,d,m,x,y,z) => mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z);
const rounded = (p,w,h,d,r,m,x,y,z) => mesh(p,new RoundedBoxGeometry(w,h,d,3,r),m,x,y,z);
const cylinder = (p,r,h,m,x,y,z,open=false) => mesh(p,new T.CylinderGeometry(r,r,h,40,1,open),m,x,y,z);
const ring = (p,r,t,m,x,y,z) => mesh(p,new T.TorusGeometry(r,t,12,48),m,x,y,z);
const sphere = (p,r,m,x,y,z) => mesh(p,new T.SphereGeometry(r,12,8),m,x,y,z);

function pipe(p,points,r,m) {
  const path = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
  return mesh(p,new T.TubeGeometry(path,24,r,8,false),m,0,0,0);
}

function label(p,lines,x,y,z,width,height) {
  const canvas = document.createElement('canvas');
  canvas.width=512;
  canvas.height=192;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#0c1719';
  ctx.fillRect(0,0,512,192);
  ctx.strokeStyle='#466963';
  ctx.lineWidth=7;
  ctx.strokeRect(4,4,504,184);
  ctx.fillStyle='#a1f3db';
  ctx.font='bold 54px monospace';
  ctx.fillText(lines[0],26,77);
  ctx.font='33px monospace';
  ctx.fillStyle='#94b3b0';
  ctx.fillText(lines[1],26,142);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  return mesh(p,new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:texture}),x,y,z);
}

function vessel(p,r,h,x,y,z,level=.65) {
  cylinder(p,r,h,glass,x,y+h/2,z,true).renderOrder=3;
  cylinder(p,r*.95,h*level,water,x,y+h*level/2,z).renderOrder=1;
  ring(p,r,.018,alloy,x,y+h,z).rotation.x=Math.PI/2;
  for(let i=1;i<=5;i++) box(p,.085,.011,.014,alloy,x+r*.34,y+h*i/7,z+r*.95);
}

function base(p,tag,detail,width=2.7) {
  rounded(p,width,.25,1.52,.07,paint,0,.19,0);
  rounded(p,width-.08,.09,1.44,.035,dark,0,.06,0);
  label(p,[tag,detail],.18,.185,.764,.72,.24);
  for (const x of [-width*.39,width*.39]) {
    const bolt=cylinder(p,.035,.02,alloy,x,.326,.56);
    bolt.rotation.y=x;
  }
  sphere(p,.036,mint,width*.38,.18,.771);
}

export function deviceModel(p,id) {
  const effects = [];
  let rotor;
  if(id==='electrolysis') {
    base(p,'ELECTRO','EC–01 / H₂O');
    cylinder(p,.47,.12,dark,-.31,.37,0);
    vessel(p,.44,1.02,-.31,.43,0);
    for(const [x,mat] of [[-.52,blue],[-.10,gold]]) {
      cylinder(p,.115,.61,glass,x,1.04,0,true).renderOrder=4;
      cylinder(p,.026,.81,mat,x,.87,.012);
      pipe(p,[[x,1.28,0],[x,1.63,-.04],[x,1.7,-.39],[.78,1.55,-.39],[.78,1.08,-.13]],.027,mat);
      for(let i=0;i<15;i++) effects.push({part:sphere(p,.018+(i%3)*.008,mint,x+Math.sin(i*9)*.065,.6,Math.cos(i*13)*.085),kind:'bubble',offset:i*.137,bottom:.52,height:.56});
    }
    rounded(p,.68,.78,.74,.075,dark,.78,.73,-.03);
    label(p,['DC POWER','EC SUPPLY'],.78,.91,.344,.53,.19);
    for(const x of [.61,.91]) cylinder(p,.072,.062,x<.8?blue:gold,x,.54,.35).rotation.x=Math.PI/2;
  } else if(id==='centrifuge') {
    base(p,'CENTRI','CF–02 / RCF');
    cylinder(p,.71,.45,paint,0,.545,0);
    cylinder(p,.66,.05,dark,0,.782,0);
    rotor=new T.Group();
    rotor.position.y=.80;
    p.add(rotor);
    cylinder(rotor,.51,.10,alloy,0,.04,0);
    cylinder(rotor,.16,.17,dark,0,.12,0);
    for(let i=0;i<8;i++){
      const tube=new T.Group();
      tube.rotation.y=i*Math.PI/4;
      rotor.add(tube);
      cylinder(tube,.078,.28,blue,.36,.15,0).rotation.z=.28;
      cylinder(tube,.09,.06,gold,.33,.31,0).rotation.z=.28;
    }
    cylinder(p,.69,.66,glass,0,1.105,0,true).renderOrder=3;
    ring(p,.68,.025,alloy,0,1.435,0).rotation.x=Math.PI/2;
  } else if(id==='decay') {
    base(p,'ISOTOPE','DC–03 / T½');
    rounded(p,.5,.5,.84,.05,paint,-.83,.56,0);
    rounded(p,.5,.5,.84,.05,paint,.83,.56,0);
    const chamber=cylinder(p,.56,1.14,glass,0,.96,0,true);
    chamber.rotation.z=Math.PI/2;
    chamber.renderOrder=3;
    for(const x of [-.56,.56]) ring(p,.57,.07,alloy,x,.96,0).rotation.y=Math.PI/2;
    rotor=new T.Group();
    rotor.position.y=.96;
    p.add(rotor);
    for(let i=0;i<28;i++){
      const angle=i*2.399963;
      const latitude=Math.acos(1-2*(i+.5)/28);
      const radius=.26;
      effects.push({part:sphere(rotor,.061,i%3?mint:warm,radius*Math.sin(latitude)*Math.cos(angle),radius*Math.cos(latitude),radius*Math.sin(latitude)*Math.sin(angle)),kind:'decay',offset:i/28});
    }
  } else if(id==='accelerator') {
    base(p,'BEAMLINE','PA–04 / keV',3.3);
    for(const x of [-1.12,-.56,0,.56,1.12]){
      box(p,.20,.37,.31,paint,x,.49,0);
      ring(p,.32,.085,alloy,x,.96,0).rotation.y=Math.PI/2;
      ring(p,.26,.034,gold,x+.06,.96,0).rotation.y=Math.PI/2;
    }
    const beam=cylinder(p,.21,2.52,glass,0,.96,0,true);
    beam.rotation.z=Math.PI/2;
    beam.renderOrder=3;
    for(let i=0;i<12;i++) effects.push({part:sphere(p,.033,mint,0,.96,0),kind:'beam',offset:i/12});
  } else if(id==='heater') {
    base(p,'THERMAL','HT–05 / °C');
    cylinder(p,.59,.22,dark,0,.39,0);
    for(const r of [.22,.36,.48]) ring(p,r,.021,warm,0,.512,0).rotation.x=Math.PI/2;
    vessel(p,.43,.75,0,.52,0,.72);
    for(let i=0;i<18;i++) effects.push({part:sphere(p,.023,glass,Math.sin(i*8)*.25,.84,Math.cos(i*3)*.25),kind:'bubble',offset:i*.153,bottom:.82,height:.78});
  } else {
    base(p,'TITRATE','PH–06 / pH');
    vessel(p,.29,.49,.30,.32,0,.50);
    cylinder(p,.033,2.05,alloy,-.74,1.35,-.18);
    cylinder(p,.073,.96,glass,.30,1.49,0,true).renderOrder=3;
    cylinder(p,.06,.65,water,.30,1.60,0);
    cylinder(p,.035,.23,alloy,.30,.89,0);
    box(p,1.17,.055,.11,alloy,-.23,1.69,-.12);
    for(let i=0;i<5;i++) effects.push({part:sphere(p,.025,blue,.30,.79,0),kind:'drop',offset:i/5});
  }
  return {effects,rotor};
}

export function createScene(host) {
  const scene=new T.Scene();
  scene.background=new T.Color(0x172425);
  scene.fog=new T.FogExp2(0x172425,.065);
  const camera=new T.PerspectiveCamera(36,1,.1,65);
  const renderer=new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.75));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.toneMapping=T.AgXToneMapping;
  renderer.toneMappingExposure=1.18;
  host.append(renderer.domElement);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;
  controls.enablePan=false;
  controls.minDistance=3.1;
  controls.maxDistance=11;
  controls.maxPolarAngle=Math.PI*.48;
  function reset() {
    camera.position.set(3.55,2.75,4.85);
    controls.target.set(0,.64,0);
    controls.update();
  }
  reset();
  scene.add(new T.HemisphereLight(0xc1e3ff,0x475159,1.35));
  const key=new T.DirectionalLight(0xffdfbb,2.85);
  key.position.set(-3,6,4);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.normalBias=.035;
  scene.add(key);
  const rim=new T.PointLight(0x68d8f6,49,13);
  rim.position.set(1,3,-3);
  scene.add(rim);

  const bench=material(0x334a54,.5);
  rounded(scene,5.7,.21,3.15,.065,bench,0,-.125,.03);
  rounded(scene,5.59,.12,3,.035,brushedMetal(),0,-.28,.03);
  for(const x of [-2.49,2.49]) for(const z of [-1.25,1.25]) box(scene,.16,2.3,.16,paint,x,-1.47,z);
  for(let i=0;i<21;i++) box(scene,.019,.004,i%5===0?.085:.047,alloy,-2.5+i*.25,-.016,1.51);
  const floorGrid=new T.GridHelper(40,40,0x345358,0x294144);
  floorGrid.position.y=-2.56;
  scene.add(floorGrid);
  const floor=mesh(scene,new T.PlaneGeometry(90,90),material(0x1d2b2c,.92,0),0,-2.57,0);
  floor.rotation.x=-Math.PI/2;
  box(scene,17,5,.24,material(0x243435),0,1.25,-3.55);
  for(let x=-7;x<=7;x+=1.4) box(scene,.022,5,.03,dark,x,1.25,-3.416);
  box(scene,13,.045,.055,mint,0,1.83,-3.39);
  box(scene,6.6,.13,.64,paint,0,.76,-3.12);
  for(const [x,h,r] of [[-2.7,.65,.14],[-2.25,.42,.18],[-1.85,.56,.11],[2.12,.51,.18],[2.62,.68,.13]]) {
    cylinder(scene,r,h,glass,x,.84+h/2,-3.02,true);
    cylinder(scene,r*.9,h*.44,water,x,.84+h*.22,-3.02);
  }

  let reflectionsReady=false;
  let model;
  let active;
  let running=false;
  let decayRemaining=1;
  function select(id) {
    if(model){
      scene.remove(model);
      model.traverse(part=>{
        if(!part.isMesh) return;
        part.geometry.dispose();
        if(part.material.map?.isCanvasTexture){
          part.material.map.dispose();
          part.material.dispose();
        }
      });
    }
    model=new T.Group();
    active=deviceModel(model,id);
    scene.add(model);
    running=false;
    decayRemaining=1;
  }
  const resize=new ResizeObserver(()=>{
    const {clientWidth:w,clientHeight:h}=host;
    if(!w||!h) return;
    camera.aspect=w/h;
    camera.setViewOffset(w,h,0,0,w,h);
    camera.fov=w/h<1.12?44:36;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
  });
  resize.observe(host);
  let last=0;
  renderer.setAnimationLoop(time=>{
    const dt=Math.min(.05,(time-last)/1000);
    last=time;
    if(!host.clientWidth) return;
    if(!reflectionsReady){
      applyReflections(renderer,scene);
      reflectionsReady=true;
    }
    controls.update();
    if(active?.rotor) active.rotor.rotation.y+=dt*(running?8:.28);
    for(const effect of active?.effects ?? []) {
      const phase=(time/950+effect.offset)%1;
      effect.part.visible=effect.kind==='decay'?effect.offset<decayRemaining:running;
      if(effect.kind==='bubble') effect.part.position.y=effect.bottom+effect.height*phase;
      if(effect.kind==='beam') effect.part.position.x=-1.24+2.48*phase;
      if(effect.kind==='drop') effect.part.position.y=.83-.43*phase;
    }
    renderer.render(scene,camera);
  });
  return {select,reset,animate(on){running=on;},decay(fraction){decayRemaining=fraction;}};
}
