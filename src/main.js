import './style.css';
import { elements, compounds } from './catalog.js';
import { devices, decayFraction, format } from './experiments.js';
import { createScene } from './scene.js';
import { decayState, simulateSmallSample } from './decay.js';
import { isotopes } from './isotopes.js';
import { drawVisual, periodicPosition } from './visuals.js';
import { initSandbox } from './sandbox-ui.js';

const $ = id => document.getElementById(id);
let scene;
try {
  scene = createScene($('scene'));
} catch {
  $('scene').innerHTML = '<p class="scene-error">Для 3D-сцены нужен WebGL. Расчёты опытов доступны.</p>';
}
let selected = devices[0];
let currentFrame;
const isotopeCatalog = Object.entries(isotopes).map(([id,isotope])=>({
  ...isotope, id, symbol:isotope.parent, name:isotope.label, element:id.match(/^[A-Z][a-z]?/)[0], mass:Number(id.match(/\d+/)[0])
}));
const catalogs = {elements,compounds,isotopes:isotopeCatalog};
let catalog = 'elements';
let entries = [];
try {
  const saved = JSON.parse(localStorage.getItem('chemica-journal') ?? '[]');
  if (Array.isArray(saved)) entries = saved.filter(item => item && typeof item.title === 'string' && typeof item.equation === 'string' && typeof item.summary === 'string' && !Number.isNaN(Date.parse(item.date)));
} catch {
  // The journal still works in memory when storage is unavailable.
}

function add(tag, text, parent, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  parent.append(node);
  return node;
}

function stop() {
  cancelAnimationFrame(currentFrame);
  scene?.animate(false);
}

function showDevice(device) {
  stop();
  selected = device;
  scene?.select(device.id);
  for (const button of $('devices').children) {
    const active = button.dataset.device === device.id;
    button.classList.toggle('selected', active);
    button.setAttribute('aria-pressed', String(active));
  }
  $('device-title').textContent = device.title;
  $('description').textContent = device.description;
  $('sample').replaceChildren(...Object.entries(device.samples).map(([id, label]) => new Option(label, id)));
  $('parameter-fields').replaceChildren();
  for (const field of device.fields) {
    const label = add('label', field.label, $('parameter-fields'));
    const input = add('input', '', label);
    Object.assign(input,{type:'number',name:field.key,min:field.min,max:field.max,step:field.step,value:field.value,required:true});
  }
  $('status').textContent = 'ОЖИДАНИЕ';
  $('result').textContent = 'Задайте параметры и запустите опыт. Здесь появятся уравнения, измерения и графики.';
}

for (const device of devices) {
  const button = add('button', '', $('devices'), 'device');
  button.dataset.device = device.id;
  add('span', device.icon, button).setAttribute('aria-hidden','true');
  button.append(device.title);
  button.onclick = () => showDevice(device);
}
showDevice(selected);
$('camera').onclick = () => scene?.reset();
$('reset').onclick = () => showDevice(selected);

function drawDecay(parent, result) {
  const { sample, periods, quantity, observed } = result;
  const states=Array.from({ length: 161 }, (_, index) => decayState(sample, periods*index/160, quantity));
  const controls=add('div','',parent,'filters plot-controls');
  const nuclei=add('button','Доля ядер',controls);
  const activity=add('button','Активность',controls);
  const canvas=add('canvas','График распада',parent,'curve');
  const legend=add('div','',parent,'decay-legend');
  canvas.setAttribute('role','img');
  canvas.width=520;
  canvas.height=156;

  function plot(mode) {
    const isActivity=mode==='activity';
    for (const [button, selected] of [[nuclei,!isActivity],[activity,isActivity]]) {
      button.classList.toggle('selected',selected);
      button.setAttribute('aria-pressed',String(selected));
    }
    const parentLabel=isotopes[sample].parent;
    const series=[{
      label:parentLabel, color:'#78ebc6',
      values:states.map(state=>isActivity?state.activity:state.remaining)
    }];
    for (const [index, product] of result.products.entries()) {
      if(isActivity && !states.some(state=>state.products[index].activity>0)) continue;
      series.push({
        label:product.name, color:index===0?'#84aafb':'#f0aa79',
        values:states.map(state=>isActivity?state.products[index].activity:state.products[index].amount)
      });
    }
    if(!isActivity&&observed) series.push({
      label:'Случайная реализация',color:'#f6e18e',dashed:true,
      values:states.map((_,index)=>observed(periods*index/160))
    });

    const max=isActivity?Math.max(...series.flatMap(item=>item.values)):quantity;
    canvas.setAttribute('aria-label',isActivity
      ? 'График активности в беккерелях. Изотопы: '+series.map(item=>item.label).join(', ')
      : `График распада. Через ${format(periods)} периодов осталось ${format(decayFraction(periods)*100)} % исходных ядер.`);
    const ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,520,156);
    ctx.font='12px system-ui';
    ctx.fillStyle='#a0b0af';
    ctx.fillText(isActivity?format(max)+' Бк':'100%',5,19);
    ctx.fillText(isActivity?'0':'0%',14,124);
    ctx.fillText('0',64,145);
    ctx.fillText(format(periods)+' T½',436,145);
    ctx.strokeStyle='#405554';
    ctx.setLineDash([]);
    ctx.lineWidth=1;
    ctx.beginPath();
    ctx.moveTo(65,15);
    ctx.lineTo(65,120);
    ctx.lineTo(501,120);
    ctx.stroke();
    legend.replaceChildren();
    for(const item of series) {
      const key=add('span',item.label,legend);
      key.style.borderColor=item.color;
      ctx.strokeStyle=item.color;
      ctx.lineWidth=2;
      ctx.setLineDash(item.dashed?[4,4]:[]);
      ctx.beginPath();
      item.values.forEach((value,i)=>{
        const x=65+436*i/160;
        const y=120-value/max*105;
        if(i===0) ctx.moveTo(x,y);
        else ctx.lineTo(x,y);
      });
      ctx.stroke();
    }
  }
  nuclei.onclick=()=>plot('nuclei');
  activity.onclick=()=>plot('activity');
  plot('nuclei');
}

function showResult(result) {
  const parent = $('result');
  parent.replaceChildren();
  add('strong',result.equation,parent);
  const metrics = add('div','',parent,'metrics');
  for(const [label,value] of result.metrics) {
    const block=add('div','',metrics,'metric');
    add('strong',value,block);
    add('span',label,block);
  }
  if(result.periods){
    drawDecay(parent,result);
    const products=add('div','',parent,'decay-products');
    for(const product of result.products){
      const label=product.share===undefined?'':` · ветвь ${format(product.share*100)} %`;
      const activity=product.activity>0?` · ${format(product.activity)} Бк`:'';
      add('div',`${product.name}: ${format(product.amount)} ядер${label}${activity}`,products);
    }
    if(result.observed) add('div',`Случайный прогон: осталось ${result.observed(result.periods)} из ${format(result.quantity)} исходных ядер.`,products);
  }
  add('div',result.note,parent);
}

$('experiment').onsubmit = event => {
  event.preventDefault();
  stop();
  const values = Object.fromEntries([...new FormData(event.currentTarget)].map(([key,value])=>[key,Number(value)]));
  const result = selected.run($('sample').value,values);
  const decaying = selected.id === 'decay';
  if(decaying&&values.quantity<=2000) result.observed=simulateSmallSample(values.quantity);
  const duration = decaying ? 1000 * values.periods / values.speed : 1450;
  $('status').textContent='ВЫПОЛНЯЕТСЯ';
  $('result').textContent='Опыт запущен.';
  const deviceTitle=selected.title;
  const sample=$('sample').selectedOptions[0].textContent;
  const started=performance.now();
  scene?.animate(true);
  scene?.decay(1);
  function tick(time) {
    const progress=Math.min(1,(time-started)/duration);
    if(decaying) {
      const elapsed=Math.max(0,values.periods*progress);
      const fraction=decayFraction(elapsed);
      scene?.decay(fraction);
      const observed=result.observed?` Случайный прогон: ${result.observed(elapsed)} ядер.`:'';
      $('result').textContent=`Прошло ${format(elapsed)} T½ из ${format(values.periods)} T½. Ожидается ${format(100*fraction)} % исходных ядер.`+observed;
    }
    if(progress<1){
      currentFrame=requestAnimationFrame(tick);
      return;
    }
    scene?.animate(false);
    $('status').textContent='ЗАВЕРШЁН';
    showResult(result);
    record(deviceTitle+' · '+sample,result.equation,result.metrics.map(([label,value])=>label+' — '+value).join(' · '));
  }
  currentFrame=requestAnimationFrame(tick);
};

function record(title,equation,summary){
  entries.unshift({title,date:new Date().toISOString(),equation,summary});
  entries=entries.slice(0,100);
  try {
    localStorage.setItem('chemica-journal',JSON.stringify(entries));
  } catch {
    // Keep results available for the current session.
  }
  renderJournal();
}

function renderJournal() {
  $('log-count').textContent=entries.length;
  const parent=$('entries');
  parent.replaceChildren();
  if(!entries.length) add('p','Завершённые опыты появятся в журнале.',parent);
  for(const entry of entries){
    const block=add('article','',parent,'entry');
    add('time',new Date(entry.date).toLocaleString('ru-RU'),block).dateTime=entry.date;
    add('h2',entry.title,block);
    add('p',entry.equation,block);
    add('p',entry.summary,block);
  }
}

const subscript = text => text.replace(/\d/g,digit=>String.fromCharCode(8320+Number(digit)));
const normalize = text => text.toLocaleLowerCase('ru').replace(/[₀-₉]/g, digit => String(digit.charCodeAt(0)-8320));
const dialog=$('catalog-detail');

function showSubstance(item) {
  $('detail-name').textContent=item.name;
  const body=$('detail-body');
  body.replaceChildren();
  add('strong', catalog==='compounds'?subscript(item.symbol):item.symbol, body, 'detail-formula');
  drawVisual(body,item,catalog);
  if(catalog==='elements'){
    add('p', `Атомный номер и число протонов: ${item.number}.`,body);
  } else if(catalog==='compounds'){
    add('p','Схема показывает количество атомов каждого элемента в формуле.',body);
  } else {
    add('p',`Период полураспада: ${item.period}. Продукт указанного перехода: ${item.daughter}.`,body);
    add('p',item.emission,body);
    const open=add('button','Исследовать распад',body,'run');
    open.onclick=()=>{
      dialog.close();
      showDevice(devices.find(device=>device.id==='decay'));
      $('sample').value=item.id;
      activateTab('lab');
    };
  }
  dialog.showModal();
}

function renderCatalog() {
  const query=normalize($('search').value.trim());
  const parent=$('substances');
  parent.replaceChildren();
  const matches=catalogs[catalog].filter(item=>normalize(item.name).includes(query)||normalize(item.symbol).includes(query)||
    (catalog==='isotopes'&&normalize(item.id).includes(query))||(catalog==='elements'&&String(item.number)===query));
  if(!matches.length){
    add('p','Вещества по этому запросу не найдены.',parent);
    return;
  }
  const periodic=catalog==='elements'&&!query;
  const tiles=add('div','',parent,periodic?'tiles periodic':'tiles visual-tiles');
  for(const item of matches) {
    const tile=add('button','',tiles,'tile');
    tile.type='button';
    tile.title=item.name;
    if(periodic){
      const [column,row]=periodicPosition(item.symbol);
      tile.style.gridArea=`${row} / ${column}`;
      tile.dataset.series=String(row>=8?'f':column<=2?'s':column>=13?'p':'d');
    }
    if(catalog==='elements') add('small',String(item.number),tile);
    if(catalog!=='elements') drawVisual(tile,item,catalog);
    add('strong',catalog==='compounds'?subscript(item.symbol):item.symbol,tile);
    if(!periodic) add('small',item.name,tile);
    if(catalog==='isotopes') add('small',item.period,tile);
    tile.onclick=()=>showSubstance(item);
  }
}

function activateTab(id) {
  for(const tab of document.querySelectorAll('[data-tab]')) {
    const active=tab.dataset.tab===id;
    tab.classList.toggle('selected',active);
    tab.setAttribute('aria-pressed',String(active));
    $(tab.dataset.tab).hidden=!active;
  }
  room?.active(id==='room');
}

const sectionMenu=$('section-menu');
for(const button of sectionMenu.querySelectorAll('[data-tab]')) {
  button.onclick=()=>{
    activateTab(button.dataset.tab);
    sectionMenu.open=false;
    sectionMenu.querySelector('summary').focus({preventScroll:true});
  };
}
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&sectionMenu.open) {
    sectionMenu.open=false;
    sectionMenu.querySelector('summary').focus({preventScroll:true});
  }
});

function setCatalog(value) {
  catalog=value;
  for(const key of Object.keys(catalogs)) {
    $(key+'-filter').classList.toggle('selected',catalog===key);
    $(key+'-filter').setAttribute('aria-pressed',String(catalog===key));
  }
  renderCatalog();
}
for(const key of Object.keys(catalogs)) $(key+'-filter').onclick=()=>setCatalog(key);
$('search').oninput=renderCatalog;
setCatalog('elements');
renderJournal();
const room=initSandbox(devices,device=>{
  showDevice(device);
  activateTab('lab');
},record);
activateTab('room');
