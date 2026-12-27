---
title: Lifetimes
lead: Lifetimes do not make anything live longer. They are names that let you say which borrow a result came from.
---
## The problem: which one did it come from?

::: predict The longer of two texts. Looks harmless. Does it compile?
```rust fail=E0106
fn longer(a: &str, b: &str) -> &str {
    if a.len() >= b.len() { a } else { b }
}

fn main() {
    println!("{}", longer("tea", "coffee"));
}
```
---
No. The function returns a borrow, but from whom, `a` or `b`? The caller has to know, because the result is only valid as long as the text it points into. The compiler does not read the body to find out. The signature has to say it.
:::

A **lifetime** is a name for "how long a borrow is valid". It starts with a `'` and is usually one letter.

```rust run type
fn longer<'a>(a: &'a str, b: &'a str) -> &'a str {
    if a.len() >= b.len() { a } else { b }
}

fn main() {
    println!("{}", longer("tea", "coffee"));
}
```

Read it aloud: "For some stretch of time `'a`, both inputs are valid during `'a`, and then the result is valid during `'a` too." In practice, `'a` is the part where **both** inputs are alive.

```sketch w=600 h=230 alt="Two bars on a time line: a is alive for long, b for a short time. The result is valid only where both overlap."
arrow([14,206],[586,206],{c:'soft'}); text(536,196,'time',{size:17,c:'soft'});
box(30,14,500,40,"a: alive",{c:'own',fill:'own',tc:'ink',size:18}); box(130,70,230,40,"b: alive",{c:'own',fill:'own',tc:'ink',size:18}); box(130,130,230,40,"result: 'a",{c:'ref',fill:'ref',tc:'ink',size:18}); line(130,60,130,186,{c:'dim',dash:true}); line(360,60,360,186,{c:'dim',dash:true}); text(376,156,'valid only here,\nwhere both are',{size:18,c:'soft'})
```

## The names change nothing at run time

Lifetimes are only for checking. They do not keep a value alive, and they vanish before the program is built. They are like a label on a box that says "return to Asha". The label does not move the box.

See the label at work:

::: predict The result is used after one of the inputs is gone.
```rust fail=E0597
fn longer<'a>(a: &'a str, b: &'a str) -> &'a str {
    if a.len() >= b.len() { a } else { b }
}

fn main() {
    let tea = String::from("tea");
    let result;
    {
        let coffee = String::from("coffee");
        result = longer(&tea, &coffee);
    }
    println!("{result}");
}
```
---
The signature says that the result may come from either input. So the checker must assume the worst: it may point into `coffee`, and `coffee` is gone.

Would it be fine if the result happened to be `tea`? Perhaps, but the checker goes by the signature and not by luck.
:::

## Say exactly what is true

If the result can only come from one input, say so, and callers get more freedom.

```rust run
fn first_word<'a>(text: &'a str, _separator: &str) -> &'a str {
    text.split(' ').next().unwrap_or("")
}

fn main() {
    let line = String::from("hello world");
    let word;
    {
        let sep = String::from(" ");
        word = first_word(&line, &sep);
    }                                   // `sep` is gone, and that is fine
    println!("{word}");
}
```

## Why you rarely write them

You have written functions such as `fn first_word(text: &str) -> &str` without any lifetime. For the common cases Rust fills them in. This is called **elision**, and it has three simple rules:

1. Each borrowed input gets its own lifetime.
2. If there is exactly one, the result gets the same one.
3. If one of the inputs is `&self` or `&mut self`, the result gets the lifetime of `self`.

`longer` has two borrowed inputs and no `self`, so no rule fits, and you must decide.

| You write | Rust reads |
|---|---|
| `fn f(x: &str) -> &str` | `fn f<'a>(x: &'a str) -> &'a str` |
| `fn name(&self) -> &str` | `fn name<'a>(&'a self) -> &'a str` |
| `fn find(&self, key: &str) -> &str` | the result borrows from `self`, not from `key` |

::: trap Lifetimes cannot fix a dangling reference
```rust fail=E0515
fn make<'a>() -> &'a String {
    let s = String::from("hi");
    &s
}

fn main() {
    println!("{}", make());
}
```
`s` dies at the end of `make`, whatever label you put on it. When you feel the wish to add lifetimes until it compiles, stop and ask who should **own** the value. Here the answer is to return `String`.
:::

## The lifetime 'static

`'static` means "valid for the whole program". Text in quotes is `&'static str`, because it is stored in the program file.

If an error message suggests `'static`, be careful. It rarely means "add `'static`". It usually means "this borrow does not live long enough here, so give me an owned value".

::: exercise Annotate and explain
Add lifetimes so that this compiles, with as much freedom for the caller as possible. The function returns either the found word or the text `"none"`.

```rust fail=E0106
fn find(text: &str, start: &str) -> &str {
    for word in text.split(' ') {
        if word.starts_with(start) {
            return word;
        }
    }
    "none"
}

fn main() {
    println!("{}", find("blue green red", "gr"));
}
```
---
The result comes from `text` or from the program file. It never comes from `start`.

```rust run
fn find<'a>(text: &'a str, start: &str) -> &'a str {
    for word in text.split(' ') {
        if word.starts_with(start) {
            return word;
        }
    }
    "none"
}

fn main() {
    println!("{}", find("blue green red", "gr"));
}
```
`"none"` is `'static`, which is longer than any `'a`, and a longer borrow may be used where a shorter one is enough. In real code, `Option<&'a str>` would be better than the text "none".
:::

::: quiz What does `'a` in `fn f<'a>(x: &'a str) -> &'a str` do?
- [ ] It keeps `x` alive longer
- [x] It says that the result borrows from `x`
- [ ] It copies `x`
---
Lifetimes describe. They never change how long something lives.
:::

::: quiz A function takes `&self` and `key: &str`, and returns `&str`. No lifetimes are written. Where does the result borrow from?
- [x] From `self`
- [ ] From `key`
- [ ] From both
---
That is the third elision rule. If the result really comes from `key`, you have to write it.
:::

::: recap
- A lifetime is a name for a stretch of time in which a borrow is valid.
- You need one when a result could come from more than one borrow.
- It describes and never extends. If something dies too early, change who owns it.
:::
