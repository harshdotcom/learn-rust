// Compiles and runs every Rust example in the lessons with the real toolchain and records
// exactly what happened in verified/results.json. The site shows those recorded results.
//   node tools/verify.mjs           only examples that changed
//   node tools/verify.mjs --all     everything again, and report any difference
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { tmpdir, cpus } from 'node:os';
import { join } from 'node:path';
import { lessonFiles } from './course.mjs';
import { allCode, exampleKey, frontmatter } from './lesson.mjs';

const root = new URL('..', import.meta.url).pathname, all = process.argv.includes('--all');
const file = join(root, 'verified/results.json');
const old = existsSync(file) ? JSON.parse(readFileSync(file)).examples : {};
const version = execFileSync('rustc', ['--version']).toString().trim();
const work = join(tmpdir(), 'rust-course-verify'); mkdirSync(work, { recursive: true });

const sh = (cmd, args, o = {}) => new Promise(res => {
  const p = spawn(cmd, args, { ...o, env: { ...process.env, NO_COLOR: '1', RUST_BACKTRACE: '0', ...(o.env ?? {}) } });
  let stdout = '', stderr = '', late = false;
  const t = setTimeout(() => { late = true; p.kill('SIGKILL'); }, o.limit ?? 60000);
  p.stdout.on('data', d => stdout += d); p.stderr.on('data', d => stderr += d);
  p.on('error', e => { clearTimeout(t); res({ code: -1, stdout, stderr: String(e) }); });
  p.on('close', (code, sig) => { clearTimeout(t); res({ code: late ? 'timeout' : code ?? sig, stdout, stderr }); });
  p.stdin.on('error', () => {}); p.stdin.end(o.stdin ?? '');
});
const tidy = s => s.replace(/thread '([^']+)' \(\d+\)/g, "thread '$1'").replace(/finished in [\d.]+s/g, 'finished in 0.00s')
  .replace(/note: run with `RUST_BACKTRACE=1`[^\n]*\n?/g, m => m).replace(/\n*For more information about this error, try `rustc --explain E\d+`\.\n*$/, '\n')
  .replace(/\n*(Some errors have detailed explanations|For more information about an error)[^\n]*/g, '').replaceAll(root, '')
  .replace(/src\/bin\/x[0-9a-f]{16}\.rs/g, 'src/main.rs').replace(/^\s*(Compiling|Finished|Blocking|warning: build failed).*\n/gm, '').replace(/\n*error: could not compile[^\n]*\n*/g, '\n')
  .replace(/\/\S*\/\.cargo\/registry\/src\/[^/]+\//g, '~/.cargo/registry/').replace(/\/rustc\/[0-9a-f]{40}\//g, '/rustc/');

const jobs = new Map();
for (const f of [...lessonFiles(), { id: 'home', path: join(root, 'content/home-trace.md') }]) {
  const { body } = frontmatter(readFileSync(f.path, 'utf8'));
  for (const c of allCode(body)) {
    if (c.info.lang !== 'rust') continue;
    if (!c.info.mode) { console.error(`${f.id}: rust block without a mode: ${c.code.split('\n')[0]}`); process.exitCode = 1; continue; }
    if (c.info.mode === 'plain') continue;
    jobs.set(exampleKey(c.code, c.info), { ...c, id: f.id });
  }
}
const problems = [], results = {};
const check = (key, j, r) => {
  const o = j.info, at = `${j.id} [${o.mode}${o.fail && o.fail !== true ? ' ' + o.fail : ''}] ${j.code.split('\n').find(l => /\S/.test(l))}`;
  let good = true;
  const bad = m => { good = false; problems.push(`--- ${at}\n${m}\n${r.stderr ?? ''}${r.stdout ?? ''}`); };
  if (o.mode === 'fail') {
    const codes = [...new Set([...(r.stderr.matchAll(/^error\[(E\d+)\]/gm))].map(m => m[1]))];
    if (r.built) bad('should not compile, but did');
    else if (/^E\d+$/.test(o.fail) && (codes.length !== 1 || codes[0] !== o.fail)) bad(`expected ${o.fail}, got ${codes.join(',') || 'no code'}`);
    else if (o.fail === 'syntax' && codes.length) bad(`expected an error without a code, got ${codes}`);
  } else if (!r.built) bad('did not compile');
  else if (o.mode === 'panic' ? r.code !== +(o.exit ?? 101) : (o.mode === 'run' || o.mode === 'test') ? r.code !== (o.exit ? +o.exit : 0) : false) bad(`exit ${r.code}`);
  else if (o.mode === 'warn' && !/^warning/m.test(r.warnings ?? '')) bad('expected a warning');
  else if (o.mode !== 'warn' && r.warnings) bad('unexpected warnings:\n' + r.warnings);
  if (all && old[key] && !o.vary && (old[key].stdout !== (r.stdout ?? '') || old[key].stderr !== (o.mode === 'warn' ? r.warnings : r.stderr ?? ''))) bad('differs from the recorded result');
  if (good || all) results[key] = { stdout: r.stdout ?? '', stderr: o.mode === 'warn' ? r.warnings : r.stderr ?? '' };
};

const todo = [...jobs].filter(([k]) => all || !old[k]);
for (const [k] of jobs) if (old[k]) results[k] = old[k];

// examples that use a crate are built together as one Cargo project
const crated = todo.filter(([, j]) => j.info.crate), plain = todo.filter(([, j]) => !j.info.crate);
const one = async ([key, j]) => {
  const dir = join(work, key), o = j.info; rmSync(dir, { recursive: true, force: true }); mkdirSync(join(dir, 'src'), { recursive: true });
  const src = o.kind === 'lib' ? 'src/lib.rs' : 'src/main.rs';
  writeFileSync(join(dir, src), j.code + '\n');
  const args = ['--edition', o.edition ?? '2024', src, '--color', 'never', '-C', 'debuginfo=0'];
  if (o.release) args.push('-O');
  if (o.mode === 'test') args.push('--test');
  if (o.kind === 'lib') args.push('--crate-type', 'lib', '--out-dir', '.'); else args.push('-o', 'main');
  if (o.mode === 'fail') args.push('-A', 'unused', '-A', 'dead_code');
  else if (o.mode !== 'warn') args.push('-A', 'dead_code');
  const b = await sh('rustc', args, { cwd: dir });
  const r = { built: b.code === 0, stderr: b.code === 0 ? '' : tidy(b.stderr), warnings: b.code === 0 ? tidy(b.stderr) : '' };
  if (r.built && ['run', 'panic', 'test'].includes(o.mode)) {
    const x = await sh(join(dir, 'main'), o.mode === 'test' ? ['--test-threads=1'] : (o.args ?? '').split(' ').filter(Boolean), { cwd: dir, limit: 20000, stdin: (o.stdin ?? '').replaceAll('\\n', '\n') });
    Object.assign(r, { code: x.code, stdout: tidy(x.stdout), stderr: tidy(x.stderr) });
  }
  check(key, j, r); rmSync(dir, { recursive: true, force: true });
};
const queue = [...plain]; await Promise.all(Array.from({ length: cpus().length }, async () => { while (queue.length) await one(queue.shift()); }));

if (crated.length) {
  const dir = join(work, 'crates'), bins = join(dir, 'src/bin'); rmSync(join(dir, 'src'), { recursive: true, force: true }); mkdirSync(bins, { recursive: true });
  writeFileSync(join(dir, 'Cargo.toml'), readFileSync(join(root, 'projects/example-crates.toml')));
  for (const [k, j] of crated) writeFileSync(join(bins, `x${k}.rs`), j.code + '\n');
  await sh('cargo', ['build', '--bins', '--keep-going'], { cwd: dir, limit: 600000 });
  for (const [k, j] of crated) {
    const b = j.info.mode === 'fail' ? await sh('cargo', ['build', '-q', '--bin', 'x' + k], { cwd: dir, limit: 600000 }) : { stderr: 'did not build' };
    const exe = join(dir, 'target/debug', 'x' + k), built = existsSync(exe), x = built && j.info.mode !== 'check' ? await sh(exe, [], { cwd: dir, limit: 20000 }) : {};
    check(k, j, { built, code: x.code, stdout: tidy(x.stdout ?? ''), stderr: built ? tidy(x.stderr ?? '') : tidy(b.stderr), warnings: '' });
  }
}
// real projects shown in the lessons
if (all || process.argv.includes('--projects')) for (const p of readdirSync(join(root, 'projects'), { withFileTypes: true })) {
  if (!p.isDirectory()) continue;
  for (const args of [['test'], ['clippy', '--all-targets', '--', '-D', 'warnings']]) {
    const r = await sh('cargo', args, { cwd: join(root, 'projects', p.name), limit: 600000, env: { CARGO_TARGET_DIR: join(work, 'target-' + p.name) } });
    console.log(`projects/${p.name}: cargo ${args[0]} ${r.code === 0 ? 'ok' : 'FAILED'} ${(r.stdout.match(/^test result:.*$/gm) ?? []).join(' ')}`);
    if (r.code !== 0) problems.push(`--- projects/${p.name} cargo ${args.join(' ')}\n${r.stderr}${r.stdout}`);
  }
}
const count = {}; for (const [, j] of jobs) count[j.info.mode] = (count[j.info.mode] ?? 0) + 1;
writeFileSync(file, JSON.stringify({ version, count, examples: Object.fromEntries(Object.entries(results).sort()) }, null, 1));
console.log(problems.join('\n'));
console.log(`${version}: ${jobs.size} examples ${JSON.stringify(count)}, ${todo.length} checked now, ${problems.length} problems`);
if (problems.length) process.exitCode = 1;
