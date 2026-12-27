---
title: Generics
lead: Write a function once and use it for many types, without giving up speed or safety.
---
## The problem: the same code, three times

You wrote `largest` for `i32`. Now you need it for `f64` and for `char`. The code would be the same, letter for letter. Only the type changes.

```rust run
fn first_i32(items: &[i32]) -> Option<&i32> {
    items.first()
}

fn first_text(items: &[String]) -> Option<&String> {
    items.first()
}

fn main() {
    println!("{:?}", first_i32(&[1, 2]));
    println!("{:?}", first_text(&["a".to_string()]));
}
```

When only the type differs, make the type an input too. It goes in angle brackets.

```rust run type
fn first<T>(items: &[T]) -> Option<&T> {
    if items.is_empty() { None } else { Some(&items[0]) }
}

fn main() {
    println!("{:?}", first(&[1, 2]));
    println!("{:?}", first(&["a", "b"]));
    println!("{:?}", first::<f64>(&[]));
}
```

Read `fn first<T>` as "for any type `T`". You already use generic types: `Vec<T>`, `Option<T>` and `Result<T, E>`.

## What the compiler does with it

When you call `first` with `i32` and with `&str`, the compiler writes two separate functions, one for each. This is called **monomorphization**, which means "making it have one shape".

```sketch w=600 h=230 alt="One generic function first of T becomes three machine code functions: one for i32, one for str, one for f64."
box(14,78,210,60,'first<T>',{c:'own',fill:'own',mono:true,size:20,tc:'ink'}); text(14,168,'you write one',{size:19,c:'soft'});
[['first_i32',20],['first_str',86],['first_f64',152]].forEach(([n,y])=>{box(370,y,216,46,n,{c:'ref',fill:'ref',mono:true,size:18,tc:'ink'}); arrow([228,108],[364,y+23])}); text(370,222,'the machine runs three',{size:19,c:'soft'})
```

So generic code runs as fast as code written by hand for that type. Nothing is looked up while the program runs. The price is more work for the compiler, and a larger program if you use many types.

## A bare T can do almost nothing

::: predict largest for any type. What does Rust need to know?
```rust fail=E0369
fn largest<T>(items: &[T]) -> &T {
    let mut best = &items[0];
    for item in items {
        if item > best {
            best = item;
        }
    }
    best
}

fn main() {
    println!("{}", largest(&[3, 9, 2]));
}
```
---
What does `>` mean for two robots, or two open files? `T` could be anything, so only things that work for **every** type are allowed: moving it, lending it, dropping it. If you need more, you must ask for it.
:::

Ask with a **bound**. `T: PartialOrd` means "any type `T` whose values can be compared with `<` and `>`".

```rust run type
fn largest<T: PartialOrd>(items: &[T]) -> &T {
    let mut best = &items[0];
    for item in items {
        if item > best {
            best = item;
        }
    }
    best
}

fn main() {
    println!("{}", largest(&[3, 9, 2]));
    println!("{}", largest(&[1.5, 0.2]));
    println!("{}", largest(&["pear", "apple"]));
}
```

`PartialOrd` is a **trait**, a named ability. The next lesson is all about them.

::: idea Checked where you write it
In C++ a template is only checked fully when somebody uses it, and errors appear deep inside code you did not write. In Rust the bounds are a contract. The body is checked once, against the bounds, and each call is checked against the same bounds.
:::

## Generic structs

```rust run type
#[derive(Debug)]
struct Pair<T> {
    left: T,
    right: T,
}

impl<T> Pair<T> {
    fn swap(self) -> Pair<T> {
        Pair { left: self.right, right: self.left }
    }
}

impl Pair<f64> {
    fn average(&self) -> f64 {
        (self.left + self.right) / 2.0
    }
}

fn main() {
    let p = Pair { left: "a", right: "b" };
    println!("{:?}", p.swap());
    println!("{}", Pair { left: 1.0, right: 4.0 }.average());
}
```

`impl<T> Pair<T>` adds methods for every `T`. `impl Pair<f64>` adds a method only for pairs of `f64`. Both sides of a `Pair<T>` have the same type. For two different types, write `struct Pair<A, B>`.

## Sizes as inputs

An array's length is part of its type, so you can make the length generic as well. This is a **const generic**.

```rust run
fn sum<const N: usize>(values: [i32; N]) -> i32 {
    let mut total = 0;
    for v in values {
        total += v;
    }
    println!("adding {N} numbers");
    total
}

fn main() {
    println!("{}", sum([1, 2, 3]));
    println!("{}", sum([10; 5]));
}
```

::: exercise A generic stack
Build `Stack<T>` around a `Vec<T>`, with `new`, `push`, `pop -> Option<T>`, `peek -> Option<&T>` and `len`. Test it with numbers and with `String`s.
---
```rust run
struct Stack<T> {
    items: Vec<T>,
}

impl<T> Stack<T> {
    fn new() -> Self {
        Stack { items: Vec::new() }
    }

    fn push(&mut self, item: T) {
        self.items.push(item);
    }

    fn pop(&mut self) -> Option<T> {
        self.items.pop()
    }

    fn peek(&self) -> Option<&T> {
        self.items.last()
    }

    fn len(&self) -> usize {
        self.items.len()
    }
}

fn main() {
    let mut s = Stack::new();
    s.push(1);
    s.push(2);
    println!("{:?}", s.peek());
    println!("{:?}, {} left", s.pop(), s.len());

    let mut words = Stack::new();
    words.push(String::from("hi"));
    println!("{:?}", words.pop());
}
```
If you wrote `peek` and `pop` in one `println!`, you met E0502: the result of `peek` was still lent out while `pop` wanted to change the stack. Two lines solve it. `Self` is a short name for the type of the `impl` block.
:::

::: quiz What does generic code cost while the program runs?
- [x] Nothing, each type gets its own compiled version
- [ ] A look-up on every call
- [ ] A garbage collector
---
The cost is paid while compiling, and in the size of the program.
:::

::: quiz In `fn show<T>(x: T)`, what may the body do with `x`?
- [ ] Print it
- [ ] Compare it
- [x] Only things that work for every type, such as move or drop it
---
Everything else needs a bound, like `T: Display`.
:::

::: recap
- `<T>` makes a type into an input.
- The compiler writes one version for each type you use, so there is no cost at run time.
- Bounds such as `T: PartialOrd` say what a type must be able to do.
:::
