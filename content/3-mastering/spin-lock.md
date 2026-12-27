---
title: Build a lock
lead: Put the last three lessons together. A flag, a guard and the right memory order make a mutex in about fifty lines.
---
## The plan

You need three things, and you have seen each of them:

- `UnsafeCell<T>`, to change the value behind a `&` ([interior mutability](@interior-mutability)),
- `AtomicBool`, for a flag that only one thread can win ([atomics](@atomics)),
- a guard with `Drop`, so that nobody forgets to unlock ([Deref and Drop](@deref-drop)).

A thread that finds the lock taken simply asks again and again. That is called **spinning**.

```rust run type
use std::cell::UnsafeCell;
use std::hint;
use std::ops::{Deref, DerefMut};
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;

pub struct SpinLock<T> {
    locked: AtomicBool,
    value: UnsafeCell<T>,
}

// SAFETY: the flag lets only one thread at a time reach the value. That thread
// gets a &mut T, as if T had been sent to it, so T must be Send.
unsafe impl<T: Send> Sync for SpinLock<T> {}

pub struct Guard<'a, T> {
    lock: &'a SpinLock<T>,
}

impl<T> SpinLock<T> {
    pub const fn new(value: T) -> Self {
        SpinLock { locked: AtomicBool::new(false), value: UnsafeCell::new(value) }
    }

    pub fn lock(&self) -> Guard<'_, T> {
        while self.locked.swap(true, Ordering::Acquire) {
            while self.locked.load(Ordering::Relaxed) {
                hint::spin_loop();
            }
        }
        Guard { lock: self }
    }
}

// SAFETY: a &Guard only gives out &T, so T must be Sync to be shared.
unsafe impl<T: Sync> Sync for Guard<'_, T> {}

impl<T> Deref for Guard<'_, T> {
    type Target = T;
    fn deref(&self) -> &T {
        // SAFETY: a Guard exists only while this thread holds the lock.
        unsafe { &*self.lock.value.get() }
    }
}

impl<T> DerefMut for Guard<'_, T> {
    fn deref_mut(&mut self) -> &mut T {
        // SAFETY: we hold the lock, and &mut self makes this the only access.
        unsafe { &mut *self.lock.value.get() }
    }
}

impl<T> Drop for Guard<'_, T> {
    fn drop(&mut self) {
        self.lock.locked.store(false, Ordering::Release);
    }
}

fn main() {
    let list = SpinLock::new(Vec::new());
    thread::scope(|s| {
        for id in 0..4 {
            let list = &list;
            s.spawn(move || {
                for _ in 0..500 {
                    list.lock().push(id);
                }
            });
        }
    });
    let list = list.lock();
    println!("{} items, {} from thread 2", list.len(), list.iter().filter(|x| **x == 2).count());
}
```

## Read it like a proof

**Taking the lock.** `swap(true)` writes `true` and returns the old value. If it was `false`, we won. If it was `true`, somebody else has it, and writing `true` once more changed nothing. Only one thread can ever see the `false`, because `swap` is one step.

**Why `Acquire` and `Release`?** The last owner wrote to the list and then stored `false` with `Release`. We see that `false` with `Acquire`, so we also see everything it wrote to the list. With `Relaxed`, we might hold the lock and still see an old list.

```sketch w=600 h=190 alt="Three owners in turn. Between them, Release of one leads to Acquire of the next, so each sees what the one before it wrote."
[['thread A','own'],['thread B','ref'],['thread C','heap']].forEach(([n,c],i)=>{const x=14+i*200; box(x,40,150,64,'change\nthe list',{c,fill:c,size:19,tc:'ink'}); text(x,28,n,{size:18,c}); if(i<2){arrow([x+154,72],[x+196,72],{c:'mut',sw:3}); text(x+118,134,'Release to\nAcquire',{size:17,c:'mut'})}}); text(14,182,'each owner sees all the work of the ones before',{size:19,c:'soft'})
```

**Why the inner loop?** `swap` is a write, even if it changes nothing. If ten threads keep writing, they fight over the same cache block and slow everybody down. So waiting threads only **read** until the lock looks free, and only then try again.

**Why does `lock` borrow `self` for the guard?** `Guard<'a, T>` holds a `&'a SpinLock<T>`. So the guard cannot outlive the lock, and the compiler checks it for you.

::: predict What if someone tries to keep the inner reference?
```rust fail=E0515
use std::sync::Mutex;

fn peek(lock: &Mutex<Vec<i32>>) -> &Vec<i32> {
    &lock.lock().unwrap()
}

fn main() {
    let lock = Mutex::new(vec![1, 2, 3]);
    println!("{:?}", peek(&lock));
}
```
---
The guard is a temporary value inside `peek`. When the function returns, the guard is dropped and the lock is released. A reference that lived longer would allow reading without the lock. The types make that impossible. Return the guard itself, or a clone of the data.
:::

## When is spinning right?

Rarely. A spinning thread keeps a core fully busy with doing nothing. The real `Mutex` asks the operating system to put the thread to sleep, and to wake it when the lock is free.

Spin locks fit where there is no operating system to ask, for example inside a kernel or on a small chip, and where the lock is held only for a few instructions. The crate **spin** has a well tested version.

::: exercise try_lock
Add `fn try_lock(&self) -> Option<Guard<'_, T>>`, which does not wait. Which atomic operation do you need, and with which orderings?
---
```rust run
use std::cell::UnsafeCell;
use std::sync::atomic::{AtomicBool, Ordering};

struct SpinLock<T> {
    locked: AtomicBool,
    value: UnsafeCell<T>,
}

struct Guard<'a, T> {
    lock: &'a SpinLock<T>,
}

impl<T> SpinLock<T> {
    fn try_lock(&self) -> Option<Guard<'_, T>> {
        self.locked
            .compare_exchange(false, true, Ordering::Acquire, Ordering::Relaxed)
            .ok()
            .map(|_| Guard { lock: self })
    }
}

impl<T: Copy> Guard<'_, T> {
    fn get(&self) -> T {
        // SAFETY: the guard exists only while the lock is held.
        unsafe { *self.lock.value.get() }
    }
}

impl<T> Drop for Guard<'_, T> {
    fn drop(&mut self) {
        self.lock.locked.store(false, Ordering::Release);
    }
}

fn main() {
    let lock = SpinLock { locked: AtomicBool::new(false), value: UnsafeCell::new(7) };
    let first = lock.try_lock();
    println!("{:?}", first.as_ref().map(|g| g.get()));
    println!("second: {}", lock.try_lock().is_some());
    drop(first);
    println!("after: {}", lock.try_lock().is_some());
}
```
If it succeeds, `Acquire`, because we want to see the last owner's work. If it fails, `Relaxed`, because we do not touch the value.
:::

::: quiz What breaks if `drop` stores with `Relaxed`?
- [ ] The lock is never released
- [x] The next owner might not see all of our changes
- [ ] Nothing
---
On many laptops you would never notice. On other chips you would, some day.
:::

::: quiz Why must `T` be `Send` for the lock to be `Sync`?
- [x] Each thread in turn gets full access, as if the value had been handed to it
- [ ] Because of the flag
- [ ] Because spinning needs it
---
`T` does not have to be `Sync`, because two threads never look at it at the same time.
:::

::: recap
- A lock is a flag, a cell and a guard.
- `Acquire` on taking and `Release` on giving back carry the data from owner to owner.
- The guard's lifetime makes it impossible to use the value without the lock.
:::
