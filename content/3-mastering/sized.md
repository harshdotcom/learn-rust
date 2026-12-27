---
title: Sized, unsized and wide pointers
lead: Some types have no fixed size at all. Understand how Rust handles them, and str, slices and dyn turn out to be one idea.
---
## Types without a size

How large is a `str`? It depends on the text. How large is `[i32]`? It depends on how many. How large is `dyn Display`? It depends on what is behind it. These are **dynamically sized types**, or DSTs.

A local variable needs a known size, because the stack is laid out while compiling. So you cannot hold a DST directly:

```rust fail=E0277
fn main() {
    let text: str = *"hello";
}
```

You can only have one **behind a pointer**. And that pointer must carry the missing knowledge.

```rust run type
use std::fmt::Display;

fn main() {
    println!("&u8          {}", size_of::<&u8>());
    println!("&[u8; 100]   {}", size_of::<&[u8; 100]>());
    println!("&[u8]        {}", size_of::<&[u8]>());
    println!("&str         {}", size_of::<&str>());
    println!("&dyn Display {}", size_of::<&dyn Display>());
    println!("Box<str>     {}", size_of::<Box<str>>());
}
```

```sketch w=600 h=240 alt="A thin pointer is one address. A wide pointer to a slice is an address and a length. A wide pointer to dyn is an address and a table."
text(14,34,'&u8',{mono:true,size:18}); box(150,10,150,38,'address',{c:'own',fill:'own',size:18,tc:'ink'}); text(330,34,'thin: one word',{size:18,c:'soft'});
text(14,104,'&[u8], &str',{mono:true,size:18}); box(150,80,150,38,'address',{c:'own',fill:'own',size:18,tc:'ink'}); box(300,80,150,38,'length',{c:'ref',fill:'ref',size:18,tc:'ink'}); text(466,104,'wide',{size:18,c:'soft'});
text(14,174,'&dyn T',{mono:true,size:18}); box(150,150,150,38,'address',{c:'own',fill:'own',size:18,tc:'ink'}); box(300,150,150,38,'table',{c:'heap',fill:'heap',size:18,tc:'ink'}); text(466,174,'wide',{size:18,c:'soft'}); text(14,228,'the second word holds what the type does not know',{size:19,c:'soft'})
```

A normal reference is **thin**: one address. A reference to a DST is **wide**: the address plus one more word. For slices it is the length, and for `dyn` it is the table of functions.

## The hidden bound

Every generic parameter has a bound that you never wrote. `fn f<T>(x: T)` really means `fn f<T: Sized>(x: T)`, because the value has to be passed on the stack.

::: predict A generic function that takes a reference. Can T be str?
```rust fail=E0277
fn show<T: std::fmt::Debug>(x: &T) {
    println!("{x:?}");
}

fn main() {
    let text: &str = "hello";
    show(text);
}
```
---
`&T` with `T = str` would be fine in itself, since a reference has a known size. But the hidden `Sized` bound on `T` forbids it. Take it off with `?Sized`, read as "maybe sized".
:::

```rust run type
fn show<T: std::fmt::Debug + ?Sized>(x: &T) {
    println!("{x:?}");
}

fn main() {
    show("hello");
    show(&[1, 2, 3][..]);
    show(&42);
}
```

You will see `?Sized` all over the standard library: `Box<T: ?Sized>`, `Rc<T: ?Sized>`, `impl<T: ?Sized + Display> ToString for T`. It is the only bound that **removes** a demand.

## Turning sized into unsized

How does `Box<Camera>` become `Box<dyn Sensor>`? The compiler knows the real type at that moment, so it adds the missing word. This is an **unsizing coercion**.

```rust run
use std::fmt::Display;
use std::rc::Rc;

fn main() {
    let array: &[i32; 3] = &[1, 2, 3];
    let slice: &[i32] = array;               // adds the length 3
    let object: Box<dyn Display> = Box::new(7);   // adds the table of i32
    let shared: Rc<str> = Rc::from("shared text");
    println!("{} {object} {shared} {}", slice.len(), size_of_val(&*shared));
}
```

`Rc<str>` is a nice find: a shared, read-only text in **one** piece on the heap. `Rc<String>` would need two jumps to reach the letters. `Arc<str>` is the version for threads.

## From one trait object to another

A trait can require another one: `trait Robot: Display`. Then `Display` is a **supertrait**, and every `dyn Robot` can also be used as a `dyn Display`.

```rust run
use std::fmt::{self, Display};

trait Robot: Display {
    fn id(&self) -> u32;
}

struct Bolt;

impl Display for Bolt {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Bolt, unit {}", self.id())
    }
}

impl Robot for Bolt {
    fn id(&self) -> u32 {
        7
    }
}

fn main() {
    let robot: Box<dyn Robot> = Box::new(Bolt);
    let printable: Box<dyn Display> = robot;     // upcasting
    println!("{printable}");
}
```

To go back to the exact type, use `std::any::Any` with `downcast_ref`. If you need it often, an enum would probably have been the better design.

::: exercise Accept every kind of text
Write `fn count_a(text: &(impl AsRef<str> + ?Sized)) -> usize` that counts the letter `a`. It should work with `&str`, `&String` and `&Box<str>`. Why is `?Sized` needed?
---
```rust run
fn count_a(text: &(impl AsRef<str> + ?Sized)) -> usize {
    text.as_ref().chars().filter(|c| *c == 'a').count()
}

fn main() {
    let owned = String::from("banana");
    let boxed: Box<str> = "alabama".into();
    println!("{} {} {}", count_a("a cat"), count_a(&owned), count_a(&boxed));
}
```
With `"a cat"`, the type behind the `&` is `str` itself, and that has no size.
:::

::: quiz What is the second word in a `&dyn Trait`?
- [ ] The length
- [x] A pointer to the table of functions
- [ ] The size of the trait
---
The table also holds the size and the drop function of the real type.
:::

::: quiz What does `T: ?Sized` mean?
- [ ] `T` must not have a size
- [x] `T` may or may not have a size known while compiling
- [ ] `T` is always `dyn`
---
It lifts the hidden `Sized` bound. Then you can only use `T` behind a pointer.
:::

::: recap
- `str`, `[T]` and `dyn Trait` have no fixed size, so they live behind wide pointers.
- Generic parameters are `Sized` unless you write `?Sized`.
- Coercions add the second word when the real type is known.
:::
