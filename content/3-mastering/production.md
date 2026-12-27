---
title: Rust in real projects
lead: Writing code is half of it. The other half is keeping it correct, readable and changeable for years, also for people who are not you.
---
## A checklist that a machine can run

Everything that can be checked automatically should be. This is a common set, for example as a GitHub Actions workflow:

```yaml
name: check
on: [push, pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - run: rustup update stable && rustup default stable
      - run: rustup component add rustfmt clippy
      - run: cargo fmt --check
      - run: cargo clippy --all-targets -- -D warnings
      - run: cargo test
      - run: cargo doc --no-deps
```

`-D warnings` turns every warning into an error, so none can pile up. This very course does the same: a program compiles all of its examples, and compares the errors with what you read here.

## Ask the compiler for more

You can set lints for the whole project in `Cargo.toml`:

```toml
[lints.rust]
unsafe_code = "forbid"
missing_docs = "warn"

[lints.clippy]
unwrap_used = "warn"
todo = "warn"
```

`#[expect(lint, reason = "...")]` allows a single exception, says why, and tells you when it is no longer needed:

```rust run
#[expect(clippy::too_many_arguments, reason = "mirrors the C interface")]
fn draw(_a: i32, _b: i32, _c: i32, _d: i32, _e: i32, _f: i32, _g: i32, _h: i32) {}

#[must_use = "the motor only starts if you check this"]
fn start() -> bool {
    true
}

fn main() {
    draw(1, 2, 3, 4, 5, 6, 7, 8);
    if start() {
        println!("running");
    }
}
```

`#[must_use]` gives a warning when somebody ignores a result that matters.

## Interfaces that are pleasant to use

The Rust API guidelines are worth reading in full. The most useful points:

- **Take the general, return the exact.** `&str` and `impl IntoIterator` in, `String` and `Vec` out.
- **Names tell the cost.** `as_` is free, `to_` copies, `into_` takes ownership.
- **Derive generously.** `Debug` always. `Clone`, `PartialEq`, `Default` where they make sense.
- **No `bool` as an input** when an enum is clearer. `open(Mode::ReadOnly)` says more than `open(true)`.
- **Document errors, panics and safety** under `# Errors`, `# Panics` and `# Safety`.

```sketch w=600 h=170 alt="as: free look, for example as_str. to: makes a copy, for example to_string. into: uses up the value, for example into_bytes."
[['as_str','a look, free','ref'],['to_string','a copy, costs','heap'],['into_bytes','uses it up','own']].forEach(([n,t,c],i)=>{box(14+i*196,20,176,56,n,{c,fill:c,mono:true,size:18,tc:'ink'}); text(14+i*196,108,t,{size:20,c:'soft'})}); text(14,156,'the name tells you what happens to the value',{size:19,c:'soft'})
```

## Changing without breaking

A library makes promises with every `pub`. What breaks the code of others, and so needs a new major version?

| Change | Breaks? |
|---|---|
| a new function | no |
| a new field in a struct with only `pub` fields | yes |
| a new case in a `pub enum` | yes |
| a stricter bound on a generic | yes |
| a faster body | no |

`#[non_exhaustive]` leaves a door open. Outsiders must then write a `_` arm in their `match`, and you may add cases later. The tool `cargo-semver-checks` compares two versions and finds broken promises.

## Look inside a running program

`println!` is not enough for a server. The crate **tracing** writes events with fields and time spans, and you decide from outside which ones you want to see:

```rust plain
#[tracing::instrument(skip(db))]
async fn load_user(db: &Db, id: u64) -> Result<User, Error> {
    let user = db.find(id).await?;
    tracing::info!(name = %user.name, "user loaded");
    Ok(user)
}
```

For panics, `RUST_BACKTRACE=1` shows the path that led there.

## Tests that find what you did not think of

- **Property tests** (`proptest`): you describe a rule, such as "save and load gives the same back". The tool looks for inputs that break it, and then makes them as small as possible.
- **Fuzzing** (`cargo fuzz`): millions of random inputs for everything that reads foreign data.
- **Miri**: for every piece of `unsafe`.
- **loom**: for your own lock-free code.

You can try the idea without a crate:

```rust run
fn encode(text: &str) -> String {
    let mut out = String::new();
    let mut chars = text.chars().peekable();
    while let Some(c) = chars.next() {
        let mut n = 1;
        while chars.next_if_eq(&c).is_some() {
            n += 1;
        }
        out.push_str(&format!("{n}{c}"));
    }
    out
}

fn decode(code: &str) -> String {
    let mut out = String::new();
    let mut n = 0;
    for c in code.chars() {
        match c.to_digit(10) {
            Some(d) => n = n * 10 + d as usize,
            None => {
                out.extend(std::iter::repeat_n(c, n));
                n = 0;
            }
        }
    }
    out
}

fn main() {
    let mut seed = 1u32;
    for _ in 0..1000 {
        let mut text = String::new();
        for _ in 0..8 {
            seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
            text.push(if seed >> 30 == 0 { 'a' } else { 'b' });
        }
        assert_eq!(decode(&encode(&text)), text);
    }
    println!("1000 random texts survived");
    println!("{} {:?}", encode("aaab"), decode(&encode("a1")));
}
```

::: predict The random test is happy. Is the program correct?
Look at the last line of the output.
---
No. `"a1"` does not come back as `"a1"`, because digits in the text look like counts. The random texts contained only `a` and `b`, so the test never tried a digit. **A property test is only as good as its inputs.** Let the tool create any text at all, and it finds this within a second.
:::

## Reading other people's Rust

You learn the most from good code. Good places to start are `std` itself (every page in the documentation has a "Source" link), **ripgrep** for a command-line program, **serde_json** for a parser, and **axum** for modern trait design. Read it like this: first the types, then the public functions, then one path from beginning to end.

::: exercise A review
What would you say to a colleague who sends you this?

```rust check kind=lib
pub fn process(data: &Vec<String>, flag: bool) -> Vec<String> {
    let mut result = Vec::new();
    for i in 0..data.len() {
        if flag == true {
            result.push(data[i].clone().to_uppercase());
        } else {
            result.push(data[i].clone());
        }
    }
    return result;
}
```
---
Kindly, and with reasons: the name says nothing, `flag` says nothing, `&Vec<String>` should be a slice, the loop should go over the items, and one `clone` is wasted.

```rust run
pub enum Case {
    Keep,
    Upper,
}

pub fn copy_lines(lines: &[String], case: Case) -> Vec<String> {
    match case {
        Case::Keep => lines.to_vec(),
        Case::Upper => lines.iter().map(|l| l.to_uppercase()).collect(),
    }
}

fn main() {
    let lines = [String::from("one")];
    println!("{:?} {:?}", copy_lines(&lines, Case::Upper), copy_lines(&lines, Case::Keep));
}
```
Clippy would have found about half of it. The names had to come from a person.
:::

::: quiz You add a case to a public enum. What follows?
- [ ] Nothing, adding is always safe
- [x] It can break others whose `match` has no `_`
- [ ] Only the documentation changes
---
Unless the enum was marked `#[non_exhaustive]` from the beginning.
:::

::: quiz What does the name `into_bytes` tell you?
- [ ] It is free and only looks
- [ ] It makes a copy
- [x] It uses up the value
---
`as_`, `to_`, `into_`: look, copy, take.
:::

::: recap
- Let a machine check formatting, lints, tests and documentation, every time.
- Each `pub` is a promise. Know which changes break it.
- Test rules and not only examples, and read good code.
:::
