---
title: The traits you meet every day
lead: Printing, comparing, copying, converting and adding are all traits. Learn this short list, and most of the standard library makes sense.
---
## The language is built on traits

When you write `a == b`, Rust calls a trait method. The same goes for `a + b`, `println!("{a}")`, `for x in a` and `a.clone()`. So your own types can use the same signs as the built-in ones.

| You write | Trait | Usually |
|---|---|---|
| `{a:?}` | `Debug` | derive |
| `{a}` | `Display` | by hand |
| `a.clone()` | `Clone` | derive |
| copying instead of moving | `Copy` | derive, for small plain types |
| `a == b` | `PartialEq`, `Eq` | derive |
| `a < b`, sorting | `PartialOrd`, `Ord` | derive |
| a key in a `HashMap` | `Hash` with `Eq` | derive |
| `T::default()` | `Default` | derive |
| `T::from(x)`, `x.into()` | `From` | by hand |
| `a + b` | `Add` | by hand |

## Derive: let the compiler write it

```rust run type
use std::collections::HashSet;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord, Default)]
struct Cell {
    row: u8,
    col: u8,
}

fn main() {
    let a = Cell { row: 1, col: 2 };
    let b = a;                              // Copy: `a` is still usable
    println!("{}", a == b);

    let mut cells = vec![Cell { row: 2, col: 0 }, a, Cell::default()];
    cells.sort();                           // Ord: by row, then by col
    println!("{cells:?}");

    let unique: HashSet<Cell> = [a, b, a].into_iter().collect();
    println!("{}", unique.len());
}
```

Derived order compares the fields from top to bottom, so the order in which you write the fields matters.

::: predict Can a struct that holds a String be Copy?
```rust fail=E0204
#[derive(Clone, Copy)]
struct User {
    name: String,
}

fn main() {}
```
---
No. A `String` owns heap memory, so copying only its small part would give two owners. `Copy` is for types whose bytes are the whole story.
:::

::: deep Why "Partial"?
Decimals have a strange value called `NaN`, "not a number", which is not equal to itself. So `f64` can only promise `PartialEq`: equality that has a hole in it. `Eq` promises that every value equals itself. That is why a `f64` cannot be a key in a `HashMap`, and why `Vec<f64>` has no plain `sort()`. Use `values.sort_by(f64::total_cmp)` instead.
:::

## Display: how people should see it

`Debug` is for programmers. `Display` is for users, so you write it yourself.

```rust run type
use std::fmt;

struct Money {
    cents: u64,
}

impl fmt::Display for Money {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "${}.{:02}", self.cents / 100, self.cents % 100)
    }
}

fn main() {
    let price = Money { cents: 1995 };
    println!("That is {price}");
    let text = price.to_string();       // comes free with Display
    println!("{} characters", text.len());
}
```

`write!` works like `format!`, but writes into `f`. The `<'_>` is a lifetime that Rust fills in. [Lifetimes](@lifetimes) come soon.

## From and Into: converting openly

Implement `From`, and you get `into` for free. `?` also uses `From` to turn one error type into another, and that will matter in [error design](@error-design).

```rust run type
struct Celsius(f64);
struct Fahrenheit(f64);

impl From<Celsius> for Fahrenheit {
    fn from(c: Celsius) -> Self {
        Fahrenheit(c.0 * 9.0 / 5.0 + 32.0)
    }
}

fn show(t: impl Into<Fahrenheit>) {
    println!("{}", t.into().0);
}

fn main() {
    let f = Fahrenheit::from(Celsius(100.0));
    println!("{}", f.0);
    show(Celsius(37.0));
}
```

If a conversion can fail, use `TryFrom`, which returns a `Result`. The number types have it:

```rust run
fn main() {
    println!("{:?}", u8::try_from(200));
    println!("{:?}", u8::try_from(300));
}
```

## Operators

```rust run type
use std::ops::{Add, Mul};

#[derive(Debug, Clone, Copy, PartialEq)]
struct Vec2 {
    x: f64,
    y: f64,
}

impl Add for Vec2 {
    type Output = Vec2;
    fn add(self, other: Vec2) -> Vec2 {
        Vec2 { x: self.x + other.x, y: self.y + other.y }
    }
}

impl Mul<f64> for Vec2 {
    type Output = Vec2;
    fn mul(self, k: f64) -> Vec2 {
        Vec2 { x: self.x * k, y: self.y * k }
    }
}

fn main() {
    let position = Vec2 { x: 1.0, y: 2.0 };
    let velocity = Vec2 { x: 0.5, y: 0.0 };
    println!("{:?}", position + velocity * 2.0);
}
```

This is how robotics and game libraries make maths read like maths. Use operators only where their meaning is obvious. `+` on two bank accounts would puzzle everybody.

::: exercise A version number
Make `Version { major: u32, minor: u32, patch: u32 }`. It should print as `1.4.0`, sort correctly, have a default of `0.1.0`, and be created from a tuple `(1, 4, 0)`.
---
```rust run
use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
struct Version {
    major: u32,
    minor: u32,
    patch: u32,
}

impl Default for Version {
    fn default() -> Self {
        Version { major: 0, minor: 1, patch: 0 }
    }
}

impl From<(u32, u32, u32)> for Version {
    fn from((major, minor, patch): (u32, u32, u32)) -> Self {
        Version { major, minor, patch }
    }
}

impl fmt::Display for Version {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}.{}.{}", self.major, self.minor, self.patch)
    }
}

fn main() {
    let mut all = [Version::from((1, 10, 0)), (1, 9, 3).into(), Version::default()];
    all.sort();
    for v in all {
        println!("{v}");
    }
}
```
Because the numbers are compared as numbers, 1.10 comes after 1.9. As text it would come before.
:::

::: quiz You implemented `From<A> for B`. What else do you get?
- [x] `let b: B = a.into();`
- [ ] `From<B> for A`
- [ ] `Display`
---
The standard library has one `impl` that says: whoever has `From` also has `Into`. So always write `From`.
:::

::: quiz Which trait lets a struct be printed with `{}`?
- [ ] `Debug`
- [x] `Display`
- [ ] `ToString`
---
`Display` also gives you `.to_string()`.
:::

::: recap
- Operators, printing, comparing and converting are traits.
- Derive the mechanical ones, write `Display` and `From` by hand.
- `Copy` is only for types that own nothing outside themselves.
:::
