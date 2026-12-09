const solids = {
  carbonate: { name: 'Карбонат кальция', formula: 'CaCO₃', mass: 100.0869 },
  sand: { name: 'Кварц', formula: 'SiO₂', mass: 60.0843 },
  salt: { name: 'Хлорид натрия', formula: 'NaCl', mass: 58.4428 }
};

export const stocks = {
  water: { label: 'Дистиллированная вода', ions: {} },
  calcium: { label: 'CaCl₂ · 0,10 моль/л', ions: { Ca: .1, Cl: .2 } },
  carbonate: { label: 'Na₂CO₃ · 0,10 моль/л', ions: { Na: .2, CO3: .1 } },
  saline: { label: 'NaCl · 0,10 моль/л', ions: { Na: .1, Cl: .1 } },
  sand: { label: 'Кварцевая взвесь · 1 г/л', ions: {} }
};

export const tools = [
  { id: 'mixer', name: 'Смесительный стол', icon: '◈', zone: 'Мокрая химия', info: 'Дозируйте растворы и наблюдайте выпадение осадка.' },
  { id: 'pipette', name: 'Мерная пипетка', icon: '↧', zone: 'Мокрая химия', info: 'Перенесите точный объём однородной жидкости между ёмкостями.' },
  { id: 'cylinder', name: 'Мерный цилиндр', icon: '▥', zone: 'Мокрая химия', info: 'Измерьте объём жидкости в образце.' },
  { id: 'stirrer', name: 'Магнитная мешалка', icon: '↻', zone: 'Мокрая химия', info: 'Перемешайте жидкость и снова распределите осевшие частицы по всему объёму.' },
  { id: 'separator', name: 'Центрифуга', icon: '◉', zone: 'Разделение', info: 'Осадите взвесь и перелейте надосадочную жидкость в другую ёмкость.' },
  { id: 'filter', name: 'Фильтровальная установка', icon: '▽', zone: 'Разделение', info: 'Соберите твёрдые частицы и перенесите фильтрат.' },
  { id: 'evaporator', name: 'Выпарительная установка', icon: '♨︎', zone: 'Разделение', info: 'Удалите заданную долю воды. Для раствора NaCl модель учитывает кристаллизацию.' },
  { id: 'dryer', name: 'Сушильный шкаф', icon: '▣', zone: 'Разделение', info: 'Высушите отделённый осадок для взвешивания. Остаточная влажность образца в модели равна нулю.' },
  { id: 'balance', name: 'Аналитические весы', icon: '⚖︎', zone: 'Измерения', info: 'Взвесьте сухой остаток без тары.' },
  { id: 'conductivity', name: 'Кондуктометр', icon: 'ϟ', zone: 'Измерения', info: 'Оцените проводимость разбавленного раствора по концентрациям ионов при 25 °C.' },
  { id: 'turbidity', name: 'Турбидиметр', icon: '◐', zone: 'Измерения', info: 'Сравните концентрацию взвешенных частиц. Результат выражен в мг/л.' },
  { id: 'refractometer', name: 'Рефрактометр', icon: '◇', zone: 'Измерения', info: 'Оцените показатель преломления воды или прозрачного разбавленного раствора NaCl.' }
];

export function newSamples() {
  return ['Стакан A', 'Стакан B', 'Стакан C', 'Пробирка D', 'Пробирка E', 'Чашка F'].map((name, index) => ({
    name, capacity: [250, 250, 400, 50, 50, 150][index], volume: 0, ions: {}, solids: {}, settled: false, dry: false
  }));
}

export function restoreSamples(saved) {
  const clean = newSamples();
  if (!Array.isArray(saved) || saved.length !== clean.length) return clean;
  const validPool = (pool, keys) => pool && typeof pool === 'object' && !Array.isArray(pool) &&
    Object.entries(pool).every(([key, value]) => keys.includes(key) && Number.isFinite(value) && value >= 0);
  return clean.map((item, index) => {
    const previous = saved[index];
    if (!previous || !Number.isFinite(previous.volume) || previous.volume < 0 || previous.volume > item.capacity ||
        !validPool(previous.ions, ['Na', 'Ca', 'Cl', 'CO3']) || !validPool(previous.solids, Object.keys(solids))) return item;
    return {
      ...item, volume: previous.volume, ions: previous.ions, solids: previous.solids,
      settled: previous.settled === true, dry: previous.dry === true && previous.volume === 0
    };
  });
}

const epsilon = 1e-10;
const add = (pool, key, amount) => { pool[key] = (pool[key] ?? 0) + amount; };
const totalSolids = sample => Object.entries(sample.solids).reduce((mass, [id, moles]) => mass + moles * solids[id].mass, 0);
const require = (condition, text) => { if (!condition) throw new Error(text); };
const rounded = value => new Intl.NumberFormat('ru', { maximumSignificantDigits: 4 }).format(value);

function dissolveOrPrecipitate(sample) {
  const salt = sample.solids.salt ?? 0;
  const sodium = (sample.ions.Na ?? 0) + salt;
  const chloride = (sample.ions.Cl ?? 0) + salt;
  const available = Math.min(sodium, chloride);
  const newSalt = Math.max(0, available - 6.14 * sample.volume / 1000);
  sample.ions.Na = sodium - newSalt;
  sample.ions.Cl = chloride - newSalt;
  sample.solids.salt = newSalt;
  if (newSalt > salt + epsilon) sample.settled = false;
  if (sample.volume <= 0) return 0;
  // Concentration-based equilibrium at 25 °C, with CaCO3 polymorph and
  // carbonate speciation simplified to free Ca²⁺ and CO₃²⁻.
  const calcium = sample.ions.Ca ?? 0;
  const carbonate = sample.ions.CO3 ?? 0;
  const old = sample.solids.carbonate ?? 0;
  const a = calcium + old;
  const b = carbonate + old;
  const difference = Math.abs(a - b);
  const k = 3.3e-9 * (sample.volume / 1000) ** 2;
  const residual = 2 * k / (Math.sqrt(difference * difference + 4 * k) + difference);
  const solid = Math.max(0, Math.min(a, b) - residual);
  sample.ions.Ca = a - solid;
  sample.ions.CO3 = b - solid;
  sample.solids.carbonate = solid;
  if (solid > old + epsilon) sample.settled = false;
  return (solid - old) * solids.carbonate.mass;
}

function moveLiquid(from, into, amount) {
  require(amount <= from.volume + epsilon && amount > epsilon, 'В исходной ёмкости недостаточно жидкости.');
  require(amount + into.volume <= into.capacity + epsilon, 'В приёмной ёмкости недостаточно места.');
  const fraction = Math.min(1, amount / from.volume);
  for (const [ion, moles] of Object.entries(from.ions)) {
    add(into.ions, ion, moles * fraction);
    from.ions[ion] = moles * (1 - fraction);
  }
  from.volume = Math.max(0, from.volume - amount);
  into.volume = Math.min(into.capacity, into.volume + amount);
  into.dry = false;
  dissolveOrPrecipitate(into);
}

export function sampleDetails(sample) {
  const present = Object.entries(sample.solids).filter(([, moles]) => moles > epsilon);
  return {
    mass: totalSolids(sample),
    color: present.length && !sample.settled ? '#e5dcc4' : '#72cedb',
    phases: present.map(([id]) => solids[id].formula).join(' + '),
    phase: totalSolids(sample) <= epsilon ? 'Прозрачный раствор' : sample.dry ? 'Сухой остаток' : sample.settled ? 'Осадок' : 'Взвесь'
  };
}

export function operate(samples, tool, { source, target, reagent, amount }) {
  // Commit only after every input and capacity check succeeds.
  const next = structuredClone(samples);
  const a = next[source];
  const b = next[target];
  require(a, 'Выберите образец.');
  let message;
  switch (tool) {
    case 'mixer': {
      require(stocks[reagent] && Number.isFinite(amount) && amount > 0, 'Укажите раствор и положительный объём.');
      require(a.volume + amount <= a.capacity + epsilon, 'Этот объём не помещается в ёмкость.');
      for (const [ion, concentration] of Object.entries(stocks[reagent].ions)) add(a.ions, ion, concentration * amount / 1000);
      if (reagent === 'sand') {
        add(a.solids, 'sand', amount / (1000 * solids.sand.mass));
        a.settled = false;
      }
      a.volume = Math.min(a.capacity, a.volume + amount);
      a.dry = false;
      const change = dissolveOrPrecipitate(a);
      message = change > epsilon ? `Ca²⁺ + CO₃²⁻ → CaCO₃ ↓ · образовалось ${rounded(change)} г осадка.` : `Добавлено ${rounded(amount)} мл в ёмкость «${a.name}».`;
      break;
    }
    case 'pipette':
      require(b && b !== a, 'Выберите другую приёмную ёмкость.');
      require(totalSolids(a) <= epsilon || a.settled, 'Взвесь сначала нужно осадить или отфильтровать.');
      require(Number.isFinite(amount) && amount > 0 && amount <= 25, 'Пипетка дозирует от 0,1 до 25 мл.');
      moveLiquid(a, b, amount);
      message = `Перенесено ${rounded(amount)} мл в ёмкость «${b.name}».`;
      break;
    case 'separator':
    case 'filter':
      require(b && b !== a, 'Выберите другую ёмкость для отделённой жидкости.');
      require(a.volume > epsilon && totalSolids(a) > epsilon, 'Для разделения нужна жидкость с твёрдыми частицами.');
      moveLiquid(a, b, a.volume);
      a.settled = true;
      a.dry = false;
      message = `Твёрдая фаза осталась в ёмкости «${a.name}». Жидкость перенесена в «${b.name}». Модель предполагает полное отделение частиц.`;
      break;
    case 'evaporator': {
      require(a.volume > epsilon && Number.isFinite(amount) && amount > 0 && amount <= 100, 'Укажите долю испарения от 1 до 100%.');
      if (amount === 100) {
        const sodium = a.ions.Na ?? 0;
        const chloride = a.ions.Cl ?? 0;
        require(Math.abs(sodium - chloride) <= epsilon && (a.ions.Ca ?? 0) <= epsilon && (a.ions.CO3 ?? 0) <= epsilon, 'Полное выпаривание доступно для воды и раствора NaCl.');
      }
      a.volume *= 1 - amount / 100;
      dissolveOrPrecipitate(a);
      a.dry = a.volume <= epsilon;
      a.settled = a.dry;
      message = `Испарено ${rounded(amount)}% воды. Осталось ${rounded(a.volume)} мл жидкости.`;
      break;
    }
    case 'dryer':
      require(a.volume <= epsilon && totalSolids(a) > epsilon, 'Сначала отделите жидкость от осадка.');
      a.dry = true;
      message = 'Осадок высушен и готов к взвешиванию.';
      break;
    case 'balance':
      require(a.dry && totalSolids(a) > epsilon, 'Для измерения нужен сухой остаток. Используйте сушильный шкаф.');
      message = `Масса сухого остатка без тары · ${rounded(totalSolids(a))} г.`;
      break;
    case 'stirrer':
      require(a.volume > epsilon, 'Добавьте жидкость в ёмкость.');
      a.settled = false;
      dissolveOrPrecipitate(a);
      message = 'Образец перемешан.';
      break;
    case 'cylinder':
      message = `Объём жидкости · ${rounded(a.volume)} мл.`;
      break;
    case 'conductivity': {
      require(a.volume > epsilon, 'Для измерения нужен раствор.');
      const constants = { Na: 50.1, Cl: 76.35, Ca: 119, CO3: 138.6 };
      const strength = Object.values(a.ions).reduce((sum, value) => sum + value, 0) / (a.volume / 1000);
      require(strength <= .5, 'Раствор слишком концентрированный для этой модели.');
      const reading = Object.entries(a.ions).reduce((sum, [ion, value]) => sum + constants[ion] * value, 0) / (a.volume / 1000);
      message = `Проводимость · ≈ ${rounded(reading)} мСм/см. Приближение предельных ионных проводимостей.`;
      break;
    }
    case 'turbidity':
      require(a.volume > epsilon, 'Для измерения нужна жидкость.');
      message = `Взвешенные частицы · ${rounded(a.settled ? 0 : totalSolids(a) * 1e6 / a.volume)} мг/л.`;
      break;
    case 'refractometer': {
      require(a.volume > epsilon && totalSolids(a) <= epsilon && (a.ions.Ca ?? 0) <= epsilon && (a.ions.CO3 ?? 0) <= epsilon, 'Используйте воду или прозрачный раствор NaCl.');
      const concentration = (a.ions.Na ?? 0) / (a.volume / 1000);
      require(concentration <= .25, 'Раствор слишком концентрированный для этой модели.');
      message = `Показатель преломления · ≈ ${(1.3325 + .01 * concentration).toFixed(5).replace('.', ',')} (25 °C, 589 нм).`;
      break;
    }
    default:
      throw new Error('Выберите прибор из списка.');
  }
  return { samples: next, message };
}
