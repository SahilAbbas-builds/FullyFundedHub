// scripts/generate-sitemap.js
//
// Generates public/sitemap.xml at build time so it includes every published
// opportunity and blog post, not just the static pages. Previously the
// sitemap only listed 10 static URLs (home, /opportunities, /about, etc.)
// and never included the individual /opportunities/:id or /blog/:id pages —
// which are exactly the pages people search for by name (e.g. "Chevening
// Scholarship 2026"), so they were effectively invisible to search engines.
//
// Run automatically via the "prebuild" npm script (see package.json), so it
// runs before every `npm run build` and the fresh file gets copied into
// dist/ by Vite's static `public/` copy step.

import { createClient } from '@supabase/supabase-js';
import { loadEnv as loadViteEnv } from 'vite';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_URL = 'https://fullyfundedhub.com';

function loadEnv() {
  const env = loadViteEnv('production', path.resolve(__dirname, '..'), 'VITE_SUPABASE_');
  const url = env.VITE_SUPABASE_URL?.trim();
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key?.startsWith('sb_publishable_') || !/^https:\/\//.test(url)) {
    throw new Error('Set VITE_SUPABASE_URL (HTTPS) and VITE_SUPABASE_PUBLISHABLE_KEY (publishable only).');
  }
  return { url, key };
}

function xmlEscape(str) {
  return String(str).replace(/[<>&'"]/g, (c) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;',
  }[c]));
}

function urlEntry(loc, { priority, lastmod } = {}) {
  let entry = `  <url>\n    <loc>${xmlEscape(loc)}</loc>\n`;
  if (lastmod) entry += `    <lastmod>${lastmod}</lastmod>\n`;
  if (priority) entry += `    <priority>${priority}</priority>\n`;
  entry += `  </url>\n`;
  return entry;
}

async function main() {
  const { url, key } = loadEnv();

  const staticUrls = [
    { loc: `${SITE_URL}/`, priority: '1.0' },
    { loc: `${SITE_URL}/opportunities`, priority: '0.9' },
    { loc: `${SITE_URL}/blog`, priority: '0.8' },
    { loc: `${SITE_URL}/about`, priority: '0.7' },
    { loc: `${SITE_URL}/contact`, priority: '0.6' },
    { loc: `${SITE_URL}/faq`, priority: '0.6' },
    { loc: `${SITE_URL}/privacy`, priority: '0.3' },
    { loc: `${SITE_URL}/terms`, priority: '0.3' },
    { loc: `${SITE_URL}/disclaimer`, priority: '0.3' },
    { loc: `${SITE_URL}/cookie-policy`, priority: '0.3' },
  ];

  let dynamicUrls = [];

    try {
      const supabase = createClient(url, key, { global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8000) }) } });

      const { data: opportunities, error: oppErr } = await supabase
        .from('opportunities')
        .select('id, updated_at, created_at')
        .eq('status', 'published');
      if (oppErr) throw oppErr;

      const { data: posts, error: postErr } = await supabase
        .from('blog_posts')
        .select('id, updated_at, created_at')
        .eq('published', true);
      if (postErr) throw postErr;

      dynamicUrls = [
        ...(opportunities || []).map((o) => ({
          loc: `${SITE_URL}/opportunities/${o.id}`,
          priority: '0.85',
          lastmod: (o.updated_at || o.created_at || '').slice(0, 10) || undefined,
        })),
        ...(posts || []).map((p) => ({
          loc: `${SITE_URL}/blog/${p.id}`,
          priority: '0.6',
          lastmod: (p.updated_at || p.created_at || '').slice(0, 10) || undefined,
        })),
      ];

      console.log(`[generate-sitemap] Included ${opportunities?.length ?? 0} opportunities and ${posts?.length ?? 0} blog posts.`);
    } catch {
      console.warn('[generate-sitemap] Fetch failed. Keeping existing sitemap.');
      return;
    }

  const allUrls = [...staticUrls, ...dynamicUrls];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${allUrls.map((u) => urlEntry(u.loc, u)).join('')}</urlset>\n`;

  const outPath = path.resolve(__dirname, '..', 'public', 'sitemap.xml');
  writeFileSync(outPath, xml, 'utf-8');
  console.log(`[generate-sitemap] Wrote ${allUrls.length} URLs to ${outPath}`);
}

main().catch((err) => {
  console.error('[generate-sitemap]', err.message);
  process.exitCode = 1;
});
