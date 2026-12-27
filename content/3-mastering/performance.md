---
title: Performance
lead: Measure first, then change one thing. Most speed comes from fewer allocations and better data layout, and not from clever tricks.
---
## The order of work

1. **Is it a release build?** `cargo build --release`. Everything else comes after that.
2. **Is it fast enough?** Then stop.
3. **Measure** where the time goes. Your guess is probably wrong. Everybody's is.
4. **Change one thing**, and measure again.

```sketch w=600 h=150 alt="A loop: measure, find the hot spot, change one thing, measure again."
flow(14,30,[['measure','ref'],['find the\nhot spot','own'],['change\none thing','mut'],['measure\nagain','ref']],{bh:70,size:19}); arrow([530,104],[70,104],{bend:-.09,c:'soft'})
```

## Measuring

For a quick look, `Instant` is enough. `black_box` stops the compiler from noticing that nobody needs the result and removing the work.

```rust run vary release
use std::hint::black_box;
use std::time::Instant;

fn time<T>(name: &str, work: impl Fn() -> T) {
    let start = Instant::now();
    for _ in 0..200 {
        black_box(work());
    }
    println!("{name:<16} {:>9.1?} each", start.elapsed() / 200);
}

fn main() {
    let words: Vec<String> = (0..10_000).map(|i| format!("word{i}")).collect();

    time("join by +", || {
        let mut s = String::new();
        for w in &words {
            s = s + w + " ";
        }
        s
    });
    time("new each time", || {
        let mut s = String::new();
        for w in &words[..1000] {
            s = format!("{s}{w} ");         // copies everything, every round
        }
        s
    });
    time("with capacity", || {
        let mut s = String::with_capacity(100_000);
        for w in &words {
            s.push_str(w);
            s.push(' ');
        }
        s
    });
}
```

These are times from the machine that built this page. Yours will differ. Look at the relation. The second one handles only a **tenth** of the words and still takes the longest, because `format!` copies all the text so far, every time.

For serious comparisons, use the crate **criterion** or **divan**. They repeat, calculate the spread, and tell you whether a difference is real.

To see where a program spends its time, use a **profiler**: `samply` or Instruments on a Mac, `perf` on Linux, and `cargo flamegraph` for a picture. Add this, so that the profiler can show names:

```toml
[profile.release]
debug = "line-tables-only"
```

## Fewer allocations

A trip to the allocator costs perhaps as much as dozens of simple calculations. Typical causes, and what to do:

| Instead of | Write |
|---|---|
| `fn f(s: String)`, only to read it | `fn f(s: &str)` |
| `.clone()` inside a loop | borrow, or clone once outside |
| `Vec::new()` in each round | one `Vec`, and `clear()` in each round |
| `collect()` between two steps | one longer iterator chain |
| `Vec::new()` with a known size | `Vec::with_capacity(n)` |

```rust run
fn main() {
    let lines = ["3 4 5", "10 20", "7"];
    let mut numbers: Vec<i32> = Vec::new();     // one buffer for all rounds
    for line in lines {
        numbers.clear();                        // keeps the memory
        numbers.extend(line.split(' ').filter_map(|t| t.parse::<i32>().ok()));
        println!("{}", numbers.iter().sum::<i32>());
    }
}
```

`clear` removes the items and keeps the room. After the first few rounds, nothing is allocated any more.

## Data that lies side by side

::: predict The same sum over 16 million numbers, by rows and by columns. How big is the difference?
```rust run vary release
use std::hint::black_box;
use std::time::Instant;

const N: usize = 4000;

fn main() {
    let grid = vec![1.0f32; N * N];

    let start = Instant::now();
    let mut sum = 0.0f32;
    for row in 0..N {
        for col in 0..N {
            sum += grid[row * N + col];
        }
    }
    black_box(sum);
    println!("row by row       {:?}", start.elapsed());

    let start = Instant::now();
    let mut sum = 0.0f32;
    for col in 0..N {
        for row in 0..N {
            sum += grid[row * N + col];
        }
    }
    black_box(sum);
    println!("column by column {:?}", start.elapsed());
}
```
---
The amount of calculating is the same. But the first loop walks through memory in order, and the processor loads ahead. The second jumps 16,000 bytes at each step, and nearly always needs a new piece of memory. Remember the [cache](@layout).

Here is why you should always measure. With `u32` and not `f32`, both loops took about the same time on our machine. The likely reason is that for whole numbers the optimiser may swap the two loops, because the order of adding does not change the result. For decimals it does change it slightly, so the optimiser must keep your order.
:::

## Help the optimiser

- **Iterators instead of `list[i]`.** They need no index check, and are easier to turn into vector instructions.
- **Slices of known size.** `chunks_exact(8)` tells the compiler more than `chunks(8)`.
- **Generics in hot loops** and not `dyn`, so that calls can be inlined.
- **Settings in `Cargo.toml`**, once the code itself is good:

```toml
[profile.release]
lto = "fat"          # optimise across crates, slower to build
codegen-units = 1    # the same, in one piece
panic = "abort"      # smaller, but catch_unwind no longer works
```

## Then use more cores

If one core is busy with good code and that is not enough, divide the work. The crate **rayon** often needs only one word: `.iter()` becomes `.par_iter()`. First improve the single thread, though. Eight cores with bad data layout are still slow, only louder.

::: trap Do not make everything unreadable
Fast code that nobody understands will be broken by the next person who touches it. Keep the simple version in a test, compare the results of both, and write down what the measurement was.
:::

::: exercise Find the waste
This function is called for every line of a large log. Name three wasted allocations and remove them.

```rust check
fn is_error(line: String) -> bool {
    let lower = line.to_lowercase();
    let words: Vec<String> = lower.split(' ').map(|w| w.to_string()).collect();
    words.contains(&"error".to_string())
}

fn main() {
    is_error("an Error".to_string());
}
```
---
```rust run
fn is_error(line: &str) -> bool {
    line.split(' ').any(|w| w.eq_ignore_ascii_case("error"))
}

fn main() {
    println!("{} {}", is_error("an Error here"), is_error("all fine"));
}
```
Gone are: the `String` as input, the lower-case copy of the line, one `String` for each word, the `Vec`, and the `String` for comparing. It also stops at the first hit. And it is shorter. Fast and simple are often the same thing.
:::

::: quiz Your program is slow. What comes first?
- [ ] Add `unsafe`
- [ ] Add threads
- [x] Measure a release build
---
Without a measurement you will improve something that does not matter.
:::

::: quiz Why does `clear()` inside a loop beat a new `Vec` each time?
- [x] It keeps the memory, so nothing has to be allocated again
- [ ] It overwrites with zeros
- [ ] It uses the stack
---
The capacity stays, only the length goes to zero.
:::

::: recap
- Release build, measure, change one thing, measure again.
- Avoid allocations, and keep data small and close together.
- First one good thread, then many.
:::
