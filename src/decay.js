import { isotopes } from './isotopes.js';

// Evaluated branch fractions are rounded; weak channels into the same
// daughter are grouped. Listed chains follow the modeled channel only.
const branches = {
  K40: [{ name: '⁴⁰Ca', share: .8928 }, { name: '⁴⁰Ar', share: .1072 }],
  Cl36: [{ name: '³⁶Ar', share: .981 }, { name: '³⁶S', share: .019 }],
  Cu64: [{ name: '⁶⁴Ni', share: .615 }, { name: '⁶⁴Zn', share: .385 }]
};
const chains = {
  Si32: { name: '³²P', halfLife: isotopes.P32.halfLife, terminal: '³²S' },
  Ti44: { name: '⁴⁴Sc', halfLife: 3.97 * 3600, terminal: '⁴⁴Ca' },
  Ge68: { name: '⁶⁸Ga', halfLife: isotopes.Ga68.halfLife, terminal: '⁶⁸Zn' },
  Tc99m: { name: '⁹⁹Tc', halfLife: 211100 * 365.25 * 86400, terminal: '⁹⁹Ru' }
};
const log2 = Math.LN2;
const decayRate = halfLife => log2 / halfLife;
export const decayFraction = halfLives => Math.exp(-log2 * halfLives);

export function decayState(sample, periods, quantity) {
  const parent = isotopes[sample];
  const parentFraction = decayFraction(periods);
  const decayed = -Math.expm1(-log2 * periods);
  const chain = chains[sample];
  let products;
  if (chain) {
    // All times are in units of the parent half-life. The algebraic form
    // avoids subtracting nearly equal exponentials for short elapsed times.
    const relative = parent.halfLife / chain.halfLife;
    const a = log2 * periods;
    const difference = Math.abs(relative - 1);
    const intermediate = difference < 1e-8
      ? a * parentFraction
      : Math.exp(-a * Math.min(relative, 1)) * -Math.expm1(-a * difference) / difference;
    products = [
      { name: chain.name, amount: quantity * intermediate, activity: quantity * intermediate * decayRate(chain.halfLife) },
      { name: chain.terminal, amount: quantity * Math.max(0, decayed - intermediate), activity: 0 }
    ];
  } else {
    products = (branches[sample] ?? [{ name: parent.daughter, share: 1 }]).map(product => ({
      name: product.name, amount: quantity * decayed * product.share, activity: 0, share: branches[sample] ? product.share : undefined
    }));
  }
  return {
    remaining: quantity * parentFraction,
    changed: quantity * decayed,
    activity: quantity * parentFraction * decayRate(parent.halfLife),
    products,
    extended: Boolean(chain || branches[sample]),
    equation: `${parent.parent} → ${parent.daughter}${chain ? ' → ' + chain.terminal : ''} · ${parent.emission}`
  };
}

export function simulateSmallSample(quantity) {
  const lifetimes = Array.from({length:quantity},()=>-Math.log1p(-Math.random()) / log2).sort((a,b)=>a-b);
  return periods => {
    let low=0;
    let high=lifetimes.length;
    while(low<high){
      const middle=(low+high)>>>1;
      if(lifetimes[middle]<=periods) low=middle+1;
      else high=middle;
    }
    return quantity-low;
  };
}
