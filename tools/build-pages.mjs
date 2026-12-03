// Builds standalone /privacy/, /terms/ and 404.html from the legal text in index.html,
// so the policies have their own URLs and never drift from the in-page modals.
// Run: node tools/build-pages.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import vm from 'vm';

const dir = fileURLToPath(new URL('../mt-deploy/', import.meta.url));
const src = readFileSync(dir + 'index.html', 'utf8');
const m = src.match(/var L=(\{[\s\S]*?\n\s*\});/);
if (!m) throw new Error('legal text block not found in index.html');
const L = vm.runInNewContext('(' + m[1] + ')');

const page = ({ title, desc, path, body, noindex }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title} — Maxwell Training</title>
<meta name="description" content="${desc}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="https://www.maxwelltraining.org${path}">`}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#F6F5F1">
<style>
:root{--cream:#f6f5f1;--ink:#181d1b;--mid:#58615b;--red:#ad392e;--line:#dcded7}
*{box-sizing:border-box}
body{margin:0;background:var(--cream);color:var(--ink);font:16px/1.7 Inter,system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}
a{color:inherit}
header{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 max(20px,calc((100vw - 1160px)/2));height:72px;border-bottom:1px solid var(--line)}
.logo{display:inline-flex;align-items:center;gap:10px;font-weight:800;letter-spacing:-.03em;text-decoration:none;min-height:44px}
.logo svg{width:24px;height:24px}
.cta{display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:6px;background:var(--ink);color:#fff;text-decoration:none;font-size:.875rem;font-weight:600}
main{max-width:720px;margin:0 auto;padding:64px 24px 96px}
.eyebrow{font-size:.75rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--red);margin:0 0 12px}
h1{font-size:clamp(2rem,5vw,2.8rem);line-height:1.1;letter-spacing:-.045em;margin:0 0 28px}
h2{font-size:1.25rem;letter-spacing:-.02em;margin:48px 0 8px}
p,li{color:var(--mid)}
small{font-size:.875rem}
footer{border-top:1px solid var(--line);padding:24px max(20px,calc((100vw - 1160px)/2));display:flex;flex-wrap:wrap;gap:8px 20px;font-size:.875rem;color:var(--mid)}
footer a{display:inline-flex;align-items:center;min-height:44px}
:focus-visible{outline:2px solid var(--red);outline-offset:3px}
</style>
</head>
<body>
<header>
  <a class="logo" href="/"><svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#181d1b"/><path d="M12 46V18h8l12 16 12-16h8v28h-9V32L32 46 21 32v14z" fill="#f6f5f1"/></svg>Maxwell Training</a>
  <a class="cta" href="/">Build my program</a>
</header>
<main id="main-content">
${body}
</main>
<footer>
  <span>&copy; 2026 Maxwell Training — Chicago, IL</span>
  <a href="/">Home</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="mailto:Maxwell.ionita@gmail.com">Maxwell.ionita@gmail.com</a>
</footer>
</body>
</html>
`;

const out = (rel, html) => { mkdirSync(dir + rel.replace(/[^/]*$/, ''), { recursive: true }); writeFileSync(dir + rel, html); };

out('privacy/index.html', page({
  title: 'Privacy Policy', path: '/privacy/',
  desc: 'How Maxwell Training handles your quiz answers, checkout email and contact messages.',
  body: `<p class="eyebrow">Legal</p><h1>${L.privacy.title}</h1>\n${L.privacy.html}`,
}));

out('terms/index.html', page({
  title: 'Terms of Service', path: '/terms/',
  desc: 'Terms of service, refund policy and training disclaimer for Maxwell Training programs.',
  body: `<p class="eyebrow">Legal</p><h1>${L.terms.title}</h1>\n${L.terms.html}\n` +
        `<h2 id="refunds">${L.refund.title}</h2>\n${L.refund.html}\n` +
        `<h2 id="disclaimer">${L.disclaimer.title}</h2>\n${L.disclaimer.html}`,
}));

out('404.html', page({
  title: 'Page not found', noindex: true,
  desc: 'This page could not be found.',
  body: `<p class="eyebrow">404</p><h1>This page isn’t here.</h1>
<p>The link may be old or mistyped. Your program starts on the home page.</p>
<p><a class="cta" href="/">Go to the home page</a></p>`,
}));

console.log('wrote privacy/index.html, terms/index.html, 404.html');
