import { elements } from './catalog.js';
const atomNumbers = new Map(elements.map(item=>[item.symbol,item.number]));
const palette={H:'#deece9',C:'#728b90',N:'#7fa7f4',O:'#ee8d7c',S:'#eec56d',Cl:'#89e0a1',Na:'#d8a5ee',Ca:'#9fe2cb'};
const rows=[
  ['H',...Array(16).fill(''),'He'],
  ['Li','Be',...Array(10).fill(''),'B','C','N','O','F','Ne'],
  ['Na','Mg',...Array(10).fill(''),'Al','Si','P','S','Cl','Ar'],
  ['K','Ca','Sc','Ti','V','Cr','Mn','Fe','Co','Ni','Cu','Zn','Ga','Ge','As','Se','Br','Kr'],
  ['Rb','Sr','Y','Zr','Nb','Mo','Tc','Ru','Rh','Pd','Ag','Cd','In','Sn','Sb','Te','I','Xe'],
  ['Cs','Ba','','Hf','Ta','W','Re','Os','Ir','Pt','Au','Hg','Tl','Pb','Bi','Po','At','Rn'],
  ['Fr','Ra','','Rf','Db','Sg','Bh','Hs','Mt','Ds','Rg','Cn','Nh','Fl','Mc','Lv','Ts','Og'],
  ['','','La','Ce','Pr','Nd','Pm','Sm','Eu','Gd','Tb','Dy','Ho','Er','Tm','Yb','Lu'],
  ['','','Ac','Th','Pa','U','Np','Pu','Am','Cm','Bk','Cf','Es','Fm','Md','No','Lr']
];
const placement=new Map(rows.flatMap((row,y)=>row.map((symbol,x)=>[symbol,[x+1,y+1]])));
export const periodicPosition = symbol => placement.get(symbol);

function composition(formula) {
  const groups=[new Map()];
  const tokens=formula.match(/[A-Z][a-z]?\d*|[()]\d*/g) ?? [];
  const add=(map,key,count)=>map.set(key,(map.get(key)??0)+count);
  for (const token of tokens) {
    if(token==='(') groups.push(new Map());
    else if(token.startsWith(')')){
      const closed=groups.pop();
      const multiplier=Number(token.slice(1))||1;
      for(const [key,count] of closed) add(groups.at(-1),key,count*multiplier);
    } else {
      const [,symbol,count]=token.match(/^([A-Z][a-z]?)(\d*)$/);
      add(groups.at(-1),symbol,Number(count)||1);
    }
  }
  return groups[0];
}

function svg(tag, attributes) {
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attributes)) node.setAttribute(key,value);
  return node;
}

export function drawVisual(parent,item,kind){
  const graph=svg('svg',{viewBox:'0 0 128 90',class:'molecule',role:'img'});
  parent.append(graph);
  if(kind==='compounds'){
    const atoms=[...composition(item.symbol)];
    graph.setAttribute('aria-label',atoms.map(([name,count])=>name+' '+count).join(', ')+'. Схема состава.');
    atoms.forEach(([symbol,count],index)=>{
      const groups=atoms.length;
      const direction=2*Math.PI*index/groups-Math.PI/2;
      const centerX=64+(groups>1?31*Math.cos(direction):0);
      const centerY=44+(groups>1?24*Math.sin(direction):0);
      graph.append(svg('circle',{cx:centerX,cy:centerY,r:15,fill:palette[symbol]??'#a1caba'}));
      const text=svg('text',{x:centerX,y:centerY+4,'text-anchor':'middle',fill:'#132725','font-size':11,'font-weight':700});
      text.textContent=symbol+(count>1?count:'');
      graph.append(text);
    });
    return;
  }
  const protons=kind==='isotopes'?atomNumbers.get(item.element):item.number;
  const neutrons=kind==='isotopes'?item.mass-protons:0;
  graph.setAttribute('aria-label',neutrons?protons+' протонов, '+neutrons+' нейтронов. Схема ядра.':protons+' протонов. Схема числа протонов.');
  for(let i=0;i<protons+neutrons;i++){
    const angle=i*2.399963;
    const distance=2.2*Math.sqrt(i);
    const proton=Math.floor((i+1)*protons/(protons+neutrons))>Math.floor(i*protons/(protons+neutrons));
    graph.append(svg('circle',{cx:64+distance*Math.cos(angle),cy:44+distance*Math.sin(angle),r:2.55,fill:proton?'#7ce3c2':'#759add',stroke:'#182627','stroke-width':.5}));
  }
}
