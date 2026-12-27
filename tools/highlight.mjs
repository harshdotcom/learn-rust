// A small syntax highlighter for the languages the course uses.
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const span = (c, s) => `<span class="${c}">${esc(s)}</span>`;
const KW = new Set('as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while union macro_rules raw'.split(' '));
const PRIM = new Set('i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str'.split(' '));

const RUST = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(b?c?r#+"[\s\S]*?"#+|[bc]?r?"(?:\\[\s\S]|[^"\\])*")|(b?'(?:\\(?:u\{[^}]*\}|x[0-9a-fA-F]{2}|.)|[^'\\\n])')|('[a-z_]\w*)|(#!?\[[^\]\n]*\]?)|(\b\d[\d_]*(?:\.\d[\d_]*)?(?:e-?\d+)?(?:[iuf]\w+)?\b|\b0[xbo][\da-fA-F_]+(?:[iu]\w+)?\b)|(\$?[A-Za-z_]\w*)(!(?!=))?(?=(\s*\(|::<)?)|([\s\S])/g;

export function rust(src) {
  return src.replace(RUST, (m, com, str, chr, life, attr, num, id, bang, call, other) => {
    if (com) return com.split('\n').map(l => span('c', l)).join('\n');
    if (str) return str.split('\n').map(l => span('s', l)).join('\n');
    if (chr) return span('s', chr);
    if (life) return span('l', life);
    if (attr) return span('a', attr);
    if (num) return span('n', num);
    if (id) {
      if (bang) return span('m', id + '!');
      if (KW.has(id)) return span('k', id);
      if (PRIM.has(id) || /^[A-Z]/.test(id)) return span('t', id);
      if (call) return span('f', id);
      return esc(id);
    }
    return esc(other);
  });
}
const lines = (src, f) => src.split('\n').map(f).join('\n');
const toml = src => lines(src, l => /^\s*#/.test(l) ? span('c', l) : /^\s*\[/.test(l) ? span('t', l) : l.replace(/^([\w.-]+)(\s*=\s*)(.*)$|^(.*)$/, (m, k, e, v, o) => k ? span('f', k) + e + v.replace(/("[^"]*")|([^"]+)/g, (x, s, r) => s ? span('s', s) : esc(r)) : esc(o ?? '')));
const sh = src => lines(src, l => l.startsWith('$ ') ? span('p', '$ ') + `<b>${esc(l.slice(2))}</b>` : l.startsWith('#') ? span('c', l) : esc(l));

export const diagnostics = src => lines(src, l => {
  if (/^error/.test(l)) return l.replace(/^(error(?:\[E\d+\])?)(.*)$/, (m, a, b) => span('er', a) + `<b>${esc(b)}</b>`);
  if (/^warning/.test(l)) return l.replace(/^(warning(?:\[\w+\])?)(.*)$/, (m, a, b) => span('wa', a) + `<b>${esc(b)}</b>`);
  if (/^\s*-->/.test(l) || /^\s*:::/.test(l)) return span('lo', l);
  if (/^(help|note)/.test(l) || /^\s*= (help|note)/.test(l)) return span('he', l);
  return l.replace(/^(\s*\d*\s*[|+~-]?)(.*)$/, (m, g, r) => span('lo', g) + (/[\^]/.test(r) && /^[\s|\-_^]*\^/.test(r) ? span('er', r) : /^\s*[-|_\s]+-/.test(r) ? span('he', r) : esc(r)));
});

export function highlight(src, lang, marks = new Set()) {
  const html = lang === 'rust' ? rust(src) : lang === 'toml' ? toml(src) : lang === 'sh' || lang === 'console' ? sh(src) : lang === 'diag' ? diagnostics(src) : esc(src);
  return html.split('\n').map((l, i) => `<span class="ln${marks.has(i + 1) ? ' hl' : ''}">${l}\n</span>`).join('');
}
