// The order of the course. Every lesson may only use ideas from lessons above it.
export const site = { title: 'Rust from First Principles', short: 'Rust, from zero' };
export const parts = [
  { id: 'start', dir: '0-start', title: 'Before you start', blurb: 'Why this language exists, what it is good for, and how to use this course.', lessons: ['why-rust', 'what-you-can-build', 'how-to-learn'] },
  { id: 'beginning', dir: '1-beginning', sprint: 1, title: 'Beginning', blurb: 'From an empty file to a working command-line program. You learn what memory is, who owns a value, and how to read what the compiler tells you.',
    lessons: ['first-program', 'cargo', 'variables', 'numbers', 'functions', 'control-flow', 'tuples-arrays', 'stack-heap', 'strings-vectors', 'ownership', 'moves', 'borrowing', 'mutable-borrowing', 'slices', 'structs', 'enums', 'option', 'result', 'collections', 'modules', 'project-tasks'] },
  { id: 'intermediate', dir: '2-intermediate', sprint: 2, title: 'Intermediate', blurb: 'Write code that others can reuse: generics, traits, lifetimes, closures, iterators, smart pointers, tests and threads.',
    lessons: ['borrow-checker', 'generics', 'traits', 'std-traits', 'lifetimes', 'lifetimes-structs', 'closures', 'iterators', 'trait-objects', 'box', 'deref-drop', 'rc-refcell', 'error-design', 'testing', 'crates', 'threads', 'shared-state', 'send-sync', 'patterns', 'project-search'] },
  { id: 'mastering', dir: '3-mastering', sprint: 3, title: 'Mastering', blurb: 'Open the machine up: memory layout, unsafe code, atomics, async from scratch, macros, C interop, embedded and performance.',
    lessons: ['layout', 'sized', 'advanced-traits', 'const', 'variance', 'interior-mutability', 'unsafe', 'build-vec', 'atomics', 'spin-lock', 'futures', 'executor', 'tokio', 'macros', 'proc-macros', 'ffi', 'embedded', 'performance', 'production', 'project-server', 'next-steps'] },
];
import { existsSync } from 'node:fs';
const at = p => new URL('../content/' + p, import.meta.url).pathname;
export function lessonFiles() {
  const out = [];
  for (const p of parts) p.lessons.forEach((id, i) => { const path = at(`${p.dir}/${id}.md`); if (existsSync(path)) out.push({ id, path, part: p, n: i + 1 }); });
  for (const id of ['error-codes', 'glossary']) if (existsSync(at(`reference/${id}.md`))) out.push({ id: id === 'error-codes' ? 'errors' : id, path: at(`reference/${id}.md`), part: null });
  return out;
}
