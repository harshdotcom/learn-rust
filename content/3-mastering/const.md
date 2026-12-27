---
title: Work done while compiling
lead: The fastest calculation is the one your program never has to do. const moves work and checks into the compiler.
---
## const and static

```rust run type
const SECONDS_PER_DAY: u32 = 24 * 60 * 60;
static GREETING: &str = "hello";

fn main() {
    println!("{SECONDS_PER_DAY} {GREETING}");
}
```

- A **`const`** is a value with a name. It is copied into each place that uses it, and has no address of its own.
- A **`static`** is one place in memory, there for the whole program. Everybody who uses it sees the same one.

Use `const` by default. Use `static` when there must be exactly one, such as a counter that all threads share:

```rust run
use std::sync::atomic::{AtomicU32, Ordering};

static VISITS: AtomicU32 = AtomicU32::new(0);

fn main() {
    for _ in 0..3 {
        VISITS.fetch_add(1, Ordering::Relaxed);
    }
    println!("{}", VISITS.load(Ordering::Relaxed));
}
```

## const fn: a function for both worlds

A `const fn` can run while compiling, if its result is needed there. It is also an ordinary function.

```rust run type
const fn build_squares() -> [u32; 16] {
    let mut table = [0; 16];
    let mut i = 0;
    while i < 16 {
        table[i] = (i * i) as u32;
        i += 1;
    }
    table
}

const SQUARES: [u32; 16] = build_squares();

fn main() {
    println!("{}", SQUARES[12]);
}
```

The finished table is in the program file. On a small chip this saves both time and memory at the start. Inside a `const fn` you cannot use everything. `for` loops and most trait methods are not available yet, so you often see `while`. The list of what is allowed grows with nearly every release.

## Checks that stop the build

A panic while compiling is a compile error. So you can check your assumptions at build time.

::: predict What if somebody changes the buffer to 100?
```rust fail=E0080
const BUFFER: usize = 100;
const _: () = assert!(BUFFER.is_power_of_two(), "BUFFER must be a power of two");

fn main() {
    println!("{BUFFER}");
}
```
---
The program does not build, and your message is the error. Such a check costs nothing at run time and cannot be forgotten.
:::

## Sizes in types

With const generics, numbers become part of a type. Then the compiler can check sizes, for example in matrix calculations.

```rust run type
#[derive(Debug, Clone, Copy, PartialEq)]
struct Matrix<const R: usize, const C: usize>([[f64; C]; R]);

impl<const R: usize, const C: usize> Matrix<R, C> {
    fn times<const K: usize>(&self, other: &Matrix<C, K>) -> Matrix<R, K> {
        let mut out = [[0.0; K]; R];
        for r in 0..R {
            for k in 0..K {
                for c in 0..C {
                    out[r][k] += self.0[r][c] * other.0[c][k];
                }
            }
        }
        Matrix(out)
    }
}

fn main() {
    let rotate = Matrix([[0.0, -1.0], [1.0, 0.0]]);     // a quarter turn
    let point = Matrix([[3.0], [1.0]]);
    println!("{:?}", rotate.times(&point));
}
```

A 2x2 matrix times a 3x1 matrix makes no sense in mathematics, and here it does not compile either:

```rust fail=E0308
struct Matrix<const R: usize, const C: usize>([[f64; C]; R]);

fn times<const R: usize, const C: usize, const K: usize>(
    _a: &Matrix<R, C>,
    _b: &Matrix<C, K>,
) -> Matrix<R, K> {
    Matrix([[0.0; K]; R])
}

fn main() {
    let a = Matrix([[1.0, 2.0], [3.0, 4.0]]);
    let b = Matrix([[1.0], [2.0], [3.0]]);
    times(&a, &b);
}
```

Libraries for robotics and graphics use this, so that a wrong matrix is found at your desk and not in the field. No heap is used, because all sizes are known.

## const blocks

`const { ... }` runs a small piece of code while compiling, in the middle of a function. It can use generic parameters.

```rust run
fn split_in_two<const N: usize>(items: [i32; N]) -> (Vec<i32>, Vec<i32>) {
    const { assert!(N % 2 == 0, "needs an even number of items") };
    let (a, b) = items.split_at(N / 2);
    (a.to_vec(), b.to_vec())
}

fn main() {
    println!("{:?}", split_in_two([1, 2, 3, 4]));
}
```

Calling it with three items does not compile.

::: exercise A lookup table for bits
Write `const fn count_bits(n: u8) -> u8` with a loop, and build a `const TABLE: [u8; 256]` from it. Check at build time that `TABLE[255]` is 8.
---
```rust run
const fn count_bits(mut n: u8) -> u8 {
    let mut count = 0;
    while n > 0 {
        count += n & 1;
        n >>= 1;
    }
    count
}

const TABLE: [u8; 256] = {
    let mut t = [0; 256];
    let mut i = 0;
    while i < 256 {
        t[i] = count_bits(i as u8);
        i += 1;
    }
    t
};

const _: () = assert!(TABLE[255] == 8 && TABLE[0] == 0);

fn main() {
    println!("{} {}", TABLE[42], 42u8.count_ones());
}
```
In real code, use `count_ones`, which is one instruction on most processors. The method of building tables like this one is still useful, for checksums and sensor curves.
:::

::: quiz What is the difference between `const` and `static`?
- [x] A `static` is one place in memory, a `const` is a value put in wherever it is used
- [ ] A `static` can be any type, a `const` only a number
- [ ] There is none
---
If its address or a shared change matters, you need `static`.
:::

::: quiz When does `const _: () = assert!(...)` run?
- [ ] When the program starts
- [x] While compiling
- [ ] Only in tests
---
If it fails, there is no program to start.
:::

::: recap
- `const fn` can run while compiling, and results can be stored in the program.
- `const _: () = assert!(...)` turns an assumption into a build check.
- Const generics put sizes into types, with no cost at run time.
:::
