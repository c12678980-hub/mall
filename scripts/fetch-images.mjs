// Downloads demo product photography into public/products/.
// Falls back to a generated SVG card when a source is unavailable, so the store never shows a broken image.
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.join(process.cwd(), 'public', 'products');
fs.mkdirSync(OUT, { recursive: true });

const U = (id, w = 900) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=72`;

const SOURCES = {
  'nova-x9-5g-smartphone': ['1511707171634-5f897ff02aa9', '1592750475338-74b7b21085ab', '1580910051074-3eb694886505'],
  'ultrabook-pro-14-laptop': ['1496181133206-80ce9b88a853', '1517336714731-489689fd1ca8', '1611186871348-b1ce696e52c9'],
  'sonicpods-pro-earbuds': ['1590658268037-6bf12165a8df', '1606220945770-b5b6c2c55bf1', '1572569511254-d8f925fe2cbb'],
  'pulsefit-smartwatch': ['1546868871-7041f2a55e12', '1523275335684-37898b6baf30', '1508685096489-7aacd43bd3b1'],
  'boombox-20w-speaker': ['1608043152269-423dbba4e7e1', '1589003077984-894e133dabab', '1545454675-3531b543be5d'],
  'voltedge-20000-power-bank': ['1609091839311-d5365f9ff1c5', '1583863788434-e58a36330cf0', '1517336714731-489689fd1ca8'],
  'cotton-crew-tshirt': ['1521572163474-6864f9cf17ab', '1523381210434-271e8be1f52b', '1503341504253-dff4815485f1'],
  'airglide-sneakers': ['1542291026-7eec264c27ff', '1560769629-975ec94e6a86', '1600185365483-26d7a4cc7519'],
  'indigo-slim-jeans': ['1541099649105-f69ad21f3246', '1542272604-787c3835535d', '1604176354204-9268737828e4'],
  'fleece-fleece-hoodie': ['1556821840-3a63f95609a7', '1620799140408-edc6dcb6d633', '1578681994506-b8f463449011'],
  'regal-chrono-watch': ['1524805444758-089113d48a6d', '1523275335684-37898b6baf30', '1533139502658-0198f920d8e8'],
  'trail-blaze-running-shoes': ['1595950653106-6c9ebd614d3a', '1542291026-7eec264c27ff', '1600185365483-26d7a4cc7519'],
  'urban-trek-backpack': ['1553062407-98eeb64c6a62', '1622560480605-d83c853bc5c3', '1547949003-9792a18a2601'],
  'polarised-sunglasses': ['1511499767150-a48a237f0083', '1572635196237-14b3f281503f', '1513146589603-4a9c1a3b8d21'],
  'slim-rfid-wallet': ['1627123424574-724758594e93', '1553062407-98eeb64c6a62', '1547949003-9792a18a2601'],
  'studio-over-ear-headphones': ['1505740420928-5e560c06d30e', '1583394838336-acd977736f90', '1546435770-a3e426bf472b'],
  'armor-phone-case': ['1541877944-ac82a091518a', '1601593346740-925612772716', '1511707171634-5f897ff02aa9'],
  'aurora-desk-lamp': ['1507473885765-e6ed057f782c', '1513506003901-1e6a229e2d15', '1534073828943-f801091bb18c'],
  'hydra-steel-bottle': ['1602143407151-7111542de6e8', '1523362628745-0c100150b504', '1570836815071-11b480b4b6c5'],
  'retro-table-clock': ['1563861826100-9cb868fdbe1c', '1508057198894-247b23fe5ade', '1493857671505-72967e2e2760'],
  'pocket-mini-speaker': ['1589003077984-894e133dabab', '1608043152269-423dbba4e7e1', '1545454675-3531b543be5d'],
  'lumina-led-strip-lights': ['1550985616-10810253b84d', '1558618666-fcd25c85cd64', '1565633592-5b0d4b1c9c96'],
  'mechpro-keyboard': ['1587829741301-dc798b83add3', '1618384887929-16ec33fab9ef', '1595044426077-d36d9236d54a'],
  'zen-yoga-mat': ['1592432678016-e910b452f9a2', '1601925260368-ae2f83cf8b7f', '1544367567-0f2fcb009e0b'],
};

const PALETTES = [
  ['#0a1435', '#2347db'],
  ['#111827', '#3661f5'],
  ['#122258', '#5b87ff'],
  ['#0b1020', '#d4af37'],
];

function svgCard(name, i) {
  const [a, b] = PALETTES[i % PALETTES.length];
  const label = name.replace(/[<>&]/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" viewBox="0 0 900 900">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${a}"/><stop offset="100%" stop-color="${b}"/>
    </linearGradient>
    <radialGradient id="s" cx="30%" cy="20%" r="70%">
      <stop offset="0%" stop-color="rgba(255,255,255,0.30)"/><stop offset="100%" stop-color="rgba(255,255,255,0)"/>
    </radialGradient>
  </defs>
  <rect width="900" height="900" fill="url(#g)"/>
  <rect width="900" height="900" fill="url(#s)"/>
  <circle cx="450" cy="400" r="190" fill="rgba(255,255,255,0.10)" stroke="rgba(255,255,255,0.35)" stroke-width="3"/>
  <text x="450" y="415" font-family="system-ui,sans-serif" font-size="120" font-weight="700" fill="rgba(255,255,255,0.85)" text-anchor="middle">JS</text>
  <text x="450" y="700" font-family="system-ui,sans-serif" font-size="34" font-weight="600" fill="rgba(255,255,255,0.92)" text-anchor="middle">${label}</text>
  <text x="450" y="748" font-family="system-ui,sans-serif" font-size="22" fill="rgba(255,255,255,0.6)" text-anchor="middle">JITENDRA STORE</text>
</svg>`;
}

async function fetchImage(url) {
  const res = await fetch(url, { redirect: 'follow', headers: { accept: 'image/*' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = res.headers.get('content-type') || '';
  if (!type.startsWith('image/')) throw new Error(`not an image (${type})`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 8000) throw new Error(`too small (${buf.length}b)`);
  return buf;
}

const report = { ok: [], fallback: [] };
let index = 0;
for (const [slug, ids] of Object.entries(SOURCES)) {
  const wanted = [1, 2];
  let picked = 0;
  for (const n of wanted) {
    const file = path.join(OUT, `${slug}-${n}.jpg`);
    let done = false;
    for (const id of ids) {
      try {
        const buf = await fetchImage(U(id));
        fs.writeFileSync(file, buf);
        done = true;
        break;
      } catch {
        /* try the next candidate */
      }
    }
    if (!done) {
      fs.writeFileSync(file.replace(/\.jpg$/, '.svg'), svgCard(slug.replace(/-/g, ' '), index));
      report.fallback.push(`${slug}-${n}`);
    } else {
      picked += 1;
    }
  }
  if (picked) report.ok.push(`${slug}(${picked})`);
  index += 1;
}

// Any product without a downloaded photo points at the SVG card instead.
for (const slug of Object.keys(SOURCES)) {
  for (const n of [1, 2]) {
    const jpg = path.join(OUT, `${slug}-${n}.jpg`);
    const svg = path.join(OUT, `${slug}-${n}.svg`);
    if (!fs.existsSync(jpg) && !fs.existsSync(svg)) {
      fs.writeFileSync(svg, svgCard(slug.replace(/-/g, ' '), index++));
      report.fallback.push(`${slug}-${n}`);
    }
    if (fs.existsSync(jpg) && fs.existsSync(svg)) fs.unlinkSync(svg);
  }
}

// Lifestyle imagery for promo banners.
const LIFESTYLE = {
  'banner-shop': ['1441986300917-64674bd600d8', '1607083206968-13611e3d76db'],
  'banner-fashion': ['1483985988355-763728e1935b', '1445205170230-053b83016050'],
  'banner-tech': ['1526170375885-4d8ecf77b99f', '1498049794561-7780e7231661'],
};
for (const [slug, ids] of Object.entries(LIFESTYLE)) {
  const file = path.join(OUT, `${slug}.jpg`);
  let done = false;
  for (const id of ids) {
    try {
      fs.writeFileSync(file, await fetchImage(U(id, 1400)));
      done = true;
      break;
    } catch {
      /* next */
    }
  }
  if (!done) {
    fs.writeFileSync(file.replace(/\.jpg$/, '.svg'), svgCard(slug.replace(/-/g, ' '), index++));
    report.fallback.push(slug);
  }
}

fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(report, null, 2));
console.log('downloaded:', report.ok.length, 'products with real photos');
console.log('fallbacks:', report.fallback.length, report.fallback.slice(0, 30).join(', '));
