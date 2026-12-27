---
title: Values and variables
lead: A variable is a name for a value. In Rust the name is locked unless you say otherwise, and that small choice prevents many bugs.
---
## The problem: who changed this?

You read line 200 of a program and see `total`. It was 0 on line 10. Is it still 0? In many languages you must read all 190 lines between to be sure. Rust flips this around: a value stays the same unless its line says it may change.

## Naming a value

```rust run type
fn main() {
    let apples = 5;
    println!("I have {apples} apples");
}
```

`let` makes a new name. Inside the text, `{apples}` is replaced by the value.

```sketch w=560 h=110 alt="The name apples is a label tied to a box that contains 5."
text(60,20,'the name',{size:18,c:'soft'}); box(20,30,150,56,'apples',{c:'soft',mono:true,size:20,tc:'ink'}); arrow([174,58],[300,58]); box(306,24,90,68,'5',{c:'own',fill:'own',mono:true,size:26,tc:'ink'}); text(420,64,'the value',{size:19,c:'soft'})
```

::: predict Now eat one apple. Will this compile?
```rust fail=E0384
fn main() {
    let apples = 5;
    println!("I have {apples} apples");
    apples = 4;
    println!("I have {apples} apples");
}
```
---
No. The name `apples` was given a value once, and that is all it gets. The compiler even writes the fix for you: `let mut apples`.
:::

## Asking to change

`mut` is short for **mutable**, which means "can change".

```rust run
fn main() {
    let mut apples = 5;
    println!("Before: {apples}");
    apples = apples - 1;
    println!("After: {apples}");
}
```

Read `apples = apples - 1` from right to left: take the value, subtract one, put the result back. There is a short form, `apples -= 1`, and also `+=`, `*=` and `/=`.

::: idea The rule
Names are locked by default. `mut` is a promise to the reader: "watch this one, it will change".
:::

## Every value has a type

A **type** says what kind of thing a value is and what you can do with it. Here Rust worked out that `apples` is a whole number. You can also write the type yourself, after a colon.

```rust run
fn main() {
    let apples: i32 = 5;          // a whole number
    let price: f64 = 2.5;         // a number with a decimal point
    let ripe: bool = true;        // true or false
    let grade: char = 'A';        // one character, in single quotes
    let name: &str = "Gala";      // text, in double quotes
    println!("{name} {grade}: {apples} at {price}, ripe: {ripe}");
}
```

Working out the type for you is called **inference**. Rust does it nearly everywhere inside a function. The type is still fixed: once `apples` is a number it can never hold text.

```rust fail=E0308
fn main() {
    let mut apples = 5;
    println!("{apples}");
    apples = "five";
    println!("{apples}");
}
```

## Using a name again

You can use `let` twice with the same name. The second one is a **new** variable that covers the first. This is called **shadowing**.

```rust run
fn main() {
    let input = "42";                          // text
    let input: i32 = input.parse().unwrap();   // a number, from that text
    println!("{}", input + 1);
}
```

This is handy when a value goes through stages and you do not want `input_text`, `input_number` and so on. The old value is not changed. It is only hidden. (Do not worry about `.parse().unwrap()` yet. It turns text into a number, and stops the program if it cannot. You will do this properly in [errors](@result).)

`mut` and shadowing look alike, and are different:

| | `mut` | second `let` |
|---|---|---|
| Same box? | yes, new contents | no, a new box |
| Can the type change? | no | yes |

## Constants

A value that is fixed for the whole program and known in advance is a **constant**. Constants need a type, and are written in capitals.

```rust run
const DAYS_IN_WEEK: u32 = 7;

fn main() {
    let weeks = 3;
    println!("{} days", weeks * DAYS_IN_WEEK);
}
```

## Printing, properly

You will print a lot, so here are the forms you need.

```rust run
fn main() {
    let name = "Asha";
    let score = 7.0 / 3.0;
    println!("{name}");             // a name inside the braces
    println!("{}", 2 + 3);          // any expression goes after the comma
    println!("{score:.2}");         // two digits after the point
    println!("[{name:>8}]");        // pushed right, 8 wide
    println!("{{ and }}");          // real braces are doubled
}
```

::: exercise Fix the counter
This should print `3`. Change as little as you can.

```rust fail=E0384
fn main() {
    let count = 0;
    count += 1;
    count += 2;
    println!("{count}");
}
```
---
Only one word is missing.

```rust run
fn main() {
    let mut count = 0;
    count += 1;
    count += 2;
    println!("{count}");
}
```
:::

::: quiz What does `let mut x = 1;` tell someone reading your code?
- [ ] `x` can hold any type
- [x] `x` will be given a new value later
- [ ] `x` is visible everywhere
---
If you add `mut` and never change the value, Rust warns you, so the promise stays honest.
:::

::: quiz After `let n = "5"; let n = 5;`, how many boxes were made?
- [ ] One, and its contents changed
- [x] Two, and the second hides the first
---
A second `let` always makes a new variable. That is why it may have a different type.
:::

::: recap
- `let` names a value. The name is locked unless you write `mut`.
- Every value has one fixed type. Rust usually works it out.
- A second `let` with the same name makes a new variable.
:::
