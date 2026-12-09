import { createRoom } from './room.js';
import { newSamples, restoreSamples, operate, sampleDetails, stocks, tools } from './sandbox.js';

export function initSandbox(devices, openBench, log) {
  const $ = id => document.getElementById(id);
  const choices = $('room-device');
  const source = $('sandbox-source');
  const target = $('sandbox-target');
  const reagent = $('sandbox-reagent');
  const amount = $('sandbox-amount');
  const feedback = $('sandbox-result');
  const samplesContainer = $('samples');
  const deviceMap = new Map(devices.map(device => [device.id,device]));
  const storageKey = 'chemica-samples-v1';
  let samples = newSamples();
  try {
    samples=restoreSamples(JSON.parse(localStorage.getItem(storageKey) ?? 'null'));
  } catch {
    // Malformed data or unavailable storage starts a fresh session.
  }
  function save() {
    try {
      localStorage.setItem(storageKey,JSON.stringify(samples));
    } catch {
      // The laboratory remains usable in memory.
    }
  }
  const labels = {
    mixer:'Добавить раствор', pipette:'Перенести жидкость', cylinder:'Измерить объём',
    stirrer:'Перемешать', separator:'Осадить и перелить жидкость', filter:'Фильтровать',
    evaporator:'Выпарить', dryer:'Высушить', balance:'Взвесить',
    conductivity:'Измерить проводимость', turbidity:'Измерить взвесь', refractometer:'Измерить преломление'
  };
  const formatted = value => new Intl.NumberFormat('ru', { maximumSignificantDigits: 4 }).format(value);

  for (const zone of new Set(tools.map(tool => tool.zone))) {
    const group = document.createElement('optgroup');
    group.label = zone;
    group.append(...tools.filter(tool=>tool.zone===zone).map(tool=>new Option(tool.name,tool.id)));
    choices.append(group);
  }
  const stand = document.createElement('optgroup');
  stand.label='Испытательный стенд';
  stand.append(...devices.map(device=>new Option(device.title,device.id)));
  choices.append(stand);
  reagent.append(...Object.entries(stocks).map(([id, stock])=>new Option(stock.label,id)));
  reagent.value='calcium';
  for(const [index,sample] of samples.entries()){
    source.add(new Option(sample.name,index));
    target.add(new Option(sample.name,index));
  }
  target.value='1';

  let room;
  try {
    room = createRoom($('walk-scene'), devices, tools, {
      open(id){choices.value=id;selectTool();choices.focus();},
      focus(station){
        $('station-focus').textContent=station?.name??'Подойдите к прибору и наведите на него взгляд';
        $('use-station').disabled=!station;
      },
      location(position, yaw){
        const marker=$('room-position');
        marker.style.left=`${50+position.x*5.7}%`;
        marker.style.top=`${50+position.z*5.7}%`;
        marker.style.rotate=`${-yaw}rad`;
      }
    });
  } catch {
    $('walk-scene').textContent='Для прогулки нужен WebGL 2. Приборы песочницы доступны в списке.';
    $('walk-scene').classList.add('scene-error');
    $('room-reset').disabled=true;
    $('room-focus').disabled=true;
    document.querySelector('.walk-controls').hidden=true;
  }

  function renderSamples(){
    const snapshot=samples.map(sample=>({...sample,...sampleDetails(sample)}));
    samplesContainer.replaceChildren(...snapshot.map((item,index)=>{
      const card=document.createElement('button');
      card.type='button';
      card.className='sample-card';
      card.classList.toggle('selected',Number(source.value)===index);
      card.setAttribute('aria-pressed',String(Number(source.value)===index));
      const vessel=document.createElement('span');
      vessel.className='sample-vessel';
      const filling=document.createElement('i');
      filling.style.height=`${100*item.volume/item.capacity}%`;
      filling.style.backgroundColor=item.color;
      vessel.append(filling);
      if(item.mass>0&&item.settled) vessel.classList.add('sediment');
      const details=document.createElement('span');
      const name=document.createElement('strong');
      const contents=document.createElement('small');
      name.textContent=item.name;
      contents.textContent=item.volume<=0&&item.mass<=0?'Пусто':`${formatted(item.volume)} мл · ${item.phase}${item.phases?' · '+item.phases:''}`;
      details.append(name,contents);
      card.append(vessel,details);
      card.onclick=()=>{
        source.value=String(index);
        selectTarget();
        renderSamples();
        samplesContainer.children[index].focus();
      };
      return card;
    }));
    room?.samples(snapshot);
  }

  function selectTarget(){
    for(const option of target.options) option.disabled=option.value===source.value;
    if(target.value===source.value) target.value=source.value==='0'?'1':'0';
  }
  function selectTool(){
    const id=choices.value;
    const bench=deviceMap.get(id);
    const tool=tools.find(item=>item.id===id);
    $('room-device-title').textContent=bench?.title??tool.name;
    $('room-device-info').textContent=bench?.description??tool.info;
    $('sandbox-form').hidden=Boolean(bench);
    $('open-bench').hidden=!bench;
    $('reagent-field').hidden=id!=='mixer';
    $('target-field').hidden=!['separator','filter','pipette'].includes(id);
    amount.disabled=!['mixer','pipette','evaporator'].includes(id);
    $('amount-field').hidden=amount.disabled;
    $('amount-label').textContent=id==='evaporator'?'Доля испарения, %':'Объём, мл';
    amount.max=id==='pipette'?25:id==='evaporator'?100:400;
    amount.min=id==='evaporator'?1:.1;
    amount.value=id==='pipette'?10:50;
    $('sandbox-run').textContent=labels[id]??'';
    feedback.textContent=id==='mixer'?'Добавьте CaCl₂ и Na₂CO₃ в одну ёмкость, чтобы получить осадок.':'';
    feedback.classList.remove('invalid');
  }

  choices.onchange=selectTool;
  source.onchange=()=>{selectTarget();renderSamples();};
  $('room-reset').onclick=()=>room?.reset();
  $('room-focus').onclick=()=>document.querySelector('#walk-scene canvas')?.focus();
  $('use-station').onclick=()=>room?.interact();
  $('open-bench').onclick=()=>openBench(deviceMap.get(choices.value));
  $('clear-sample').onclick=()=>{
    samples[Number(source.value)]=newSamples()[Number(source.value)];
    save();
    feedback.textContent='Выбранная ёмкость очищена.';
    feedback.classList.remove('invalid');
    renderSamples();
  };
  for(const button of document.querySelectorAll('[data-move]')){
    button.onpointerdown=event=>{
      button.setPointerCapture(event.pointerId);
      room?.move(button.dataset.move,true);
    };
    button.onlostpointercapture=()=>room?.move(button.dataset.move,false);
    button.onkeydown=event=>{if(event.code==='Space'||event.code==='Enter')room?.move(button.dataset.move,true);};
    button.onkeyup=()=>room?.move(button.dataset.move,false);
    button.onblur=()=>room?.move(button.dataset.move,false);
  }

  $('sandbox-form').onsubmit=event=>{
    event.preventDefault();
    try{
      const result=operate(samples,choices.value,{source:Number(source.value),target:Number(target.value),reagent:reagent.value,amount:amount.valueAsNumber});
      samples=result.samples;
      save();
      feedback.textContent=result.message;
      feedback.classList.remove('invalid');
      log($('room-device-title').textContent+' · '+samples[Number(source.value)].name,'Песочница',result.message);
      renderSamples();
    }catch(error){
      feedback.textContent=error.message;
      feedback.classList.add('invalid');
    }
  };
  selectTool();
  selectTarget();
  renderSamples();
  return room;
}
