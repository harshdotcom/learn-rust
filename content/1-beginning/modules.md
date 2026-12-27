---
title: Modules and files
lead: When a program grows, you divide it into rooms. Each room decides what people outside may touch.
---
## The problem: one long file

A 2,000-line file has two troubles. You cannot find anything, and everything can reach everything else, so any change may break any other part. A **module** solves both. It is a named group of code with a door.

```rust run type
mod engine {
    pub fn start() {
        check_fuel();
        println!("engine running");
    }

    fn check_fuel() {
        println!("fuel is fine");
    }
}

fn main() {
    engine::start();
}
```

`engine::start` is the **path** to the function: first the module, then the name. Everything in a module is **private** unless you write `pub`, short for public.

::: predict Call the private helper from outside.
```rust fail=E0603
mod engine {
    pub fn start() {
        check_fuel();
    }

    fn check_fuel() {
        println!("fuel is fine");
    }
}

fn main() {
    engine::start();
    engine::check_fuel();
}
```
---
Not allowed. This is good news for whoever writes `engine`. They can rename or remove `check_fuel` tomorrow, and nobody outside can have depended on it.
:::

## Private fields protect your rules

Struct fields are private to their module too, unless each is marked `pub`.

```rust run
mod bank {
    pub struct Account {
        balance: u64,
    }

    impl Account {
        pub fn new() -> Account {
            Account { balance: 0 }
        }

        pub fn deposit(&mut self, cents: u64) {
            self.balance += cents;
        }

        pub fn balance(&self) -> u64 {
            self.balance
        }
    }
}

fn main() {
    let mut a = bank::Account::new();
    a.deposit(250);
    println!("{}", a.balance());
}
```

Nobody outside `bank` can write `a.balance = 1_000_000`. The only ways to change it are the ones you offered. So if the balance is ever wrong, you know the mistake is inside this one module.

## Shorter names with use

```rust run
mod shapes {
    pub mod round {
        pub fn area(radius: f64) -> f64 {
            std::f64::consts::PI * radius * radius
        }
    }
}

use shapes::round;

fn main() {
    println!("{:.1}", round::area(2.0));
}
```

`use` brings a path into view, so you can leave out the beginning. You did this already with `use std::collections::HashMap;`. `std` is the standard library, which every program can use.

Inside a module, `super::` means the module around it, and `crate::` means the top of your own project.

## Modules in files

In a real project, each module gets its own file. Write `mod engine;` with a semicolon, and Rust looks for the code in `src/engine.rs`.

```sketch w=600 h=250 alt="main.rs contains mod engine and mod sensors. engine.rs and sensors.rs are files next to it. sensors.rs contains mod camera, whose file is sensors/camera.rs."
box(14,16,220,92,'',{c:'own',fill:'own'}); text(28,42,'src/main.rs',{size:18,c:'soft'}); text(28,70,'mod engine;',{mono:true,size:16}); text(28,94,'mod sensors;',{mono:true,size:16});
box(350,10,236,44,'src/engine.rs',{c:'ref',fill:'ref',mono:true,size:16,tc:'ink'}); box(350,92,236,70,'',{c:'ref',fill:'ref'}); text(364,118,'src/sensors.rs',{mono:true,size:16}); text(364,146,'mod camera;',{mono:true,size:16,c:'soft'});
box(304,194,284,44,'src/sensors/camera.rs',{c:'heap',fill:'heap',mono:true,size:16,tc:'ink'}); arrow([238,64],[346,34]); arrow([238,90],[346,122]); arrow([468,164],[456,190])
```

```rust plain file=src/main.rs
mod engine;

fn main() {
    engine::start();
}
```

```rust plain file=src/engine.rs
pub fn start() {
    println!("engine running");
}
```

The file `engine.rs` does not say `mod engine { }` around its code. The line in `main.rs` already did that.

::: trap A file is not part of the program until you say so
If you create `src/engine.rs` and forget `mod engine;`, Rust ignores the file completely, mistakes included. If your changes seem to have no effect, check this first.
:::

## Packages, crates and modules

Three words that sound alike:

- A **module** is a group of code inside a program.
- A **crate** is one thing that the compiler builds: a program, or a library.
- A **package** is a folder with a `Cargo.toml`. It holds one or more crates.

A package can have both `src/main.rs` (a program) and `src/lib.rs` (a library that others, and your own tests, can use). A good habit is to keep `main.rs` tiny and put the real work in `lib.rs`. You will do that in the [next lesson](@project-tasks).

::: exercise Hide the counter
Put a `Counter` in a module `counter`, with a private field, and the public functions `new`, `add_one` and `value`. Prove to yourself that `main` cannot set the number directly.
---
```rust run
mod counter {
    pub struct Counter {
        n: u32,
    }

    impl Counter {
        pub fn new() -> Counter {
            Counter { n: 0 }
        }

        pub fn add_one(&mut self) {
            self.n += 1;
        }

        pub fn value(&self) -> u32 {
            self.n
        }
    }
}

use counter::Counter;

fn main() {
    let mut c = Counter::new();
    c.add_one();
    c.add_one();
    println!("{}", c.value());
}
```
Adding `c.n = 9;` in `main` gives [E0616](!E0616): field `n` of struct `Counter` is private.
:::

::: quiz What can other modules see by default?
- [x] Nothing, unless it is marked `pub`
- [ ] Everything
- [ ] Only functions
---
Private by default means you choose what to promise.
:::

::: quiz You made `src/tools.rs`, but Rust says it cannot find `tools`. What is missing?
- [ ] `use tools;`
- [x] `mod tools;` in `main.rs` or `lib.rs`
- [ ] An entry in `Cargo.toml`
---
`mod` adds the file to the program. `use` only shortens names that already exist.
:::

::: recap
- Modules group code and hide details. `pub` opens a door.
- `mod name;` loads a file. `use` shortens a path.
- Private fields mean that a rule can only be broken in one place.
:::
