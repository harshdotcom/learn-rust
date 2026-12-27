---
title: Variance and higher-ranked lifetimes
lead: When may a longer borrow stand in for a shorter one? Usually always, and the exceptions explain some of the strangest errors in Rust.
---
## Longer is fine where shorter is wanted

A `&'static str` can be used where a `&'a str` is wanted. Something that is valid for ever is certainly valid for a while. We say `'static` is a **subtype** of `'a`.

```rust run
fn longer<'a>(a: &'a str, b: &'a str) -> &'a str {
    if a.len() >= b.len() { a } else { b }
}

fn main() {
    let local = String::from("local text");
    println!("{}", longer("for ever", &local));   // 'static is shortened
}
```

But does the same go for a type that **contains** a lifetime? That is the question of **variance**.

## The case where it would be a disaster

::: predict Put a short borrow into a list of long ones.
```rust fail=E0597
fn add<'a>(list: &mut Vec<&'a str>, item: &'a str) {
    list.push(item);
}

fn main() {
    let mut words: Vec<&'static str> = vec!["for ever"];
    {
        let short = String::from("short");
        add(&mut words, &short);
    }
    println!("{words:?}");
}
```
---
If `&mut Vec<&'static str>` could be used as a `&mut Vec<&'a str>`, then `add` could put a short borrow in, and `words` would hold a dangling pointer after the block. So behind a `&mut`, the inner type must match **exactly**. The compiler then demands that `short` lives for ever, and it does not.
:::

Reading through a `&` is harmless. Writing through a `&mut` is not. The three possibilities have names:

| Type | In the lifetime `'a` | In `T` |
|---|---|---|
| `&'a T` | covariant: may be shortened | covariant |
| `&'a mut T` | covariant | **invariant**: must match exactly |
| `Box<T>`, `Vec<T>`, `Option<T>` | | covariant |
| `Cell<T>`, `RefCell<T>`, `Mutex<T>` | | **invariant** |
| `fn(T)` | | **contravariant**: the other way round |

```sketch w=600 h=210 alt="Covariant: if long can replace short, then a box of long can replace a box of short. Invariant: no replacement either way. Contravariant: the arrow turns round."
const r=(y,n,c,d,t)=>{text(14,y+24,n,{size:20,c}); box(190,y,130,40,"F<'long>",{c,fill:c,mono:true,size:16,tc:'ink'}); box(440,y,130,40,"F<'short>",{c,fill:c,mono:true,size:16,tc:'ink'}); if(d==1) arrow([324,y+20],[436,y+20],{c}); if(d==-1) arrow([436,y+20],[324,y+20],{c}); if(!d) cross(380,y+20,11); };
r(10,'covariant','ok',1); r(78,'invariant','mut',0); r(146,'contravariant','ref',-1); text(330,206,'can stand in for',{size:17,c:'soft'})
```

::: idea One question is enough
Can somebody **write** a `T` through this type? If so, it is invariant in `T`. This covers `&mut T` and everything with interior mutability.
:::

For your own structs, the compiler works it out from the fields. You only need to think about it when you use raw pointers, as in [building a Vec](@build-vec).

## Functions turn it around

A function that accepts **any** `&'a str` can be used where one is wanted that only has to accept `&'static str`. It can do more than what is asked. So for inputs, the direction reverses. This is rarely visible, except in the next topic.

## For every lifetime: higher-ranked bounds

A closure that takes a reference must work for borrows of **every** length, also for those that will only be created later inside the function. Rust writes this as `for<'a>`.

```rust run type
fn apply<F>(f: F) -> usize
where
    F: for<'a> Fn(&'a str) -> &'a str,
{
    let local = String::from("  made in here  ");
    f(&local).len()             // a borrow that the caller cannot name
}

fn main() {
    println!("{}", apply(|s| s.trim()));
}
```

Read it as "for every lifetime `'a`, `F` is a function from `&'a str` to `&'a str`". This is a **higher-ranked trait bound**. You rarely write it, because `F: Fn(&str) -> &str` means exactly the same. But you will meet it in error messages, for example "expected `for<'a> fn(&'a str)`, found `fn(&'static str)`".

::: predict What if the caller could name the lifetime?
```rust fail=E0597
fn apply<'a, F>(f: F) -> usize
where
    F: Fn(&'a str) -> &'a str,
{
    let local = String::from("  made in here  ");
    f(&local).len()
}

fn main() {
    println!("{}", apply(|s| s.trim()));
}
```
---
Now `'a` is chosen by the **caller**, so it must be longer than the call to `apply`. A local variable can never live that long. With `for<'a>`, the function itself chooses, as often as it likes.
:::

## T: 'a and T: 'static

A lifetime can also be a bound on a type. `T: 'a` means "any borrows inside `T` are valid for at least `'a`".

`T: 'static` surprises many people. It does **not** mean "lives for ever". It means "contains no short borrows". A `String` is `'static` in this sense: it owns everything, so you may keep it as long as you like.

```rust run
use std::fmt::Debug;

fn keep<T: Debug + 'static>(value: T) -> Box<dyn Debug> {
    Box::new(value)
}

fn main() {
    let owned = String::from("mine");        // made at run time
    println!("{:?}", keep(owned));           // and still 'static
    println!("{:?}", keep(vec![1, 2]));
}
```

That is why `thread::spawn` asks for `'static`: your closure must own what it uses, or borrow only from things that are always there.

::: exercise Explain the error
Why does this not compile, while the same with `&'a Vec<...>` and without `mut` would?

```rust fail=lifetime
fn shorten<'long: 'short, 'short>(v: &'short mut Vec<&'long str>) -> &'short mut Vec<&'short str> {
    v
}

fn main() {}
```
---
Behind the `&mut`, the inner `&'long str` is invariant. If the function were allowed, the caller could push a short borrow through the result, into a list that promises long ones.

With `&` it is fine, because nobody can push through it:

```rust run
fn shorten<'long: 'short, 'short>(v: &'short Vec<&'long str>) -> &'short Vec<&'short str> {
    v
}

fn main() {
    println!("{:?}", shorten(&vec!["ok"]));
}
```
`'long: 'short` reads "`'long` lasts at least as long as `'short`".
:::

::: quiz Why is `&mut T` invariant in `T`?
- [ ] It is faster
- [x] Someone could write a shorter-lived value through it
- [ ] Because of threads
---
Writing is what makes the difference.
:::

::: quiz Is a `String` that was read from a file `'static`?
- [x] It satisfies `T: 'static`, because it contains no borrows
- [ ] No, it was made at run time
- [ ] Only if it is leaked
---
The bound is about what is inside, not about when it was made.
:::

::: recap
- A longer borrow can replace a shorter one, except where something can be written.
- `for<'a>` means "for every lifetime, chosen by the function being called".
- `T: 'static` means "owns everything, or borrows only for ever".
:::
