---
title: Project: a task list
lead: Everything from this sprint in one small program that you can really use. It takes commands, keeps its data in a file, and never crashes on bad input.
---
## What you are building

```sh
$ cargo run -- add learn ownership
$ cargo run -- add build a robot
$ cargo run -- done 1
done: learn ownership
$ cargo run -- list
 1 [x] learn ownership
 2 [ ] build a robot
$ cargo run -- done 9
error: there is no task 9, only 2
```

Everything after `--` goes to your program and not to Cargo.

Before you read on, take ten minutes with paper. What types do you need? What can go wrong? Then compare.

## The plan

```sketch w=600 h=260 alt="main.rs talks to the world: words from the terminal, the file tasks.txt, and printing. lib.rs holds the rules: Command, TaskList and Task. main calls lib, never the other way round."
box(14,20,260,200,'',{c:'mut',fill:'mut'}); text(30,50,'main.rs',{mono:true,size:19}); text(30,84,'talks to the world',{size:19,c:'soft'}); text(30,124,'words from the terminal\nthe file on disk\nprinting',{size:18});
box(326,20,260,200,'',{c:'own',fill:'own'}); text(342,50,'lib.rs',{mono:true,size:19}); text(342,84,'knows the rules',{size:19,c:'soft'}); text(342,124,'Task, TaskList\nCommand\ntext in, text out',{size:18});
arrow([278,120],[322,120]); text(300,248,'the rules never print and never touch a file, so they are easy to test',{size:17,c:'soft',anchor:'middle'})
```

Make the project with `cargo new tasks`, and add a file `src/lib.rs`. Type the code, one part at a time, and run `cargo check` after each.

## 1. The data

```rust src=tasks/src/lib.rs region=types plain
```

The field `tasks` in `TaskList` is private. Other code must go through the methods, so your rules cannot be skipped. `Default` gives us `TaskList::default()`, an empty list.

## 2. What the list can do

```rust src=tasks/src/lib.rs region=methods plain
```

Look at how each lesson shows up here:

- `add` takes `&str`, the wider type, and makes its own `String` to keep.
- `finish` can fail in two ways, and says which. `checked_sub` avoids calculating `0 - 1` on a `usize`.
- `ok_or` turns an `Option` into a `Result` by giving the reason for a missing value.
- `tasks()` lends a slice. Callers can look, and cannot change anything.
- `retain` keeps only the items for which the small function says `true`.

## 3. To text and back

```rust src=tasks/src/lib.rs region=text plain
```

A file is only text. These two functions translate. If somebody edits the file by hand and breaks it, `from_text` tells them which line is wrong. It does not guess, and it does not quietly throw their data away.

## 4. Understanding the command

```rust src=tasks/src/lib.rs region=command plain
```

Words from the terminal are messy. This function turns them into a `Command`, and from here on the rest of the program only sees valid commands. Turning loose input into a strict type at the border is one of the best habits in Rust.

## 5. The part that touches the world

```rust src=tasks/src/main.rs region=run plain
```

```rust src=tasks/src/main.rs region=load plain
```

A missing file is normal, because the first run has none. Any other problem, such as no permission to read it, is reported. If you treated **every** error as "no file yet", then one bad read would replace the user's list with an empty one.

```rust src=tasks/src/main.rs region=main plain
```

`eprintln!` prints to the error channel, and `exit(1)` tells the terminal that the program failed. The top of the file needs these lines:

```rust plain
use std::io::ErrorKind;
use std::{env, fs, process};

use tasks::{Command, TaskList};

const FILE: &str = "tasks.txt";
```

## 6. Prove it

Add this to the end of `lib.rs` and run `cargo test`.

```rust src=tasks/src/lib.rs region=tests plain
```

The first test is a good kind to know: save, load, and check that nothing changed. You will learn more about tests in [Sprint 2](@testing).

::: exercise Make it yours
Pick at least two.

1. Add a command `undo 2` that marks a task as not done.
2. Show the number of open tasks at the end of `list`.
3. Add a due date as an `Option<String>`. What does the line in the file look like now, and does your round-trip test still pass?
4. Break it: write rubbish into `tasks.txt`, pass a negative number, add an empty title. Is every message helpful?
---
For `undo`, add a case to `Command`. The compiler will then show you the `match` in `main.rs` that needs a new arm. Follow the errors. That is the enum lesson paying off.

For the due date, a line like `[ ] 2027-01-31 | build a robot` works, but what if a title contains ` | `? Think about it, then write the test first.
:::

::: quiz Why do the rules live in `lib.rs` and not in `main.rs`?
- [ ] Rust requires it
- [x] So they can be tested without a terminal or a file
- [ ] It makes the program faster
---
Code that only turns inputs into outputs is the easiest code to test and to trust.
:::

::: recap Sprint 1 is done. You can now
- explain where a value lives, who owns it, and when it is freed,
- choose between giving away, lending for reading and lending for changing,
- model a problem with structs and enums, and handle every failure,
- and read a compiler error as advice.
:::

If ownership still feels shaky, that is normal. Do the [review questions](@review) for a few days and read [moves](@moves) and [mutable borrowing](@mutable-borrowing) once more. Then start [Sprint 2](@borrow-checker).
