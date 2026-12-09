import './style.css';
import { elements, compounds } from './catalog.js';
import { devices, decayFraction, format } from './experiments.js';
import { createScene } from './scene.js';

const $ = id => document.getElementById(id);
let scene;
try {
  scene = createScene($('scene'));
} catch {
  $('scene').innerHTML = '<p class="scene-error">Для 3D-сцены нужен WebGL. Расчёты опытов доступны.</p>';
}
let selected = devices[0];
let currentFrame;
let catalog = elements;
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

function drawDecay(parent, periods) {
  const canvas = add('canvas', 'График убывания доли исходных ядер', parent, 'curve');
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',`График экспоненциального распада. Через ${format(periods)} периодов осталось ${format(decayFraction(periods)*100)} %.`);
  canvas.width = 520;
  canvas.height = 140;
  const ctx=canvas.getContext('2d');
  ctx.font='12px system-ui';
  ctx.fillStyle='#a0b0af';
  ctx.fillText('100%',5,19);
  ctx.fillText('0%',14,111);
  ctx.fillText('0',42,130);
  ctx.fillText(format(periods)+' T½',436,130);
  ctx.strokeStyle='#405554';
  ctx.beginPath();
  ctx.moveTo(43,15);
  ctx.lineTo(43,107);
  ctx.lineTo(501,107);
  ctx.stroke();
  ctx.strokeStyle='#78ebc6';
  ctx.lineWidth=2.5;
  ctx.beginPath();
  for(let i=0;i<=100;i++){
    const x=43+458*i/100;
    const y=107-decayFraction(periods*i/100)*92;
    if(i===0) ctx.moveTo(x,y);
    else ctx.lineTo(x,y);
  }
  ctx.stroke();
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
  if(result.periods) drawDecay(parent,result.periods);
  add('div',result.note,parent);
}

$('experiment').onsubmit = event => {
  event.preventDefault();
  stop();
  const values = Object.fromEntries([...new FormData(event.currentTarget)].map(([key,value])=>[key,Number(value)]));
  const result = selected.run($('sample').value,values);
  const decaying = selected.id === 'decay';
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
      $('result').textContent=`Прошло ${format(elapsed)} T½ из ${format(values.periods)} T½. Осталось ${format(100*fraction)} % исходных ядер.`;
    }
    if(progress<1){
      currentFrame=requestAnimationFrame(tick);
      return;
    }
    scene?.animate(false);
    $('status').textContent='ЗАВЕРШЁН';
    showResult(result);
    entries.unshift({title:deviceTitle+' · '+sample,date:new Date().toISOString(),equation:result.equation,summary:result.metrics.map(([label,value])=>label+' — '+value).join(' · ')});
    entries=entries.slice(0,100);
    try {
      localStorage.setItem('chemica-journal',JSON.stringify(entries));
    } catch {
      // Keep results available for the current session.
    }
    renderJournal();
  }
  currentFrame=requestAnimationFrame(tick);
};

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

function renderCatalog() {
  const query=$('search').value.trim().toLocaleLowerCase('ru').replace(/[₀-₉]/g, digit => String(digit.charCodeAt(0)-8320));
  const parent=$('substances');
  parent.replaceChildren();
  const matches=catalog.filter(item=>item.name.toLocaleLowerCase('ru').includes(query)||item.symbol.toLowerCase().includes(query)||(catalog===elements&&String(item.number)===query));
  if(!matches.length){
    add('p','Вещества по этому запросу не найдены.',parent);
    return;
  }
  const tiles=add('div','',parent,'tiles');
  for(const item of matches) {
    const tile=add('article','',tiles,'tile');
    if(catalog===elements) add('small',String(item.number),tile);
    add('strong',item.symbol.replace(/\d/g,digit=>String.fromCharCode(8320+Number(digit))),tile);
    add('small',item.name,tile);
  }
}

for(const button of document.querySelectorAll('[data-tab]')) {
  button.onclick=()=>{
    for(const tab of document.querySelectorAll('[data-tab]')) {
      const active=tab===button;
      tab.classList.toggle('selected',active);
      tab.setAttribute('aria-pressed',String(active));
      $(tab.dataset.tab).hidden=!active;
    }
  };
  button.setAttribute('aria-pressed',String(button.classList.contains('selected')));
}
function setCatalog(value) {
  catalog=value;
  for(const [id,list] of [['elements-filter',elements],['compounds-filter',compounds]]) {
    $(id).classList.toggle('selected',catalog===list);
    $(id).setAttribute('aria-pressed',String(catalog===list));
  }
  renderCatalog();
}
$('elements-filter').onclick=()=>setCatalog(elements);
$('compounds-filter').onclick=()=>setCatalog(compounds);
$('search').oninput=renderCatalog;
setCatalog(elements);
renderJournal();
