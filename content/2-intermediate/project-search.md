---
title: Project: a parallel search tool
lead: Build a small grep. It walks through folders, reads files on every core and prints each matching line, with no crates at all.
---
## What you are building

```sh
$ seek ownership notes
notes/rust.md:12: ownership moves with the value
notes/week2.md:3: ask about ownership in closures
$ seek -i RUST notes
$ seek
error: usage: seek [-i] TEXT [FOLDER]
```

This project uses nearly everything from Sprint 2: iterators, closures, lifetimes in a struct, `impl Trait`, scoped threads, error messages with context, and tests from inside and outside.

```sketch w=600 h=250 alt="walk finds the files. They are divided among four workers. Each worker searches its files and builds a text. main prints the texts in order."
box(10,90,104,60,'walk',{c:'own',fill:'own',mono:true,size:19,tc:'ink'}); text(10,176,'find all files',{size:17,c:'soft'});
[14,72,130,188].forEach((y,i)=>{box(210,y,164,44,'worker '+(i+1),{c:'ref',fill:'ref',size:18,tc:'ink'}); arrow([118,120],[206,y+22],{c:'own'}); arrow([378,y+22],[462,120],{c:'ref'})}); box(466,90,122,60,'print',{c:'ok',fill:'ok',mono:true,size:19,tc:'ink'}); text(466,176,'in order',{size:17,c:'soft'})
```

Start with `cargo new seek`. You will have three source files: `lib.rs`, `walk.rs` and `main.rs`.

## 1. The heart: a query and its hits

```rust src=seek/src/lib.rs region=query plain
```

Look closely at `search`. There are two borrows here, the query and the text. A `Hit<'a>` borrows only from the **text**. So a hit may outlive the query that found it. One of the tests proves that.

The function returns `impl Iterator`. Nothing is searched until somebody asks for the next hit. Asking for only the first one stops early, without any extra code.

## 2. Test the heart

```rust src=seek/src/lib.rs region=tests plain
```

The small helper `lines` keeps each test down to what matters: this text, these line numbers.

## 3. Find the files

```rust src=seek/src/walk.rs region=walk plain
```

A folder can contain folders. Here `to_visit` is a list of places still to go, and the loop ends when it is empty. This does the same work as a function that calls itself, and it cannot run out of stack, however deep the folders are.

`sort` at the end is a small courtesy. The operating system lists files in any order, and a tool that prints the same result every time is easier to test and to compare.

## 4. Search one file

```rust src=seek/src/main.rs region=file plain
```

Three things can happen to a file: it cannot be read, it is not text, or it is searched. One unreadable file must not stop the whole search, so it is reported and skipped. `str::from_utf8` borrows the bytes as text **without** copying them.

## 5. Use every core

```rust src=seek/src/main.rs region=threads plain
```

- `chunks` divides the list of files into equal shares, one for each core.
- `thread::scope` allows the workers to borrow `query` and `files`. No `Arc`, no `clone`.
- Each worker returns its own `String`, so there is nothing to lock.
- Joining in order keeps the output in order.

## 6. The thin shell

```rust src=seek/src/main.rs region=args plain
```

`match words.as_slice()` with patterns such as `[needle, root]` checks the number of words and names them in one step.

```rust src=seek/src/main.rs region=main plain
```

The program ends with 0 if it found something, 1 if not, and 2 for an error. Other programs can rely on that, just like with the real `grep`.

## 7. A test from outside

```rust src=seek/tests/walk.rs plain
```

Try your tool on something large, in a release build:

```sh
$ cargo build --release
$ time ./target/release/seek -i fn ~/code
```

::: exercise Make it better
1. Add `-c` to print only the number of matching lines for each file.
2. Show the match in colour. The text `\x1b[31m` switches the terminal to red, and `\x1b[0m` switches back.
3. One worker may get all the large files and keep the others waiting. Replace the equal shares with a shared list: put the files in a `Mutex<impl Iterator>` and let each worker take the next one. How do you keep the output in order now?
4. In `matches`, `to_lowercase` makes a new `String` for every line. Measure it with `-i` on a big folder. Can you do better?
---
For number 3, let each worker return pairs of (position, text), and sort by position at the end. `files.iter().enumerate()` inside the mutex gives you the positions.

For number 4, first check whether it matters. For plain English text you can compare bytes with `eq_ignore_ascii_case` over `windows`. But then `É` and `é` are different again. Fast and correct for every language is hard, and it is one of the reasons why the crate behind ripgrep is so admired.
:::

::: quiz Why is there no `Mutex` in this program?
- [ ] Threads do not need it in Rust
- [x] Each worker builds its own result, and only reads what is shared
- [ ] `thread::scope` adds one
---
The best lock is the one you do not need. Reading together is always fine.
:::

::: quiz `Hit<'a>` borrows from the text and not from the query. How does the compiler know?
- [ ] It read the body of `search`
- [x] The signature ties `'a` only to `text`
- [ ] It cannot know
---
That is what the lifetime is for.
:::

::: recap Sprint 2 is done. You can now
- write generic code with clear bounds, and choose between generics, enums and `dyn`,
- read and write lifetimes, and say when a struct should own its data,
- divide work among threads and explain why it is safe,
- and design errors and tests that help the next person, who is often you.
:::

Take a few days with the [review questions](@review) and change this tool to suit your own needs. In [Sprint 3](@layout) you will open the lid and see how all of it works.
