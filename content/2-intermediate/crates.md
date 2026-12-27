---
title: Crates and the wider world
lead: Much of what you need has been written, tested and shared already. Learn to add it, judge it, and keep control of it.
---
## Adding a crate

Shared Rust code lives on [crates.io](https://crates.io), and its documentation on [docs.rs](https://docs.rs). To use a library, called a **dependency**, tell Cargo:

```sh
$ cargo add serde --features derive
$ cargo add serde_json
```

This writes lines like these into `Cargo.toml`:

```toml
[dependencies]
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
```

On the next build, Cargo downloads and compiles them. Now you can turn a struct into JSON and back:

```rust run crate=serde type
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, PartialEq)]
struct Robot {
    name: String,
    battery: u8,
    #[serde(default)]
    tags: Vec<String>,
}

fn main() -> Result<(), serde_json::Error> {
    let bolt = Robot { name: "Bolt".into(), battery: 80, tags: vec!["indoor".into()] };
    let text = serde_json::to_string(&bolt)?;
    println!("{text}");

    let back: Robot = serde_json::from_str(r#"{"name":"Nut","battery":12}"#)?;
    println!("{back:?}");

    let broken = serde_json::from_str::<Robot>(r#"{"name":"Nut","battery":900}"#);
    println!("{}", broken.unwrap_err());
    Ok(())
}
```

`derive(Serialize)` works just like `derive(Debug)`, except that the code comes from a crate. (`r#"..."#` is a raw string. Quotes inside it need no special treatment.)

## What a version number promises

Versions have three parts, `major.minor.patch`, for example `1.4.2`. This agreement is called **semantic versioning**.

```sketch w=600 h=190 alt="1.4.2: the first number changes when old code may break, the second when something is added, the third when a bug is fixed."
[['1','mut','may break\nyour code'],['4','ref','adds something,\nbreaks nothing'],['2','ok','fixes a bug']].forEach(([n,c,t],i)=>{box(40+i*190,14,90,80,n,{c,fill:c,mono:true,size:34,tc:'ink'}); if(i<2) text(152+i*190,88,'.',{size:44}); text(40+i*190,128,t,{size:19,c:'soft'})})
```

`serde = "1.0"` means "1.0 or anything newer below 2.0". For versions below 1.0, the **second** number plays the part of the first, so `"0.4"` allows `0.4.9` and not `0.5`.

The versions that were really used are written to `Cargo.lock`. Keep this file in version control. Then everybody builds exactly the same program. `cargo update` moves to newer versions that the rules allow.

## Features: optional parts

Many crates let you switch parts on or off, such as the `derive` feature above. You can have them in your own crate too:

```toml
[features]
default = ["camera"]
camera = []
lidar = []
```

```rust run
#[cfg(feature = "lidar")]
fn sensors() -> &'static str {
    "camera and lidar"
}

#[cfg(not(feature = "lidar"))]
fn sensors() -> &'static str {
    "camera only"
}

fn main() {
    println!("{}", sensors());
}
```

`#[cfg(...)]` leaves code out completely when the condition is false. The same tool chooses code for one operating system: `#[cfg(target_os = "macos")]`.

## How to judge a crate

Every dependency runs with the same rights as your own code. Spend five minutes before you add one.

- **Do you need it?** Forty lines of your own may be better than a stranger's four thousand.
- **Is it cared for?** Look at the last release, the open issues, and how many other crates use it.
- **Is the documentation clear?** It usually shows how careful the authors are.
- **What does it bring with it?** `cargo tree` shows its own dependencies.
- **Is it the right one?** Names that look almost like famous ones are a known trick. Copy the name from the official page.

`cargo audit`, a separate tool, checks your `Cargo.lock` against known security problems.

A few that many Rust programmers know: **serde** (data formats), **clap** (command lines), **rayon** (parallel loops), **tokio** (async), **thiserror** and **anyhow** (errors), **tracing** (logs), **rand** (random numbers), **regex**.

## Several crates in one project

When a project grows, split it into crates in one **workspace**. They share one `Cargo.lock` and one `target` folder.

```toml
[workspace]
members = ["core", "cli", "robot-driver"]
resolver = "3"
```

Changing `cli` then does not rebuild `core`, and `core` cannot secretly use something from `cli`.

::: exercise Save the task list as JSON
Take the [task list project](@project-tasks). Add `serde` and `serde_json`, derive `Serialize` and `Deserialize` for `Task` and `TaskList`, and replace `to_text` and `from_text`. Which of your tests still pass without changes?
---
The round-trip test should pass as it is, once it calls the new functions. That is the point of a round-trip test: it checks a promise ("what I save, I can load") and not a format.

But a user's old `tasks.txt` can no longer be read. When you change a file format, you must decide what happens to old files. A simple way is to try JSON first, and then the old format.
:::

::: quiz `Cargo.toml` says `rand = "0.9"`. Which version may Cargo choose?
- [ ] 0.10.0
- [x] 0.9.5
- [ ] 1.0.0
---
Below 1.0, the second number is the one that signals a break.
:::

::: quiz Why keep `Cargo.lock` in version control?
- [ ] It makes the program faster
- [x] Everybody then builds with exactly the same versions
- [ ] Cargo does not work without it
---
Without it, a build next month could quietly use different code from today's.
:::

::: recap
- `cargo add` brings in a crate, `Cargo.lock` pins the exact versions.
- The major version signals changes that may break you.
- Every dependency is code you run. Choose with care.
:::
