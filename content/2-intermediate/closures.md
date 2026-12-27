---
title: Closures
lead: A closure is a small function you write on the spot. Unlike a normal function, it can use the variables around it.
---
## The problem: behaviour as an input

You can pass numbers and text to a function. Sometimes you want to pass **what to do**. "Sort these, but by price." "Keep the ones that are over the limit." A closure is a function you can write in place.

```rust run type
fn main() {
    let limit = 50;
    let too_fast = |speed: i32| speed > limit;

    println!("{}", too_fast(30));
    println!("{}", too_fast(70));
}
```

The inputs go between `|` and `|`. The body follows, with braces if it is longer than one expression. Types are usually left out, because Rust works them out from the first use.

The important part is `limit`. It is not an input. The closure **captured** it from around it. A normal `fn` cannot do this.

## What a closure really is

There is no magic. The compiler makes a small struct that holds the captured values, and gives it a method.

```sketch w=600 h=200 alt="The closure |speed| speed > limit is turned into a struct with one field, limit, that points to the variable limit, plus a function body."
box(14,30,250,60,'|speed| speed > limit',{c:'own',fill:'own',mono:true,size:17,tc:'ink'}); text(14,118,'what you write',{size:18,c:'soft'}); arrow([268,60],[320,60]);
box(326,14,260,46,'field: &limit',{c:'ref',fill:'ref',mono:true,size:17,tc:'ink'}); box(326,60,260,46,'code: speed > *field',{c:'soft',mono:true,size:17,tc:'ink'}); text(326,134,'what the compiler makes',{size:18,c:'soft'}); text(14,184,'no heap, no hidden cost',{size:19,c:'soft'})
```

It follows that the normal borrowing rules hold for captured variables. The closure borrows `limit` as long as the closure itself is still needed.

## Three ways to capture

The compiler picks the gentlest one that works.

```rust run type
fn main() {
    let name = String::from("Bolt");
    let hello = || println!("hello {name}");     // only reads: borrows with &
    hello();
    hello();

    let mut count = 0;
    let mut tick = || count += 1;                // changes: borrows with &mut
    tick();
    tick();
    println!("{count}");

    let farewell = || drop(name);                // gives it away: takes ownership
    farewell();
}
```

These three ways have three traits:

| Trait | The closure | You can call it |
|---|---|---|
| `Fn` | only reads what it captured | any number of times |
| `FnMut` | changes what it captured | any number of times, one at a time |
| `FnOnce` | uses up what it captured | once |

Every `Fn` is also an `FnMut`, and every `FnMut` is also an `FnOnce`.

::: predict Call the last one twice.
```rust fail=E0382
fn main() {
    let name = String::from("Bolt");
    let farewell = || drop(name);
    farewell();
    farewell();
}
```
---
After the first call there is no name left to drop. The compiler even explains why the closure can only be called once.
:::

## Accepting a closure

Ask for the trait that demands the least. If you call it once, ask for `FnOnce`. If you call it many times, `FnMut`. Ask for `Fn` only when you call it from several places at the same time.

```rust run type
fn repeat(times: u32, mut action: impl FnMut(u32)) {
    for i in 0..times {
        action(i);
    }
}

fn main() {
    let mut sum = 0;
    repeat(5, |i| sum += i);
    println!("{sum}");
}
```

## move: take it with you

A closure that borrows cannot leave the place where the variables live. With `move`, it takes ownership of everything it captures.

```rust run type
fn make_counter(step: i32) -> impl FnMut() -> i32 {
    let mut n = 0;
    move || {
        n += step;
        n
    }
}

fn main() {
    let mut by_two = make_counter(2);
    let mut by_ten = make_counter(10);
    println!("{} {} {}", by_two(), by_two(), by_ten());
}
```

Each closure has its own `n` inside it. Without `move`, it would point at an `n` whose tray is already gone:

```rust fail=E0373
fn make_counter(step: i32) -> impl FnMut() -> i32 {
    let mut n = 0;
    || {
        n += step;
        n
    }
}

fn main() {
    let mut c = make_counter(2);
    println!("{}", c());
}
```

You will use `move` constantly with [threads](@threads), because a thread can outlive the function that started it.

::: exercise Remember the answers
Write a struct `Cache<F>` with a field `f: F` where `F: Fn(u64) -> u64`, and a `HashMap<u64, u64>`. Its method `get(&mut self, x: u64) -> u64` calls `f` only the first time it sees `x`.
---
```rust run
use std::collections::HashMap;

struct Cache<F: Fn(u64) -> u64> {
    f: F,
    known: HashMap<u64, u64>,
}

impl<F: Fn(u64) -> u64> Cache<F> {
    fn new(f: F) -> Self {
        Cache { f, known: HashMap::new() }
    }

    fn get(&mut self, x: u64) -> u64 {
        *self.known.entry(x).or_insert_with(|| (self.f)(x))
    }
}

fn main() {
    let mut squares = Cache::new(|x| {
        println!("working on {x}");
        x * x
    });
    println!("{}", squares.get(12));
    println!("{}", squares.get(12));
}
```
The brackets in `(self.f)(x)` tell Rust that `f` is a field to call, and not a method. The inner closure borrows only `self.f`, while `entry` borrows only `self.known`: a split borrow at work.
:::

::: quiz What makes a closure different from a `fn`?
- [ ] It is slower
- [x] It can use variables from the place where it was written
- [ ] It cannot return a value
---
Those captured variables are stored in the closure itself.
:::

::: quiz You will call a callback exactly once. Which bound accepts the most closures?
- [x] `FnOnce`
- [ ] `FnMut`
- [ ] `Fn`
---
Every closure can be called at least once, so `FnOnce` accepts them all.
:::

::: recap
- A closure is a function plus the variables it captured.
- It captures by `&`, `&mut` or by value, and that decides `Fn`, `FnMut` or `FnOnce`.
- `move` makes it own what it captured, so that it can travel.
:::
