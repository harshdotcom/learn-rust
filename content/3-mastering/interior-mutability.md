---
title: Inside Cell and RefCell
lead: How can something change behind a shared reference without breaking the rule? One special type makes it legal, and every lock is built on it.
---
## The rule and its loophole

The compiler relies on this: what is behind a `&T` does not change. It uses it to optimise. If you read `*x` twice, it may read memory once and remember the value.

So `Cell` and `Mutex` need a way to tell the compiler "not here, this may change". That way is a single type in the standard library, `UnsafeCell<T>`. It is the **only** legal way to change something behind a `&`. Everything else is built around it.

```sketch w=600 h=250 alt="UnsafeCell at the bottom. On top of it Cell, RefCell, Mutex, RwLock and the atomics, each with a different way of keeping the promise."
box(120,186,360,50,'UnsafeCell<T>',{c:'mut',fill:'mut',mono:true,size:20,tc:'ink'});
[['Cell','never lends,\nonly swaps','own'],['RefCell','counts\nborrows','own'],['Mutex','makes\nthreads wait','ref'],['Atomic','one\ninstruction','ref']].forEach(([n,t,c],i)=>{const x=14+i*147; box(x,14,132,44,n,{c,fill:c,mono:true,size:18,tc:'ink'}); text(x,84,t,{size:17,c:'soft'}); arrow([x+66,130],[210+i*60,182],{c:'soft'})})
```

`UnsafeCell::get` gives you a raw pointer, and from then on **you** are responsible for the borrow rule. Each type on top keeps the promise in its own way.

## Cell: never lend, only swap

`Cell<T>` never hands out a reference to its inside. You can only put a value in or take one out. If nobody can hold a reference, then nobody can be surprised by a change.

```rust run type
use std::cell::UnsafeCell;

struct MyCell<T> {
    value: UnsafeCell<T>,
}

impl<T: Copy> MyCell<T> {
    fn new(value: T) -> Self {
        MyCell { value: UnsafeCell::new(value) }
    }

    fn get(&self) -> T {
        // SAFETY: no reference to the inside ever leaves this type, and it is
        // not Sync, so no other code can be writing at this moment.
        unsafe { *self.value.get() }
    }

    fn set(&self, new: T) {
        // SAFETY: as above, nobody holds a reference that this could change.
        unsafe { *self.value.get() = new };
    }
}

fn main() {
    let c = MyCell::new(5);
    let (a, b) = (&c, &c);
    a.set(a.get() + 1);
    b.set(b.get() * 2);
    println!("{}", c.get());
}
```

`UnsafeCell` is not `Sync`, and so `MyCell` is not either. The compiler therefore refuses to share it between threads, without us doing anything.

(You meet `unsafe` here a little early. In the [next lesson](@unsafe) you will learn what it does and does not allow. The `SAFETY` comment is a habit: explain why it is right.)

## RefCell: count while running

`RefCell` does lend, so it has to keep count. A number says how many readers there are, and a special value means "one writer". The clever part is the guard: when it is dropped, the count is corrected.

```rust run type
use std::cell::{Cell, UnsafeCell};
use std::ops::{Deref, DerefMut};

struct MyRefCell<T> {
    writing: Cell<bool>,
    value: UnsafeCell<T>,
}

struct Writer<'a, T> {
    cell: &'a MyRefCell<T>,
}

impl<T> MyRefCell<T> {
    fn new(value: T) -> Self {
        MyRefCell { writing: Cell::new(false), value: UnsafeCell::new(value) }
    }

    fn try_borrow_mut(&self) -> Option<Writer<'_, T>> {
        if self.writing.replace(true) {
            return None;                    // somebody is writing already
        }
        Some(Writer { cell: self })
    }
}

impl<T> Deref for Writer<'_, T> {
    type Target = T;
    fn deref(&self) -> &T {
        // SAFETY: the flag guarantees that this is the only guard.
        unsafe { &*self.cell.value.get() }
    }
}

impl<T> DerefMut for Writer<'_, T> {
    fn deref_mut(&mut self) -> &mut T {
        // SAFETY: the only guard, and it is borrowed exclusively here.
        unsafe { &mut *self.cell.value.get() }
    }
}

impl<T> Drop for Writer<'_, T> {
    fn drop(&mut self) {
        self.cell.writing.set(false);
    }
}

fn main() {
    let cell = MyRefCell::new(vec![1]);
    {
        let mut w = cell.try_borrow_mut().unwrap();
        w.push(2);
        println!("second writer? {}", cell.try_borrow_mut().is_some());
    }
    println!("{:?}", *cell.try_borrow_mut().unwrap());
}
```

This small version only knows writers. The real one also counts readers. But the shape is complete: a flag, a guard, `Deref` to reach the value, and `Drop` to give it back. In [Build a lock](@spin-lock) you will do the same again for threads, and the only new part will be the flag.

## What it does to types

Interior mutability shows in the type, which is good to know when you design something:

- `T` with a `Cell` inside is not `Sync`.
- It is invariant in `T`, as you saw in [variance](@variance).
- It should not be a key in a `HashMap`. If its hash changes, the map can no longer find it.

::: exercise Add readers
Extend `MyRefCell` with `try_borrow(&self) -> Option<Reader<'_, T>>`. Replace the flag with a `Cell<isize>`: 0 is free, a positive number counts readers, -1 means one writer.
---
```rust run
use std::cell::{Cell, UnsafeCell};
use std::ops::Deref;

struct MyRefCell<T> {
    state: Cell<isize>,
    value: UnsafeCell<T>,
}

struct Reader<'a, T> {
    cell: &'a MyRefCell<T>,
}

impl<T> MyRefCell<T> {
    fn new(value: T) -> Self {
        MyRefCell { state: Cell::new(0), value: UnsafeCell::new(value) }
    }

    fn try_borrow(&self) -> Option<Reader<'_, T>> {
        let now = self.state.get();
        if now < 0 {
            return None;
        }
        self.state.set(now + 1);
        Some(Reader { cell: self })
    }
}

impl<T> Deref for Reader<'_, T> {
    type Target = T;
    fn deref(&self) -> &T {
        // SAFETY: state > 0 while any Reader exists, so there is no writer.
        unsafe { &*self.cell.value.get() }
    }
}

impl<T> Drop for Reader<'_, T> {
    fn drop(&mut self) {
        self.cell.state.set(self.cell.state.get() - 1);
    }
}

fn main() {
    let c = MyRefCell::new("text");
    let a = c.try_borrow().unwrap();
    let b = c.try_borrow().unwrap();
    println!("{} {} readers: {}", *a, *b, c.state.get());
    drop(a);
    drop(b);
    println!("readers: {}", c.state.get());
}
```
The writer now sets the state to -1, and only if it is exactly 0.
:::

::: quiz How does `Cell` keep the borrow rule without counting?
- [ ] It uses a lock
- [x] It never gives out a reference to what is inside
- [ ] It copies itself
---
You can only move whole values in and out.
:::

::: quiz What gives the state back in `RefCell`?
- [x] The guard's `Drop`
- [ ] A call to `unlock`
- [ ] The end of the program
---
So it also works with an early `return`, with `?` and during a panic.
:::

::: recap
- `UnsafeCell` is the one legal way to change something behind a `&`.
- `Cell` never lends, `RefCell` counts, locks make others wait.
- The pattern is always a state, a guard, `Deref` and `Drop`.
:::
