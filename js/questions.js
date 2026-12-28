/*
  Van Speed Limit Check: the questions, their order and their words.

  A visit is a list of choices, such as ["crew-van", "light", "no", "glass"].
  follow() walks through it and says which question or answer comes next. Nothing here
  touches the page, so tools/second-opinion.js can walk every possible route as well.
*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rules.js'), require('./decide.js'));
  else root.Questions = factory(root.Rules, root.Decide);
})(typeof self !== 'undefined' ? self : this, function (Rules, Decide) {
  'use strict';

  var W = Rules.weights;
  // 2040 becomes "2,040 kg", with a space that never breaks across lines
  function kg(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ',') + '\u00a0kg'; }
  function range(from, to) { return kg(from).replace('\u00a0kg', '') + ' to ' + kg(to); }

  var PLATE = { img: 'weight-plate', width: 330, height: 216,
    alt: 'Example weight plate. The line 3,000 kg is marked as the fully loaded weight. The others are the weight with a trailer and the two axles.' };
  var PLATE_LINES = 'Skip the axle lines, marked “1 -” and “2 -”. Of the two weights left, use the smaller. <strong>Older plate?</strong> Use the one marked gross weight.';
  function v5c(box, name) {
    return { img: 'v5c-' + box.toLowerCase().replace('.', ''), width: 330, height: 163, paper: true, alt: 'Sketch of a V5C with box ' + box + ', ' + name + ', marked.' };
  }
  var UNKNOWN = { id: 'unknown', name: 'I don\'t know' };
  function add(choice, more) { return Object.assign({}, choice, more); }

  var all = {
    start: {
      text: 'What are you driving?',
      choices: [
        { id: 'van', name: 'Van', sub: 'Front seats only', gives: { vehicle: 'van' }, to: 'loaded' },
        { id: 'crew-van', name: 'Crew van', sub: 'Proper back seats too', gives: { vehicle: 'crew-van' }, to: 'empty' },
        { id: 'pick-up', name: 'Pick-up', sub: 'Open load bed', gives: {}, to: 'pick-up-seats' },
        { id: 'campervan', name: 'Campervan', sub: 'or motorhome', gives: { vehicle: 'camper' }, to: 'fixed' },
        { id: 'other', name: 'Car, minibus or lorry', gives: {}, to: 'other' }
      ]
    },

    // Vans with front seats only
    loaded: {
      text: 'How much can it weigh, full?',
      hint: 'It\'s on the <strong>metal plate</strong> on the door frame or under the bonnet.',
      help: { picture: PLATE, text: PLATE_LINES, instead: { name: 'Use the V5C instead', picture: v5c('F.1', 'maximum permissible mass') } },
      choices: [
        { id: 'small', name: kg(W.carDerived) + ' or less', gives: { loadedKg: W.carDerived }, to: 'body' },
        { id: 'medium', name: range(W.carDerived + 1, W.assumed), gives: { loadedKg: W.assumed } },
        { id: 'large', name: range(W.assumed + 1, W.lorry), gives: { loadedKg: W.lorry } },
        { id: 'lorry', name: 'Over ' + kg(W.lorry), gives: { loadedKg: W.lorry + 1 } },
        add(UNKNOWN, { crumb: 'weight not known', gives: { loadedKg: null, v5cBody: null } })
      ]
    },
    body: {
      text: 'What does the logbook call it?',
      hint: 'Look at <strong>box D.5</strong>, body type. The logbook is also called the V5C.',
      help: { picture: v5c('D.5', 'body type') },
      choices: [
        { id: 'car-derived', name: 'Car-derived van', gives: { v5cBody: 'car-derived' } },
        { id: 'something-else', name: 'Something else', crumb: 'D.5 says something else', gives: { v5cBody: 'other' } },
        add(UNKNOWN, { crumb: 'D.5 not known', gives: { v5cBody: null } })
      ]
    },

    // Crew vans and pick-ups
    'pick-up-seats': {
      text: 'Does it have back seats?',
      hint: 'A second row of proper seats, behind the driver.',
      pictures: true,
      choices: [
        { id: 'seats', name: 'Yes', sub: 'A second row', crumb: 'back seats', img: 'pick-up', gives: { vehicle: 'pickup-seats' }, to: 'empty' },
        { id: 'no-seats', name: 'No', sub: 'Front seats only', crumb: 'front seats only', img: 'pick-up-single', gives: { vehicle: 'pickup-no-seats' }, to: 'drive' }
      ]
    },
    empty: {
      text: 'How heavy is it empty?',
      hint: 'Look at <strong>box G</strong> in the logbook, the V5C.',
      help: { picture: v5c('G', 'mass in service'), text: 'Box G includes a driver and fuel, so the true empty weight is a little lower.' },
      choices: [
        { group: kg(W.dualPurpose) + ' or less', choices: [
          { id: 'light', name: 'Nothing heavy fitted since', crumb: kg(W.dualPurpose) + ' or less', gives: { v5cG: W.dualPurpose }, to: 'drive' },
          { id: 'light-then-parts', name: 'Racking, a hard top or other heavy parts fitted since', crumb: 'heavy parts fitted since', gives: { v5cG: W.dualPurpose, heavyPartsSince: true } }
        ] },
        { id: 'close', name: range(W.dualPurpose + 1, W.dualPurpose + W.boxGMargin), gives: { v5cG: W.dualPurpose + W.boxGMargin } },
        { id: 'heavy', name: 'Over ' + kg(W.dualPurpose + W.boxGMargin), sub: 'Petrol or diesel', gives: { v5cG: W.dualPurpose + W.boxGMargin + 1 } },
        { id: 'battery', name: 'Over ' + kg(W.dualPurpose), sub: 'Electric or any hybrid', crumb: 'over ' + kg(W.dualPurpose) + ', electric or hybrid', gives: { v5cG: W.dualPurpose + 1, hybrid: true } },
        add(UNKNOWN, { crumb: 'weight not known', gives: {} })
      ],
      link: { id: 'true-weight', name: 'I have the true unladen weight', crumb: null, gives: {}, to: 'true-empty' }
    },
    'true-empty': trueWeight(W.dualPurpose, 'drive'),
    drive: {
      text: 'Is it a 4x4?',
      hint: 'A 4x4 can drive <strong>all four wheels</strong>. The handbook will say.',
      help: { picture: { img: 'four-wheels', width: 330, height: 190, alt: 'Two vehicles seen from above. With two-wheel drive, two wheels are marked. With four-wheel drive, all four are.' },
        text: 'It counts if all four wheels are driven always, or only when you switch it on.' },
      choices: [
        { id: 'four', name: 'Yes', sub: 'Always, or when switched on', crumb: '4x4', gives: { fourWheelDrive: true } },
        { id: 'two', name: 'No', crumb: 'not 4x4', gives: { fourWheelDrive: false }, to: onlyCrewVans },
        add(UNKNOWN, { crumb: '4x4 not known', gives: { fourWheelDrive: null }, to: onlyCrewVans })
      ]
    },
    glass: {
      text: 'Are the back windows big enough?',
      hint: 'Think of A4 paper: <strong>three sheets</strong> of clear glass on each side, and <strong>one and a quarter</strong> at the back.',
      help: { picture: { img: 'glass-sizes', width: 340, height: 196, alt: 'A crew van window with three A4 sheets on it, and back doors with one and a quarter.' },
        text: 'Don\'t count the front door windows.' },
      choices: [
        { id: 'glass', name: 'Yes', sub: 'On both sides and at the back', crumb: 'enough glass', gives: { windows: true }, to: 'seats' },
        { id: 'no-glass', name: 'No', crumb: 'not enough glass', gives: { windows: false } },
        add(UNKNOWN, { crumb: 'glass not known', gives: { windows: null } })
      ]
    },
    seats: {
      text: 'Are the back seats far enough back?',
      hint: 'Take <strong>two measurements</strong> inside, and we\'ll do the sum.',
      help: { picture: { img: 'seat-measurement', width: 322, height: 214, alt: 'Side view of a crew van. A runs from the rear of the steering wheel to the back-rests of the last row. B runs from the rear of the steering wheel to the back end of the floor.' },
        text: 'Measure both from the edge of the steering wheel nearest the driver.' },
      measure: true,
      choices: [{ id: 'not-measured', name: 'I can\'t measure it now', crumb: 'seats not measured', gives: { seatTest: null } }]
    },

    // Campervans and motorhomes
    fixed: {
      text: 'Is all of this fixed in?',
      list: ['Seats and a table. The table may lift out', 'A bed', 'A cooker', 'Storage'],
      help: { picture: { img: 'camper-inside', width: 330, height: 200, alt: 'Inside a campervan. 1: seats and a table. 2: a bed. 3: a cooker. 4: storage.' },
        text: 'A cooker or bed you lift in and out isn\'t fixed.' },
      choices: [
        { id: 'fixed', name: 'Yes, all of it', crumb: 'all fixed in', gives: { fixedEquipment: true }, to: 'use' },
        { id: 'not-fixed', name: 'No', crumb: 'not all fixed in', gives: { fixedEquipment: false }, to: 'camper-seats' },
        { id: 'not-sure', name: 'I\'m not sure', crumb: 'not sure it\'s all fixed in', gives: { fixedEquipment: false }, to: 'camper-seats' }
      ]
    },
    'camper-seats': {
      text: 'Does it have back seats?',
      hint: 'Unless all of it is fixed in, it\'s treated as a van.',
      after: { text: 'Camper body on a pick-up?', name: 'Answer as a pick-up', route: ['pick-up'] },
      pictures: true,
      choices: [
        { id: 'front', name: 'No', sub: 'Front seats only', crumb: 'front seats only', img: 'van', gives: { vehicle: 'van' }, to: 'loaded' },
        { id: 'back', name: 'Yes', sub: 'Proper back seats too', crumb: 'back seats', img: 'crew-van', gives: { vehicle: 'crew-van' }, to: 'empty' }
      ]
    },
    use: {
      text: 'Do you also use it for selling, storage or as a workshop?',
      hint: 'Say yes too if it carries goods you don\'t need for living in it.',
      choices: [
        { id: 'no-trade', name: 'No', crumb: 'only for living in', gives: { tradeUse: false }, to: 'camper-weight' },
        { id: 'trade', name: 'Yes', crumb: 'selling, storage or workshop', gives: { tradeUse: true } }
      ]
    },
    'camper-weight': {
      text: 'How heavy is it empty?',
      hint: 'Use its <strong>weight plates</strong>, or <strong>box G</strong> on the V5C (logbook). Box G over ' + kg(W.motorhome) + '? Choose that, whatever the plate says.',
      help: { picture: PLATE, text: PLATE_LINES, instead: { name: 'Show box G on the V5C', picture: v5c('G', 'mass in service'), text: 'Box G includes a driver and fuel, so the true empty weight is a little lower.' },
        also: { name: 'Show box F.1 on the V5C', picture: v5c('F.1', 'maximum permissible mass') } },
      choices: [
        { id: 'plates', name: 'Every weight plate says ' + kg(W.motorhome) + ' or less', sub: 'Fully loaded, and box F.1 too if it\'s filled in', crumb: 'every plate ' + kg(W.motorhome) + ' or less', gives: { plateKg: [W.motorhome] } },
        { group: 'Box G says ' + kg(W.motorhome) + ' or less', choices: [
          { id: 'light', name: 'Nothing heavy fitted since', crumb: 'box G ' + kg(W.motorhome) + ' or less', gives: { v5cG: W.motorhome } },
          { id: 'light-then-parts', name: 'Converted or added to since', crumb: 'converted since', gives: { v5cG: W.motorhome, heavyPartsSince: true } }
        ] },
        { id: 'heavy', name: 'Box G says over ' + kg(W.motorhome), crumb: 'box G over ' + kg(W.motorhome), gives: { v5cG: W.motorhome + 1 } },
        add(UNKNOWN, { crumb: 'weight not known', gives: {} })
      ],
      link: { id: 'true-weight', name: 'I have the true unladen weight', crumb: null, gives: {}, to: 'true-camper' }
    },
    'true-camper': trueWeight(W.motorhome),

    other: {
      text: 'Which one is it?',
      hint: 'Seat numbers include the driver.',
      choices: [
        { id: 'car', name: 'Car or people carrier', sub: 'Up to 9 seats', crumb: 'car or people carrier', gives: { vehicle: 'car' } },
        { id: 'minibus', name: 'Minibus', sub: '10 seats or more', gives: { vehicle: 'minibus', lengthM: Rules.longBus } },
        { id: 'long-minibus', name: 'Minibus over ' + Rules.longBus + ' metres', sub: '10 seats or more', gives: { vehicle: 'minibus', lengthM: Rules.longBus + 1 } },
        { id: 'lorry', name: 'Lorry', sub: 'Over ' + kg(W.lorry) + ' fully loaded', gives: { vehicle: 'van', loadedKg: W.lorry + 1 } }
      ]
    }
  };

  function trueWeight(line, to) {
    return {
      text: 'What is the true unladen weight?',
      hint: 'From the maker in writing, or a weighbridge. It must count everything fitted since, such as racking or a hard top.',
      note: '<strong>Electric or hybrid?</strong> Take off the drive battery\'s weight first.',
      choices: [
        { id: 'under', name: kg(line) + ' or less', gives: { unladenKg: line }, to: to },
        { id: 'over', name: 'Over ' + kg(line), gives: { unladenKg: line + 1 } }
      ]
    };
  }
  function onlyCrewVans(facts) { return facts.vehicle === 'crew-van' ? 'glass' : null; }

  // Buttons on an answer that change it
  var EXTRAS = {
    'four-wheel-drive': { crumb: '4x4', gives: { fourWheelDrive: true }, on: ['V4', 'V5', 'V6'], question: 'Is it a 4x4?' },
    'very-heavy': { crumb: 'over ' + kg(W.motorhome) + ' empty', gives: { unladenKg: W.motorhome + 1 }, on: ['C1'], question: 'How heavy is it empty?' }
  };

  function choicesOf(question) {
    var flat = [];
    question.choices.forEach(function (choice) { flat = flat.concat(choice.group ? choice.choices : choice); });
    return question.link ? flat.concat(question.link) : flat;
  }

  // The two measurements travel in the route as "measured:120:360"
  function measured(id) {
    var parts = /^measured:(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(id);
    return parts && { id: id, crumb: 'seats measured', gives: { steeringToSeatCm: Number(parts[1]), steeringToFloorEndCm: Number(parts[2]) } };
  }

  // Reads what was typed. Gives { a, b } in centimetres, or { field, error }
  function readMeasurements(a, b) {
    function read(text) {
      var tidy = text.trim().replace(/\s*cm\.?$/i, '').replace(',', '.');
      return /^\d{1,4}(\.\d{1,2})?$/.test(tidy) ? Number(tidy) : null;
    }
    var pair = { a: read(a), b: read(b) };
    for (var name in pair) {
      if (pair[name] === null || pair[name] < 50 || pair[name] > 1000) {
        return { field: name, error: 'Enter ' + name.toUpperCase() + ' in centimetres, between 50 and 1000. For example, ' + (name === 'a' ? '120' : '360') + '.' };
      }
    }
    if (pair.a > pair.b) return { field: 'a', error: 'A can\'t be longer than B. Check that they aren\'t the wrong way round.' };
    return pair;
  }

  // Walks a route. Gives null if a choice doesn't belong there
  function follow(route) {
    var at = 'start', facts = {}, steps = [], found = null;
    for (var i = 0; i < route.length; i++) {
      var id = route[i], choice;
      if (at === null) {
        choice = EXTRAS[id];
        if (!choice || choice.on.indexOf(found.row) === -1) return null;
        steps.push({ question: choice.question, crumb: choice.crumb, extra: true });
        Object.assign(facts, choice.gives);
      } else {
        var question = all[at];
        choice = choicesOf(question).filter(function (one) { return one.id === id; })[0] || (question.measure && measured(id));
        if (!choice) return null;
        steps.push({ at: at, id: id, question: question.text, crumb: choice.crumb === undefined ? choice.name : choice.crumb });
        Object.assign(facts, choice.gives);
        at = (typeof choice.to === 'function' ? choice.to(facts) : choice.to) || null;
      }
      if (at === null) found = Decide.type(facts);
    }
    return { at: at, facts: facts, steps: steps, row: found && found.row, type: found && found.type, start: route[0] || null };
  }

  return { all: all, extras: EXTRAS, follow: follow, choicesOf: choicesOf, readMeasurements: readMeasurements, kg: kg, range: range };
});
