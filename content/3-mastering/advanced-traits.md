---
title: Traits in depth
lead: Blanket implementations, associated types against generic parameters, traits with lifetimes, and how to read bounds that fill three lines.
---
## Implementing for everything at once

How can every type that has `Display` also have `to_string`? With one single `impl`, for all types that meet a bound. This is a **blanket implementation**.

```rust run type
use std::fmt::Display;

trait Boxed {
    fn boxed(&self) -> String;
}

impl<T: Display + ?Sized> Boxed for T {
    fn boxed(&self) -> String {
        let text = format!("| {self} |");
        let edge = "-".repeat(text.chars().count());
        format!("{edge}\n{text}\n{edge}")
    }
}

fn main() {
    println!("{}", "hello".boxed());
    println!("{}", 42.boxed());
}
```

The price: nobody can now write their own `impl Boxed for MyType` if `MyType` has `Display`. There must never be two answers to one question. This rule is called **coherence**.

```rust fail=E0119
use std::fmt::Display;

trait Boxed {
    fn boxed(&self) -> String;
}

impl<T: Display> Boxed for T {
    fn boxed(&self) -> String {
        format!("| {self} |")
    }
}

impl Boxed for i32 {
    fn boxed(&self) -> String {
        format!("number {self}")
    }
}

fn main() {}
```

## Associated type or generic parameter?

Both let a trait work with another type. The question is **who chooses it**.

- **Associated type**: the implementation chooses, once. A `Vec<i32>` iterator gives out `i32`, and nothing else.
- **Generic parameter**: the user chooses, and there can be many. A `String` can be built `From<&str>`, `From<char>` and `From<Box<str>>`.

```sketch w=600 h=190 alt="Iterator with associated type Item: one type has exactly one answer. From with a parameter T: one type can have many."
text(14,26,'associated type',{size:21,c:'own'}); box(14,42,120,50,'Counter',{c:'soft',size:18,tc:'ink'}); arrow([138,67],[184,67]); box(188,42,96,50,'u32',{c:'own',fill:'own',mono:true,size:18,tc:'ink'}); text(14,130,'one answer for each type',{size:18,c:'soft'});
text(330,26,'generic parameter',{size:21,c:'ref'}); box(330,66,110,50,'String',{c:'soft',mono:true,size:18,tc:'ink'}); ['&str','char','Box<str>'].forEach((t,i)=>{box(484,36+i*42,104,36,t,{c:'ref',fill:'ref',mono:true,size:15,tc:'ink'}); arrow([444,91],[480,54+i*42],{c:'ref'})}); text(330,184,'many answers',{size:18,c:'soft'})
```

```rust run
use std::ops::Mul;

#[derive(Debug, Clone, Copy)]
struct Meters(f64);
#[derive(Debug, Clone, Copy)]
struct SquareMeters(f64);

impl Mul<f64> for Meters {          // Meters x number
    type Output = Meters;
    fn mul(self, k: f64) -> Meters {
        Meters(self.0 * k)
    }
}

impl Mul<Meters> for Meters {       // Meters x Meters
    type Output = SquareMeters;
    fn mul(self, other: Meters) -> SquareMeters {
        SquareMeters(self.0 * other.0)
    }
}

fn main() {
    let side = Meters(3.0);
    println!("{:?} {:?}", side * 2.0, side * side);
}
```

`Mul` uses both. The parameter (what do I multiply by?) can vary. The output is then fixed for each pair. The compiler now checks your physics.

## Associated types with a lifetime

Suppose an iterator wants to lend out a piece of **itself**, such as a window into its own buffer. The normal `Iterator` cannot say this, because `Item` is fixed. A **generic associated type** (GAT) lets the item have a lifetime of its own.

```rust run type
trait LendingIterator {
    type Item<'a>
    where
        Self: 'a;
    fn next(&mut self) -> Option<Self::Item<'_>>;
}

struct Windows {
    data: Vec<i32>,
    start: usize,
}

impl LendingIterator for Windows {
    type Item<'a> = &'a mut [i32];

    fn next(&mut self) -> Option<&mut [i32]> {
        let window = self.data.get_mut(self.start..self.start + 2)?;
        self.start += 1;
        Some(window)
    }
}

fn main() {
    let mut w = Windows { data: vec![1, 2, 3, 4], start: 0 };
    while let Some(pair) = w.next() {
        pair[1] += pair[0];
    }
    println!("{:?}", w.data);
}
```

`where Self: 'a` reads "as long as the borrow lasts, the iterator itself must be valid". Each window overlaps the one before, so this could never be a normal iterator of `&mut` slices.

## Same method name, two traits

```rust run
trait Pilot {
    fn hello(&self) -> &'static str;
    fn title() -> &'static str;
}
trait Cook {
    fn hello(&self) -> &'static str;
}

struct Asha;

impl Pilot for Asha {
    fn hello(&self) -> &'static str {
        "cleared for take-off"
    }
    fn title() -> &'static str {
        "captain"
    }
}
impl Cook for Asha {
    fn hello(&self) -> &'static str {
        "soup is ready"
    }
}

fn main() {
    let a = Asha;
    println!("{}", Pilot::hello(&a));
    println!("{}", Cook::hello(&a));
    println!("{}", <Asha as Pilot>::title());
}
```

`<Asha as Pilot>::title()` is the complete form. When the compiler says that something is ambiguous, write it out like this.

## Sealed traits and extension traits

- An **extension trait** adds methods to a foreign type, like `Shout` for `str` in [traits](@traits).
- A **sealed trait** can be used by everybody and implemented only by you. Make it depend on a trait in a private module. Then you may add methods later without breaking anyone.

```rust run
mod shapes {
    mod private {
        pub trait Sealed {}
    }

    pub trait Shape: private::Sealed {
        fn corners(&self) -> u32;
    }

    pub struct Square;
    impl private::Sealed for Square {}
    impl Shape for Square {
        fn corners(&self) -> u32 {
            4
        }
    }
}

use shapes::Shape;

fn main() {
    println!("{}", shapes::Square.corners());
}
```

## How to read a long bound

```rust check kind=lib
use std::collections::HashMap;
use std::hash::Hash;

pub fn group_by<I, K, F>(items: I, key: F) -> HashMap<K, Vec<I::Item>>
where
    I: IntoIterator,
    K: Eq + Hash,
    F: Fn(&I::Item) -> K,
{
    let mut groups: HashMap<K, Vec<I::Item>> = HashMap::new();
    for item in items {
        groups.entry(key(&item)).or_default().push(item);
    }
    groups
}
```

Do it in this order. What goes in: something you can loop over, and a function. What comes out: a map from keys to lists of the items. Then the bounds explain what each letter must be able to do. Every bound is there because some line in the body needs it. `Eq + Hash`? Because `K` is a key in a `HashMap`.

::: exercise Give every iterator an average
Write an extension trait `Average` with a method `average(self) -> Option<f64>`, and implement it for every iterator whose items are `f64`.
---
```rust run
trait Average {
    fn average(self) -> Option<f64>;
}

impl<I: Iterator<Item = f64>> Average for I {
    fn average(self) -> Option<f64> {
        let (sum, n) = self.fold((0.0, 0u32), |(s, n), x| (s + x, n + 1));
        (n > 0).then(|| sum / f64::from(n))
    }
}

fn main() {
    println!("{:?}", [1.0, 2.0, 6.0].into_iter().average());
    println!("{:?}", (1..=4).map(f64::from).average());
    println!("{:?}", std::iter::empty().average());
}
```
`Iterator<Item = f64>` demands a certain associated type.
:::

::: quiz A type should be convertible from several others. Associated type or parameter?
- [ ] Associated type
- [x] Generic parameter
---
`From<T>` has a parameter, so one type can implement it many times.
:::

::: quiz What does a blanket implementation take away?
- [ ] Speed
- [x] The chance for a covered type to have its own version
- [ ] The use of `dyn`
---
Coherence allows only one implementation for each pair of trait and type.
:::

::: recap
- `impl<T: Bound> Trait for T` covers many types at once.
- Associated type: the implementer chooses. Parameter: the user chooses.
- GATs let an item borrow from the iterator itself.
- `<Type as Trait>::name` settles every ambiguity.
:::
