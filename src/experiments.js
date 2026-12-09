import { isotopes } from './isotopes.js';
import { decayState } from './decay.js';
export { decayFraction } from './decay.js';

const faraday = 96485.33212;
const lightSpeed = 299792458;
export const format = (number, digits = 3) => new Intl.NumberFormat('ru', {
  maximumSignificantDigits: digits,
  notation: number !== 0 && (Math.abs(number) < .001 || Math.abs(number) >= 1e6) ? 'scientific' : 'standard'
}).format(number);

const metric = (label, value, unit = '') => [label, [typeof value === 'number' ? format(value) : value, unit].filter(Boolean).join(' ')];
const field = (key, label, value, min, max, step = 'any') => ({ key, label, value, min, max, step });
export const devices = [
  {
    id: 'electrolysis', icon: 'ϟ', title: 'Электролизёр', description: 'Разложение воды электрическим током. Измерьте выход водорода и кислорода.',
    samples: { water: 'Вода · H₂O' },
    fields: [field('current','Ток, А',2,.01,20),field('seconds','Время, с',120,1,3600)],
    run(_, { current, seconds }) {
      const charge = current * seconds;
      const hydrogen = charge / (2 * faraday);
      return { equation:'2 H₂O → 2 H₂ ↑ + O₂ ↑', note:'Закон Фарадея при 100% выходе по току. Объёмы идеального газа при 25 °C и 1 атм.',
        metrics:[metric('Водород', hydrogen * 24465,'мл'),metric('Кислород', hydrogen * 24465 / 2,'мл'),metric('Заряд',charge,'Кл')] };
    }
  },
  {
    id:'centrifuge',icon:'◉',title:'Центрифуга',description:'Оцените осаждение взвеси в воде по закону Стокса.',
    samples:{ silica:'Диоксид кремния · SiO₂', chalk:'Карбонат кальция · CaCO₃' },
    fields:[field('rpm','Обороты, об/мин',2000,100,10000),field('diameter','Диаметр частиц, мкм',2,.1,3),field('seconds','Время, с',60,1,600)],
    run(sample,{rpm,diameter,seconds}) {
      const outerRadius=.10;
      const innerRadius=.08;
      const omega = rpm * 2 * Math.PI / 60;
      const density = sample === 'silica' ? 2650 : 2710;
      const rate = (density - 998.2) * (diameter * 1e-6) ** 2 * omega ** 2 / (18 * .001002);
      const timeToPellet = Math.log(outerRadius / innerRadius) / rate;
      const threshold = outerRadius * Math.exp(-rate * seconds);
      const fraction = Math.min(1, (outerRadius - threshold) / (outerRadius - innerRadius));
      return {equation:'vᵣ = Δρ d² ω² r / (18 μ)',note:'Сферические частицы, разбавленная взвесь в воде при 20 °C, равномерное начальное распределение по радиусу от 8 до 10 см.',
        metrics:[metric('Ускорение на 10 см',omega ** 2 * outerRadius / 9.80665,'g'),metric('Доля осадка',100 * fraction,'%'),metric('До полного осаждения',timeToPellet,'с')]};
    }
  },
  {
    id:'decay',icon:'☢︎',title:'Ускоритель распада',description:'Ускорьте время симуляции и наблюдайте изменение состава образца.',
    samples:Object.fromEntries(Object.entries(isotopes).map(([id,isotope]) => [id, `${isotope.label} · ${isotope.parent}`])),
    fields:[field('periods','Время, периодов полураспада',3,.05,30),field('quantity','Начальное число ядер',1000000,1,1e12,1),field('speed','Темп, периодов за секунду',1,.25,20)],
    run(sample,{periods,quantity}) {
      const isotope = isotopes[sample];
      const state = decayState(sample, periods, quantity);
      return {equation:state.equation,
        note:`Период полураспада — ${isotope.period}. Средние значения по экспоненциальной модели. Дочерняя активность учитывает только включённые в модель переходы.`,
        periods, sample, quantity, products:state.products,
        metrics:[metric('Ожидается исходных ядер',state.remaining,'ядер'),metric('Ожидается распадов исходных ядер',state.changed),metric('Активность исходного изотопа',state.activity,'Бк')]};
    }
  },
  {
    id:'accelerator',icon:'◎',title:'Ускоритель частиц',description:'Сравните кинетическую энергию и релятивистскую скорость пучка в вакууме.',
    samples:{ electron:'Электрон · e⁻', proton:'Протон · p⁺' },
    fields:[field('voltage','Разность потенциалов, кВ',100,1,10000)],
    run(sample,{voltage}) {
      const restEnergyKeV = sample === 'electron' ? 510.99895 : 938272.088;
      const gamma = 1 + voltage / restEnergyKeV;
      const velocity = lightSpeed * Math.sqrt(1 - 1 / gamma ** 2);
      return {equation:'Eₖ = |q|ΔV,  γ = 1 + Eₖ/(mc²)',note:'Однозарядная частица стартует из состояния покоя. Модель учитывает специальную теорию относительности.',
        metrics:[metric('Кинетическая энергия',voltage,'кэВ'),metric('Скорость',velocity,'м/с'),metric('Доля скорости света',100 * velocity / lightSpeed,'%')]};
    }
  },
  {
    id:'heater',icon:'♨︎',title:'Нагреватель',description:'Нагрейте воду, оцените время до кипения и количество пара.',
    samples:{ water:'Вода · H₂O' },
    fields:[field('power','Мощность, Вт',500,10,2000),field('mass','Масса воды, г',100,10,1000),field('seconds','Время, с',120,1,3600)],
    run(_, {power,mass,seconds}) {
      const energy = power * seconds;
      const heatToBoil = mass * 4.184 * 80;
      const temperature = Math.min(100, 20 + energy / (mass * 4.184));
      const evaporated = Math.min(mass, Math.max(0, energy - heatToBoil) / 2257);
      return {equation:'Q = mcΔT + Lmₚₐᵣ',note:'Начальная температура 20 °C, давление 1 атм. Теплопотерями пренебрегаем. Температура относится к воде до полного испарения.',
        metrics:[metric('Температура воды', evaporated >= mass ? 'Вся вода испарилась' : temperature, evaporated >= mass ? '' : '°C'),metric('Образовалось пара',evaporated,'г'),metric('До кипения',heatToBoil / power,'с')]};
    }
  },
  {
    id:'titration',icon:'⚗︎',title:'Титратор',description:'Рассчитайте pH и найдите точку эквивалентности при титровании сильной кислоты.',
    samples:{ acid:'HCl + NaOH' },
    fields:[field('base','Объём NaOH 0,1 M, мл',25,0,100)],
    run(_, {base}) {
      const acid = 25;
      const excess = .1 * (acid - base) / (acid + base);
      const hydrogen = excess < 0 ? 2e-14 / (Math.hypot(excess,2e-7) - excess) : (excess + Math.hypot(excess,2e-7)) / 2;
      return {equation:'HCl + NaOH → NaCl + H₂O',note:'Исходный образец — 25 мл HCl 0,1 M при 25 °C. Учтена автопротолизная константа воды. Активности считаются равными концентрациям.',
        metrics:[metric('pH',-Math.log10(hydrogen), 'pH'),metric('Общий объём',acid + base,'мл'),metric('Точка эквивалентности',25,'мл NaOH')]};
    }
  }
];
