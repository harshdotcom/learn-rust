---
title: Functions and expressions
lead: A function is a machine with an input side and an output side. In Rust, nearly everything has an output, even a block of code.
---
## The problem: the same steps again and again

When you write the same three lines in two places, a fix in one place is forgotten in the other. A **function** gives those lines one home and a name.

```rust run type
fn main() {
    let area = rectangle_area(4, 3);
    println!("{area}");
    println!("{}", rectangle_area(10, 10));
}

fn rectangle_area(width: u32, height: u32) -> u32 {
    width * height
}
```

```sketch w=600 h=150 alt="4 and 3 go into a machine named rectangle_area, whose rule is width times height, and 12 comes out."
text(196,16,'rectangle_area',{mono:true,size:15,c:'soft'}); box(196,24,210,90,'width * height',{c:'own',fill:'own',mono:true,size:18,tc:'ink'});
box(20,20,70,40,'4',{c:'ref',fill:'ref',mono:true,tc:'ink'}); box(20,76,70,40,'3',{c:'ref',fill:'ref',mono:true,tc:'ink'}); arrow([94,40],[190,56]); arrow([94,96],[190,82]);
arrow([410,69],[486,69]); box(492,46,80,46,'12',{c:'ok',fill:'ok',mono:true,tc:'ink'}); text(20,142,'inputs: u32, u32',{size:18,c:'soft'}); text(462,142,'output: u32',{size:18,c:'soft'})
```

- `width: u32` is a **parameter**, an input with a name and a type. Function inputs always need a type. That way, each function can be read and checked by itself.
- `-> u32` is the type of the output.
- You may write a function above or below the place that calls it.

## Where is the return?

There is no `return` in that function, and no `;` at the end of `width * height`. To see why, split code into two kinds.

- A **statement** does something and gives nothing back, like `let x = 5;`.
- An **expression** works out to a value, like `4 * 3`.

::: idea The rule
The last expression in a block, without a semicolon, is the value of the whole block.
:::

A function body is a block, so its last expression is the function's output. This works for any block:

```rust run
fn main() {
    let price = {
        let base = 100;
        let tax = base / 10;
        base + tax          // no semicolon: this is the value of the block
    };
    println!("{price}");
}
```

::: predict Add one semicolon after `width * height`. What happens?
```rust fail=E0308
fn main() {
    println!("{}", rectangle_area(4, 3));
}

fn rectangle_area(width: u32, height: u32) -> u32 {
    width * height;
}
```
---
The `;` turns the expression into a statement and throws its value away. The function promised a `u32` and gives back nothing. That nothing has a type of its own, written `()` and called **unit**. The message says exactly that, and tells you to remove the semicolon.
:::

So a missing or extra `;` at the end of a block changes its meaning. This is also why the last `println!` in `main` can go without one: it gives back `()`, which is just what `main` should give back.

## Leaving early

Use `return` when you want to leave before the end.

```rust run
fn main() {
    println!("{}", safe_divide(10, 2));
    println!("{}", safe_divide(10, 0));
}

fn safe_divide(a: i32, b: i32) -> i32 {
    if b == 0 {
        return 0;
    }
    a / b
}
```

`if b == 0` runs the inner block only when `b` is zero, and the [next lesson](@control-flow) covers it fully. Giving back 0 for "cannot divide" hides a problem, because 0 is also a real answer. Rust has a better way, and you will learn it in [Option](@option).

## Inputs are copies here

::: predict What does the last line print?
```rust run
fn main() {
    let score = 10;
    add_bonus(score);
    println!("{score}");
}

fn add_bonus(mut score: i32) {
    score += 5;
    println!("inside: {score}");
}
```
---
The function got its own copy of the number, and changed the copy. The original is untouched. Later you will learn how to lend a value to a function so that it can change it. That is called [borrowing](@borrowing).
:::

::: exercise Celsius to Fahrenheit
Write `to_fahrenheit(c: f64) -> f64`. The rule is: multiply by 9, divide by 5, add 32. Check that 100 gives 212 and -40 gives -40.
---
```rust run
fn main() {
    println!("{}", to_fahrenheit(100.0));
    println!("{}", to_fahrenheit(-40.0));
}

fn to_fahrenheit(c: f64) -> f64 {
    c * 9.0 / 5.0 + 32.0
}
```
If you wrote `c * 9 / 5`, Rust stopped you, because `9` is a whole number and `c` is not.
:::

::: quiz What is the value of the block `{ let a = 2; a * 3 }`?
- [ ] 2
- [x] 6
- [ ] Nothing, it has no `return`
---
The last expression has no semicolon, so it is the value of the block.
:::

::: quiz What does a function give back if it has no `->`?
- [ ] 0
- [ ] An error
- [x] `()`, called unit
---
Unit means "finished, nothing to report". It takes no memory at all.
:::

::: recap
- Function inputs and outputs have written types.
- The last expression without `;` is the value of a block.
- `()` is the type of "nothing useful".
:::
