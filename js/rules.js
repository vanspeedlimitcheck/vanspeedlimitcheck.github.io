/*
  Van Speed Limit Check: every limit, weight, source and the last-checked date.

  This is the only place to change a figure. Afterwards:
    1. change any examples in data/test-cases.json that the new rule affects
    2. change the same figures by hand in tools/second-opinion.js
    3. run: node tools/update-pages.js
    4. reread the pages

  Limits are in mph, weights in kilograms, dates are the first day a limit applies.
*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Rules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  return {
    lastChecked: '2026-12-28',

    // "Not exceeding": a vehicle exactly on one of these lines passes
    weights: {
      carDerived: 2000,    // fully loaded
      dualPurpose: 2040,   // empty
      motorhome: 3050,     // empty
      lorry: 7500,         // fully loaded, and with any trailer added
      boxGMargin: 200,     // how far over the line driver and fuel might explain box G. Ours, on the safe side
      assumed: 3500        // the loaded weight we assume when we haven't asked
    },
    seatShare: 3,          // the back seats must be at least one third of the way back
    glass: { side: 1850, back: 770 },   // square centimetres
    longBus: 12,           // metres

    nations: ['england', 'wales', 'scotland', 'northern-ireland'],

    // Each list is in date order. The last entry that has started is the one that counts;
    // an entry without a date has applied since before this site began.
    builtUp: {
      england: [{ mph: 30 }],
      wales: [{ from: '2023-09-17', mph: 20 }],
      scotland: [{ mph: 30 }],
      'northern-ireland': [{ mph: 30 }]
    },
    // The same in all four nations. Van and car limits date from 1984, towing limits from 1986
    limits: {
      car: { single: 60, dual: 70, motorway: 70 },
      van: { single: 50, dual: 60, motorway: 70 },
      towing: { single: 50, dual: 60, motorway: 60 },
      longBus: { single: 50, dual: 60, motorway: 60 }
    },
    lorry: {
      england: [{ from: '2015-04-06', single: 50, dual: 60, motorway: 60 }],
      wales: [{ from: '2015-04-06', single: 50, dual: 60, motorway: 60 }],
      scotland: [{ single: 40, dual: 50, motorway: 60 }, { from: '2027-04-01', single: 50, dual: 60, motorway: 60 }],
      'northern-ireland': [{ single: 40, dual: 50, motorway: 60 }]
    },

    sources: {
      limits: 'https://www.gov.uk/speed-limits',
      vanTypes: 'https://www.gov.uk/government/publications/car-derived-vans-and-dual-purpose-vehicles/car-derived-vans-and-dual-purpose-vehicles',
      converting: 'https://www.gov.uk/government/publications/converting-a-vehicle-into-a-motor-caravan/converting-a-vehicle-into-a-motor-caravan',
      law: 'https://www.legislation.gov.uk/ukpga/1984/27/schedule/6',
      definitions: 'https://www.legislation.gov.uk/uksi/1986/1078/regulation/3',
      emptyWeight: 'https://www.legislation.gov.uk/ukpga/1988/52/section/190',
      scotland2026: 'https://www.legislation.gov.uk/ssi/2026/366/made',
      niLaw: 'https://www.legislation.gov.uk/nisr/1989/203/made',
      niLimits: 'https://www.nidirect.gov.uk/articles/speed-limits-and-penalties-breaking-them',
      police: 'https://www.westyorkshire.police.uk/ask-the-police/question/Q529',
      cameraUnit: 'https://www.avonandsomersetpas.co.uk/PAWeb/Public/FAQ',
      dftLetter: 'https://www.whatdotheyknow.com/request/clarification_on_the_definition',
      weighbridge: 'https://www.gov.uk/find-weighbridge'
    }
  };
});
