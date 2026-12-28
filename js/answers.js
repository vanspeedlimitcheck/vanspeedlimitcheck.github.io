/*
  Van Speed Limit Check: what each answer says.

  answerTo() turns a finished route into words and figures. It doesn't touch the page, so
  tools/second-opinion.js can read exactly what a visitor would be shown.
*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rules.js'), require('./decide.js'), require('./questions.js'));
  else root.Answers = factory(root.Rules, root.Decide, root.Questions);
})(typeof self !== 'undefined' ? self : this, function (Rules, Decide, Questions) {
  'use strict';

  var W = Rules.weights, S = Rules.sources, kg = Questions.kg;

  var ROADS = [
    { name: 'Built-up', sub: 'Street lights, no other sign' },
    { name: 'Single carriageway', sub: 'No central reservation' },
    { name: 'Dual carriageway', sub: 'Split by a central reservation' },
    { name: 'Motorway', sub: '' }
  ];
  function date(iso) {
    return new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  }
  function link(address, text) {
    return '<a href="' + address + '" target="_blank" rel="noopener">' + text + '<span class="vh"> (opens in a new tab)</span></a>';
  }

  // The four roads for a type. The two things that can change a limit, Wales and a trailer, are notes
  function rows(type, today) {
    function of(nation, towing) { return Decide.limits(type, { nation: nation, towing: towing, date: today }); }
    var plain = of('england', false), wales = of('wales', false), trailer = of('england', true);
    return ROADS.map(function (road, i) {
      var note = wales[i] !== plain[i] ? wales[i] + ' in Wales' : trailer[i] !== plain[i] ? trailer[i] + ' with trailer' : '';
      return { name: road.name, sub: road.sub, mph: plain[i], note: note };
    });
  }

  // Lorry limits differ by nation, and Scotland's change by themselves on the date in rules.js
  function lorry(today) {
    var places = [{ name: 'England and Wales', nation: 'england' }, { name: 'Scotland', nation: 'scotland' }, { name: 'Northern Ireland', nation: 'northern-ireland' }];
    var columns = places.map(function (place) { return Decide.limits('lorry', { nation: place.nation, date: today, towing: false }); });
    var next = Rules.lorry.scotland.filter(function (entry) { return entry.from > today; })[0];
    return {
      places: places.map(function (place) { return place.name; }),
      rows: ROADS.map(function (road, i) {
        return { name: road.name, sub: road.sub, note: i === 0 ? Decide.limits('lorry', { nation: 'wales', date: today }) [0] + ' in Wales' : '', mph: columns.map(function (column) { return column[i]; }) };
      }),
      change: next ? '<strong>Scotland changes on ' + date(next.from) + '</strong>, to ' + next.single + ' on single carriageways and ' + next.dual + ' on dual carriageways.' : ''
    };
  }

  var NOUN = { van: 'van', 'crew-van': 'crew van', 'pick-up': 'pick-up', campervan: 'camper', car: 'car', minibus: 'minibus', lorry: 'lorry' };
  var LEGAL = {
    V2: 'a car-derived van', V4: 'a goods vehicle', V5: 'a goods vehicle, for now', V1: 'a goods vehicle over ' + kg(W.lorry),
    K3: 'a dual-purpose vehicle', K6: 'a dual-purpose vehicle', P3: 'a dual-purpose vehicle',
    K1: 'a goods vehicle', K4: 'a goods vehicle', K5: 'a goods vehicle', P1: 'a goods vehicle', S1: 'a goods vehicle', M2: 'a goods vehicle',
    M3: 'a motorhome up to ' + kg(W.motorhome) + ' empty', M5: 'a motorhome over ' + kg(W.motorhome) + ' empty',
    C1: 'a passenger vehicle', C2: 'a passenger vehicle over ' + kg(W.motorhome) + ' empty', B1: 'a minibus', B2: 'a minibus'
  };

  var ASSUMED = 'We assumed it\'s ' + kg(W.assumed) + ' or less fully loaded. <a href="#heavy">Heavier?</a>';
  var NOT_KNOWN = 'Over ' + kg(W.lorry) + ' fully loaded, counting any trailer? <a href="#heavy">Lorry limits</a> apply.';
  var TOWING = 'Towing, and the two plates add up to more than ' + kg(W.lorry) + '? <a href="#heavy">Lorry limits</a> apply.';

  var UNSETTLED = '<strong>Official sources don\'t settle this, so we show the lower limits.</strong>';
  var MAKER = 'Ask the maker for the unladen weight in writing, or use a ' + link(S.weighbridge, 'public weighbridge') + ', with the vehicle empty and little fuel.';
  function workedOut(what, source) { return '<strong>Worked out by us:</strong> ' + what + ' No official page says this directly. We worked it out from ' + source + '.'; }
  var SECTION = link(S.emptyWeight, 'the legal meaning of unladen weight');

  function answerTo(route, today) {
    var visit = Questions.follow(route);
    if (!visit || !visit.row) return null;
    var row = visit.row, type = visit.type, facts = visit.facts, ids = visit.steps.map(function (step) { return step.id; });
    function said(id) { return ids.indexOf(id) !== -1; }
    function backTo(at) {   // the route up to a question, so that it can be answered again
      for (var i = 0; i < visit.steps.length; i++) if (visit.steps[i].at === at) return route.slice(0, i);
      return [];
    }

    var camper = visit.start === 'campervan', crew = facts.vehicle === 'crew-van';
    var what = visit.start === 'other' ? { car: 'car', minibus: 'minibus' }[facts.vehicle] || 'lorry' : visit.start;
    var noun = NOUN[what];
    var out = { row: row, type: type, unsure: type === 'unsure', noun: noun, vehicle: what, why: [], proof: [], missing: null, buttons: [], load: '', evidence: [] };

    if (row === 'V1') {
      out.lorry = lorry(today);
      out.headline = 'Lorry speed limits';
    } else {
      var rowsNow = rows(type, today), cars = rows('car', today), others = rows('goods', today);
      var carLimits = String(rowsNow.map(mph)) === String(cars.map(mph));
      out.rows = rowsNow;
      out.column = out.unsure ? 'Use these' : 'Your ' + noun;
      out.compare = { name: carLimits ? 'Most vans' : 'Cars', mph: (carLimits ? others : cars).map(mph) };
      out.headline = out.unsure ? 'Use van limits for now' : facts.vehicle === 'minibus' ? 'Your minibus has its own limits' : 'Your ' + noun + ' has ' + (carLimits ? 'car' : 'van') + ' speed limits';
    }
    function mph(road) { return road.mph; }
    out.legal = out.unsure ? 'These are the lower ones, so they fit whichever type it turns out to be.' : 'In law it\'s ' + LEGAL[row] + '.';

    // The loaded weight: lorry limits can be lower than van limits, so say what we don't know
    if (/^[KPS]/.test(row) || row === 'M2') out.load = ASSUMED;
    else if (/^V/.test(row) && facts.loadedKg === null) out.load = NOT_KNOWN;
    else if ((row === 'V3' || row === 'V4') && facts.loadedKg > W.assumed) out.load = TOWING;

    // Why
    var redirected = camper && facts.fixedEquipment === false;
    if (redirected) out.why.push(said('not-sure')
      ? 'you weren\'t sure that everything is fixed in, so we treated it as a van and not a motorhome.'
      : 'it isn\'t a motorhome in law, because not everything is fixed in. So we treated it as a van.');
    var boxGPass = facts.v5cG !== undefined && facts.unladenKg === undefined && /^(K3|K6|P3|M3)$/.test(row);
    var light = 'weighs ' + kg(W.dualPurpose) + ' or less empty';
    var lookUp = 'Look in the handbook, or ask the maker or a dealer.';
    var foundOut = { name: 'I\'ve found out', route: backTo('drive') };

    switch (row) {
      case 'V1':
        out.why.push('it can weigh more than ' + kg(W.lorry) + ' fully loaded.');
        break;
      case 'V2':
        out.why.push('it weighs ' + kg(W.carDerived) + ' or less fully loaded, and the V5C says it\'s a car-derived van.');
        break;
      case 'V4':
        out.why.push('it can weigh more than ' + kg(W.carDerived) + ' loaded, so it can\'t be a car-derived van. Being empty makes no difference.');
        break;
      case 'V5':
        out.why.push('it isn\'t registered as car-derived. If you think it should be, ask the maker for written confirmation. GOV.UK says to keep to van limits until the V5C is changed.');
        break;
      case 'K1': case 'P1':
        out.why.push(facts.unladenKg !== undefined
          ? 'it weighs more than ' + kg(W.dualPurpose) + ' empty, so it can\'t be a dual-purpose vehicle.'
          : 'box G is over ' + kg(W.dualPurpose + W.boxGMargin) + '. That\'s too much to be just the driver and fuel, so it weighs more than ' + kg(W.dualPurpose) + ' empty and can\'t be a dual-purpose vehicle.');
        if (facts.unladenKg === undefined) out.proof.push(workedOut('driver and fuel can explain up to ' + kg(W.boxGMargin) + ' of box G, on the safe side.', SECTION));
        break;
      case 'K3':
        out.why.push('it has proper back seats, ' + light + ', and can drive all four wheels.');
        break;
      case 'P3':
        out.why.push('it has back seats and a load bed, ' + light + ', and can drive all four wheels.');
        break;
      case 'K4':
        out.why.push('it isn\'t four-wheel drive and doesn\'t have enough clear glass behind the driver, so it can\'t be a dual-purpose vehicle.');
        break;
      case 'K5':
        out.why.push('it isn\'t four-wheel drive, and the back seats aren\'t far enough back for a dual-purpose vehicle. ' + sum());
        break;
      case 'K6':
        out.why.push('it ' + light + ', and has enough clear glass, with the back seats far enough back. ' + sum());
        out.why.push('This is only right if it has a fixed hard roof and a cushioned back row, with back-rests, for two or more.');
        break;
      case 'S1':
        out.why.push('it has no back seats and isn\'t four-wheel drive, so it can\'t be a dual-purpose vehicle.');
        break;
      case 'M2':
        out.why.push('selling, storage or workshop use makes it one. So does carrying goods you don\'t need for living in it.');
        break;
      case 'M3':
        out.why.push('everything it needs for living in is fixed in, and it weighs ' + kg(W.motorhome) + ' or less empty.');
        if (said('plates')) out.proof.push(workedOut('the empty weight can\'t be more than the most it may weigh full, so light plates are enough.', SECTION));
        break;
      case 'M5':
        out.why.push('it weighs more than ' + kg(W.motorhome) + ' empty.');
        break;
      case 'C1':
        out.why.push('it was built to carry people, up to 9 with the driver.');
        out.tap = { text: 'Over ' + kg(W.motorhome) + ' empty?', name: 'Tap here', route: route.concat('very-heavy') };
        break;
      case 'C2':
        out.why.push('it was built to carry people, but weighs more than ' + kg(W.motorhome) + ' empty.');
        break;
      case 'B1':
        out.why.push('it has 10 seats or more, and is ' + Rules.longBus + ' metres long or less.');
        break;
      case 'B2':
        out.why.push('it has 10 seats or more, and is over ' + Rules.longBus + ' metres long. That lowers the motorway limit.');
        break;

      // Can't be sure: what is missing, and who can settle it
      case 'V6':
        out.missing = facts.loadedKg === null ? {
          title: 'One thing is missing: its fully loaded weight',
          text: 'At ' + kg(W.carDerived) + ' or less it could have car limits, if it\'s also registered as car-derived.',
          steps: ['Look at the weight plate, or box F.1 on your V5C.', kg(W.carDerived) + ' or less? Then look at box D.5. If it says anything but car-derived van, use van limits.'],
          button: { name: 'I\'ve found the weight', route: backTo('loaded') }
        } : {
          title: 'One thing is missing: box D.5 on your V5C',
          text: 'If it says car-derived van, it has car limits. If D.5 says anything but car-derived van, use van limits.',
          button: { name: 'I\'ve found box D.5', route: backTo('body') }
        };
        break;
      case 'V3': case 'S2':
        out.missing = {
          title: 'The rules aren\'t clear here',
          text: 'We can\'t tell whether a 4x4 with front seats only counts as a dual-purpose vehicle, which has car limits. ' + UNSETTLED,
          after: 'Over ' + kg(W.dualPurpose) + ' empty, it can\'t count: it\'s a goods vehicle. The limits are the same.'
        };
        if (row === 'V3' && !facts.v5cBody && !(facts.loadedKg > W.carDerived)) out.missing.after += ' If it\'s ' + kg(W.carDerived) + ' or less loaded, and box D.5 on the V5C says car-derived van, it has car limits.';
        if (row === 'S2' && facts.fourWheelDrive === null) out.missing.after += ' If it isn\'t a 4x4, it\'s a goods vehicle too.';
        break;
      case 'P4':
        out.missing = {
          title: 'The rules aren\'t clear here',
          text: 'Without four-wheel drive, the back seats must be at least a third of the way from the steering wheel to the end of the floor. Nobody we found says how to measure the floor of an open pick-up. ' + UNSETTLED
        };
        break;
      case 'P5':
        out.missing = {
          title: 'One thing is missing: whether it\'s four-wheel drive',
          text: 'If it is, it has car limits. If not, keep to van limits. ' + lookUp, button: foundOut
        };
        break;
      case 'K7':
        out.missing = facts.windows === null ? {
          title: 'One thing is missing: how much glass it has',
          text: 'With enough clear glass, and the back seats far enough back, it has car limits. You can check both with a tape measure.',
          button: { name: 'Measure it now', route: backTo('glass') }
        } : {
          title: 'One thing is missing: the seat measurement',
          text: 'If the back seats are far enough back, it has car limits. All you need is a tape measure.',
          button: { name: 'Measure it now', route: backTo('seats') }
        };
        break;
      case 'K8':
        var failed = facts.windows === false || (facts.steeringToSeatCm !== undefined);
        out.missing = failed ? {
          title: 'One thing is missing: whether it\'s four-wheel drive',
          text: (facts.windows === false ? 'It doesn\'t have enough glass' : 'Its back seats aren\'t far enough back. ' + sum() + ' So it') + (facts.windows === false ? ', so it' : '') +
            ' needs four-wheel drive. If it is a 4x4, it has car limits. If not, van limits stay. ' + lookUp,
          button: foundOut
        } : {
          title: 'One thing is missing: four-wheel drive, or the glass and seats',
          text: 'Four-wheel drive gives it car limits. So does enough glass with the seats far enough back. Check whichever is easier.',
          button: foundOut, second: { name: 'Measure it now', route: backTo(facts.windows === null ? 'glass' : 'seats') }
        };
        break;
      case 'K2': case 'P2': case 'M4':
        out.missing = weightMissing();
        break;
    }

    function sum() {
      var a = facts.steeringToSeatCm, b = facts.steeringToFloorEndCm, times = Math.round(a * 100) * Rules.seatShare / 100;
      return Rules.seatShare + ' × ' + a + ' = ' + times + ' cm, and it needs at least ' + b + ' cm.';
    }

    function weightMissing() {
      var line = row === 'M4' ? W.motorhome : W.dualPurpose, first = row === 'M4' ? 'camper-weight' : 'empty';
      var missing = { title: 'One thing is missing: its true empty weight', text: 'At ' + kg(line) + ' or less it ' + (row === 'M4' ? 'has' : 'could have') + ' car limits.' };
      var trueWeight = { name: 'I\'ve found the weight', route: backTo(first).concat('true-weight') };
      if (said('unknown')) {
        missing.steps = ['Look at box G on your V5C.', 'Still close? ' + MAKER];
        if (row === 'M4') missing.steps[0] = 'Look at its weight plates, or box G on your V5C.';
        missing.button = { name: trueWeight.name, route: backTo(first) };
      } else {
        if (said('light-then-parts')) missing.text += ' Box G was recorded before the heavy parts were fitted, so it can\'t tell us.';
        else if (row === 'M4') missing.text += ' Box G includes a driver and fuel, and maybe water and gas, so it can\'t tell us.';
        else if (facts.hybrid) missing.text += ' Box G counts the drive battery, and the law doesn\'t.';
        else missing.text += ' Box G is close, but it includes a driver and fuel.';
        missing.steps = [MAKER];
        if (facts.hybrid) {
          missing.steps.push('Take off the drive battery\'s weight, which the maker can give you.');
          out.proof.push(workedOut('a hybrid\'s drive battery doesn\'t count towards its empty weight. GOV.UK says so for electric vehicles only.', SECTION));
        }
        missing.button = trueWeight;
      }
      if (row === 'K2') missing.after = '<strong>Before you pay to weigh it:</strong> unless it\'s a 4x4, it also needs enough glass and the back seats far enough back. If not, van limits apply whatever it weighs.';
      if (row === 'P2') missing.after = '<strong>Before you pay to weigh it:</strong> it only helps if it\'s a 4x4. Without four-wheel drive, official sources don\'t settle it, so keep to van limits.';
      return missing;
    }

    if (boxGPass) out.proof.push(workedOut('box G at or below the line is a safe pass, because it includes a driver and fuel.', SECTION));

    // "Why:" runs into the first sentence, so only the later ones start with a capital
    out.why = out.why.map(function (text, i) { return i ? text.charAt(0).toUpperCase() + text.slice(1) : text; });

    // Evidence to keep
    if (type === 'dual-purpose' || type === 'motorhome-light') {
      out.evidence.push('Your V5C may not show this type clearly, and a camera picture may not either. Keep photos of both sides, the back and the inside, and proof of the weight.');
      if (type === 'motorhome-light') out.evidence.push('If your V5C doesn\'t say “motor caravan”, some police forces may ask for proof.');
    }

    // Sources
    out.sources = [link(S.limits, 'limits')];
    if (row === 'V1') out.sources.push(link(S.niLimits, 'Northern Ireland'), link(S.scotland2026, 'Scotland\'s change'));
    else if (row === 'M2') out.sources.push(link(S.dftLetter, 'Department for Transport letter'));
    else if (/^M/.test(row)) out.sources.push(link(S.converting, 'motorhomes'), link(S.law, 'the law'));
    else if (/^C/.test(row)) out.sources.push(link(S.police, 'police answer'), link(S.law, 'the law'));
    else if (/^B/.test(row)) out.sources.push(link(S.law, 'the law'));
    else out.sources.push(link(S.vanTypes, 'van types'));
    if (/^(K[45678]|P4)$/.test(row)) out.sources.push(link(S.definitions, 'glass and seats'));
    if (/^(V3|S2)$/.test(row)) out.sources.push(link(S.cameraUnit, 'camera unit'));
    if (/^(K1|P1|P4)$/.test(row)) out.sources.push(link(S.police, 'police answer'));

    if (Questions.extras['four-wheel-drive'].on.indexOf(row) !== -1) out.buttons.push({ name: 'It\'s a 4x4', route: route.concat('four-wheel-drive') });
    return out;
  }

  return { answerTo: answerTo, rows: rows, lorry: lorry, date: date };
});
