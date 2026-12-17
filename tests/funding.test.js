import test from 'node:test';
import assert from 'node:assert/strict';
import {awards,drafts,sql,digest} from '../scripts/funding-review.js';

const day='2026-12-17';
test('distinct awards have dated evidence, separate applications and explicit benefits',()=>{
  assert.equal(new Set(awards.map(a=>a.provider+a.award)).size,awards.length);
  for(const a of awards) {
    assert(a.sources.length && a.deadline>a.verified_on);
    for(const url of [a.application_url,...a.sources]) assert.equal(new URL(url).protocol,'https:');
    for(const value of [a.fees,a.english,a.pakistan,...Object.values(a.coverage)]) assert(value.trim());
  }
});
test('holds excluded, shared Bristol form consolidated, no full-ride claim',()=>{
  const rows=drafts(day);
  assert.equal(rows.length,20);
  assert.equal(rows.filter(r=>r.organization==='University of Bristol').length,1);
  for(const r of rows) {
    assert.equal(r.status,'draft');
    assert.equal(r.funding_type,'Partial');
    assert(!awards.some(a=>a.hold && r.description.includes(a.award+' · ')));
  }
});
test('stale, unauthorized and destructive imports blocked',()=>{
  assert.throws(()=>drafts('2026-12-24'));
  assert.throws(()=>sql(day,'yes'));
  assert.match(sql(day),/ROLLBACK;$/);
  assert.match(sql(day,digest),/COMMIT;$/);
  assert.doesNotMatch(sql(day),/\b(DELETE FROM|ALTER TABLE|TRUNCATE|DROP TABLE|UPDATE public)\b/i);
});
