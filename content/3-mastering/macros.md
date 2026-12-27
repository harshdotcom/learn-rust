---
title: Macros by example
lead: A function works on values. A macro works on code. It lets you write what the language alone cannot, and you should know when not to.
---
## What functions cannot do

A function has a fixed number of inputs with fixed types. But `vec![1, 2, 3]` takes any number, `println!` checks its text while compiling, and `assert_eq!` can print the code you wrote. For this you need something that runs **earlier** and writes code: a **macro**.

```rust run type
macro_rules! square {
    ($x:expr) => {
        $x * $x
    };
}

fn main() {
    println!("{}", square!(4));
    println!("{}", square!(2 + 1));
}
```

A `macro_rules!` macro is a list of rules: **pattern** `=>` **code to write**. `$x:expr` matches any expression and calls it `$x`.

```sketch w=600 h=190 alt="Source text is turned into a tree. Macros replace their calls with new code. Only after that does the compiler check types and borrows."
flow(10,30,[['your code','soft'],['macros\nexpanded','own'],['types and\nborrows','ref'],['machine\ncode','ok']],{bh:70,size:19,gap:36}); text(10,140,'macros see code, not values and not types',{size:20,c:'soft'}); text(10,170,'cargo expand shows you what they wrote',{size:18,c:'soft'})
```

::: predict 2 + 1 squared. Is it 9, or 2 + 1 * 2 + 1 = 5?
```rust run
macro_rules! square {
    ($x:expr) => {
        $x * $x
    };
}

fn main() {
    println!("{}", square!(2 + 1));
}
```
---
It is 9. In C, macros replace **text**, and you would get 5. In Rust, `$x` is a complete piece of the syntax tree, and it stays together.

There is a different trap, though. `square!(next())` would call `next()` **twice**, because the code appears twice. Put it in a variable first: `{ let x = $x; x * x }`.
:::

## Repeating

`$( ... ),*` means: "this, any number of times, with commas between". The same `$( ... )*` in the output repeats the code once for each match.

```rust run type
macro_rules! map {
    ($($key:expr => $value:expr),* $(,)?) => {{
        let mut m = std::collections::BTreeMap::new();
        $(m.insert($key, $value);)*
        m
    }};
}

fn main() {
    let ages = map! {
        "Asha" => 28,
        "Ben" => 31,
    };
    println!("{ages:?}");
}
```

- `$key:expr => $value:expr` is the shape of one entry. You have invented the `=>` yourself.
- `$(,)?` allows a comma at the end.
- The double braces `{{ }}` make the result a block, so that it can have a value.

## Kinds of fragments

| Written | Matches |
|---|---|
| `expr` | an expression, `1 + 2` |
| `ident` | a name, `speed` |
| `ty` | a type, `Vec<u8>` |
| `literal` | a fixed value, `"hi"` or `5` |
| `pat` | a pattern, `Some(x)` |
| `block` | `{ ... }` |
| `tt` | any single token or bracketed group |

With `ident` and `ty` you can write whole definitions:

```rust run type
macro_rules! units {
    ($($name:ident: $symbol:literal),* $(,)?) => {
        $(
            #[derive(Debug, Clone, Copy, PartialEq)]
            struct $name(f64);

            impl std::fmt::Display for $name {
                fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
                    write!(f, "{} {}", self.0, $symbol)
                }
            }
        )*
    };
}

units! {
    Meters: "m",
    Seconds: "s",
    Volts: "V",
}

fn main() {
    println!("{}, {}, {}", Meters(3.5), Seconds(2.0), Volts(12.0));
}
```

Three types with their `Display`, from three lines. This is where macros earn their place: repeated code that generics cannot remove.

## Names do not collide

```rust run
macro_rules! swap {
    ($a:ident, $b:ident) => {
        let temp = $a;
        $a = $b;
        $b = temp;
    };
}

fn main() {
    let temp = 1;
    let (mut x, mut y) = (10, 20);
    swap!(x, y);
    println!("{x} {y} {temp}");
}
```

The macro's `temp` and yours are different variables, although they have the same name. This is called **hygiene**. Only names that you pass in, such as `x`, are shared.

## Several rules, and rules that call themselves

```rust run
macro_rules! max {
    ($x:expr) => { $x };
    ($x:expr, $($rest:expr),+) => {{
        let a = $x;
        let b = max!($($rest),+);
        if a > b { a } else { b }
    }};
}

fn main() {
    println!("{}", max!(3, 9, 4));
}
```

The rules are tried from top to bottom, like the arms of a `match`.

To use a macro in other modules, define it before them or write `#[macro_export]` above it. Inside an exported macro, write `$crate::path` for things from your own crate, so that it works everywhere.

## Should this be a macro?

::: idea In this order
A function. If that does not work, a generic function. If that does not work, a trait. Only then, a macro.
:::

Macros are harder to read, their error messages are less clear, and editors help less. Good reasons are: a varying number of inputs, new definitions, or code that needs the text of an expression, with `stringify!($x)`.

::: exercise A small test tool
Write `check!(expr)` that prints `ok: 1 + 1 == 2` or `FAILED: ...`, with the code itself, and let it accept several expressions separated by commas.
---
```rust run
macro_rules! check {
    ($($test:expr),+ $(,)?) => {
        $(
            if $test {
                println!("ok: {}", stringify!($test));
            } else {
                println!("FAILED: {}", stringify!($test));
            }
        )+
    };
}

fn main() {
    let name = "Bolt";
    check!(1 + 1 == 2, name.len() == 4, name.starts_with('X'));
}
```
`stringify!` turns code into text without running it. No function could do that.
:::

::: quiz When do macros run?
- [x] While compiling, before types are checked
- [ ] When the program starts
- [ ] Each time they are called
---
So they know nothing about types. They only see the shape of the code.
:::

::: quiz What does `$( $x:expr ),*` match?
- [ ] Exactly one expression
- [x] Any number of expressions, separated by commas, or none
- [ ] At least one
---
`+` means at least one, and `?` at most one.
:::

::: recap
- `macro_rules!` matches a piece of code and writes other code.
- `$(...)*` repeats, on both sides.
- `$x` stays in one piece, but its code is copied each time you use it.
- Prefer functions, generics and traits.
:::
