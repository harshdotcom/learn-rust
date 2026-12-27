---
title: Option, a value that may be missing
lead: Many languages use null for "nothing", and forgetting to check for it crashes programs every day. Rust puts "maybe nothing" into the type.
---
## The problem: nothing that looks like something

What is the largest number in an empty list? Who is user number 900 when there are only 10? Some languages answer `null` or `-1`. The trouble is that `null` looks like a normal value until the moment you use it. Its inventor, Tony Hoare, later called it his "billion-dollar mistake".

Rust has no null. When a value may be missing, the type says so.

```rust plain
enum Option<T> {
    Some(T),
    None,
}
```

This is an ordinary enum from the standard library. `T` stands for "any type you like", so `Option<i32>` is "maybe an `i32`" and `Option<String>` is "maybe a `String`". You can write `Some` and `None` without the `Option::` in front.

```rust run type
fn largest(values: &[i32]) -> Option<i32> {
    if values.is_empty() {
        return None;
    }
    let mut best = values[0];
    for v in values {
        if *v > best {
            best = *v;
        }
    }
    Some(best)
}

fn main() {
    println!("{:?}", largest(&[3, 9, 2]));
    println!("{:?}", largest(&[]));
}
```

```sketch w=600 h=170 alt="An Option i32 is a closed box. Inside is either Some with the value 9, or None with nothing. You must open the box before you can use the value."
box(20,24,160,84,'Some(9)',{c:'ok',fill:'ok',mono:true,size:21,tc:'ink'}); text(204,72,'or',{size:22}); box(250,24,160,84,'None',{c:'dim',dash:true,mono:true,size:21,tc:'ink'}); text(430,58,'one type:',{size:19,c:'soft'}); text(430,86,'Option<i32>',{mono:true,size:17}); text(20,148,'you must open the box before you can use what is inside',{size:20,c:'soft'})
```

::: predict Can you add 1 to a maybe-number?
```rust fail=E0369
fn main() {
    let found: Option<i32> = Some(9);
    println!("{}", found + 1);
}
```
---
No. `Option<i32>` is not an `i32`. You have to deal with the `None` case first. In a language with null, this line runs fine in every test, and crashes on the day the value is missing.
:::

## Opening the box

Choose the way that says what you mean.

**Both cases matter: `match`.**

```rust run
fn main() {
    let names = vec!["Asha", "Ben"];
    match names.get(5) {
        Some(name) => println!("found {name}"),
        None => println!("no such person"),
    }
}
```

`names[5]` would panic. `names.get(5)` gives an `Option` instead.

**There is a sensible default: `unwrap_or`.**

```rust run
fn main() {
    let volume: Option<u32> = None;
    println!("{}", volume.unwrap_or(50));
}
```

**Leave early when it is missing: `let ... else`.** After it, the value is simply there.

```rust run type
fn greet(id: usize) {
    let users = ["Asha", "Ben"];
    let Some(name) = users.get(id) else {
        println!("user {id} does not exist");
        return;
    };
    println!("hello {name}");
}

fn main() {
    greet(1);
    greet(7);
}
```

**Change what is inside, if there is something: `map`.**

```rust run
fn main() {
    let word: Option<&str> = Some("rust");
    let length = word.map(|w| w.len());
    println!("{length:?}");
}
```

`|w| w.len()` is a tiny function without a name, called a **closure**. You will meet them properly in [Sprint 2](@closures).

**Pass the problem up: `?`.** In a function that returns an `Option` itself, `?` means "if this is `None`, return `None` now, otherwise open it".

```rust run
fn first_letter_of_second_word(text: &str) -> Option<char> {
    let second = text.split(' ').nth(1)?;
    second.chars().next()
}

fn main() {
    println!("{:?}", first_letter_of_second_word("hello world"));
    println!("{:?}", first_letter_of_second_word("hello"));
}
```

## unwrap: open it or crash

`.unwrap()` takes the value out, and panics if there is none.

```rust panic
fn main() {
    let empty: Vec<i32> = Vec::new();
    let first = empty.first().unwrap();
    println!("{first}");
}
```

It is fine in tests and small experiments. In real code, use it only when you can say why the value must be there. Then write that reason down with `.expect("the list was filled above")`, and the message appears if you were wrong.

::: exercise Average
Write `average(values: &[f64]) -> Option<f64>`. What should an empty list give? Use `values.len() as f64` for the division.
---
```rust run
fn average(values: &[f64]) -> Option<f64> {
    if values.is_empty() {
        return None;
    }
    let mut sum = 0.0;
    for v in values {
        sum += v;
    }
    Some(sum / values.len() as f64)
}

fn main() {
    println!("{:?}", average(&[2.0, 4.0, 9.0]));
    println!("{:?}", average(&[]));
}
```
Without the check you would divide 0.0 by 0.0 and get `NaN`, "not a number", which then spreads silently through every later calculation.
:::

::: quiz What is the main advantage of `Option` over null?
- [ ] It uses less memory
- [x] You cannot forget to check, because the types do not match until you do
- [ ] It never causes a panic
---
The check moves from your memory into the compiler. `unwrap` can still panic, but you had to write it.
:::

::: quiz Which one gives a default of 0 when the value is missing?
- [ ] `x.unwrap()`
- [x] `x.unwrap_or(0)`
- [ ] `x?`
---
`unwrap` panics, and `?` returns `None` from the whole function.
:::

::: recap
- `Option<T>` is `Some(value)` or `None`. There is no null.
- Open it with `match`, `unwrap_or`, `let else`, `map` or `?`.
- Keep `unwrap` for experiments, and `expect` for things you can justify.
:::
