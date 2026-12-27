---
title: Designing errors
lead: A good error tells a person what happened and lets a program decide what to do. A String can only do the first.
---
## The problem: errors nobody can act on

In Sprint 1 you returned `Result<T, String>`. That is fine for printing. But suppose the caller wants to try again when the network was slow, and to give up when the password was wrong. With only text, it would have to search the message for words. When somebody fixes a typo in the message, the program breaks.

So make the error a type, and give each kind of failure its own case.

```rust run type
use std::fmt;
use std::num::ParseIntError;

#[derive(Debug)]
enum ConfigError {
    Missing(&'static str),
    BadNumber { key: &'static str, source: ParseIntError },
    OutOfRange { key: &'static str, value: i32, max: i32 },
}

impl fmt::Display for ConfigError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            ConfigError::Missing(key) => write!(f, "setting {key:?} is missing"),
            ConfigError::BadNumber { key, .. } => write!(f, "setting {key:?} is not a number"),
            ConfigError::OutOfRange { key, value, max } => {
                write!(f, "setting {key:?} is {value}, the most is {max}")
            }
        }
    }
}

impl std::error::Error for ConfigError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            ConfigError::BadNumber { source, .. } => Some(source),
            _ => None,
        }
    }
}

fn read_speed(text: &str) -> Result<i32, ConfigError> {
    let raw = text.strip_prefix("speed=").ok_or(ConfigError::Missing("speed"))?;
    let value: i32 = raw
        .parse()
        .map_err(|source| ConfigError::BadNumber { key: "speed", source })?;
    if value > 100 {
        return Err(ConfigError::OutOfRange { key: "speed", value, max: 100 });
    }
    Ok(value)
}

fn main() {
    for text in ["speed=40", "speed=fast", "speed=900", ""] {
        match read_speed(text) {
            Ok(v) => println!("ok: {v}"),
            Err(ConfigError::Missing(_)) => println!("using the default, 20"),
            Err(e) => println!("problem: {e}"),
        }
    }
}
```

An error type usually has three parts:

1. **An enum**, so that a program can `match` on it.
2. **`Display`**, so that a person can read it.
3. **`std::error::Error`**, the standard trait. Its `source()` gives the error underneath, if there is one.

```sketch w=600 h=190 alt="A chain of errors. cannot start the robot, because setting speed is not a number, because invalid digit found in string. Each one points to its source."
const b=(x,y,t,c)=>box(x,y,400,44,t,{c,fill:c,size:18,align:'left',tc:'ink'}); b(14,10,'cannot start the robot','mut'); b(74,74,'setting "speed" is not a number','own'); b(134,138,'invalid digit found in string','ref'); arrow([40,58],[70,96],{bend:-.3}); arrow([100,122],[130,160],{bend:-.3}); text(430,38,'what failed',{size:17,c:'soft'}); text(486,102,'why',{size:17,c:'soft'}); text(546,166,'why',{size:17,c:'soft'})
```

## Let ? convert for you

`?` does one more thing than you have seen so far. If the error types differ, it calls `From` to convert. So one `impl From` removes many `map_err`s.

```rust run type
use std::num::{ParseFloatError, ParseIntError};

#[derive(Debug)]
enum ReadError {
    Int(ParseIntError),
    Float(ParseFloatError),
}

impl From<ParseIntError> for ReadError {
    fn from(e: ParseIntError) -> Self {
        ReadError::Int(e)
    }
}

impl From<ParseFloatError> for ReadError {
    fn from(e: ParseFloatError) -> Self {
        ReadError::Float(e)
    }
}

fn read(count: &str, weight: &str) -> Result<f64, ReadError> {
    let count: i32 = count.parse()?;        // ParseIntError becomes ReadError
    let weight: f64 = weight.parse()?;      // ParseFloatError becomes ReadError
    Ok(f64::from(count) * weight)
}

fn main() {
    println!("{:?}", read("3", "1.5"));
    println!("{:?}", read("3", "heavy"));
}
```

## When you only want to report it

At the top of a program, you often just want to stop with a clear message, whatever went wrong. `Box<dyn Error>` accepts every error type, and `?` converts to it by itself.

```rust run
use std::error::Error;

fn setup(text: &str) -> Result<i32, Box<dyn Error>> {
    let n: i32 = text.parse()?;
    if n < 0 {
        return Err("the number must not be negative".into());
    }
    Ok(n)
}

fn main() {
    println!("{:?}", setup("12").ok());
    if let Err(e) = setup("-3") {
        println!("{e}");
    }
    if let Err(e) = setup("x") {
        println!("{e}");
    }
}
```

## Libraries and programs differ

::: idea Who will read this error?
- **In a library**, other programs react to it. Give them an enum with precise cases.
- **In a program**, people react to it. Give them a good sentence, with the context: which file, which line, what you were trying to do.
:::

Two well-known crates save typing. **thiserror** writes the `Display`, `Error` and `From` code for your enum. **anyhow** offers a comfortable "any error" type that can add context. Learn the plain way first, and then use them happily.

::: trap An error without context
"No such file or directory" is true and useless. Which file? Add what you know at the place where you know it:

```rust run
use std::fs;

fn load(path: &str) -> Result<String, String> {
    fs::read_to_string(path).map_err(|e| format!("cannot read {path}: {e}"))
}

fn main() {
    println!("{:?}", load("robot.toml"));
}
```
:::

::: exercise A battery that can say no
Model `enum PowerError { Empty, TooMuch { asked: u32, left: u32 } }`. Write `use_power(left: &mut u32, amount: u32) -> Result<(), PowerError>`, and a caller that waits when it is `Empty` and asks for less when it is `TooMuch`.
---
```rust run
#[derive(Debug, PartialEq)]
enum PowerError {
    Empty,
    TooMuch { asked: u32, left: u32 },
}

fn use_power(left: &mut u32, amount: u32) -> Result<(), PowerError> {
    if *left == 0 {
        return Err(PowerError::Empty);
    }
    if amount > *left {
        return Err(PowerError::TooMuch { asked: amount, left: *left });
    }
    *left -= amount;
    Ok(())
}

fn main() {
    let mut left = 10;
    for amount in [6, 6, 1] {
        match use_power(&mut left, amount) {
            Ok(()) => println!("used {amount}"),
            Err(PowerError::Empty) => println!("waiting for the charger"),
            Err(PowerError::TooMuch { asked, left: rest }) => {
                println!("asked for {asked}, using the last {rest}");
                left = 0;
            }
        }
    }
}
```
With a `String` error, this program would have to read English to make its decision.
:::

::: quiz Your library can fail in three ways. What should it return?
- [ ] `Result<T, String>`
- [ ] `Result<T, Box<dyn Error>>`
- [x] `Result<T, YourError>` with an enum
---
Callers can then react to each case, and the compiler shows them which cases exist.
:::

::: quiz What does `?` do when the error types differ?
- [x] It converts with `From`, if that exists
- [ ] It turns the error into text
- [ ] It always refuses
---
Without a matching `From` you get E0277, which tells you which conversion is missing.
:::

::: recap
- An error enum is for programs, `Display` is for people, and `source` links to the cause.
- `?` converts errors through `From`.
- Libraries return precise types. Programs add context and report.
:::
