---
title: Decisions and loops
lead: Programs become useful when they can choose and repeat. Rust gives you one simple way to choose and three ways to repeat.
---
## Choosing with if

```rust run type
fn main() {
    let temperature = 31;

    if temperature > 35 {
        println!("Too hot");
    } else if temperature > 20 {
        println!("Pleasant");
    } else {
        println!("Bring a coat");
    }
}
```

The condition must be a `bool`: true or false. Some languages accept a number and treat 0 as false. Rust does not guess.

```rust fail=E0308
fn main() {
    let count = 3;
    if count {
        println!("There are some");
    }
}
```

Compare with `==`, `!=`, `<`, `>`, `<=`, `>=`. Combine with `&&` (and), `||` (or), `!` (not).

Because `if` is an expression, it can give you a value:

```rust run
fn main() {
    let age = 20;
    let ticket = if age < 12 { 50 } else { 100 };
    println!("{ticket}");
}
```

Both sides must give the same type. Otherwise, what type would `ticket` be?

## Three ways to repeat

```sketch w=600 h=210 alt="loop repeats until you say break. while repeats as long as a condition is true. for goes once through each item."
const d=[['loop','until you\nsay break','mut'],['while','as long as it\nstays true','ref'],['for','once for\neach item','own']];
d.forEach(([a,b,c],i)=>{const x=20+i*196; oval(x+10,46,146,74,a,{c,fill:c,mono:true,size:22,tc:'ink'}); arrow([x+118,42],[x+48,42],{bend:.4,c}); text(x+83,158,b,{size:19,anchor:'middle'})})
```

**`loop`** repeats forever, until `break`. It can also hand a value out.

```rust run
fn main() {
    let mut n = 1;
    let first = loop {
        if n * n > 50 {
            break n;        // leave the loop, with this value
        }
        n += 1;
    };
    println!("{first}");
}
```

**`while`** checks a condition before each round.

```rust run
fn main() {
    let mut fuel = 3;
    while fuel > 0 {
        println!("{fuel}...");
        fuel -= 1;
    }
    println!("Lift off");
}
```

**`for`** goes through a set of items, once each. A **range** such as `1..4` is the simplest set.

```rust run type
fn main() {
    for i in 1..4 {
        println!("round {i}");
    }
}
```

::: predict What does each loop print?
```rust run
fn main() {
    for i in 0..3 {
        print!("{i} ");
    }
    println!();
    for i in 0..=3 {
        print!("{i} ");
    }
    println!();
}
```
---
`0..3` stops **before** 3. `0..=3` includes it. Leaving the end out sounds odd, but it makes counting easy: `0..n` runs exactly `n` times.
:::

::: idea Which loop?
Use `for` when you know the set of items. Use `while` when you wait for something to change. Use `loop` when the exit is in the middle. When in doubt, use `for`: it cannot run too long or miss the end.
:::

## Skipping and leaving

`continue` jumps to the next round. `break` leaves the loop. When loops are nested, give the outer one a name, written with a `'` in front, to say which one you mean.

```rust run
fn main() {
    'rows: for row in 1..=3 {
        for seat in 1..=3 {
            if seat == 2 {
                continue;        // skip this seat
            }
            if row == 3 {
                break 'rows;     // leave both loops
            }
            println!("row {row} seat {seat}");
        }
    }
}
```

::: exercise Fizz buzz
Count from 1 to 15. Say "fizz" for multiples of 3, "buzz" for multiples of 5, and "fizzbuzz" for both. A number is a multiple of 3 when `n % 3 == 0`. Which case must you test first?
---
```rust run
fn main() {
    for n in 1..=15 {
        if n % 15 == 0 {
            println!("fizzbuzz");
        } else if n % 3 == 0 {
            println!("fizz");
        } else if n % 5 == 0 {
            println!("buzz");
        } else {
            println!("{n}");
        }
    }
}
```
Test for both first. If you test for 3 first, 15 stops there and never reaches the case for both.
:::

::: exercise Sum of the odd numbers
Add up the odd numbers from 1 to 99 with a `for` loop.
---
```rust run
fn main() {
    let mut sum = 0;
    for n in 1..=99 {
        if n % 2 == 1 {
            sum += n;
        }
    }
    println!("{sum}");
}
```
There are 50 odd numbers, and the answer is 50 x 50. That is not a coincidence, if you like puzzles.
:::

::: quiz What is wrong with `let x = if ok { 1 } else { "no" };`?
- [ ] `if` cannot give a value
- [x] The two sides have different types
- [ ] There is a `;` missing
---
`x` must have one type, and Rust must know it before the program runs.
:::

::: quiz How many times does `for i in 5..5 { }` run?
- [x] Zero
- [ ] One
- [ ] Forever
---
The range starts at 5 and stops before 5, so it is empty. No special case needed.
:::

::: recap
- `if` needs a real `bool`, and can give a value.
- `for` over a range is the everyday loop. `a..b` leaves out `b`.
- `break` leaves, `continue` skips, and labels choose which loop.
:::
