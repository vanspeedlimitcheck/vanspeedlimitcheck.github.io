/*
  Van Speed Limit Check: works out a vehicle's legal type, and that type's limits.

  The tool, the "Run all checks" button and the files in tools/ all use this one file.
  The names K1, V4 and so on are the rows of our decision table. When something can't be
  settled, the type is "unsure" and the lower limits apply.

  A vehicle is described with the same words as data/test-cases.json. A missing or null
  fact means "not known", except that a missing fourWheelDrive means two-wheel drive.
*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rules.js'));
  else root.Decide = factory(root.Rules);
})(typeof self !== 'undefined' ? self : this, function (Rules) {
  'use strict';

  var W = Rules.weights;
  function known(fact) { return fact !== undefined && fact !== null; }

  // Does it pass an empty weight test? "pass", "fail" or "unsure"
  function emptyWeight(v, line) {
    var camper = v.vehicle === 'camper';
    if (known(v.unladenKg)) return v.unladenKg <= line ? 'pass' : 'fail';

    // Empty, a camper can't weigh more than it may weigh full. So if every plate is within the line, it passes
    var plates = camper && v.plateKg && v.plateKg.length > 0 && v.plateKg.every(function (kg) { return kg <= line; });
    if (plates) return known(v.v5cG) && v.v5cG > line ? 'unsure' : 'pass';

    // Box G of the V5C includes a driver and fuel, so it is normally more than the empty weight
    if (!known(v.v5cG)) return 'unsure';
    if (v.v5cG <= line) return v.heavyPartsSince ? 'unsure' : 'pass';
    if (camper || v.electric || v.hybrid) return 'unsure';   // water and gas, or a drive battery that doesn't count
    return v.v5cG <= line + W.boxGMargin ? 'unsure' : 'fail';
  }

  // Are the back seats far enough back? Whole hundredths, so that 120.1 x 3 is exactly 360.3
  function seatsFarEnoughBack(a, b) {
    return Rules.seatShare * Math.round(a * 100) >= Math.round(b * 100);
  }
  function seatTest(v) {
    if (known(v.steeringToSeatCm) && known(v.steeringToFloorEndCm)) return seatsFarEnoughBack(v.steeringToSeatCm, v.steeringToFloorEndCm);
    return known(v.seatTest) ? v.seatTest : null;
  }

  function van(v) {
    var light = known(v.loadedKg) && v.loadedKg <= W.carDerived;
    if (light && v.v5cBody === 'car-derived') return ['V2', 'car-derived-van'];
    if (v.fourWheelDrive && emptyWeight(v, W.dualPurpose) !== 'fail') return ['V3', 'unsure'];
    if (known(v.loadedKg) && !light) return ['V4', 'goods'];
    if (light && v.v5cBody === 'other') return ['V5', 'goods'];
    return ['V6', 'unsure'];
  }

  function crewVan(v) {
    var weight = emptyWeight(v, W.dualPurpose), seats = seatTest(v);
    if (weight === 'fail') return ['K1', 'goods'];
    if (weight === 'unsure') return ['K2', 'unsure'];
    if (v.fourWheelDrive) return ['K3', 'dual-purpose'];
    if (v.windows === true && seats === true) return ['K6', 'dual-purpose'];
    if (v.fourWheelDrive === null) return ['K8', 'unsure'];
    if (v.windows === false) return ['K4', 'goods'];
    if (v.windows === true && seats === false) return ['K5', 'goods'];
    return ['K7', 'unsure'];
  }

  function pickUpWithSeats(v) {
    var weight = emptyWeight(v, W.dualPurpose);
    if (weight === 'fail') return ['P1', 'goods'];
    if (weight === 'unsure') return ['P2', 'unsure'];
    if (v.fourWheelDrive) return ['P3', 'dual-purpose'];
    return v.fourWheelDrive === null ? ['P5', 'unsure'] : ['P4', 'unsure'];
  }

  function pickUpWithoutSeats(v) {
    var twoWheelDrive = !v.fourWheelDrive && v.fourWheelDrive !== null;
    return twoWheelDrive || emptyWeight(v, W.dualPurpose) === 'fail' ? ['S1', 'goods'] : ['S2', 'unsure'];
  }

  function camper(v) {
    if (!v.fixedEquipment) return ['M1', 'ask-as-van'];
    if (v.tradeUse) return ['M2', 'goods'];
    return { pass: ['M3', 'motorhome-light'], unsure: ['M4', 'unsure'], fail: ['M5', 'motorhome-heavy'] }[emptyWeight(v, W.motorhome)];
  }

  function find(v) {
    if (v.vehicle === 'car') return known(v.unladenKg) && v.unladenKg > W.motorhome ? ['C2', 'heavy-passenger'] : ['C1', 'car'];
    if (v.vehicle === 'minibus') return v.lengthM > Rules.longBus ? ['B2', 'minibus-long'] : ['B1', 'minibus'];
    if (v.vehicle === 'camper') return camper(v);
    if (known(v.loadedKg) && v.loadedKg > W.lorry) return ['V1', 'lorry'];
    if (v.vehicle === 'van') return van(v);
    if (v.vehicle === 'crew-van') return crewVan(v);
    if (v.vehicle === 'pickup-seats') return pickUpWithSeats(v);
    if (v.vehicle === 'pickup-no-seats') return pickUpWithoutSeats(v);
    throw new Error('Unknown vehicle: ' + v.vehicle);
  }
  function type(v) { var found = find(v); return { row: found[0], type: found[1] }; }

  // Today in the United Kingdom, as 2026-12-27, wherever the visitor's clock is set
  function today(now) {
    var parts = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(now || new Date()).forEach(function (part) { parts[part.type] = part.value; });
    return parts.year + '-' + parts.month + '-' + parts.day;
  }
  function onDate(list, date) {
    return list.filter(function (entry) { return !entry.from || entry.from <= date; }).pop();
  }

  var LIMITS_OF = {
    car: 'car', 'car-derived-van': 'car', 'dual-purpose': 'car', 'motorhome-light': 'car',
    goods: 'van', unsure: 'van', 'heavy-passenger': 'van', 'motorhome-heavy': 'van', minibus: 'van', 'minibus-long': 'longBus'
  };

  // [built-up, single carriageway, dual carriageway, motorway], or null while questions remain.
  // about: nation, date, towing, and loadedKg and trailerKg if they are known
  function limits(name, about) {
    if (name === 'ask-as-van') return null;
    var together = (about.loadedKg || 0) + (about.towing ? about.trailerKg || 0 : 0);
    var set;
    // Only goods vehicles have lorry limits, so "unsure" is treated as one: those are the lower ones
    if (name === 'lorry' || ((name === 'goods' || name === 'unsure') && together > W.lorry)) set = onDate(Rules.lorry[about.nation], about.date);
    else set = Rules.limits[about.towing ? 'towing' : LIMITS_OF[name]];
    return [onDate(Rules.builtUp[about.nation], about.date).mph, set.single, set.dual, set.motorway];
  }

  return { type: type, limits: limits, today: today, onDate: onDate, seatsFarEnoughBack: seatsFarEnoughBack };
});
