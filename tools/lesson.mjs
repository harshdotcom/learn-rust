// Turns a lesson file (Markdown plus a few ::: blocks) into HTML.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { marked } from './vendor/marked.esm.js';
import { highlight } from './highlight.mjs';
import { sketch } from './sketch.mjs';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const slug = s => s.toLowerCase().replace(/<[^>]+>|&\w+;/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '');

export function parseFence(info) {
  const [lang = '', ...rest] = info.trim().match(/"[^"]*"|\S+="[^"]*"|\S+/g) ?? [];
  const o = { lang };
  for (const r of rest) { const m = /^([\w]+)[=:]"?([^"]*)"?$/.exec(r); if (m) o[m[1]] = m[2]; else o[r] = true; }
  if (lang === 'rust') o.mode = ['run', 'check', 'panic', 'test', 'plain'].find(m => o[m]) ?? (o.fail ? 'fail' : o.warn ? 'warn' : null);
  return o;
}
export const exampleKey = (code, o) => createHash('sha256').update(JSON.stringify([code, o.mode, o.fail ?? '', o.crate ?? '', o.args ?? '', o.stdin ?? '', o.edition ?? '', o.kind ?? ''])).digest('hex').slice(0, 16);

// ```rust src=capstone/src/main.rs region=parse   pulls real project code into a lesson, so the two cannot drift apart.
function include(o) {
  let t = readFileSync(new URL('../projects/' + o.src, import.meta.url), 'utf8').trimEnd().split('\n');
  if (o.region) {
    const a = t.findIndex(l => l.trim() === `// region: ${o.region}`), b = t.findIndex((l, i) => i > a && l.trim() === '// endregion');
    if (a < 0 || b < 0) throw new Error(`no region ${o.region} in ${o.src}`);
    t = t.slice(a + 1, b);
    const pad = Math.min(...t.filter(l => l.trim()).map(l => /^ */.exec(l)[0].length));
    t = t.map(l => l.slice(pad));
  }
  return t.filter(l => !/^\s*\/\/ (region:|endregion)/.test(l)).join('\n');
}

// Split a file into prose, fences and ::: blocks.
export function split(src) {
  const out = [], L = src.split('\n');
  let buf = [];
  const flush = () => { if (buf.join('').trim()) out.push({ kind: 'md', text: buf.join('\n') }); buf = []; };
  for (let i = 0; i < L.length; i++) {
    const f = /^```(.*)$/.exec(L[i]);
    if (f) {
      flush(); const code = []; while (++i < L.length && !/^```\s*$/.test(L[i])) code.push(L[i]);
      const info = parseFence(f[1]);
      if (info.src) info.file ??= info.src.replace(/^[^/]+\//, '');
      out.push({ kind: 'code', info, code: info.src ? include(info) : code.join('\n') }); continue;
    }
    const c = /^::: (\w+)\s*(.*)$/.exec(L[i]);
    if (c) {
      flush(); const body = []; let depth = 1, fence = false;
      while (++i < L.length) {
        if (/^```/.test(L[i])) fence = !fence;
        if (!fence && /^::: \w/.test(L[i])) depth++;
        if (!fence && /^:::\s*$/.test(L[i]) && --depth === 0) break;
        body.push(L[i]);
      }
      if (depth) throw new Error(`unclosed ::: ${c[1]} ${c[2]}`);
      out.push({ kind: 'block', type: c[1], title: c[2], body: body.join('\n') }); continue;
    }
    buf.push(L[i]);
  }
  flush();
  return out;
}
const halves = body => { // split on a top-level --- line
  const L = body.split('\n'); let fence = false, depth = 0;
  for (let i = 0; i < L.length; i++) {
    if (/^```/.test(L[i])) fence = !fence;
    if (!fence && /^::: \w/.test(L[i])) depth++; if (!fence && /^:::\s*$/.test(L[i])) depth--;
    if (!fence && !depth && L[i] === '---') return [L.slice(0, i).join('\n'), L.slice(i + 1).join('\n')];
  }
  return [body, ''];
};
export function allCode(src) {
  const r = [];
  for (const s of split(src)) { if (s.kind === 'code') r.push(s); if (s.kind === 'block') for (const h of halves(s.body)) r.push(...allCode(h)); }
  return r;
}

export function renderer({ id, results, warn }) {
  let n = 0; const quizzes = [], toc = [], problems = [];
  const inline = s => fixLinks(marked.parseInline(s));
  const fixLinks = h => h.replace(/href="@([\w-]+)(#[\w-]+)?"/g, (m, a, b) => `href="${a}.html${b ?? ''}"`)
    .replace(/href="!(E\d{4})"/g, (m, e) => `href="errors.html#${e.toLowerCase()}"`)
    .replace(/<a href="(https?:[^"]+)"/g, '<a href="$1" rel="noopener"');
  const md = s => fixLinks(marked.parse(s))
    .replace(/<h([23])>(.*?)<\/h\1>/g, (m, l, t) => { const a = /^E\d{4}/.test(t) ? t.slice(0, 5).toLowerCase() : slug(t); if (l === '2') toc.push([a, t]); return `<h${l} id="${a}">${t}</h${l}>`; })
    .replace(/<th[^>]*><\/th>/g, '<td></td>').replace(/<table>/g, '<div class="scroll"><table>').replace(/<\/table>/g, '</table></div>');

  const result = (code, o) => {
    if (!o.mode || o.mode === 'plain') return null;
    const r = results[exampleKey(code, o)];
    if (!r) { problems.push(`${id}: unverified example: ${code.split('\n').slice(0, 2).join(' / ')}`); return null; }
    return r;
  };
  const outBox = (r, o) => {
    if (!r) return '';
    const parts = [];
    if (o.mode === 'fail' || o.mode === 'warn') parts.push(['What the compiler says', highlight(r.stderr.trimEnd(), 'diag'), 'err']);
    if (o.mode === 'run' || o.mode === 'panic' || o.mode === 'test') {
      if (r.stdout.trim()) parts.push([o.vary ? 'Output (yours may differ)' : 'Output', highlight(r.stdout.trimEnd(), 'text'), '']);
      if (r.stderr.trim()) parts.push([o.mode === 'panic' ? 'The program stops with' : 'Printed to stderr', highlight(r.stderr.trimEnd(), 'text'), o.mode === 'panic' ? 'err' : '']);
    }
    return parts.map(([t, h, c]) => `<div class="out ${c}"><p>${t}</p><pre tabindex="0"><code>${h}</code></pre></div>`).join('');
  };
  const code = (s, { hide } = {}) => {
    const o = s.info;
    if (o.lang === 'sketch') {
      const svg = sketch(s.code, { w: +(o.w ?? 580), h: +(o.h ?? 240), name: `${id} sketch ${++n}`, alt: o.alt ?? '' }, warn);
      if (!o.alt) warn(`${id}: sketch ${n} has no alt text`);
      return { html: `<figure class="fig${o.wide ? ' wide' : ''}">${svg}${o.cap ? `<figcaption>${inline(o.cap)}</figcaption>` : ''}</figure>`, out: '' };
    }
    const r = result(s.code, o);
    const marks = new Set((o.hl ?? '').split(',').flatMap(x => { const [a, b] = x.split('-').map(Number); return a ? Array.from({ length: (b || a) - a + 1 }, (_, i) => a + i) : []; }));
    const label = o.file ?? (o.lang === 'rust' ? 'main.rs' : o.lang === 'sh' ? 'Terminal' : o.lang === 'toml' ? 'Cargo.toml' : '');
    const badge = o.mode === 'fail' ? '<em class="bad">does not compile</em>' : o.mode === 'panic' ? '<em class="bad">panics when run</em>' : o.mode === 'plain' ? (o.src ? '<em>part of a tested project</em>' : '<em>sketch, not a full program</em>') : '';
    const play = o.lang === 'rust' && o.mode && !['plain'].includes(o.mode) && (!o.crate || o.crate === 'tokio' || o.crate === 'serde') && !o.noplay;
    const html = `<div class="code${o.type ? ' typeit' : ''}" data-lang="${o.lang}"${o.mode === 'test' ? ' data-test' : ''}><div class="bar"><span>${esc(label)}</span>${hide ? '' : badge}<span class="acts">${play ? '<a class="play" target="_blank" rel="noopener">Playground</a>' : ''}<button type="button" class="copy">Copy</button></span></div><pre tabindex="0"><code>${highlight(s.code, o.lang, marks)}</code></pre></div>`;
    const out = o.quiet ? '' : outBox(r, o);
    return { html: html + (hide ? '' : out), out };
  };
  const seq = (src, opts) => {
    let html = '', outs = '';
    for (const s of split(src)) {
      if (s.kind === 'md') html += md(s.text);
      else if (s.kind === 'code') { const c = code(s, opts); html += c.html; if (opts?.hide) outs += c.out; }
      else html += block(s);
    }
    return { html, outs };
  };
  const block = s => {
    const [a, b] = halves(s.body);
    switch (s.type) {
      case 'predict': case 'exercise': {
        const q = seq(a, { hide: true }), ans = seq(b);
        const ex = s.type === 'exercise';
        return `<section class="try ${s.type}"><h3><span class="kind">${ex ? 'Exercise' : 'Predict'}<i>: </i></span>${inline(s.title)}</h3>${q.html}<details><summary>${ex ? 'Show a solution' : 'Show what happens'}</summary><div>${q.outs}${ans.html}</div></details></section>`;
      }
      case 'quiz': {
        const items = [], rest = [];
        for (const l of a.split('\n')) { const m = /^- \[( |x)\] (.*)$/.exec(l); m ? items.push([m[1] === 'x', m[2]]) : rest.push(l); }
        if (items.filter(i => i[0]).length !== 1) warn(`${id}: quiz "${s.title}" needs exactly one right answer`);
        const qid = `${id}-q${quizzes.length + 1}`, extra = seq(rest.join('\n'), { hide: true }).html, why = seq(b).html;
        const html = `<section class="quiz" id="${qid}"><h3>${inline(s.title)}</h3>${extra}<div class="opts">${items.map(([ok, t]) => `<button type="button"${ok ? ' data-ok' : ''}>${inline(t)}</button>`).join('')}</div><div class="why" hidden aria-live="polite">${why}</div><noscript>${why}</noscript></section>`;
        quizzes.push({ qid, html });
        return html;
      }
      case 'trace': {
        // steps are written as:  @ <line> | caption   followed by one sketch
        const segs = s.body.split(/^@ /m), first = split(segs[0]).find(x => x.kind === 'code');
        const r = result(first.code, first.info);
        const steps = segs.slice(1).map(t => { const nl = t.indexOf('\n'), [ln, ...cap] = t.slice(0, nl).split('|'); return { ln: ln.trim(), cap: inline(cap.join('|').trim()), fig: seq(t.slice(nl + 1)).html }; });
        const wide = Math.max(...steps.flatMap(x => [...x.fig.matchAll(/--w:(\d+)/g)].map(m => +m[1])));
        for (const x of steps) x.fig = x.fig.replace(/--w:\d+/g, `--w:${wide}`).replace(/viewBox="0 0 \d+/g, `viewBox="0 0 ${wide}`);
        return `<section class="trace" aria-label="${esc(s.title)}"><h3>${inline(s.title)}</h3><div class="tr-grid"><div>${`<div class="code" data-lang="rust"><pre tabindex="0"><code>${highlight(first.code, 'rust')}</code></pre></div>`}</div><div class="tr-steps">${steps.map((x, i) => `<div class="tr-step" data-line="${x.ln}"${i ? '' : ' data-on'}><p><b>Step ${i + 1}.</b> ${x.cap}</p>${x.fig}</div>`).join('')}</div></div><div class="tr-nav"><button type="button" data-d="-1">Back</button><span aria-live="polite">Step 1 of ${steps.length}</span><button type="button" data-d="1">Next step</button></div>${first.info.show ? outBox(r, first.info) : ''}</section>`;
      }
      case 'deep': return `<details class="deep"><summary>Going deeper: ${inline(s.title)}</summary><div>${seq(s.body).html}</div></details>`;
      case 'idea': return `<aside class="idea"><p class="tag">${inline(s.title || 'The rule')}</p>${seq(s.body).html}</aside>`;
      case 'trap': return `<aside class="trap"><p class="tag">${inline(s.title || 'Watch out')}</p>${seq(s.body).html}</aside>`;
      case 'note': return `<aside class="note"><p class="tag">${inline(s.title || 'Note')}</p>${seq(s.body).html}</aside>`;
      case 'recap': return `<section class="recap"><h2 id="recap">${s.title || 'What you can now say'}</h2>${seq(s.body).html}</section>`;
      default: throw new Error(`${id}: unknown block ${s.type}`);
    }
  };
  return { render: src => seq(src).html, quizzes, toc, problems };
}

export function frontmatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text), o = {};
  if (m) for (const l of m[1].split('\n')) { const i = l.indexOf(':'); o[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
  return { meta: o, body: m ? text.slice(m[0].length) : text };
}
