---
title: Tuples and arrays
lead: Two simple ways to keep values together. One groups things of different kinds, the other lines up many things of one kind.
---
## Tuples: a few values travelling together

A function gives back one value. What if you have two? Put them in one **tuple**.

```rust run type
fn main() {
    let result = divide(17, 5);
    println!("{} rest {}", result.0, result.1);

    let (quotient, rest) = divide(20, 6);
    println!("{quotient} rest {rest}");
}

fn divide(a: i32, b: i32) -> (i32, i32) {
    (a / b, a % b)
}
```

Reach in with `.0`, `.1` and so on, counting from zero. Or take it apart with `let (a, b) = ...`, which is called **destructuring**. The values may have different types: `("Asha", 31, true)` is a fine tuple. The unit value `()` you met earlier is simply the empty tuple.

Tuples are good for two or three values that stay together briefly. When the parts deserve names, use a [struct](@structs).

## Arrays: many of one kind, side by side

An **array** holds a fixed number of values of the same type, one after another in memory.

```rust run type
fn main() {
    let temps = [21, 23, 19, 25];
    println!("first {}, last {}", temps[0], temps[3]);
    println!("{} readings", temps.len());

    for t in temps {
        print!("{t} ");
    }
    println!();
}
```

```sketch w=600 h=170 alt="Four boxes side by side holding 21, 23, 19 and 25, numbered 0 to 3. Each takes 4 bytes, so item 2 starts 8 bytes after the beginning."
cells(40,30,['21','23','19','25'],{cw:92,h:56,size:22,c:'heap',idx:true}); text(424,54,'each i32 is\n4 bytes wide',{size:18,c:'soft'});
arrow([40,140],[224,140],{both:true,c:'own'}); text(238,146,'item 2 starts 2 x 4 = 8 bytes in',{size:18,c:'own'})
```

This picture explains why arrays are fast and why counting starts at zero. The position says **how far to jump** from the start. The first item is 0 steps away. To find item 2, the computer calculates one small sum and goes straight there. It never has to search.

The type is written `[i32; 4]`: four values of type `i32`. The length is part of the type, so `[i32; 4]` and `[i32; 5]` are different types. To fill an array with one value, write `[0; 100]`, a hundred zeros.

## Past the end

::: predict There are 4 values. Ask for number 7.
```rust panic
fn main() {
    let temps = [21, 23, 19, 25];
    let i: usize = "7".parse().unwrap();
    println!("{}", temps[i]);
}
```
---
The program stops with a panic that names the position and the length. In C, the same mistake reads whatever happens to be there in memory: a wrong number, a crash, or part of a password. That one kind of bug has caused some of the best known security holes. Rust checks every index.
:::

If the compiler can already see that the index is wrong, it does not even let the program build. Here the position came from text, so it had to be checked while running.

## Changing and combining

```rust run
fn main() {
    let mut board = [['.'; 3]; 3];     // three rows of three
    board[1][1] = 'X';
    board[0][2] = 'O';
    for row in board {
        for square in row {
            print!("{square} ");
        }
        println!();
    }
}
```

To print a whole array at once, use `{:?}`. That is the form for programmers, and most types that hold other values have it.

```rust run
fn main() {
    let primes = [2, 3, 5, 7];
    println!("{primes:?}");
}
```

::: exercise Highest and lowest
Write `min_max(values: [i32; 5]) -> (i32, i32)`. Test it with `[3, 9, -2, 7, 0]`.
---
```rust run
fn main() {
    let (low, high) = min_max([3, 9, -2, 7, 0]);
    println!("{low} to {high}");
}

fn min_max(values: [i32; 5]) -> (i32, i32) {
    let mut low = values[0];
    let mut high = values[0];
    for v in values {
        if v < low {
            low = v;
        }
        if v > high {
            high = v;
        }
    }
    (low, high)
}
```
Starting from `values[0]` is safer than starting from 0. With 0, a list of only negative numbers would give the wrong highest value.

This function only accepts exactly five numbers. [Slices](@slices) will remove that limit.
:::

::: quiz Why does the first item have the number 0?
- [ ] An old habit with no reason
- [x] The number is how far to jump from the start
- [ ] Because zero is the smallest `usize`
---
The first item is right at the start, so the jump is zero.
:::

::: quiz What can you not do with an array?
- [ ] Change a value inside it
- [x] Make it longer
- [ ] Loop over it
---
The length is part of the type and is fixed before the program runs. For a list that grows you need the heap, and that is next.
:::

::: recap
- A tuple groups a few values of any types. An array lines up many of one type.
- Array items sit side by side, so any one can be reached at once.
- Going past the end stops the program instead of reading the wrong memory.
:::
