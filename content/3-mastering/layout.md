---
title: Memory layout
lead: How many bytes is your type, where is each field, and why are there holes? Now you look at values the way the machine does.
---
## Size and alignment

Every type has a **size**, and an **alignment**: its address must be a multiple of that number. The processor reads memory in blocks, and a value that lies across two blocks would be slow, or on some chips not allowed at all.

```rust run type
fn show<T>(name: &str) {
    println!("{name:<14} size {:>2}  align {}", size_of::<T>(), align_of::<T>());
}

fn main() {
    show::<u8>("u8");
    show::<u16>("u16");
    show::<u32>("u32");
    show::<f64>("f64");
    show::<char>("char");
    show::<(u8, u32)>("(u8, u32)");
    show::<[u16; 3]>("[u16; 3]");
}
```

::: predict A `u8` and a `u32` are 5 bytes. Why does the tuple take 8?
```rust run
#[repr(C)]
struct Mixed {
    a: u8,
    b: u32,
    c: u8,
}

fn main() {
    println!("{} bytes", size_of::<Mixed>());
    println!("a at {}, b at {}, c at {}",
        std::mem::offset_of!(Mixed, a),
        std::mem::offset_of!(Mixed, b),
        std::mem::offset_of!(Mixed, c));
}
```
---
`b` must start at a multiple of 4, so three bytes after `a` stay empty. The whole size must be a multiple of the largest alignment too, so that the next item in an array is also in a good place. That adds three more at the end. Six useful bytes take up twelve. The empty ones are called **padding**.
:::

```sketch w=600 h=215 alt="repr C: a, three empty bytes, b in four bytes, c, three empty bytes: 12 in total. Rust's own order: b, a, c, two empty bytes: 8 in total."
text(14,22,'#[repr(C)], in the order you wrote',{size:18,c:'soft'});
const row=(y,s)=>s.forEach((k,i)=>box(14+i*47,y,47,44,k,{c:k?(k=='b'?'heap':'own'):'dim',fill:k?(k=='b'?'heap':'own'):undefined,dash:!k,mono:true,size:18,tc:'ink'}));
row(32,['a','','','','b','b','b','b','c','','','']); text(14,122,'plain Rust, free to reorder',{size:18,c:'soft'}); row(132,['b','b','b','b','a','c','','']); text(14,206,'the same fields: 12 bytes or 8',{size:19})
```

Without `#[repr(C)]`, Rust may put the fields in any order, and it chooses one that wastes less:

```rust run
struct Mixed {
    a: u8,
    b: u32,
    c: u8,
}

fn main() {
    println!("{} bytes", size_of::<Mixed>());
    let m = Mixed { a: 1, b: 2, c: 3 };
    println!("{}", m.a as u32 + m.b + m.c as u32);
}
```

The order is **not** guaranteed, and may change between compiler versions. When another program or a device needs a certain layout, say so with `#[repr(C)]`.

## Enums: a tag and room for the largest

An enum needs a number that says which case it is, the **tag**, and room for its largest case.

```rust run
enum Message {
    Quit,
    Move { x: i32, y: i32 },
    Data([u8; 100]),
}

fn main() {
    println!("{}", size_of::<Message>());
    let all = [Message::Quit, Message::Move { x: 1, y: 2 }, Message::Data([0; 100])];
    for m in &all {
        match m {
            Message::Quit => println!("quit"),
            Message::Move { x, y } => println!("{x} {y}"),
            Message::Data(d) => println!("{}", d.len()),
        }
    }
}
```

So **every** `Message` takes more than 100 bytes, even `Quit`. If one case is large and rare, put it in a `Box`. Clippy warns you about this.

## Niches: using the impossible

::: predict Option adds a case. Does it add bytes?
```rust run
use std::num::NonZeroU32;

fn main() {
    println!("u32            {}", size_of::<u32>());
    println!("Option<u32>    {}", size_of::<Option<u32>>());
    println!("NonZeroU32     {}", size_of::<NonZeroU32>());
    println!("Option<that>   {}", size_of::<Option<NonZeroU32>>());
    println!("Option<bool>   {}", size_of::<Option<bool>>());
    println!("Option<&u8>    {}", size_of::<Option<&u8>>());
    println!("Option<String> {}", size_of::<Option<String>>());
}
```
---
A `u32` uses all of its patterns, so `Option<u32>` needs an extra tag, and with padding it doubles. But a reference is never zero, a `bool` is only ever 0 or 1, and a `String` has a capacity that cannot be larger than half the address space. Rust uses such impossible patterns, called **niches**, to mean `None`. No extra bytes are needed.
:::

## Types with no size

`()`, and structs without fields, take zero bytes. They exist only for the compiler. A `HashSet<T>` is a `HashMap<T, ()>`, and the empty values really cost nothing. The typestate markers in [patterns](@patterns) are free for the same reason.

## Why it matters: the cache

Main memory is far away from the processor. A small, fast copy called the **cache** holds what was used recently, and it is filled in blocks of 64 bytes on most machines. If your values are small and lie side by side, one trip brings many.

- Smaller structs mean more of them in each block.
- `Vec<T>` beats `Vec<Box<T>>`, because the items are really next to each other.
- If a hot loop reads only one field of many, keep that field in a list of its own. This is called **struct of arrays**, and game engines and robotics code use it a lot.

::: exercise Shrink it
How large is this struct, first with `repr(C)` and then in plain Rust? Calculate before you run.

```rust check
#[repr(C)]
struct Reading {
    ok: bool,
    time: u64,
    sensor: u16,
    value: f32,
    flags: u8,
}

fn main() {}
```
---
```rust run
#[repr(C)]
struct InOrder {
    ok: bool,
    time: u64,
    sensor: u16,
    value: f32,
    flags: u8,
}

#[repr(C)]
struct Sorted {
    time: u64,
    value: f32,
    sensor: u16,
    ok: bool,
    flags: u8,
}

struct Free {
    ok: bool,
    time: u64,
    sensor: u16,
    value: f32,
    flags: u8,
}

fn main() {
    println!("{} {} {}", size_of::<InOrder>(), size_of::<Sorted>(), size_of::<Free>());
}
```
In order: 1 + 7 empty + 8 + 2 + 2 empty + 4 + 1 + 7 empty = 32. If you sort the fields from large to small, 16 bytes are enough. Plain Rust finds that by itself.
:::

::: quiz Why is `Option<Box<T>>` as small as `Box<T>`?
- [ ] `Option` is removed after compiling
- [x] A box is never address zero, so zero can stand for `None`
- [ ] It is not, it is larger
---
Such an unused pattern is called a niche.
:::

::: quiz When do you need `#[repr(C)]`?
- [ ] Always, for speed
- [x] When something outside Rust depends on the layout
- [ ] For every enum
---
C libraries, hardware registers and some file formats need a fixed order. Otherwise let Rust choose.
:::

::: recap
- Alignment forces gaps. Rust reorders fields to waste less, unless you say `repr(C)`.
- An enum is as large as its largest case, plus a tag if there is no niche.
- Small and side by side is fast, because of the cache.
:::
