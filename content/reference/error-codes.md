---
title: Error decoder
lead: The messages you will meet most, each with a small program that causes it, what it really means, and how to fix it.
---
## How to read any error

1. **The first line** names the rule that was broken.
2. **The arrow** `-->` gives the file, the line and the column.
3. **The marks** under your code tell the story. `^^^` is the place of the problem, and `---` shows what led to it.
4. **`help:`** often contains the finished fix.

Always start with the **first** error. The ones after it are often only a consequence. In a terminal, `rustc --explain E0382` gives the official explanation. All the output below comes from Rust {{rust}}.

| Code | In short |
|---|---|
| [E0382](!E0382) | used after it was moved |
| [E0499](!E0499) | two `&mut` at once |
| [E0502](!E0502) | reading and changing at once |
| [E0505](!E0505) | moved while borrowed |
| [E0506](!E0506) | assigned while borrowed |
| [E0507](!E0507) | cannot move out of a borrow |
| [E0515](!E0515) | returns a reference to a local |
| [E0596](!E0596) | changed without `mut` |
| [E0597](!E0597) | does not live long enough |
| [E0716](!E0716) | temporary value dropped too early |
| [E0106](!E0106) | missing lifetime |
| [E0373](!E0373) | closure may outlive its variables |
| [E0384](!E0384) | assigned twice without `mut` |
| [E0308](!E0308) | wrong type |
| [E0277](!E0277) | a trait is missing |
| [E0282](!E0282) | type cannot be worked out |
| [E0369](!E0369) | operator does not exist for this type |
| [E0599](!E0599) | no such method |
| [E0038](!E0038) | trait cannot be used with `dyn` |
| [E0072](!E0072) | type contains itself |
| [E0004](!E0004) | `match` forgets a case |
| [E0061](!E0061) | wrong number of inputs |
| [E0063](!E0063) | field missing |
| [E0425](!E0425) | unknown name |
| [E0432](!E0432) | import not found |
| [E0603](!E0603) | private item |
| [E0616](!E0616) | private field |

## Ownership and borrowing

### E0382: used after it was moved

```rust fail=E0382
fn main() {
    let a = vec![1, 2];
    let b = a;
    println!("{a:?} {b:?}");
}
```

The value has a new owner, so the old name is empty. **Fix:** lend it with `&a`, change the order of the lines, or `clone` if you need two. Lesson: [moves](@moves).

### E0499: two exclusive borrows

```rust fail=E0499
fn main() {
    let mut v = vec![1, 2];
    let a = &mut v;
    let b = &mut v;
    a.push(3);
    b.push(4);
}
```

Two writers at the same time. **Fix:** finish with the first before you make the second. For two parts of one list, use `split_at_mut`. Lesson: [mutable borrowing](@mutable-borrowing).

### E0502: reading and changing at once

```rust fail=E0502
fn main() {
    let mut v = vec![1, 2];
    let first = &v[0];
    v.push(3);
    println!("{first}");
}
```

Somebody is still reading while you want to change. **Fix:** move the last use of the reader up, or copy out the small value: `let first = v[0];`. Lesson: [how the borrow checker thinks](@borrow-checker).

### E0505: moved while borrowed

```rust fail=E0505
fn main() {
    let name = String::from("Asha");
    let look = &name;
    drop(name);
    println!("{look}");
}
```

You gave the value away while somebody still looks at it. **Fix:** use the borrow for the last time before the move.

### E0506: assigned while borrowed

```rust fail=E0506
fn main() {
    let mut x = 5;
    let r = &x;
    x = 6;
    println!("{r}");
}
```

An assignment is a change too, so the same rule holds as in E0502. **Fix:** finish reading first, or make a copy.

### E0507: cannot move out of a borrow

```rust fail=E0507
struct User {
    name: String,
}

fn take_name(user: &User) -> String {
    user.name
}

fn main() {
    println!("{}", take_name(&User { name: String::from("Asha") }));
}
```

You only borrowed the whole, so you may not take out a part and leave a hole. **Fix:** return `&str`, use `clone`, take `User` instead of `&User`, or use `std::mem::take` with a `&mut`.

### E0515: returns a reference to a local

```rust fail=E0515
fn make() -> &'static str {
    let s = String::from("hi");
    &s
}

fn main() {
    println!("{}", make());
}
```

`s` is freed when the function ends. **Fix:** return the value itself, here `String`. No lifetime can solve this. Lesson: [lifetimes](@lifetimes).

### E0596: changed without permission

```rust fail=E0596
fn add(list: &Vec<i32>) {
    list.push(1);
}

fn main() {
    add(&Vec::new());
}
```

A plain `&` is for reading. **Fix:** `&mut Vec<i32>` in the function, `&mut` where you call it, and `let mut` where the value is made.

### E0597: does not live long enough

```rust fail=E0597
fn main() {
    let r;
    {
        let x = 5;
        r = &x;
    }
    println!("{r}");
}
```

The owner is gone before the borrow is. **Fix:** move the owner to an outer block, or keep the value itself. Lesson: [borrowing](@borrowing).

### E0716: temporary value dropped too early

```rust fail=E0716
fn main() {
    let word = String::from(" hi ").trim();
    println!("{word}");
}
```

The `String` never got a name, so it is freed at the end of its line, and `trim` pointed into it. **Fix:** give it a name first: `let text = String::from(" hi "); let word = text.trim();`.

### E0106: missing lifetime

```rust fail=E0106
struct View {
    text: &str,
}

fn main() {}
```

A borrow in a struct or in an ambiguous result needs a name. **Fix:** `struct View<'a> { text: &'a str }`. Or let the struct own a `String`, which is often simpler. Lesson: [structs that borrow](@lifetimes-structs).

### E0373: closure may outlive its variables

```rust fail=E0373
fn adder(n: i32) -> impl Fn(i32) -> i32 {
    |x| x + n
}

fn main() {
    println!("{}", adder(2)(3));
}
```

The closure travels, but only borrows `n`. **Fix:** `move |x| x + n`. Lesson: [closures](@closures).

### E0384: assigned twice

```rust fail=E0384
fn main() {
    let x = 1;
    println!("{x}");
    x = 2;
    println!("{x}");
}
```

Names are locked by default. **Fix:** `let mut x`, or a new variable with a second `let`. Lesson: [variables](@variables).

## Types and traits

### E0308: wrong type

```rust fail=E0308
fn half(n: u32) -> u32 {
    if n > 1 {
        n / 2;
    }
    0
}

fn main() {
    let x: u64 = half(8);
    println!("{x}");
}
```

One type was expected and another was found. The message names both. **Common causes:** a `;` too many at the end of a function, `i32` where `usize` is wanted, `&str` where `String` is wanted, or a missing `Ok(...)`. Lesson: [functions](@functions).

### E0277: a trait is missing

```rust fail=E0277
fn main() {
    let v = vec![1, 2, 3];
    let i: i32 = 1;
    println!("{}", v[i]);
}
```

"This type cannot do that." Here, lists can only be indexed with `usize`. **Read which trait is missing**, and for which type. Is it `Display`? Derive `Debug` and use `{:?}`. Is it `Send`? Look for an `Rc`. With `?`, the conversion between two error types is missing. Lesson: [traits](@traits).

### E0282: type cannot be worked out

```rust fail=E0282
fn main() {
    let list = Vec::new();
    println!("{}", list.len());
}
```

A list of what? Nothing in the program says it. **Fix:** write the type: `let list: Vec<i32> = ...`. For `parse`, write `parse::<i32>()`, and for `collect`, `collect::<Vec<_>>()`. The close relative E0284 means the same thing.

### E0369: operator does not exist

```rust fail=E0369
struct Point {
    x: i32,
}

fn main() {
    let same = Point { x: 1 } == Point { x: 1 };
    println!("{same}");
}
```

**Fix:** for `==`, write `#[derive(PartialEq)]`. For `+`, implement `std::ops::Add`. In a generic function, add a bound such as `T: PartialOrd`. Lesson: [everyday traits](@std-traits).

### E0599: no such method

```rust fail=E0599
struct Robot;

fn main() {
    let r = Robot;
    let copy = r.clone();
    drop(copy);
}
```

Either the method does not exist, or a trait is missing. **Check:** is it a typing mistake? Is a `derive` missing? Do you need `use` for the trait, for example `use std::io::Read;`? Is the value still wrapped in an `Option` or `Result`?

### E0038: not usable with dyn

```rust fail=E0038
trait Shape {
    fn twice(&self) -> Self;
}

fn show(_s: &dyn Shape) {}

fn main() {}
```

With `dyn`, the real type is unknown, so `Self` has no known size. **Fix:** return `Box<dyn Shape>`, add `where Self: Sized` to that method, or use a generic. Lesson: [trait objects](@trait-objects).

### E0072: a type that contains itself

```rust fail=E0072
struct Node {
    value: i32,
    next: Option<Node>,
}

fn main() {}
```

Its size would be infinite. **Fix:** `Option<Box<Node>>`. Lesson: [Box](@box).

## Patterns, calls and structs

### E0004: a forgotten case

```rust fail=E0004
fn main() {
    let n: Option<i32> = Some(1);
    match n {
        Some(x) => println!("{x}"),
    }
}
```

`match` must cover everything. **Fix:** add the missing case, or use `if let` if only one matters. Lesson: [enums](@enums).

### E0061: wrong number of inputs

```rust fail=E0061
fn add(a: i32, b: i32) -> i32 {
    a + b
}

fn main() {
    println!("{}", add(1));
}
```

**Fix:** the message shows the function and what is missing.

### E0063: a field is missing

```rust fail=E0063
struct Point {
    x: i32,
    y: i32,
}

fn main() {
    let p = Point { x: 1 };
    println!("{} {}", p.x, p.y);
}
```

Rust has no half-finished values. **Fix:** fill in all fields, or derive `Default` and write `..Default::default()`.

## Names and modules

### E0425: unknown name

```rust fail=E0425
fn main() {
    {
        let total = 5;
        println!("{total}");
    }
    println!("{total}");
}
```

There is no such name here. **Check:** a typing mistake, a variable from an inner block, or a missing `use` or `self.`.

### E0432: import not found

```rust fail=E0432
use std::collections::HashMapp;

fn main() {
    let _m: HashMapp<i32, i32>;
}
```

**Check:** the spelling, `cargo add` for crates, `mod name;` for your own files, and whether a feature of the crate must be switched on. Lesson: [modules](@modules).

### E0603: a private item

```rust fail=E0603
mod engine {
    fn start() {}
}

fn main() {
    engine::start();
}
```

**Fix:** add `pub`, if it really is meant for the outside. If the code belongs to someone else, look for the public way in.

### E0616: a private field

```rust fail=E0616
mod bank {
    pub struct Account {
        balance: u32,
    }
    impl Account {
        pub fn new() -> Self {
            Account { balance: 0 }
        }
    }
}

fn main() {
    let a = bank::Account::new();
    println!("{}", a.balance);
}
```

**Fix:** use or add a method. A field is usually private for a reason. Lesson: [modules](@modules).
