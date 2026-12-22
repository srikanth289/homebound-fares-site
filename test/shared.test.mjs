import test from 'node:test';
import assert from 'node:assert/strict';
import { siteData } from '../scripts/lib/data.mjs';
import { configure, bookingLink, secondLink, passengerCode, matches, daysBetween, addDays, dateRange } from '../assets/js/shared.js';

const search = (q) => decodeURIComponent(new URL(bookingLink(q)).searchParams.get('u')).split('/search/')[1];
const fare = { from: 'MEL', to: 'DEL', price: 1045, airline: 'UL', depart: '2027-02-15', ret: '2027-03-07', stops: 1 };

test('booking links carry dates, passengers and the partner ID', () => {
  const q = { from: 'MEL', to: 'DEL', depart: '2027-02-15', ret: '2027-03-07' };
  assert.equal(search(q), 'MEL1502DEL07031');
  assert.equal(search({ ...q, ret: '' }), 'MEL1502DEL1');
  assert.equal(search({ ...q, adults: '2', children: '1', infants: '1', cabin: 'business' }), 'MEL1502DEL0703c211');
  assert.equal(new URL(bookingLink(q)).searchParams.get('marker'), siteData.template.match(/marker=([^&]+)/)[1]);
});
test('second search carries route, dates and partner ID', () => {
  const u = (q) => new URL(new URL(secondLink(q)).searchParams.get('u')).searchParams.toString();
  assert.equal(u({ from: 'MEL', to: 'DEL', depart: '2027-02-15', ret: '2027-03-07' }), 'from=MEL&to=DEL&departure=2027-02-15&return=2027-03-07&currency=AUD&lang=en');
  assert.equal(u({ from: 'MEL', to: 'DEL', depart: '2027-02-15', ret: '', adults: '2', infants: '1' }), 'from=MEL&to=DEL&departure=2027-02-15&currency=AUD&lang=en&adults=2&infants=1');
  assert.match(secondLink({ from: 'MEL', to: 'DEL', depart: '2027-02-15' }), /marker=\d+&/);
});
test('infants without children keep the child position', () => assert.equal(passengerCode({ adults: 2, infants: 1 }), '201'));
test('dates', () => {
  assert.equal(daysBetween('2027-02-15', '2027-03-07'), 20);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(dateRange('2026-12-28', '2027-01-20'), '28 Dec 2026 to 20 Jan 2027');
});
test('filters', () => {
  const yes = (f) => assert.equal(matches(fare, f), true, JSON.stringify(f));
  const no = (f) => assert.equal(matches(fare, f), false, JSON.stringify(f));
  yes({}); yes({ from: 'MEL', to: 'DEL' }); no({ from: 'SYD' });
  yes({ dir: 'out' }); no({ dir: 'back' }); yes({ country: 'IN' }); no({ country: 'NP' });
  yes({ depart: '2027-02-12', flex: '3' }); no({ depart: '2027-02-11', flex: '3' }); yes({ depart: '2027-06-01', flex: 'any' });
  no({ depart: '2027-02-15', ret: '2027-03-20', flex: '7' });
  yes({ stops: '1' }); no({ stops: '0' }); yes({ stops: '' });
  yes({ max: '1050' }); no({ max: '1000' }); yes({ airlines: ['UL'] }); no({ airlines: ['SQ'] });
  yes({ stay: '15-28' }); no({ stay: '0-14' }); yes({ month: '2027-02' }); no({ month: '2027-03' });
});
