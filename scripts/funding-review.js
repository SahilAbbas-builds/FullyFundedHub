import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const raw = readFileSync(new URL('../editorial/awards.json', import.meta.url));
export const digest = createHash('sha256').update(raw).digest('hex');
const reviewed = '8827e3b0bb1895f49e44b66ec9ab6b379610118b35663dc3f03641a64469df6b';
export const awards = JSON.parse(raw);
const norm = value => value.toLowerCase().replace(/[^a-z0-9]/g, '');
const cutoff = '2026-12-24';
const today = () => new Date().toISOString().slice(0,10);

export function drafts(day = today()) {
  assert.equal(digest, reviewed, 'Review modified sources and renew digest first');
  assert(day >= '2026-12-17' && day < cutoff, 'Reverify this batch before use');
  const groups = new Map();
  for (const a of awards) {
    if (a.hold) continue;
    assert(a.window === 'open' && day < a.deadline);
    const link = new URL(a.application_url);
    assert(link.protocol === 'https:' && !link.username && !link.password);
    const key = a.route === 'bf' ? 'bristol-ug' : a.key;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(a);
  }
  return [...groups.values()].map(group => {
    const a = group[0];
    const multi = group.length > 1;
    const title = a.provider + ' — ' + (multi ? 'Think Big Undergraduate Scholarships' : a.award) + ' 2027';
    const detail = group.map(x => [x.award,x.programs,x.english,...Object.values(x.coverage)].join(' · '));
    return {
      title, organization:a.provider, country:a.country, country_code:a.code,
      status:'draft', is_featured:false, opportunity_type:'Scholarship',
      degree_level:a.degree, field_of_study:multi ? 'Multiple undergraduate disciplines' : a.programs,
      funding_type:'Partial', funding_amount:a.coverage.tuition,
      application_url:a.application_url, deadline:a.deadline, deadline_note:a.deadline_note,
      eligibility_criteria:[a.eligibility,a.pakistan,a.fees],
      description:[...detail,'Reviewed '+a.verified_on,...new Set(group.flatMap(x=>x.sources))].join('\n')
    };
  });
}

// Conservative: any existing provider or portal blocks that provider's entire group.
// One INSERT sees a single pre-batch snapshot, including on retries.
export function sql(day = today(), approval) {
  if (approval !== undefined) assert.equal(approval,digest);
  const rows = drafts(day);
  const fields = Object.keys(rows[0]);
  const data = JSON.stringify(rows);
  assert(!data.includes('$batch$'));
  const same = ['title','organization'].map(f =>
    "regexp_replace(lower(o."+f+"), '[^a-z0-9]', '', 'g') = regexp_replace(lower(d."+f+"), '[^a-z0-9]', '', 'g')");
  same.push("split_part(lower(o.application_url),'?',1) = split_part(lower(d.application_url),'?',1)");
  return `BEGIN ISOLATION LEVEL READ COMMITTED;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '10s';
SET LOCAL search_path = pg_catalog;
LOCK TABLE public.opportunities IN SHARE ROW EXCLUSIVE MODE;
DO $guard$ BEGIN
  IF (now() AT TIME ZONE 'UTC')::date NOT BETWEEN DATE '2026-12-17' AND DATE '2026-12-23'
    THEN RAISE EXCEPTION 'Expired research'; END IF;
  IF row_security_active('public.opportunities'::regclass)
    THEN RAISE EXCEPTION 'Cannot establish complete duplicate visibility'; END IF;
END $guard$;
WITH candidates AS (
  SELECT * FROM jsonb_populate_recordset(NULL::public.opportunities, $batch$${data}$batch$::jsonb)
)
INSERT INTO public.opportunities (${fields.join(',')})
SELECT ${fields.map(f=>'d.'+f).join(',')} FROM candidates d
WHERE d.status = 'draft' AND d.deadline::date > current_date
AND NOT EXISTS (SELECT 1 FROM public.opportunities o WHERE ${same.join(' OR ')})
ON CONFLICT DO NOTHING RETURNING id, title, status;
${approval === undefined ? 'ROLLBACK' : 'COMMIT'};`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, arg, ...extra] = process.argv.slice(2);
  assert(!extra.length);
  if (mode === '--trial-sql' && !arg) console.log(sql());
  else if (mode === '--draft-sql' && arg) console.log(sql(today(),arg));
  else {
    assert(!mode || mode === '--compare');
    const existing = mode ? JSON.parse(readFileSync(arg,'utf8')) : [];
    assert(Array.isArray(existing) && (!mode || existing.length));
    const matches = awards.filter(a => existing.some(e =>
      norm(e.organization || '') === norm(a.provider) ||
      norm(e.title).includes(norm(a.award)) ||
      norm(e.title).includes(norm(a.provider)) ||
      (e.application_url || '').split('?')[0] === a.application_url.split('?')[0]));
    console.log(JSON.stringify({digest, awards:awards.length,held:awards.filter(a=>a.hold).length,
      draftsBeforeConflictCheck:drafts().length, compared:existing.length,
      reviewMatches:matches.map(a=>a.key),writes:0},null,2));
    if (matches.length) process.exitCode=1;
  }
}
