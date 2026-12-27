---
title: Cargo, your workshop
lead: Real programs have many files, tests and borrowed code. Cargo is the one tool that keeps all of it in order.
---
## The problem: rustc knows only one file

`rustc main.rs` is fine for one file. But soon you will want to build only what changed, run tests, use code that other people wrote, and make a fast version to share. Every Rust project uses **Cargo** for that. It was installed together with the compiler.

## Make a project

```sh
$ cargo new hello
$ cd hello
$ cargo run
```

The last command compiles the project and then runs it. You should see `Hello, world!`, because Cargo already wrote a small `main.rs` for you.

```sketch w=600 h=250 alt="A folder named hello holds Cargo.toml, which describes the project, a src folder with main.rs, which is your code, and a target folder, which Cargo builds and you can delete."
box(12,12,170,48,'hello/',{c:'own',fill:'own',mono:true,size:18,tc:'ink'});
line(40,62,40,222,{c:'soft'}); for(const y of [92,150,222]) line(40,y,72,y,{c:'soft'});
box(74,70,170,44,'Cargo.toml',{mono:true,size:17,c:'ref',fill:'ref',tc:'ink'}); text(262,98,'what this project is and needs',{size:18,c:'soft'});
box(74,128,170,44,'src/main.rs',{mono:true,size:17,c:'heap',fill:'heap',tc:'ink'}); text(262,156,'your code',{size:18,c:'soft'});
box(74,200,170,44,'target/',{mono:true,size:17,c:'dim',dash:true,tc:'ink'}); text(262,228,'built by Cargo, safe to delete',{size:18,c:'soft'})
```

`Cargo.toml` is a short description of the project:

```toml
[package]
name = "hello"
version = "0.1.0"
edition = "2024"

[dependencies]
```

- **edition** picks a set of language rules. New editions come out every few years and never break old projects, because each project names its own. The newest is 2024, and this course uses it.
- **dependencies** lists code from other people. It is empty for now.

## The five commands you will use every day

| Command | What it does |
|---|---|
| `cargo check` | finds errors without building a program, so it is the fastest |
| `cargo run` | builds, then runs |
| `cargo test` | runs your tests |
| `cargo fmt` | tidies the layout of your code |
| `cargo clippy` | gives advice, like a patient reviewer |

Work in small steps: write three lines, run `cargo check`, read, repeat. Beginners often write forty lines and then face forty errors.

## Two kinds of build

By default Cargo builds quickly and adds extra checks. That is a **debug** build. When you are ready to share the program or measure its speed, build it with `--release`.

```sh
$ cargo run --release
```

The compiler then spends longer to make the program much faster. Never judge Rust's speed by a debug build.

```sketch w=600 h=150 alt="cargo run: quick to build, slower to run, for while you work. cargo run --release: slower to build, fast to run, for sharing and measuring."
box(12,12,278,60,'cargo run',{c:'ref',fill:'ref',mono:true,size:18,tc:'ink'}); text(12,100,'builds fast, runs slower',{size:19}); text(12,128,'for while you work',{size:18,c:'soft'});
box(310,12,278,60,'cargo run --release',{c:'mut',fill:'mut',mono:true,size:18,tc:'ink'}); text(310,100,'builds slower, runs fast',{size:19}); text(310,128,'to share or to measure',{size:18,c:'soft'})
```

::: note One file is still fine for practice
For most examples in Sprint 1 you can keep one project called `learn` and type each new example into `src/main.rs`. Or keep using `rustc main.rs`. Both work.
:::

::: exercise Make the project your own
1. Create a project called `learn`.
2. Change the text it prints, and run it.
3. Delete the closing `"` and run `cargo check`. Which line does the error point to?
4. Fix it, run `cargo fmt`, then `cargo clippy`.
---
In step 3 the error points at the place where the text **starts**, because Rust kept reading to find the end of the string and never did. An error marks where the compiler noticed the problem. That is usually, but not always, where you made it.
:::

::: quiz You want to know quickly whether your code has errors. Which command?
- [x] `cargo check`
- [ ] `cargo run --release`
- [ ] `cargo new`
---
`cargo check` does all the checking and skips the slow part, producing machine code.
:::

::: quiz Your program feels slow. What should you check first?
- [ ] Whether you need another language
- [x] Whether you built it with `--release`
- [ ] Whether you ran `cargo fmt`
---
Debug builds skip nearly all optimising, and in number-heavy code the difference is large.
:::

::: recap
- `cargo new`, `cargo check`, `cargo run`: that is the daily loop.
- `Cargo.toml` describes the project, `src/main.rs` holds the code.
- Debug is for working, release is for sharing and measuring.
:::
