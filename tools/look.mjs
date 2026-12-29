// The look of this course: everything is memory. A title is shown as the String it really is:
// a record on the stack (pointer, length, capacity) and its bytes on the heap.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { split, exampleKey } from './lesson.mjs';
import { highlight } from './highlight.mjs';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = ch => [...new TextEncoder().encode(ch)].map(b => b.toString(16).padStart(2, '0'));
export const css = root => ['base.css', 'look.css'].map(f => readFileSync(join(root, 'assets', f), 'utf8')).join('\n');
export const top = [['errors', 'Error decoder'], ['glossary', 'Glossary'], ['review', 'Review']];

const rec = n => `<div class="rec"><span>ptr<i></i></span><span>len<b>${n}</b></span><span>cap<b>${n}</b></span></div><i class="wire"></i>`;
const cells = s => [...s].map((ch, i) => { const h = hex(ch); return `<span class="cell" style="--n:${h.length};--i:${i}"><b>${ch === ' ' ? '&nbsp;' : esc(ch)}</b><i>${h.map(x => `<u>${x}</u>`).join('')}</i></span>`; }).join('');
export const mem = (s, big) => { const n = new TextEncoder().encode(s).length; return `<div class="mem${big ? ' giant' : ''}" aria-hidden="true">${rec(n)}<div class="cells" style="--len:${n}">${cells(s)}${big ? '' : '<span class="free"></span>'}</div></div>`; };
export const art = (p, title) => mem(title);

const grid = (p, title) => `<ol class="map">${p.lessons.filter(id => title[id]).map((id, i) => `<li data-id="${id}"><a href="${id}.html"><i aria-hidden="true">${i + 1}</i>${title[id]}</a></li>`).join('')}</ol>`;
export const homeParts = (parts, title) => parts.map(p => `<section class="sprint s${p.sprint}" aria-labelledby="h-${p.id}"><div class="slab"><div class="wrap"><p class="where">Sprint ${p.sprint}</p><h2 id="h-${p.id}"><a href="sprint-${p.sprint}.html">${p.title}</a></h2><div class="sr"><p>${p.blurb}</p><div><a class="btn" href="${p.lessons[0]}.html">Start ${p.title}</a><p class="prog" data-part="${p.lessons.join(' ')}">${p.lessons.length} lessons</p></div></div></div></div><div class="wrap">${grid(p, title)}</div></section>`).join('');

export const chapter = (p, all, pages, plain) => {
  const i = all.indexOf(p), prev = all[i - 1], next = all[i + 1];
  return `<article class="chap s${p.sprint}"><header class="lh"><div class="lt0"><p class="where">Sprint ${p.sprint} of ${all.length}</p><h1>${p.title}</h1><p class="lead">${p.blurb}</p><div class="cta"><a class="btn" href="${p.lessons[0]}.html">Start ${p.title}</a></div></div>${mem(p.title)}</header>
<p class="prog" data-part="${p.lessons.join(' ')}">${p.lessons.length} lessons</p><ol class="rows">${p.lessons.map((id, k) => { const x = pages.find(y => y.id === id); return x ? `<li data-id="${id}"><a href="${id}.html"><i aria-hidden="true">${k + 1}</i>${x.title}</a><p>${x.lead}</p></li>` : ''; }).join('')}</ol>
<div class="pn">${prev ? `<a rel="prev" href="sprint-${prev.sprint}.html"><small>Sprint ${prev.sprint}</small>${prev.title}</a>` : ''}${next ? `<a rel="next" href="sprint-${next.sprint}.html"><small>Sprint ${next.sprint}</small>${next.title}</a>` : ''}</div></article>`;
};

export const home = {
  word: () => mem('Rust', true),
  // the real message of the program in the step-through above
  error: ({ verified, root }) => {
    const t = split(readFileSync(join(root, 'content/home-trace.md'), 'utf8')).find(b => b.type === 'trace');
    const c = split(t.body.split(/^@ /m)[0]).find(x => x.kind === 'code');
    return `<div class="out err"><p>What the compiler says</p><pre tabindex="0"><code>${highlight(verified.examples[exampleKey(c.code, c.info)].stderr.trimEnd(), 'diag')}</code></pre></div>`;
  },
  // the same gaps, in days, as the review page uses
  gaps: () => `<ol class="gaps" aria-label="After each right answer, a question waits longer: 1, 3, 7, 16, then 35 days.">${[1, 3, 7, 16, 35].map(d => `<li style="--d:${d}"><b>${d}</b> day${d > 1 ? 's' : ''}</li>`).join('')}</ol>`,
};
