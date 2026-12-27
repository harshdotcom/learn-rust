---
title: Traits
lead: A trait is a promise about what a type can do. It lets very different types be used in the same way.
---
## The problem: different things, same question

A robot has a circle to drive around, a rectangle to clean and a triangle to avoid. All of them have an area. You want one function that works with anything that has an area, including shapes that somebody else invents next year.

A **trait** names an ability and lists the methods that belong to it.

```rust run type
trait Area {
    fn area(&self) -> f64;

    fn describe(&self) -> String {
        format!("covers {:.1} square metres", self.area())
    }
}

struct Room {
    w: f64,
    h: f64,
}

struct Pond {
    radius: f64,
}

impl Area for Room {
    fn area(&self) -> f64 {
        self.w * self.h
    }
}

impl Area for Pond {
    fn area(&self) -> f64 {
        3.14159 * self.radius * self.radius
    }

    fn describe(&self) -> String {
        String::from("do not drive in here")
    }
}

fn main() {
    println!("{}", Room { w: 4.0, h: 3.0 }.describe());
    println!("{}", Pond { radius: 1.0 }.describe());
}
```

- `trait Area { ... }` is the promise.
- `impl Area for Room` keeps the promise for one type.
- `describe` has a body in the trait, so it is a **default**. A type gets it for free and may replace it, as `Pond` does.

```sketch w=600 h=200 alt="Room, Pond and a type not yet invented all plug into the trait Area. The function total_area only sees the trait."
[['Room',14],['Pond',74],['yours, next year',134]].forEach(([n,y],i)=>{box(14,y,176,46,n,{c:i==2?'dim':'ref',fill:i==2?undefined:'ref',dash:i==2,tc:i==2?'dim':'ink',size:19}); arrow([194,y+23],[246,97])}); oval(252,58,130,78,'Area',{c:'own',fill:'own',size:22,tc:'ink'}); arrow([386,97],[426,97]); box(430,68,158,58,'total_area',{c:'soft',mono:true,size:18,tc:'ink'}); text(430,154,'knows only\nthe promise',{size:18,c:'soft'})
```

## Asking for an ability

Use the trait as a bound. All three forms below ask for the same thing.

```rust run type
trait Area {
    fn area(&self) -> f64;
}

impl Area for f64 {
    fn area(&self) -> f64 {
        self * self
    }
}

fn larger<T: Area>(a: &T, b: &T) -> f64 {
    a.area().max(b.area())
}

fn double(shape: &impl Area) -> f64 {
    shape.area() * 2.0
}

fn total<T>(shapes: &[T]) -> f64
where
    T: Area,
{
    let mut sum = 0.0;
    for s in shapes {
        sum += s.area();
    }
    sum
}

fn main() {
    println!("{} {} {}", larger(&2.0, &3.0), double(&4.0), total(&[1.0, 2.0]));
}
```

- `T: Area` is the plain form, and you can use `T` more than once. In `larger`, `a` and `b` must be the **same** type.
- `impl Area` is shorter, for a single input.
- `where` is easier to read when there are many bounds. Combine them with `+`, as in `T: Area + Clone`.

You can also promise an ability in the output: `fn make() -> impl Area` means "I return some type that has an area, and its name is my business".

::: predict Use a type that has not made the promise.
```rust fail=E0277
trait Area {
    fn area(&self) -> f64;
}

fn double(shape: &impl Area) -> f64 {
    shape.area() * 2.0
}

fn main() {
    println!("{}", double(&"a word"));
}
```
---
The message says which promise is missing, and for which type. E0277 is the most common error once you use traits. Read it as "this type cannot do that".
:::

## Adding abilities to types you did not write

You saw `impl Area for f64` above. You can give your own trait to types from anywhere, even built-in ones. So you can add a method to every `&str`:

```rust run
trait Shout {
    fn shout(&self) -> String;
}

impl Shout for str {
    fn shout(&self) -> String {
        self.to_uppercase() + "!"
    }
}

fn main() {
    println!("{}", "rust".shout());
}
```

There is one limit, the **orphan rule**: either the trait or the type must be yours. Without it, two libraries could both explain how to print a `Vec`, in different ways, and Rust could not choose.

```rust fail=E0117
use std::fmt::Display;
use std::fmt::Formatter;
use std::fmt::Result;

impl Display for Vec<i32> {
    fn fmt(&self, f: &mut Formatter) -> Result {
        write!(f, "a list")
    }
}

fn main() {}
```

If you need this, wrap the type in a struct of your own. That is the **newtype** pattern, and you will see it in [design patterns](@patterns).

## Associated types

Sometimes a trait needs a type that each implementation chooses. The best known example is the trait behind `for` loops:

```rust plain
trait Iterator {
    type Item;                              // each implementation says what it gives out
    fn next(&mut self) -> Option<Self::Item>;
}
```

`Item` is an **associated type**. Here is one that counts down:

```rust run type
struct Countdown(u32);

impl Iterator for Countdown {
    type Item = u32;

    fn next(&mut self) -> Option<u32> {
        if self.0 == 0 {
            return None;
        }
        self.0 -= 1;
        Some(self.0 + 1)
    }
}

fn main() {
    for n in Countdown(3) {
        println!("{n}");
    }
}
```

By keeping one promise with one method, your type now works in a `for` loop, and has dozens of other methods for free. That is the power of traits with defaults.

::: exercise Something that makes noise
Write a trait `Sound` with `fn name(&self) -> String` and a default method `fn speak(&self) -> String` that returns `"<name> says hello"`. Implement it for `Dog` and `Robot`, and let `Robot` replace `speak`. Then write `fn introduce(x: &impl Sound)`.
---
```rust run
trait Sound {
    fn name(&self) -> String;

    fn speak(&self) -> String {
        format!("{} says hello", self.name())
    }
}

struct Dog;
struct Robot {
    id: u32,
}

impl Sound for Dog {
    fn name(&self) -> String {
        String::from("Rex")
    }
}

impl Sound for Robot {
    fn name(&self) -> String {
        format!("unit {}", self.id)
    }

    fn speak(&self) -> String {
        format!("{} beeps", self.name())
    }
}

fn introduce(x: &impl Sound) {
    println!("{}", x.speak());
}

fn main() {
    introduce(&Dog);
    introduce(&Robot { id: 7 });
}
```
`struct Dog;` has no fields at all, and takes no memory.
:::

::: quiz What does a default method in a trait give you?
- [ ] A faster call
- [x] A ready-made body that each type may keep or replace
- [ ] A private function
---
Only the methods without a body must be written for each type.
:::

::: quiz Why can you not write `impl Display for Vec<i32>` in your program?
- [ ] `Vec` cannot be printed
- [x] Neither `Display` nor `Vec` is yours
- [ ] `Display` has too many methods
---
The orphan rule keeps two libraries from giving different answers to the same question.
:::

::: recap
- A trait is a set of methods that a type promises to have.
- Bounds ask for the promise: `T: Area`, `impl Area`, or `where`.
- Keep one small promise, such as `Iterator`, and get many methods for free.
- Either the trait or the type must be your own.
:::
