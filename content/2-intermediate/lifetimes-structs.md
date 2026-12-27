---
title: Structs that borrow
lead: A struct can hold a reference instead of owning its data. That is fast, and it ties the struct to the life of somebody else.
---
## When a struct should not own

Imagine splitting a 50 MB log file into words. If each word becomes its own `String`, you ask the heap for millions of small pieces. But the text is already in memory. Each word can simply point into it.

```rust run type
#[derive(Debug)]
struct Entry<'a> {
    level: &'a str,
    message: &'a str,
}

fn parse(line: &str) -> Option<Entry<'_>> {
    let (level, message) = line.split_once(": ")?;
    Some(Entry { level, message })
}

fn main() {
    let log = String::from("WARN: battery low\nINFO: docking");
    for line in log.lines() {
        if let Some(e) = parse(line) {
            println!("[{}] {}", e.level, e.message);
        }
    }
}
```

`Entry<'a>` means: "an entry holds borrows that are valid during `'a`". So an `Entry` cannot outlive the text it points into. `Entry<'_>` in the output says "there is a lifetime here, and you can work it out by the usual rules".

```sketch w=600 h=225 alt="log owns the whole text on the heap. The entry holds two slices, level and message, that point into the same text."
cells(20,30,[...'WARN: battery low'],{cw:33,h:40,size:18}); text(20,20,'log, on the heap',{size:16,c:'dim'});
box(60,150,150,40,'level',{c:'ref',fill:'ref',size:19,tc:'ink'}); box(260,150,200,40,'message',{c:'ref',fill:'ref',size:19,tc:'ink'}); arrow([100,148],[40,74],{c:'ref'}); arrow([330,148],[236,74],{c:'ref'}); text(20,216,'no letters were copied',{size:19,c:'soft'})
```

::: predict The text goes away and the entry stays.
```rust fail=E0597
struct Entry<'a> {
    message: &'a str,
}

fn main() {
    let entry;
    {
        let line = String::from("battery low");
        entry = Entry { message: &line };
    }
    println!("{}", entry.message);
}
```
---
The same error as with a plain reference, because an `Entry` is just a reference in a box. The lifetime in its type carries the tie along, wherever the entry goes.
:::

## Methods

Repeat the lifetime after `impl`, the same way as a type parameter.

```rust run type
struct Parser<'a> {
    rest: &'a str,
}

impl<'a> Parser<'a> {
    fn new(text: &'a str) -> Self {
        Parser { rest: text }
    }

    fn next_word(&mut self) -> Option<&'a str> {
        let text = self.rest.trim_start();
        if text.is_empty() {
            return None;
        }
        let end = text.find(' ').unwrap_or(text.len());
        let (word, rest) = text.split_at(end);
        self.rest = rest;
        Some(word)
    }
}

fn main() {
    let line = String::from("move 3 left");
    let mut p = Parser::new(&line);
    let first = p.next_word();
    let second = p.next_word();
    println!("{first:?} {second:?}");
}
```

One detail makes this work. `next_word` returns `Option<&'a str>` and not `Option<&str>`. The words come from the **text**, not from the parser. If you leave out the `'a`, the third elision rule ties the result to `&mut self`, and then you cannot ask for a second word while you hold the first:

```rust fail=E0499
struct Parser<'a> {
    rest: &'a str,
}

impl<'a> Parser<'a> {
    fn next_word(&mut self) -> Option<&str> {
        let (word, rest) = self.rest.split_once(' ')?;
        self.rest = rest;
        Some(word)
    }
}

fn main() {
    let mut p = Parser { rest: "move 3 left" };
    let first = p.next_word();
    let second = p.next_word();
    println!("{first:?} {second:?}");
}
```

This is one of the most useful things to know about lifetimes in real code.

## Own or borrow?

::: idea A rule of thumb
Structs that **stay** (settings, users, a game world) should own their data. Structs that **pass through** (a parser, one line of a log, a view of a request) may borrow.
:::

If you add a lifetime to a struct, everything that holds it needs one too. When you see `<'a>` spreading through your whole program, it is a sign that something should own its data.

There is also a middle way: `Cow`, short for "clone on write". It holds either a borrow or an owned value.

```rust run
use std::borrow::Cow;

fn no_tabs(line: &str) -> Cow<'_, str> {
    if line.contains('\t') {
        Cow::Owned(line.replace('\t', "    "))
    } else {
        Cow::Borrowed(line)          // nothing to change, so nothing to copy
    }
}

fn main() {
    println!("{}", no_tabs("clean line"));
    println!("{}", no_tabs("a\tb"));
}
```

::: trap A struct cannot borrow from itself
People often try to keep a `String` and a slice of it in the same struct. If the struct moved, the slice would point at the old place, so Rust does not let you build it. Store the positions (`start: usize, end: usize`) instead, or keep the text outside.
:::

::: exercise Key and value
Write `struct Setting<'a> { key: &'a str, value: &'a str }` and `fn parse(text: &str) -> Vec<Setting<'_>>` that reads lines like `speed = 3`. Skip empty lines and lines that start with `#`.
---
```rust run
#[derive(Debug)]
struct Setting<'a> {
    key: &'a str,
    value: &'a str,
}

fn parse(text: &str) -> Vec<Setting<'_>> {
    let mut found = Vec::new();
    for line in text.lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        if let Some((key, value)) = line.split_once('=') {
            found.push(Setting { key: key.trim(), value: value.trim() });
        }
    }
    found
}

fn main() {
    let text = "# robot\nspeed = 3\n\nname = Bolt\n";
    for s in parse(text) {
        println!("{} is {}", s.key, s.value);
    }
}
```
What happens to lines without a `=`? Here they are skipped silently. For a real tool you would report them, with the line number.
:::

::: quiz What does `struct View<'a> { text: &'a str }` promise?
- [ ] The text lives as long as the view
- [x] The view does not outlive the text
- [ ] The view owns the text
---
The struct makes no demand on the owner. It only accepts a limit on itself.
:::

::: quiz Your settings struct needs lifetimes in twenty places. What is a good next step?
- [ ] Add `'static` everywhere
- [x] Let it own `String`s
- [ ] Use `unsafe`
---
A few copies when the program starts cost nothing you will notice, and the code becomes much simpler.
:::

::: recap
- A struct with a reference needs a lifetime, and may not outlive what it borrows.
- Return `&'a str` and not `&str` when the result comes from the original data.
- Long-lived data should be owned. Short-lived views may borrow.
:::
