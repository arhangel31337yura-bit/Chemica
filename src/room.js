import * as T from 'three';
import { deviceModel } from './scene.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { applyReflections, brushedMetal, terrazzo } from './surfaces.js';
import mountainView from './assets/alpine-dawn.webp';

const surfaces = {
  wall: 0x4d6371, steel: 0x879ba4, bench: 0x26373e,
  dark: 0x15232c, teal: 0x287a7d, porcelain: 0xd5e5e8, yellow: 0xe9aa5b, cabinetry: 0x25424b, rubber: 0x252e34, ceiling: 0x54636e
};
const colors = Object.fromEntries(Object.entries(surfaces).map(([name, color]) => [name, new T.MeshStandardMaterial({ color, roughness: .71 })]));
const glow = new T.MeshBasicMaterial({ color: 0xc3ffe8 });
const warmGlow = new T.MeshBasicMaterial({ color: 0xffd5a1 });
const glazing = new T.MeshPhysicalMaterial({color:0xb8ced8,transparent:true,opacity:.08,roughness:.08,metalness:.1,depthWrite:false});
const glass = new T.MeshPhysicalMaterial({color:0xb6ebde,transparent:true,opacity:.27,depthWrite:false,roughness:.16});
const obstacles = [
  { x:-4.6, z:-3.8, w:4.7, d:1.55, name:'МОКРАЯ ХИМИЯ' },
  { x: 4.6, z:-3.8, w:4.7, d:1.55, name:'РАЗДЕЛЕНИЕ' },
  { x:-4.6, z: .2, w:4.7, d:1.55, name:'ИЗМЕРЕНИЯ' },
  { x: 4.6, z: .2, w:4.7, d:1.55, name:'ФИЗИЧЕСКАЯ ХИМИЯ' },
  { x:-4.6, z: 4.2, w:4.7, d:1.55, name:'ИЗЛУЧЕНИЕ И ПУЧКИ' },
  { x: 4.6, z: 4.2, w:4.7, d:1.55, name:'РАСТВОРЫ' }
];
const collisions = [...obstacles, ...[-6.92,6.92].map(x=>({x,z:-6.84,w:1.35,d:.84}))];
const layout = [
  ['mixer','pipette','cylinder','stirrer'],
  ['separator','filter','evaporator','dryer'],
  ['balance','conductivity','turbidity','refractometer'],
  ['electrolysis','centrifuge','heater'],
  ['decay','accelerator'],
  ['titration']
];

function shape(parent, geometry, material, x, y, z) {
  const mesh = new T.Mesh(geometry,material);
  mesh.position.set(x,y,z);
  if (!material.transparent) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  parent.add(mesh);
  return mesh;
}
const box=(parent,w,h,d,material,x,y,z)=>shape(parent,new T.BoxGeometry(w,h,d),material,x,y,z);
const cylinder=(parent,rt,rb,h,material,x,y,z,open=false)=>shape(parent,new T.CylinderGeometry(rt,rb,h,32,1,open),material,x,y,z);
const rounded=(parent,w,h,d,r,material,x,y,z)=>shape(parent,new RoundedBoxGeometry(w,h,d,2,r),material,x,y,z);
const ring=(parent,r,thickness,material,x,y,z)=>shape(parent,new T.TorusGeometry(r,thickness,8,28),material,x,y,z);

function sign(parent, text, x, y, z, width) {
  const canvas=document.createElement('canvas');
  canvas.width=1024;
  canvas.height=192;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#17282e';
  ctx.fillRect(0,0,1024,192);
  ctx.strokeStyle='#537e8b';
  ctx.lineWidth=7;
  ctx.strokeRect(4,4,1016,184);
  ctx.fillStyle='#d5eff2';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.font='700 63px system-ui';
  ctx.fillText(text,512,96,950);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  const label=shape(parent,new T.PlaneGeometry(width,width*192/1024),new T.MeshBasicMaterial({map:texture}),x,y,z);
  label.castShadow=false;
}

function instrument(parent, id) {
  const { dark,steel,teal,porcelain,yellow }=colors;
  if (id==='separator') return deviceModel(parent,'centrifuge');
  if (['mixer','cylinder','stirrer','pipette'].includes(id)) {
    box(parent,1.3,.14,.82,id==='stirrer'?dark:steel,0,.07,0);
    for(const x of [-.38,0,.38]){
      const tall=id==='cylinder'?1.0:.52;
      if(id==='pipette') {
        const pipette=cylinder(parent,.04,.021,.88,porcelain,x,.62,0);
        pipette.rotation.z=-.42;
        cylinder(parent,.07,.07,.19,x===0?yellow:teal,x+.13,1.02,0).rotation.z=-.42;
      } else {
        const vessel=cylinder(parent,.14,.14,tall,glass,x,.14+tall/2,0,true);
        vessel.renderOrder=2;
        ring(parent,.14,.012,porcelain,x,.14+tall,0).rotation.x=Math.PI/2;
        cylinder(parent,.129,.129,tall*.34,teal,x,.14+tall*.17,0);
      }
    }
    return;
  }
  if(id==='filter'){
    box(parent,1.25,.13,.8,dark,0,.065,0);
    cylinder(parent,.042,.042,1.26,steel,-.49,.73,-.16);
    cylinder(parent,.31,.05,.37,glass,.17,.97,0,true).renderOrder=2;
    cylinder(parent,.05,.05,.16,glass,.17,.69,0);
    cylinder(parent,.15,.31,.4,glass,.17,.34,0,true).renderOrder=2;
    ring(parent,.31,.019,steel,.17,1.17,0).rotation.x=Math.PI/2;
    return;
  }
  if(id==='dryer'){
    box(parent,1.43,1.22,1,dark,0,.61,0);
    box(parent,1.25,.85,.07,steel,0,.58,.52);
    box(parent,.85,.56,.035,glass,0,.58,.565);
    box(parent,.1,.47,.12,porcelain,.56,.58,.62);
    box(parent,.37,.09,.04,glow,0,1.12,.52);
    return;
  }
  box(parent,1.4,.28,.84,dark,0,.14,0);
  box(parent,.42,.072,.028,glow,.19,.15,.427);
  if(id==='balance'||id==='evaporator'){
    box(parent,1.06,.07,.71,steel,0,.32,0);
    cylinder(parent,.31,.19,.13,porcelain,0,.43,0);
    if(id==='balance') {
      box(parent,1.06,.51,.71,glass,0,.63,0).renderOrder=2;
      for(const x of [-.53,.53]) box(parent,.025,.51,.025,steel,x,.63,.36);
    }
    return;
  }
  box(parent,1,.48,.67,steel,0,.52,-.08);
  box(parent,.68,.26,.025,dark,-.02,.54,.265);
  box(parent,.38,.06,.025,teal,-.08,.56,.28);
  cylinder(parent,.13,.13,.32,glass,.5,.5,.29,true).renderOrder=2;
  cylinder(parent,.038,.038,.33,porcelain,.5,.7,.29);
}

export function createRoom(host, devices, tools, callbacks) {
  const all = new Map([...devices.map(device=>[device.id,device.title]),...tools.map(tool=>[tool.id,tool.name])]);
  const scene=new T.Scene();
  scene.background=new T.Color(0x273b38);
  scene.fog=new T.Fog(0x273b38,14,30);
  const camera=new T.PerspectiveCamera(67,1,.06,36);
  camera.rotation.order='YXZ';
  camera.position.set(0,1.68,6.65);

  const renderer=new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
  renderer.toneMapping=T.AgXToneMapping;
  renderer.toneMappingExposure=1.12;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const canvas=renderer.domElement;
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','3D-лаборатория. WASD для ходьбы, стрелки для поворота, E для взаимодействия.');
  host.append(canvas);
  applyReflections(renderer,scene);

  scene.add(new T.HemisphereLight(0xc4e4ff,0x65595b,1.12));
  const overhead=new T.DirectionalLight(0xffbb87,2.65);
  overhead.position.set(-6,7,-11);
  overhead.target.position.set(1,0,3);
  overhead.castShadow=true;
  overhead.shadow.mapSize.set(2048,2048);
  Object.assign(overhead.shadow.camera,{left:-10,right:10,top:10,bottom:-10});
  overhead.shadow.normalBias=.028;
  overhead.shadow.bias=-.00015;
  scene.add(overhead,overhead.target);
  const trim=brushedMetal();
  const floor=shape(scene,new T.PlaneGeometry(16,16),terrazzo(),0,0,0);
  floor.rotation.x=-Math.PI/2;
  floor.castShadow=false;
  for(const x of [-8.05,8.05]) {
    const wall=box(scene,.18,4,16,colors.wall,x,2,0);
    wall.castShadow=false;
    box(scene,.24,.13,16,colors.dark,x,.11,0);
    box(scene,.245,.031,16,colors.teal,x,.89,0);
    for(let z=-6;z<=6;z+=2) {
      box(scene,.23,4,.028,colors.dark,x,2,z).castShadow=false;
    }
  }
  box(scene,16,4,.18,colors.wall,0,2,8.04).castShadow=false;
  box(scene,16,1.65,.18,colors.wall,0,.825,-8.04);
  box(scene,16,.54,.18,colors.wall,0,3.73,-8.04);
  for(const x of [-7.65,-4.5,-1.5,1.5,4.5,7.65]) {
    const width=Math.abs(x)>7?.7:.53;
    box(scene,width,1.81,.18,colors.wall,x,2.555,-8.04);
  }
  for(const z of [-8.04,8.04]) box(scene,16,.14,.23,colors.dark,0,.1,z);
  const panorama=new T.TextureLoader().load(mountainView);
  panorama.colorSpace=T.SRGBColorSpace;
  const landscape=shape(scene,new T.PlaneGeometry(33,13),new T.MeshBasicMaterial({
    map:panorama,color:0xdfecf3,toneMapped:false,fog:false
  }),0,4.18,-11.8);
  landscape.castShadow=false;
  landscape.receiveShadow=false;
  const ceiling=box(scene,16,.16,16,colors.ceiling,0,4.1,0);
  ceiling.castShadow=false;
  ceiling.receiveShadow=false;
  for(const z of [-6,-2,2,6]){
    box(scene,16,.11,.08,colors.dark,0,3.98,z).castShadow=false;
  }
  for(const x of [-4.6,0,4.6]){
    for(const z of [-5,0,5]){
      rounded(scene,3.8,.11,.45,.045,trim,x,3.89,z);
      box(scene,3.53,.022,.27,z===-5?warmGlow:glow,x,3.83,z).castShadow=false;
      for(const end of [-1.76,1.76]) box(scene,.035,.16,.035,colors.dark,x+end,3.98,z);
    }
  }
  for(const [x,z] of [[-5,-3],[5,-3],[-5,3],[5,3]]){
    const fixture=new T.PointLight(0xc5e9ff,15,7);
    fixture.position.set(x,3.58,z);
    scene.add(fixture);
  }
  for(let x=-6;x<=6;x+=3) {
    shape(scene,new T.PlaneGeometry(2.48,1.72),glazing,x,2.55,-7.8).renderOrder=1;
    for(const offset of [-1.25,0,1.25]) box(scene,.075,1.77,.08,trim,x+offset,2.55,-7.755);
    box(scene,2.71,.095,.33,colors.porcelain,x,1.65,-7.75);
    box(scene,2.55,.064,.075,trim,x,3.42,-7.755);
  }
  for(const side of [-1,1]) {
    const cabinetX=side*6.92;
    rounded(scene,1.27,1.13,.77,.038,colors.cabinetry,cabinetX,.565,-6.84);
    rounded(scene,1.35,.085,.84,.026,colors.porcelain,cabinetX,1.16,-6.84);
    for(const offset of [-.29,.29]) {
      rounded(scene,.1,.036,.065,.012,trim,cabinetX+offset,.93,-6.42);
      cylinder(scene,.088,.104,.29,side===-1?colors.yellow:colors.teal,cabinetX+offset,1.34,-6.82);
      cylinder(scene,.057,.057,.072,colors.dark,cabinetX+offset,1.51,-6.82);
    }
  }
  sign(scene,'CHEMICA  /  ЛАБОРАТОРИЯ',0,1.15,-7.84,4.25);
  for(const x of [-2.06,2.06]) {
    box(scene,.027,.0015,14.4,colors.teal,x,.002,.1).castShadow=false;
    for(const z of [-5.7,-1.7,2.3,6.3]) box(scene,.16,.0016,.43,colors.yellow,x,.003,z).castShadow=false;
  }
  const interactables=[];
  const samplesAtBench=[];
  for(const [index,bench] of obstacles.entries()){
    const stand=new T.Group();
    stand.position.set(bench.x,0,bench.z);
    scene.add(stand);
    rounded(stand,bench.w,.12,bench.d,.035,colors.bench,0,.946,0);
    rounded(stand,bench.w-.08,.035,bench.d-.055,.015,trim,0,.883,0);
    rounded(stand,bench.w-.30,.74,bench.d-.22,.028,colors.cabinetry,0,.443,0);
    box(stand,bench.w-.48,.13,bench.d-.42,colors.rubber,0,.077,0);
    for(const x of [-1.52,0,1.52]){
      for (const z of [-.692,.692]) {
        rounded(stand,1.43,.57,.047,.012,colors.dark,x,.455,z);
        const drawerZ=z+Math.sign(z)*.027;
        for(const y of [.34,.59]) {
          rounded(stand,1.37,.235,.034,.012,colors.cabinetry,x,y,drawerZ);
          rounded(stand,.31,.033,.065,.012,trim,x,y+.059,drawerZ+Math.sign(z)*.039);
        }
      }
    }
    sign(stand,bench.name,0,.88,.787,2);
    const ids=layout[index];
    ids.forEach((id,slot)=>{
      const x=(slot-(ids.length-1)/2)*(ids.length===4?1.12:1.37);
      const group=new T.Group();
      group.position.set(x,1.01,0);
      group.scale.setScalar(ids.length===4?.57:.68);
      stand.add(group);
      if(tools.some(tool=>tool.id===id)) instrument(group,id);
      else {
        const model=deviceModel(group,id);
        for(const effect of model.effects) effect.part.visible=effect.kind==='decay';
      }
      sign(stand,all.get(id),x,1.12,.72,.93);
      interactables.push({id,name:all.get(id),position:new T.Vector3(bench.x+x,1.42,bench.z+.48)});
    });
    for(const x of [-2.03,2.03]){
      rounded(stand,.29,.035,.35,.01,colors.rubber,x,1.015,-.36);
      const hue=index%3===0?colors.yellow:index%3===1?colors.teal:colors.porcelain;
      cylinder(stand,.071,.089,.215,hue,x,1.143,-.36);
      cylinder(stand,.047,.047,.058,colors.dark,x,1.28,-.36);
      rounded(stand,.095,.071,.012,.008,colors.porcelain,x,1.151,-.274);
    }
    if(index===0){
      for(let i=0;i<6;i++) {
        const x=-1.69+i*.20;
        const vessel=cylinder(stand,.064,.064,.19,glass,x,1.115,-.53,true);
        vessel.renderOrder=2;
        const mat=new T.MeshStandardMaterial({color:0x72cedb});
        const fill=cylinder(stand,.06,.06,.15,mat,x,1.025,-.53);
        const deposit=cylinder(stand,.061,.061,.038,colors.porcelain,x,1.031,-.53);
        samplesAtBench.push({fill,mat,deposit});
      }
    }
  }
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  const pressed=new Set();
  const movement = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
  const aim=new T.Vector3();
  const offset=new T.Vector3();
  let active=false, last=0, focusStation, dragging;
  function reset(){
    camera.position.set(0,1.68,6.65);
    camera.rotation.set(-.065,0,0);
    pressed.clear();
  }
  reset();

  function eligible(x,z){
    return Math.abs(x)<7.69 && Math.abs(z)<7.69 && !collisions.some(bench=>
      Math.abs(x-bench.x)<bench.w/2+.24 && Math.abs(z-bench.z)<bench.d/2+.24
    );
  }
  function selectedStation(){
    camera.getWorldDirection(aim);
    let best;
    let score=.91;
    for(const station of interactables){
      offset.subVectors(station.position,camera.position);
      const distance=offset.length();
      if(distance>3) continue;
      const alignment=offset.dot(aim)/distance;
      if(alignment>score){best=station;score=alignment;}
    }
    return best;
  }
  function interact(){
    const station=selectedStation();
    if(station){
      if(document.pointerLockElement===canvas) document.exitPointerLock();
      pressed.clear();
      callbacks.open(station.id);
    }
  }
  function look(dx,dy){
    camera.rotation.y-=dx*.0023;
    camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-dy*.0023,-1.34,1.34);
  }
  canvas.addEventListener('pointerdown',event=>{
    canvas.focus();
    dragging={x:event.clientX,y:event.clientY};
    if(event.pointerType==='mouse' && document.pointerLockElement!==canvas){
      canvas.requestPointerLock?.()?.catch(()=>{});
    } else if(event.pointerType!=='mouse') canvas.setPointerCapture(event.pointerId);
  });
  document.addEventListener('pointermove',event=>{
    if(!active)return;
    if(document.pointerLockElement===canvas) look(event.movementX,event.movementY);
    else if(dragging){look(event.clientX-dragging.x,event.clientY-dragging.y);dragging={x:event.clientX,y:event.clientY};}
  });
  document.addEventListener('pointerup',()=>{dragging=null;});
  document.addEventListener('pointercancel',()=>{dragging=null;});
  window.addEventListener('blur',()=>pressed.clear());
  document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas) pressed.clear();});
  document.addEventListener('keydown',event=>{
    if(!active || (document.activeElement!==canvas && document.activeElement!==document.body && document.pointerLockElement!==canvas)) return;
    if(movement.has(event.code)){
      pressed.add(event.code);
      event.preventDefault();
    } else if(event.code==='KeyE'&&!event.repeat) interact();
  });
  document.addEventListener('keyup',event=>pressed.delete(event.code));
  new ResizeObserver(()=>{
    const {clientWidth:w,clientHeight:h}=host;
    if(!w||!h) return;
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
  }).observe(host);
  renderer.setAnimationLoop(time=>{
    const dt=Math.min(.05,(time-last)/1000);
    last=time;
    if(!active)return;
    const turn=Number(pressed.has('ArrowLeft'))-Number(pressed.has('ArrowRight'));
    camera.rotation.y+=turn*dt*1.7;
    const front=Number(pressed.has('KeyW')||pressed.has('ArrowUp'))-Number(pressed.has('KeyS')||pressed.has('ArrowDown'));
    const strafe=Number(pressed.has('KeyD'))-Number(pressed.has('KeyA'));
    const speed=3.1*dt/Math.max(1,Math.hypot(front,strafe));
    const yaw=camera.rotation.y;
    const x=camera.position.x+(Math.cos(yaw)*strafe-Math.sin(yaw)*front)*speed;
    const z=camera.position.z+(-Math.sin(yaw)*strafe-Math.cos(yaw)*front)*speed;
    if(eligible(x,camera.position.z))camera.position.x=x;
    if(eligible(camera.position.x,z))camera.position.z=z;
    const target=selectedStation();
    if(target!==focusStation){focusStation=target;callbacks.focus(target);}
    callbacks.location(camera.position,camera.rotation.y);
    renderer.render(scene,camera);
  });
  return {
    active(value){active=value;if(!value){pressed.clear();if(document.pointerLockElement===canvas) document.exitPointerLock();}},
    reset, interact,
    move(code,on){if(on)pressed.add(code);else pressed.delete(code);},
    samples(items){
      items.forEach((item,index)=>{
        const {fill,mat,deposit}=samplesAtBench[index];
        fill.visible=item.volume>0;
        fill.scale.y=Math.max(.02,item.volume/item.capacity);
        fill.position.y=1.02+.075*fill.scale.y;
        mat.color.set(item.color);
        deposit.visible=item.mass>0&&item.settled;
      });
    }
  };
}
