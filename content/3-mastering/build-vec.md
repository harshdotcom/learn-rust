---
title: Build your own Vec
lead: You have used Vec since Sprint 1. Now write one, from raw memory up, and understand every promise it makes.
---
## What we need

A pointer, a length and a capacity, as in the first picture you saw of a [Vec](@strings-vectors). The new part is talking to the **allocator**, the piece of the system that hands out heap memory.

```sketch w=600 h=190 alt="MyVec holds ptr, len 2 and cap 4. The heap has four places. Two are filled, two are not written yet and must never be read."
mem({frames:[{name:'MyVec<T>',vars:[['v',[['ptr','own:h'],['len','2'],['cap','4']],{c:'own'}]]}],heap:[{id:'h',cells:['A','B',null,null],cw:48}]}); text(312,128,'filled',{size:17,c:'soft'}); text(410,128,'never written:\ndo not read',{size:17,c:'mut'})
```

The rules that must be true at every moment, called **invariants**:

1. `len <= cap`.
2. The first `len` places hold real values. The others hold nothing, and nobody may read them.
3. If `cap > 0`, `ptr` came from the allocator with exactly this size.

Every method may assume them and must leave them true.

## The code

```rust src=myvec/src/lib.rs region=grow plain
```

- `NonNull<T>` is a raw pointer that is never zero. That gives `Option<MyVec<T>>` a niche for free. It is also covariant in `T`, which is right for a type that owns its values.
- `NonNull::dangling()` is an address that is never followed. An empty list needs no memory.
- `Layout` describes size and alignment, as in [memory layout](@layout).
- If the system has no memory left, `alloc` returns zero. `handle_alloc_error` ends the program in an orderly way.

```rust src=myvec/src/lib.rs region=push plain
```

`ptr::write` puts a value into a place **without** dropping what was there before. A normal `*place = value` would first drop the old content, and there is none, only rubbish. In `pop`, `ptr::read` copies the bits out. Because `len` is made smaller first, that place counts as empty from then on, and there is only one owner.

```rust src=myvec/src/lib.rs region=deref plain
```

This is the moment when a lot of work pays off. By turning into a slice, `MyVec` gets `len`, `iter`, `sort`, `first`, indexing, and a hundred other methods, all of them already written.

```rust src=myvec/src/lib.rs region=drop plain
```

First drop the values, then free the memory. In the other order you would read freed memory. If you forget the first step, the `String`s inside leak.

```rust src=myvec/src/lib.rs region=send plain
```

A raw pointer makes the type neither `Send` nor `Sync`, because the compiler does not know what it means. We know: `MyVec` owns its values just like a `Vec`, so it may travel when `T` may travel.

## Prove it

```rust src=myvec/src/lib.rs region=tests plain
```

The most important test counts drops. A value that is dropped twice is a disaster, and one that is never dropped is a leak. Counting finds both.

With the nightly tools installed, also run `cargo +nightly miri test`. It would find a read of an unwritten place at once.

::: note Types with no size
What about `MyVec<()>`? Its values take no bytes, and asking the allocator for zero bytes is not allowed. Our version simply refuses with an `assert!`. The real `Vec` handles this case: it never allocates, and only counts.
:::

## What the real Vec does better

- It grows in place where the allocator can do it, with `realloc`.
- It works for types with no size, and for other allocators.
- `drain`, `splice` and `retain` stay correct even when a `Drop` in the middle panics. That is surprisingly hard, and it is called **panic safety**.
- It has been tested by millions of programs. So use it, and enjoy knowing how it works.

::: exercise Add two methods
1. `insert(&mut self, at: usize, value: T)`: move everything from `at` one place to the right with `ptr::copy`, then write.
2. `with_capacity(n: usize)`.

Which invariant is broken for a moment during `insert`?
---
```rust src=myvec/src/lib.rs region=insert plain
```

Between `copy` and `write`, the place `at` still holds the bits of the old value, which now also exist one place further on. For a moment there are two copies. It is safe because nothing can panic between the two lines, and `len` still has the old value until the end.

`ptr::copy` allows the two areas to overlap. `copy_nonoverlapping` is faster and does not.
:::

::: quiz Why `ptr::write` and not `*place = value`?
- [ ] It is shorter
- [x] An assignment would first drop the old content, and there is none
- [ ] It works without `unsafe`
---
Dropping rubbish is undefined behaviour.
:::

::: quiz Why must the values be dropped before the memory is freed?
- [x] Dropping them reads them, and freed memory must not be read
- [ ] It is faster
- [ ] The order does not matter
---
Think of a `MyVec<String>`: each `String` has to free its own letters first.
:::

::: recap
- An unsafe data structure stands on invariants. Write them down first.
- `ptr::write` fills an empty place, `ptr::read` empties one.
- Turn into a slice early, and the rest of the methods come for free.
- Test with a type that counts its drops, and run Miri.
:::
