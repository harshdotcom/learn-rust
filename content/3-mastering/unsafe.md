---
title: Unsafe Rust
lead: unsafe does not switch the rules off. It says that for these few lines, you prove them and not the compiler.
---
## Why it exists

Some correct programs cannot be checked by a compiler. How would it know that address `0x4000_1000` really is a motor controller? Or that a C library gives you a valid pointer? Even `Vec` needs memory that is not filled yet. Somebody has to do these things, and `unsafe` marks where.

Inside an `unsafe` block you may do five extra things:

1. follow a raw pointer,
2. call an `unsafe` function,
3. read or write a `static mut`,
4. implement an `unsafe` trait,
5. read a field of a `union`.

**That is all.** Borrows are still checked, types are still checked, and an array index is still tested.

## Raw pointers

`*const T` and `*mut T` are plain addresses. They may be zero, wrong, or point at the same thing twice. **Making** one is safe. **Following** one is not.

```rust run type
fn main() {
    let mut x = 10;
    let p = &raw mut x;             // an address, no borrow

    // SAFETY: p points to x, which is alive, and nobody else uses x here.
    unsafe {
        *p += 5;
        println!("{}", *p);
    }
    println!("{x}");
}
```

```rust fail=E0133
fn main() {
    let x = 10;
    let p = &raw const x;
    println!("{}", *p);
}
```

## Undefined behaviour

If you break one of the rules in an `unsafe` block, the result is **undefined behaviour**, UB for short. That does not mean "it will crash". It means the compiler was allowed to assume that this never happens, and so **anything** may come out, even in code before that line. It may work for years and fail after an update.

These are the things that must never happen:

- reading or writing through a pointer that is not valid (freed, zero, badly aligned),
- breaking the reference rules: a `&mut` while somebody else uses the same place,
- making a value that cannot exist: a `bool` of 3, a reference that is null, a `str` that is not UTF-8,
- a data race,
- reading memory that was never written.

```sketch w=600 h=215 alt="A large safe area surrounds a small unsafe core. The border is a safe function that checks its conditions. Bugs inside the core can hurt everything outside, so the core stays small."
box(14,14,572,150,'',{c:'ok',fill:'ok'}); text(34,46,'safe Rust: the compiler proves it',{size:20}); box(200,66,200,76,'unsafe core:\nyou prove it',{c:'mut',fill:'mut',size:20,tc:'ink'}); text(34,112,'a safe function\nis the border',{size:18,c:'soft'}); text(424,112,'callers cannot\nbreak it',{size:18,c:'soft'}); text(300,200,'keep the core small, and the proof next to it',{size:19,c:'soft',anchor:'middle'})
```

## A safe wall around unsafe code

You know `split_at_mut`. In safe Rust you cannot write it, because the checker does not see that the halves are separate:

```rust fail=E0499
fn split(list: &mut [i32], mid: usize) -> (&mut [i32], &mut [i32]) {
    (&mut list[..mid], &mut list[mid..])
}

fn main() {
    split(&mut [1, 2, 3], 1);
}
```

With `unsafe` you can, if you check first what has to be true:

```rust run type
use std::slice;

fn split(list: &mut [i32], mid: usize) -> (&mut [i32], &mut [i32]) {
    let len = list.len();
    let start = list.as_mut_ptr();
    assert!(mid <= len);

    // SAFETY: mid <= len, so both parts lie inside the original slice, and
    // they do not overlap. The borrow of `list` covers both results.
    unsafe {
        (
            slice::from_raw_parts_mut(start, mid),
            slice::from_raw_parts_mut(start.add(mid), len - mid),
        )
    }
}

fn main() {
    let mut data = [1, 2, 3, 4, 5];
    let (a, b) = split(&mut data, 2);
    a[0] = 10;
    b[0] = 30;
    println!("{data:?}");
}
```

Without the `assert!`, a caller could pass `mid = 100` and cause UB from **safe** code. A function that allows this is called **unsound**, and that is always the fault of the function and never of the caller.

::: idea The contract
A safe function must be impossible to misuse. If you cannot guarantee that, make it an `unsafe fn` and write down what the caller must promise.
:::

```rust run
/// Returns the item without checking the index.
///
/// # Safety
/// `i` must be smaller than `list.len()`.
unsafe fn get_fast(list: &[u32], i: usize) -> u32 {
    // SAFETY: the caller promises that i is in range.
    unsafe { *list.as_ptr().add(i) }
}

fn main() {
    let list = [4, 5, 6];
    let i = 2;
    if i < list.len() {
        // SAFETY: checked on the line above.
        println!("{}", unsafe { get_fast(&list, i) });
    }
}
```

In a doc comment, `# Safety` lists what the caller must guarantee. A `// SAFETY:` comment at an `unsafe` block says why it holds here. Clippy can remind you of both.

## Tools that find mistakes

- **Miri** runs your tests in an interpreter that notices many kinds of UB. It needs the nightly tools: `cargo +nightly miri test`. Never publish unsafe code without it.
- **Clippy** knows many typical slips.
- In debug builds, functions like `slice::from_raw_parts` check some of their conditions themselves.

## Do you need it?

Most Rust programmers never write `unsafe` at work. Before you do: is there a safe function already (`split_at_mut`, `get_disjoint_mut`, `chunks_exact`)? Is there a crate that has been tested for years? Have you **measured** that the safe version is too slow?

In the next lesson you write a `Vec`. There it is unavoidable, and very instructive.

::: exercise Find the unsoundness
What is wrong with this function, and how do you repair it?

```rust check
fn first_byte(text: &str) -> u8 {
    // SAFETY: a str always has a first byte.
    unsafe { *text.as_ptr() }
}

fn main() {
    first_byte("hello");
}
```
---
The comment is false. An empty text has no first byte, so `first_byte("")` reads memory that does not belong to it. And because the function is safe to call, any caller can trigger it.

```rust run
fn first_byte(text: &str) -> Option<u8> {
    text.as_bytes().first().copied()
}

fn main() {
    println!("{:?} {:?}", first_byte("hello"), first_byte(""));
}
```
No `unsafe` at all. Most exercises in unsafe Rust end like this in real life.
:::

::: quiz What does an `unsafe` block switch off?
- [ ] The borrow checker
- [ ] All checks
- [x] Nothing. It allows five additional operations
---
References inside the block follow the same rules as outside.
:::

::: quiz A safe function causes undefined behaviour when it gets a strange input. Who is at fault?
- [ ] The caller
- [x] The function
- [ ] The compiler
---
Safe code must never be able to cause UB. Such a function is unsound.
:::

::: recap
- `unsafe` gives five extra powers and full responsibility.
- UB means that nothing about the program can be trusted, not just "a crash".
- Wrap it in a safe function that checks its conditions, and write the proof beside it.
:::
