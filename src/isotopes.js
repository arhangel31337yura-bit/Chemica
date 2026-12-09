import { elements } from './catalog.js';

// Rounded evaluated half-lives (NNDC NuDat). Products describe the indicated
// transition only. Minor branches and subsequent decays are outside this model.
const rows = [
  ['H3', 'He3', 'β⁻', 12.32, 'y'],
  ['Be7', 'Li7', 'электронный захват', 53.22, 'd'],
  ['Be10', 'B10', 'β⁻', 1.387e6, 'y'],
  ['C11', 'B11', 'β⁺', 20.334, 'min'],
  ['C14', 'N14', 'β⁻', 5730, 'y'],
  ['N13', 'C13', 'β⁺', 9.965, 'min'],
  ['O15', 'N15', 'β⁺', 122.24, 's'],
  ['F18', 'O18', 'β⁺ / электронный захват', 109.77, 'min'],
  ['Na22', 'Ne22', 'β⁺ / электронный захват', 2.602, 'y'],
  ['Na24', 'Mg24', 'β⁻', 14.997, 'h'],
  ['Mg28', 'Al28', 'β⁻', 20.915, 'h'],
  ['Al26', 'Mg26', 'β⁺ / электронный захват', 7.17e5, 'y'],
  ['Si31', 'P31', 'β⁻', 157.36, 'min'],
  ['Si32', 'P32', 'β⁻', 153, 'y'],
  ['P32', 'S32', 'β⁻', 14.268, 'd'],
  ['P33', 'S33', 'β⁻', 25.35, 'd'],
  ['S35', 'Cl35', 'β⁻', 87.37, 'd'],
  ['Cl36', 'Ar36', 'β⁻ (основная ветвь)', 3.01e5, 'y'],
  ['Cl38', 'Ar38', 'β⁻', 37.23, 'min'],
  ['Ar37', 'Cl37', 'электронный захват', 35.011, 'd'],
  ['Ar39', 'K39', 'β⁻', 269, 'y'],
  ['Ar41', 'K41', 'β⁻', 109.61, 'min'],
  ['K40', 'Ca40', 'β⁻ (основная ветвь)', 1.248e9, 'y'],
  ['K42', 'Ca42', 'β⁻', 12.355, 'h'],
  ['Ca41', 'K41', 'электронный захват', 9.94e4, 'y'],
  ['Ca45', 'Sc45', 'β⁻', 162.61, 'd'],
  ['Sc46', 'Ti46', 'β⁻', 83.79, 'd'],
  ['Ti44', 'Sc44', 'электронный захват', 59.1, 'y'],
  ['V48', 'Ti48', 'β⁺ / электронный захват', 15.974, 'd'],
  ['Cr51', 'V51', 'электронный захват', 27.7025, 'd'],
  ['Mn52', 'Cr52', 'β⁺ / электронный захват', 5.591, 'd'],
  ['Mn54', 'Cr54', 'электронный захват (основная ветвь)', 312.2, 'd'],
  ['Fe55', 'Mn55', 'электронный захват', 2.737, 'y'],
  ['Fe59', 'Co59', 'β⁻', 44.495, 'd'],
  ['Co57', 'Fe57', 'электронный захват', 271.74, 'd'],
  ['Co58', 'Fe58', 'β⁺ / электронный захват', 70.86, 'd'],
  ['Co60', 'Ni60', 'β⁻', 5.2714, 'y'],
  ['Ni59', 'Co59', 'электронный захват', 7.6e4, 'y'],
  ['Ni63', 'Cu63', 'β⁻', 101.2, 'y'],
  ['Cu64', 'Ni64 / Zn64', 'β⁺ / электронный захват / β⁻', 12.701, 'h'],
  ['Cu67', 'Zn67', 'β⁻', 61.83, 'h'],
  ['Zn65', 'Cu65', 'электронный захват / β⁺', 243.93, 'd'],
  ['Ga67', 'Zn67', 'электронный захват', 3.2617, 'd'],
  ['Ga68', 'Zn68', 'β⁺ / электронный захват', 67.71, 'min'],
  ['Ge68', 'Ga68', 'электронный захват', 270.95, 'd'],
  ['As73', 'Ge73', 'электронный захват', 80.30, 'd'],
  ['Se75', 'As75', 'электронный захват', 119.78, 'd'],
  ['Br82', 'Kr82', 'β⁻', 35.282, 'h'],
  ['Kr85', 'Rb85', 'β⁻', 10.756, 'y'],
  ['Rb87', 'Sr87', 'β⁻', 4.97e10, 'y'],
  ['Sr89', 'Y89', 'β⁻', 50.563, 'd'],
  ['Y90', 'Zr90', 'β⁻', 64.05, 'h'],
  ['Tc99m', 'Tc99', 'изомерный переход', 6.0067, 'h'],
  ['I131', 'Xe131', 'β⁻', 8.0252, 'd'],
  ['Po210', 'Pb206', 'α', 138.376, 'd']
];

const units = {
  s: [1, 'с'],
  min: [60, 'мин'],
  h: [3600, 'ч'],
  d: [86400, 'сут.'],
  y: [365.25 * 86400, 'г.']
};
const symbols = new Map(elements.map(element => [element.symbol, element.name]));
const superscripts = '⁰¹²³⁴⁵⁶⁷⁸⁹';

function notation(id) {
  return id.replace(/([A-Z][a-z]?)(\d+)(m?)/g, (_, symbol, mass, state) =>
    mass.replace(/\d/g, digit => superscripts[Number(digit)]) + (state ? 'ᵐ' : '') + symbol
  );
}

export const isotopes = Object.fromEntries(rows.map(([id, product, emission, period, unit]) => {
  const [, symbol, mass] = id.match(/^([A-Z][a-z]?)(\d+m?)$/);
  const [seconds, abbreviation] = units[unit];
  return [id, {
    label: `${symbols.get(symbol)}-${mass}`,
    parent: notation(id),
    daughter: notation(product),
    emission,
    halfLife: period * seconds,
    period: `${period.toLocaleString('ru-RU', { maximumFractionDigits: 6 })} ${abbreviation}`
  }];
}));
