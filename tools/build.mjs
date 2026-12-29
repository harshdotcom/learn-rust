// Builds the whole site with plain Node, no packages to install.
//   node tools/build.mjs            the site, one page per lesson, into dist/
//   node tools/build.mjs --single   also one self-contained file, dist-single/index.html
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { site, parts, lessonFiles } from './course.mjs';
import * as look from './look.mjs';
import { renderer, frontmatter } from './lesson.mjs';

const root = new URL('..', import.meta.url).pathname, dist = join(root, 'dist');
const verified = JSON.parse(readFileSync(join(root, 'verified/results.json')));
const warnings = [], problems = [], warn = m => warnings.push(m);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plain = h => h.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const pages = [], quizzes = [];
const files = lessonFiles(), lessons = files.filter(f => f.part);
for (const f of files) {
  const { meta, body } = frontmatter(readFileSync(f.path, 'utf8'));
  const r = renderer({ id: f.id, results: verified.examples, warn });
  const html = r.render(body.replaceAll('{{rust}}', verified.version.split(' ')[1]).replaceAll('{{examples}}', Object.values(verified.count).reduce((a, b) => a + b, 0)).replaceAll('{{failing}}', String((verified.count.fail ?? 0) + (verified.count.panic ?? 0))));
  problems.push(...r.problems);
  if (!meta.title || !meta.lead) problems.push(`${f.id}: needs a title and a lead`);
  pages.push({ ...f, ...meta, html, toc: r.toc });
  for (const q of r.quizzes) quizzes.push({ ...q, id: f.id, title: meta.title });
}
const title = Object.fromEntries(pages.map(p => [p.id, p.title]));
const nav = cur => parts.map(p => {
  const ls = p.lessons.filter(id => title[id]);
  return `<details${!cur || ls.includes(cur) ? ' open' : ''}><summary>${p.sprint ? `Sprint ${p.sprint}: ` : ''}${p.title}</summary><ol>${ls.map(id => `<li data-id="${id}"><a href="${id}.html"${id === cur ? ' aria-current="page"' : ''}>${title[id]}</a></li>`).join('')}</ol></details>`;
}).join('') + `<p class="ref"><a href="errors.html"${cur === 'errors' ? ' aria-current="page"' : ''}>Error decoder</a><a href="glossary.html"${cur === 'glossary' ? ' aria-current="page"' : ''}>Glossary</a><a href="review.html"${cur === 'review' ? ' aria-current="page"' : ''}>Review questions</a></p>`;

const lessonBody = p => {
  const i = lessons.findIndex(l => l.id === p.id), prev = pages.find(x => x.id === lessons[i - 1]?.id), next = pages.find(x => x.id === lessons[i + 1]?.id);
  const where = p.part ? (p.part.sprint ? `<a href="sprint-${p.part.sprint}.html">Sprint ${p.part.sprint}, ${p.part.title}</a>: lesson ${p.n} of ${p.part.lessons.length}` : p.part.title) : 'Reference';
  return `<article data-id="${p.id}" class="s${p.part?.sprint ?? 0}"><header class="lh"><div class="lt0"><p class="where">${where}</p><h1>${p.title}</h1><p class="lead">${p.lead}</p></div>${look.art(p, plain(p.title))}</header><div class="lb${p.part ? "" : " full"}">${p.toc.length > 2 ? `<nav class="toc" aria-label="On this page">${p.toc.map(([a, t]) => `<a href="#${a}">${t}</a>`).join('')}</nav>` : ''}<div class="lt">${p.html}
${p.part ? `<footer class="lf"><button type="button" class="done" aria-pressed="false">Mark this lesson as done</button><div class="pn">${prev ? `<a rel="prev" href="${prev.id}.html"><small>Previous</small>${prev.title}</a>` : ''}${next ? `<a rel="next" href="${next.id}.html"><small>Next</small>${next.title}</a>` : ''}</div></footer>` : ''}</div></div></article>`;
};
const home = () => readFileSync(join(root, 'content/home.html'), 'utf8')
  .replace('{{trace}}', () => renderer({ id: 'home', results: verified.examples, warn }).render(readFileSync(join(root, 'content/home-trace.md'), 'utf8')).replace(/<h3>(.*?)<\/h3>/, '<h2 class="h3">$1</h2>'))
  .replace('{{loop}}', () => renderer({ id: 'home-loop', results: verified.examples, warn }).render(readFileSync(join(root, 'content/home-loop.md'), 'utf8')))
  .replace('{{sprints}}', () => look.homeParts(parts.filter(p => p.sprint), title)).replace(/\{\{look:(\w+)\}\}/g, (m, k) => look.home[k]({ verified, parts, pages, title, root }))
  .replaceAll('{{lessons}}', String(lessons.filter(l => l.part.sprint).length)).replaceAll('{{examples}}', String(Object.values(verified.count).reduce((a, b) => a + b, 0))).replaceAll('{{rust}}', verified.version.split(' ')[1])
  .replaceAll('{{failing}}', String((verified.count.fail ?? 0) + (verified.count.panic ?? 0)));
const review = `<article class="review"><header class="lh"><p class="where">Practice</p><h1>Review questions</h1><p class="lead">Memory fades unless you use it. These are the questions from every lesson, brought back at growing gaps: a right answer comes back later, a wrong one comes back today.</p></header>
<div class="rv-tools"><label for="rv-scope">Ask me about</label><select id="rv-scope"><option value="done">lessons I have finished</option><option value="all">everything</option>${parts.filter(p => p.sprint).map(p => `<option value="${p.id}">Sprint ${p.sprint}: ${p.title}</option>`).join('')}</select><span id="rv-count" aria-live="polite"></span></div>
<div id="rv-card"></div><noscript><p>This page needs JavaScript. The same questions are at the end of each lesson.</p></noscript></article>`;

const chapters = parts.filter(p => p.sprint).map((p, i, all) => ({ id: `sprint-${p.sprint}`, t: `${p.title} | ${site.title}`, desc: p.blurb, body: look.chapter(p, all, pages, plain) }));
const shell = ({ body, id, t, desc, head = '', tail = '', home: isHome }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(t)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${esc(desc)}">
${head}
</head>
<body${isHome ? ' class="home"' : ''}>
<a class="skip" href="#main">Skip to the lesson</a>
<header class="top"><button type="button" id="menu" aria-expanded="false" aria-controls="side">Lessons</button><a class="brand" href="index.html" aria-label="${site.title}">Rust<span class="wide"> from First Principles</span></a><span class="grow"></span>${look.top.map(([h, t]) => `<a class="tl" href="${h}.html">${t}</a>`).join('')}<button type="button" id="find">Search <kbd>/</kbd></button><button type="button" id="theme">Light</button><span class="read" aria-hidden="true"></span></header>
<div class="frame"><nav id="side" aria-label="Course">${nav(id)}</nav><main id="main" tabindex="-1">${body}</main></div>
<footer class="foot"><p>Every example was compiled with Rust ${verified.version.split(' ')[1]}, edition 2024. Lessons, diagrams and code are original to this site; the <a href="next-steps.html">last lesson</a> lists the official Rust books.</p></footer>
<dialog id="search" aria-label="Search the course"><form method="dialog"><input id="q" type="search" placeholder="Search lessons, errors, words" aria-label="Search" autocomplete="off"><button>Close</button></form><ul id="hits"></ul></dialog>
${tail}
</body>
</html>`;
const early = `<script>try{document.documentElement.dataset.theme=localStorage.getItem('rfp-theme')||document.documentElement.dataset.theme||'dark'}catch(e){document.documentElement.dataset.theme='dark'}</script>`;
const icon = `<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='3' y='5' width='17' height='13' rx='2' fill='%23ffc857' stroke='%23222' stroke-width='2'/%3E%3Cpath d='M20 12c8 0 8 6 3 12' fill='none' stroke='%23c2391f' stroke-width='3'/%3E%3C/svg%3E">`;
const desc = 'A free, hands-on Rust course from zero to mastery, with hand-drawn memory diagrams and real compiler errors.';

const all = [
  { id: 'index', t: site.title, desc, body: home(), home: true },
  ...pages.map(p => ({ id: p.id, t: `${plain(p.title)} | ${site.title}`, desc: plain(p.lead), body: lessonBody(p) })),
  ...chapters,
  { id: 'review', t: `Review questions | ${site.title}`, desc: 'Spaced review of every question in the course.', body: review },
];
const ids = new Set(all.map(p => p.id));
for (const p of all) {
  const own = new Set([...p.body.matchAll(/ id="([^"]+)"/g)].map(m => m[1]));
  for (const [, a, b] of p.body.matchAll(/href="([\w-]+)\.html(?:#([\w-]+))?"/g)) {
    if (!ids.has(a)) problems.push(`${p.id}: broken link to ${a}`);
    else if (b && !all.find(x => x.id === a).body.includes(` id="${b}"`)) problems.push(`${p.id}: broken link to ${a}#${b}`);
  }
  for (const [, b] of p.body.matchAll(/href="#([\w-]+)"/g)) if (!own.has(b)) problems.push(`${p.id}: broken anchor #${b}`);
}
const index = pages.map(p => [p.id, plain(p.title), p.toc.map(t => plain(t[1])).join(' · '), plain(p.lead + ' ' + p.html.replace(/<div class="out[\s\S]*?<\/pre><\/div>/g, ' ')).slice(0, 6000)]);
const data = `window.COURSE=${JSON.stringify({ index, quiz: quizzes.map(q => ({ q: q.qid, id: q.id, t: plain(q.title), p: files.find(f => f.id === q.id).part?.id, h: q.html })) }).replace(/</g, '\\u003c')};`;

rmSync(dist, { recursive: true, force: true }); mkdirSync(join(dist, 'assets'), { recursive: true });
cpSync(join(root, 'assets'), join(dist, 'assets'), { recursive: true });
const css = look.css(root);
for (const f of ['base.css', 'look.css']) rmSync(join(dist, 'assets', f));
writeFileSync(join(dist, 'assets/style.css'), css);
writeFileSync(join(dist, 'assets/course-data.js'), data);
writeFileSync(join(dist, '.nojekyll'), '');
// a version from the content, so a browser never shows an old style or script after an update
const v = createHash('sha256').update(css + readFileSync(join(root, 'assets/app.js')) + JSON.stringify(verified)).update(JSON.stringify(all.map(p => p.body))).digest('hex').slice(0, 8);
const head = `${early}\n${icon}\n<link rel="stylesheet" href="assets/style.css?v=${v}">`, tail = `<script src="assets/app.js?v=${v}" defer></script>`;
for (const p of all) writeFileSync(join(dist, `${p.id}.html`), shell({ ...p, head, tail }));
writeFileSync(join(dist, '404.html'), shell({ id: '404', t: `Page not found | ${site.title}`, desc, body: '<article><header class="lh"><h1>There is no page here</h1></header><p>The address may have changed. Use the lesson list, or go back to the <a href="index.html">start of the course</a>.</p></article>', head: head, tail }));

if (process.argv.includes('--single')) {
  const one = css.replace(/url\(fonts\/([^)]+)\)/g, (m, f) => `url(data:font/woff2;base64,${readFileSync(join(root, 'assets/fonts', f)).toString('base64')})`);
  const re = (h, id) => h.replace(/href="([\w-]+)\.html(?:#([\w-]+))?"/g, (m, a, b) => `href="#${a}${b ? '--' + b : ''}"`).replace(/href="#([\w-]+)"/g, (m, a) => ids.has(a.split('--')[0]) ? m : `href="#${id}--${a}"`);
  const search = `<meta name="claude:search" content="A Rust programming course from zero to mastery in three sprints, with hand-drawn whiteboard style memory diagrams, step-by-step traces, typing practice, real compiler errors, exercises and spaced review. Near-black look with very wide bold type and solid amber, blue and red blocks that show words as bytes in memory. Similar to an interactive programming book or tutorial.">`;
  const html = shell({ id: '', t: site.title, desc, body: re(all[0].body, 'index'), home: true, head: `${search}\n${early}\n${icon}\n<style>${one}</style>`,
    tail: `${all.map(p => `<template data-page="${p.id}" data-t="${esc(p.t)}">${re(p.body, p.id)}</template>`).join('\n')}<script>${data}</script><script>${readFileSync(join(root, 'assets/app.js'), 'utf8').replace(/<\/script/g, '<\\/script')}</script>` })
    .replace(/(<header class="top">[\s\S]*?<\/nav>)/, m => re(m, 'index')).replace(/<footer class="foot">[\s\S]*?<\/footer>/, m => re(m, 'index')).replace('href="#index--main"', 'href="#main"');
  mkdirSync(join(root, 'dist-single'), { recursive: true }); writeFileSync(join(root, 'dist-single/index.html'), html);
  console.log(`single file: ${(html.length / 1e6).toFixed(1)} MB`);
}
if (warnings.length) console.log('warnings:\n  ' + warnings.join('\n  '));
if (problems.length) { console.log('PROBLEMS:\n  ' + problems.join('\n  ')); process.exitCode = 1; }
console.log(`${all.length} pages, ${quizzes.length} quiz questions`);
