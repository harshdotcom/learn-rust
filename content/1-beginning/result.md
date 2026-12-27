---
title: When things go wrong
lead: Files are missing, networks fail, people type letters where numbers belong. Rust treats failure as an ordinary value, so you can see it in the code.
---
## Two kinds of trouble

**A bug.** Your own code broke its own rules: an index past the end, a case that "cannot happen". There is no sensible way to go on. Rust **panics**: it stops, prints where, and cleans up.

**An expected failure.** The file is not there. The text is not a number. Nothing is wrong with your code. The caller should find out and decide.

For the second kind there is `Result`.

```rust plain
enum Result<T, E> {
    Ok(T),
    Err(E),
}
```

`T` is the type of the good value, and `E` is the type of the error. It is `Option` with a reason attached.

```sketch w=600 h=200 alt="parse takes the text 42 and gives Ok 42. It takes the text abc and gives Err invalid digit. Both are ordinary values."
box(14,20,110,50,'"42"',{mono:true,size:19}); box(14,110,110,50,'"abc"',{mono:true,size:19}); box(196,56,130,66,'parse',{c:'soft',mono:true,size:20,tc:'ink'}); arrow([128,45],[192,76]); arrow([128,135],[192,104]);
box(400,20,186,50,'Ok(42)',{c:'ok',fill:'ok',mono:true,size:19,tc:'ink'}); box(400,110,186,50,'Err(why)',{c:'mut',fill:'mut',mono:true,size:19,tc:'ink'}); arrow([330,76],[396,45],{c:'ok'}); arrow([330,104],[396,135],{c:'mut'}); text(300,190,'both are ordinary values that you hold in your hand',{size:19,c:'soft',anchor:'middle'})
```

```rust run type
fn main() {
    for text in ["42", "abc"] {
        match text.parse::<i32>() {
            Ok(n) => println!("{text} is the number {n}"),
            Err(e) => println!("{text} is not a number: {e}"),
        }
    }
}
```

`parse::<i32>()` means "parse this into an `i32`". The `::<>` tells the function which type you want.

There are no hidden exceptions. If a function can fail, its output type says `Result`, and you can see it.

## Rust notices when you ignore a failure

::: predict What if you do not look at the result?
```rust warn
fn main() {
    std::fs::remove_file("old.txt");
    println!("deleted");
}
```
---
It compiles, but with a warning. The file may still be there, and the message "deleted" may be a lie. A `Result` that nobody looks at is almost always a mistake, so Rust tells you.
:::

## Passing errors up with ?

Often a function cannot fix a problem and should just report it. Doing that by hand is long:

```rust run
use std::num::ParseIntError;

fn add(a: &str, b: &str) -> Result<i32, ParseIntError> {
    let a = match a.parse::<i32>() {
        Ok(n) => n,
        Err(e) => return Err(e),
    };
    let b = match b.parse::<i32>() {
        Ok(n) => n,
        Err(e) => return Err(e),
    };
    Ok(a + b)
}

fn main() {
    println!("{:?}", add("2", "3"));
}
```

The `?` does exactly the same with one character: take the `Ok` value out, or return the `Err` from this function now.

```rust run type
use std::num::ParseIntError;

fn add(a: &str, b: &str) -> Result<i32, ParseIntError> {
    let a: i32 = a.parse()?;
    let b: i32 = b.parse()?;
    Ok(a + b)
}

fn main() {
    println!("{:?}", add("2", "3"));
    println!("{:?}", add("2", "three"));
}
```

```sketch w=600 h=180 alt="At the question mark the road splits. Ok: the value goes on to the next line. Err: leave the function at once with the error."
box(14,60,190,56,'a.parse()?',{c:'own',fill:'own',mono:true,size:19,tc:'ink'}); arrow([208,78],[330,44],{c:'ok'}); arrow([208,100],[330,136],{c:'mut'}); text(244,40,'Ok',{size:19,c:'ok'}); text(240,146,'Err',{size:19,c:'mut'});
box(336,18,250,50,'go on with the value',{c:'ok',fill:'ok',tc:'ink'}); box(336,110,250,50,'leave the function now',{c:'mut',fill:'mut',tc:'ink'})
```

::: trap Where ? is allowed
`?` returns from the function, so that function must return a `Result` (or an `Option`) too.

```rust fail=E0277
fn main() {
    let n: i32 = "5".parse()?;
    println!("{n}");
}
```
:::

`main` can return a `Result` as well. If it ends with an `Err`, the program prints the error and reports failure to the system.

```rust panic exit=1 noplay
use std::error::Error;
use std::fs;

fn main() -> Result<(), Box<dyn Error>> {
    let text = fs::read_to_string("missing.txt")?;
    println!("{} bytes", text.len());
    Ok(())
}
```

`Box<dyn Error>` means "any kind of error". You will understand every part of it after [trait objects](@trait-objects) and [Box](@box). Until then, use it in `main` when several kinds of error can come up.

## Your own errors

When a rule of your own is broken, make an `Err` yourself. A message is enough to begin with.

```rust run type
fn set_speed(percent: i32) -> Result<i32, String> {
    if percent < 0 || percent > 100 {
        return Err(format!("speed must be 0 to 100, not {percent}"));
    }
    Ok(percent)
}

fn main() {
    println!("{:?}", set_speed(40));
    println!("{:?}", set_speed(140));
}
```

Later you will want errors that a program can tell apart, and [error design](@error-design) shows how.

::: idea Panic or Result?
Ask who made the mistake. If the programmer did, panic. If the outside world did (a user, a file, a network), return a `Result`.
:::

::: exercise Read a setting
Write `read_age(text: &str) -> Result<u8, String>`. Trim spaces with `.trim()`, turn it into a `u8`, and refuse anything over 120. To change the error type of `parse`, use `.map_err(|e| e.to_string())?`.
---
```rust run
fn read_age(text: &str) -> Result<u8, String> {
    let age: u8 = text.trim().parse().map_err(|_| format!("{text:?} is not an age"))?;
    if age > 120 {
        return Err(format!("{age} is too old"));
    }
    Ok(age)
}

fn main() {
    println!("{:?}", read_age(" 31 "));
    println!("{:?}", read_age("old"));
    println!("{:?}", read_age("200"));
}
```
`map_err` changes the error and leaves a good value alone, just as `map` changes a good value and leaves the error alone.
:::

::: quiz A user types "abc" where a number belongs. What should your function do?
- [ ] Panic
- [x] Return an `Err`
- [ ] Return 0
---
It is an expected failure from outside. Returning 0 would hide it.
:::

::: quiz What does `?` do with an `Err`?
- [ ] Prints it and goes on
- [ ] Panics
- [x] Returns it from the current function
---
The caller then has the same choice: handle it, or pass it up again.
:::

::: recap
- Panic is for bugs. `Result` is for failures you can expect.
- `Result<T, E>` is `Ok(value)` or `Err(reason)`.
- `?` passes an error up and keeps the good path easy to read.
:::
