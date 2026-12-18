import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { isSameOriginTourVisit, parseTourVisit } from '../src/lib/tour-visit.ts';

const eventId = '0267b4bc-6d00-4f64-9023-e315634a7ee1';
test('only published Venecia routes and random event IDs are accepted', () => {
  for (const tourKey of ['edificio', ...Array.from({ length: 7 }, (_, i) => [`${i+2}01`,`${i+2}02`]).flat()]) {
    assert.deepEqual(parseTourVisit({ tourKey, eventId }), { tourKey, eventId });
  }
  for (const value of [null, [], {}, { tourKey: '999', eventId }, {tourKey:'201',eventId:'same'}]) {
    assert.equal(parseTourVisit(value), null);
  }
});
test('records once after a successful visible render, not preloads or hotspots', () => {
  const viewer = readFileSync(new URL('../recorridos/pantalla35.js', import.meta.url), 'utf8');
  const code = viewer.slice(viewer.indexOf('// Count a successfully'), viewer.indexOf('const paths'));
  assert.match(viewer,/viewer.on\('load',showHD\)/);
  assert.match(viewer,/tourReadyForAnalytics=true;measureTourVisit\(\)/);
  const emitted = [];
  const context = {
    document: { hidden: true, addEventListener() {}, removeEventListener() {} },
    tour:'201', crypto: { randomUUID: () => eventId },
    fetch(url, args) {
      emitted.push([url, JSON.parse(args.body)]);
      return Promise.resolve({ status: 204 });
    },
  };
  runInNewContext(code + 'measureTourVisit();tourReadyForAnalytics=true;measureTourVisit();', context);
  assert.equal(emitted.length, 0);
  context.document.hidden = false;
  runInNewContext('measureTourVisit();measureTourVisit();', context);
  assert.deepEqual(emitted, [['/api/analytics/tour-open',{tourKey:'201',eventId}]]);
});
test('migration supports repeat delivery and reports real openings only', () => {
  const db = new DatabaseSync(':memory:');
  const sql = readFileSync(new URL('../drizzle/0012_tour_visits.sql', import.meta.url), 'utf8');
  db.exec(sql);
  db.exec(sql);
  const insert = db.prepare('INSERT INTO tour_visits VALUES (?, ?, ?) ON CONFLICT DO NOTHING');
  insert.run(eventId,'201',2);
  insert.run(eventId,'201',2);
  insert.run('old','201',1);
  insert.run('building','edificio',2);
  assert.deepEqual(db.prepare('SELECT tour_key, COUNT(*) as visits FROM tour_visits WHERE opened_at >= 2 GROUP BY tour_key').all().map(Object.entries), [
    [['tour_key','201'],['visits',1]], [['tour_key','edificio'],['visits',1]],
  ]);
  db.close();
});

test('same-origin browser events survive OpenNext origin normalization', () => {
  assert.equal(isSameOriginTourVisit('http://localhost:8791','same-origin','https://internal'),true);
  assert.equal(isSameOriginTourVisit('https://venecia.cimaprince.com',null,'https://internal'),true);
  assert.equal(isSameOriginTourVisit('https://external.test','cross-site','https://internal'),false);
  assert.equal(isSameOriginTourVisit(null,'same-origin','https://internal'),false);
});
