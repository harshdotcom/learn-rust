---
title: Enums and match
lead: A struct says "this and that". An enum says "this or that". With match, the compiler makes sure you have thought of every case.
---
## The problem: states that should not exist

A light is off, or on with some brightness. You could store `is_on: bool` and `brightness: u8`. But then a light can be off with a brightness of 80. What does that mean? Every part of your code has to decide, and two parts will decide differently.

An **enum** lists the possible cases, and each case carries only the data that makes sense for it.

```rust run type
enum Light {
    Off,
    On(u8),
}

fn describe(light: &Light) -> String {
    match light {
        Light::Off => String::from("dark"),
        Light::On(level) => format!("shining at {level}%"),
    }
}

fn main() {
    println!("{}", describe(&Light::Off));
    println!("{}", describe(&Light::On(80)));
}
```

Now "off with a brightness" cannot even be written down.

```sketch w=600 h=215 alt="A struct has all of its parts at once: is_on and brightness. An enum is exactly one of its cases: Off, or On with a number."
text(14,28,'struct: this AND that',{size:21}); box(14,44,124,54,'is_on',{c:'ref',fill:'ref',mono:true,size:17,tc:'ink'}); box(138,44,140,54,'brightness',{c:'ref',fill:'ref',mono:true,size:17,tc:'ink'}); text(14,128,'2 x 256 = 512 states,\nmost of them strange',{size:18,c:'soft'});
text(330,28,'enum: this OR that',{size:21}); box(330,44,110,54,'Off',{c:'own',fill:'own',mono:true,size:18,tc:'ink'}); text(452,78,'or',{size:20}); box(484,44,104,54,'On(80)',{c:'own',fill:'own',mono:true,size:18,tc:'ink'}); text(330,128,'1 + 256 = 257 states,\nall of them real',{size:18,c:'soft'}); text(14,196,'make wrong states impossible to write',{size:21,c:'own'})
```

::: idea A thought to carry with you
Design your types so that a wrong state cannot be written. Then you never need to test for it.
:::

## match: look at which one it is

`match` compares a value with **patterns**, from top to bottom, and runs the first one that fits. A pattern can also pull the data out. In `Light::On(level)`, the name `level` receives the number inside.

::: predict Someone adds a third case and forgets one place. What happens?
```rust fail=E0004
enum Light {
    Off,
    On(u8),
    Blinking,
}

fn describe(light: &Light) -> String {
    match light {
        Light::Off => String::from("dark"),
        Light::On(level) => format!("shining at {level}%"),
    }
}

fn main() {
    println!("{}", describe(&Light::Blinking));
}
```
---
The compiler names the case you forgot and the place. In a large program this is wonderful. Add a case to an enum, and the errors are your list of places to update.
:::

## Cases can hold anything

Each case can carry nothing, a few values, or named fields like a struct.

```rust run type
enum Command {
    Stop,
    Move { x: i32, y: i32 },
    Say(String),
    Color(u8, u8, u8),
}

fn run(cmd: Command) {
    match cmd {
        Command::Stop => println!("stopping"),
        Command::Move { x, y } => println!("moving to {x},{y}"),
        Command::Say(text) => println!("saying: {text}"),
        Command::Color(r, g, b) => println!("light: {r} {g} {b}"),
    }
}

fn main() {
    run(Command::Move { x: 3, y: -1 });
    run(Command::Say(String::from("hello")));
    run(Command::Color(255, 0, 0));
    run(Command::Stop);
}
```

All four are one type, `Command`, so you can put them in one list or send them through one function. This is how many robots, games and servers pass messages around.

## Patterns in more detail

`match` works on any value, and it is an expression, so it gives a result.

```rust run
fn main() {
    for n in [0, 3, 12, 25, 400] {
        let size = match n {
            0 => "nothing",
            1..=9 => "small",
            10 | 20 | 30 => "a round number",
            n if n % 2 == 1 => "big and odd",
            _ => "big",
        };
        println!("{n}: {size}");
    }
}
```

- `1..=9` matches a range.
- `10 | 20 | 30` means "any of these".
- `n if ...` adds a condition, called a **guard**.
- `_` matches everything else. For your own enums, avoid `_` when you can, because it hides the helpful "you forgot a case" error.

You can match two things at once with a tuple:

```rust run
fn main() {
    println!("{}", meet(true, false));
}

fn meet(ready: bool, late: bool) -> &'static str {
    match (ready, late) {
        (true, false) => "go now",
        (true, true) => "run",
        (false, _) => "get ready first",
    }
}
```

(`&'static str` is the full type of text in quotes: a string slice that is valid for the whole program.)

## When you care about one case only

`if let` is a short `match` for one pattern.

```rust run
enum Light {
    Off,
    On(u8),
}

fn main() {
    for light in [Light::On(30), Light::Off] {
        if let Light::On(level) = light {
            println!("level {level}");
        } else {
            println!("nothing to measure");
        }
    }
}
```

::: exercise Shapes
Make an enum `Shape` with `Circle { radius: f64 }`, `Square(f64)` and `Rectangle { w: f64, h: f64 }`. Write a method `area(&self) -> f64`. You can use `std::f64::consts::PI`.
---
```rust run
use std::f64::consts::PI;

enum Shape {
    Circle { radius: f64 },
    Square(f64),
    Rectangle { w: f64, h: f64 },
}

impl Shape {
    fn area(&self) -> f64 {
        match self {
            Shape::Circle { radius } => PI * radius * radius,
            Shape::Square(side) => side * side,
            Shape::Rectangle { w, h } => w * h,
        }
    }
}

fn main() {
    let shapes = [
        Shape::Circle { radius: 1.0 },
        Shape::Square(3.0),
        Shape::Rectangle { w: 2.0, h: 5.0 },
    ];
    for s in &shapes {
        println!("{:.2}", s.area());
    }
}
```
Enums can have methods too, in an `impl` block just like structs. `use` shortens a long name, and [modules](@modules) explains it.
:::

::: quiz When should you choose an enum over a struct?
- [ ] When there are more than three fields
- [x] When a value is exactly one of several kinds
- [ ] When the data is on the heap
---
Struct: all parts together. Enum: one of the cases.
:::

::: quiz Why avoid `_` when matching your own enum?
- [ ] It is slow
- [ ] It does not compile
- [x] When a case is added later, the compiler cannot tell you that you forgot it
---
`_` says "I do not care about the rest", and that includes cases that do not exist yet.
:::

::: recap
- An enum value is one of a fixed list of cases, and each case can carry its own data.
- `match` must cover every case.
- `if let` is for when only one case matters.
- Choose types that cannot hold a wrong state.
:::
