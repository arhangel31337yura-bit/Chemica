import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

function seededRandom(seed) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}

function texture(canvas, color=true) {
  const map=new T.CanvasTexture(canvas);
  if(color) map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=8;
  return map;
}

export function terrazzo() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  const random=seededRandom(4428);
  const textureData=ctx.createImageData(512,512);
  for(let i=0;i<textureData.data.length;i+=4) {
    const grain=(random()-.5)*8;
    textureData.data[i]=95+grain;
    textureData.data[i+1]=105+grain;
    textureData.data[i+2]=109+grain;
    textureData.data[i+3]=255;
  }
  ctx.putImageData(textureData,0,0);
  for(let i=0;i<1050;i++) {
    const x=random()*512, y=random()*512;
    const spread=.4+random()**3*3.4;
    ctx.fillStyle=['#a2a3a1','#797a77','#6f7372','#9b968d','#4b5357'][i%5];
    ctx.globalAlpha=.35+random()*.42;
    ctx.beginPath();
    for(let n=0;n<5;n++) {
      const angle=n*Math.PI*.4;
      const radius=spread*(.55+random()*.65);
      const px=x+Math.cos(angle)*radius, py=y+Math.sin(angle)*radius;
      if(n===0) ctx.moveTo(px,py);
      else ctx.lineTo(px,py);
    }
    ctx.fill();
  }
  ctx.globalAlpha=1;
  ctx.strokeStyle='#52595c';
  ctx.lineWidth=2;
  ctx.strokeRect(0,0,512,512);
  const map=texture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(10,10);
  return new T.MeshPhysicalMaterial({
    map, color:0xb8c3c6, roughness:.47, metalness:.07, clearcoat:.19, clearcoatRoughness:.35, envMapIntensity:.35
  });
}

export function brushedMetal() {
  const canvas=document.createElement('canvas');
  canvas.width=256;
  canvas.height=128;
  const ctx=canvas.getContext('2d');
  const random=seededRandom(667);
  const data=ctx.createImageData(canvas.width,canvas.height);
  for(let y=0;y<canvas.height;y++) {
    const streak=135+random()*54;
    for(let x=0;x<canvas.width;x++) {
      const shade=streak+(random()-.5)*7;
      const offset=(y*canvas.width+x)*4;
      data.data.set([shade,shade,shade,255],offset);
    }
  }
  ctx.putImageData(data,0,0);
  const map=texture(canvas,false);
  return new T.MeshStandardMaterial({
    color:0xaebeca,metalness:.74,roughness:.36,roughnessMap:map,bumpMap:map,bumpScale:.0018,envMapIntensity:1.04
  });
}

export function applyReflections(renderer, scene) {
  const reference=new RoomEnvironment();
  const generator=new T.PMREMGenerator(renderer);
  scene.environment=generator.fromScene(reference,.075,.1,100,{size:128}).texture;
  scene.environmentIntensity=.5;
  reference.dispose();
  generator.dispose();
}
