---
title: Deref and Drop
lead: What makes a pointer smart? Two traits. One lets it stand in for its value, the other cleans up when it goes.
---
## Build your own Box

To understand a tool, build a small one. This `MyBox` keeps its value inside itself and not on the heap, but from the outside it can behave just like `Box`.

::: predict Follow it with a star.
```rust fail=E0614
struct MyBox<T>(T);

fn main() {
    let b = MyBox(5);
    println!("{}", *b + 1);
}
```
---
`*` works for references because it is built in. For your own type, you must explain what it means. That is the trait `Deref`.
:::

```rust run type
use std::ops::{Deref, DerefMut};

struct MyBox<T>(T);

impl<T> Deref for MyBox<T> {
    type Target = T;
    fn deref(&self) -> &T {
        &self.0
    }
}

impl<T> DerefMut for MyBox<T> {
    fn deref_mut(&mut self) -> &mut T {
        &mut self.0
    }
}

fn main() {
    let mut b = MyBox(String::from("hi"));
    b.push('!');                    // a String method, through DerefMut
    println!("{} {}", b.len(), *b); // a String method, through Deref
}
```

`*b` means `*b.deref()`. And the dot does it by itself: if `MyBox` has no method `len`, Rust follows `Deref` and looks at the `String`.

## The small miracle called deref coercion

This has worked since Sprint 1, without an explanation:

```rust run
fn greet(name: &str) {
    println!("hello {name}");
}

fn main() {
    let owned = String::from("Asha");
    let boxed = Box::new(String::from("Ben"));
    greet(&owned);
    greet(&boxed);
}
```

`greet` wants a `&str`, and gets a `&String` and a `&Box<String>`. Rust follows `Deref` as many times as needed:

```sketch w=600 h=130 alt="Reference to Box of String becomes reference to String, which becomes reference to str."
flow(14,30,[['&Box<String>','own'],['&String','ref'],['&str','ok']],{mono:true,size:17,gap:64}); text(196,24,'deref',{size:17,c:'soft',anchor:'middle'}); text(403,24,'deref',{size:17,c:'soft',anchor:'middle'}); text(14,120,'done while compiling, only behind a &',{size:18,c:'soft'})
```

It is called **deref coercion**. `String` implements `Deref` to `str`, and `Vec<T>` to `[T]`. That is why taking `&str` and `&[T]` as inputs works so well.

::: trap Do not use Deref for inheritance
You may be tempted to give `Robot` a `Deref` to its `Motor`, so that motor methods appear on the robot. Readers will not expect that. Keep `Deref` for types that are pointers. For the rest, write a short method.
:::

## Drop: the last thing a value does

You met `Drop` in the [ownership lesson](@ownership). Now you can read it.

```rust run type
use std::time::Instant;

struct Timer {
    name: &'static str,
    start: Instant,
}

impl Timer {
    fn new(name: &'static str) -> Self {
        println!("{name} begins");
        Timer { name, start: Instant::now() }
    }
}

impl Drop for Timer {
    fn drop(&mut self) {
        let quick = self.start.elapsed().as_secs() < 5;
        println!("{} ends, under five seconds: {quick}", self.name);
    }
}

fn main() {
    let _whole = Timer::new("whole program");
    {
        let _part = Timer::new("part");
    }
    println!("back in main");
}
```

The clean-up runs wherever the scope ends: at the brace, at an early `return`, at a `?`, and even during a panic. This makes it safe to use for locks, files, network connections and motors that must stop.

The order is: variables in the reverse of the order in which they were made, then the fields of each struct from top to bottom.

::: trap _ is not a variable
`let _guard = lock();` keeps the value until the end of the scope. `let _ = lock();` does not keep it at all. It is dropped at once. This has caused many real bugs.

```rust run
struct Guard(&'static str);

impl Drop for Guard {
    fn drop(&mut self) {
        println!("released {}", self.0);
    }
}

fn main() {
    let _kept = Guard("a");
    let _ = Guard("b");
    println!("working");
}
```
:::

## Dropping early

You cannot call `value.drop()` yourself. Then it would be dropped a second time at the end of the scope. Use the function `drop(value)`, which is almost funny in its simplicity: `fn drop<T>(_x: T) {}`. It takes ownership and does nothing. The scope ends, and so does the value.

```rust fail=E0040
struct Guard;

impl Drop for Guard {
    fn drop(&mut self) {
        println!("released");
    }
}

fn main() {
    let g = Guard;
    g.drop();
}
```

::: exercise Stop the motors
Write `struct Motor<'a> { speed: &'a mut i32 }` that sets the speed to 50 when it is created, and back to 0 when it is dropped, whatever happens. Show that it works with an early `return`.
---
```rust run
struct Motor<'a> {
    speed: &'a mut i32,
}

impl<'a> Motor<'a> {
    fn start(speed: &'a mut i32) -> Self {
        *speed = 50;
        Motor { speed }
    }
}

impl Drop for Motor<'_> {
    fn drop(&mut self) {
        *self.speed = 0;
    }
}

fn drive(speed: &mut i32, blocked: bool) {
    let motor = Motor::start(speed);
    println!("speed {}", motor.speed);
    if blocked {
        return;                 // the motor still stops
    }
    println!("driving");
}

fn main() {
    let mut speed = 0;
    drive(&mut speed, true);
    println!("speed {speed}");
}
```
This pattern is called a **guard**. The lock types in [shared state](@shared-state) work in the same way.
:::

::: quiz Why does `&String` work where `&str` is wanted?
- [ ] They are the same type
- [x] `String` implements `Deref` to `str`, and Rust follows it
- [ ] Rust copies the text
---
No text is copied. The compiler adds a call to `deref`.
:::

::: quiz When is the value in `let _ = open();` dropped?
- [x] Immediately, on that line
- [ ] At the end of the scope
- [ ] Never
---
`_` does not bind anything. Give it a name such as `_file` if it has to live.
:::

::: recap
- `Deref` lets a type stand in for the value inside it. The dot and `&` follow it for you.
- `Drop` runs once, wherever the scope ends.
- `drop(x)` ends a value early. `let _ =` drops at once.
:::
