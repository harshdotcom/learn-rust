---
title: Atomics and memory order
lead: Underneath every lock are single instructions that cannot be interrupted. And underneath those is a surprise: your lines do not run in the order you wrote them.
---
## One step that cannot be split

Adding one to a counter is three steps: read, add, write. An **atomic** type does it as one. No other thread can see or disturb the middle.

```rust run type
use std::sync::atomic::{AtomicU32, Ordering};
use std::thread;

fn main() {
    let hits = AtomicU32::new(0);
    thread::scope(|s| {
        for _ in 0..4 {
            s.spawn(|| {
                for _ in 0..1000 {
                    hits.fetch_add(1, Ordering::Relaxed);
                }
            });
        }
    });
    println!("{}", hits.load(Ordering::Relaxed));
}
```

There is no lock, and nobody waits. `load` reads, `store` writes, `swap` exchanges, and `fetch_add` adds and returns the **old** value. All of them take `&self`: this is interior mutability for threads.

## Compare and exchange

What if you want more than adding, for example "keep the largest value"? You read, calculate, and then write **only if nobody changed it in the meantime**. If somebody did, try again.

```rust run type
use std::sync::atomic::{AtomicI32, Ordering};
use std::thread;

fn keep_max(best: &AtomicI32, new: i32) {
    let mut now = best.load(Ordering::Relaxed);
    while new > now {
        match best.compare_exchange_weak(now, new, Ordering::Relaxed, Ordering::Relaxed) {
            Ok(_) => return,
            Err(changed) => now = changed,      // someone was faster: look again
        }
    }
}

fn main() {
    let best = AtomicI32::new(0);
    thread::scope(|s| {
        for part in [[3, 9], [12, 4], [7, 8]] {
            let best = &best;
            s.spawn(move || part.into_iter().for_each(|n| keep_max(best, n)));
        }
    });
    println!("{}", best.load(Ordering::Relaxed));
}
```

This pattern is called a **CAS loop**, from "compare and swap". (`fetch_max` exists already. The point here is the pattern.) The `_weak` version may fail now and then without a reason. In a loop that does no harm, and on some processors it is faster.

## The surprise: order

Both your compiler and your processor change the order of reads and writes, as long as a **single** thread cannot notice. A second thread can.

::: predict One thread fills in the data, then raises a flag. Can the other see the flag, but old data?
```rust plain
// thread A                          // thread B
DATA = 42;                           while !READY { }
READY = true;                        print(DATA);
```
---
With plain variables: yes. The processor may make `READY` visible before `DATA`, because the two have nothing to do with each other as far as it can tell. In safe Rust you cannot write this program at all, since it is a data race. With atomics, you must say which order matters.
:::

That is what `Ordering` is for. The most important pair is **Release** and **Acquire**.

- A `Release` store says: "everything I wrote **before** this must be visible to whoever sees it".
- An `Acquire` load says: "if I see that value, then I also see everything that came before it".

```rust run type
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::thread;

static DATA: AtomicU32 = AtomicU32::new(0);
static READY: AtomicBool = AtomicBool::new(false);

fn main() {
    let reader = thread::spawn(|| {
        while !READY.load(Ordering::Acquire) {
            std::hint::spin_loop();
        }
        DATA.load(Ordering::Relaxed)
    });

    DATA.store(42, Ordering::Relaxed);
    READY.store(true, Ordering::Release);
    println!("{}", reader.join().unwrap());
}
```

```sketch w=600 h=240 alt="Thread A writes DATA, then stores READY with Release. Thread B loads READY with Acquire and then reads DATA. The arrow from Release to Acquire carries all earlier writes with it."
text(14,26,'thread A',{size:20,c:'own'}); text(340,26,'thread B',{size:20,c:'ref'}); line(300,10,300,180,{c:'dim',dash:true});
box(14,42,240,44,'DATA = 42',{c:'own',fill:'own',mono:true,size:17,tc:'ink'}); box(14,104,240,44,'READY, Release',{c:'own',mono:true,size:17,tc:'ink'}); box(340,122,246,44,'READY, Acquire',{c:'ref',mono:true,size:17,tc:'ink'}); box(340,184,246,44,'read DATA',{c:'ref',fill:'ref',mono:true,size:17,tc:'ink'}); arrow([258,128],[334,142],{c:'mut',sw:3}); text(14,196,'the red arrow carries\nall earlier writes along',{size:18,c:'mut'})
```

## Which ordering should you use?

| Ordering | Use it for |
|---|---|
| `Relaxed` | counters and statistics, where nothing else depends on the value |
| `Release` with `Acquire` | handing data over: "it is ready now" |
| `AcqRel` | one step that does both, such as taking the last reference |
| `SeqCst` | when several atomics need one order that all threads agree on |

If you are unsure, `SeqCst` is the strictest and never wrong where a weaker one would be right. It can be slower. And if you are very unsure, use a `Mutex`. It does all of this for you.

::: trap Your laptop hides mistakes
Processors of the x86 family keep most of the order by themselves. A program with a wrong `Relaxed` may run there for years, and fail on an ARM chip, such as in a phone, a newer Mac or a robot. The crate **loom** tries out the possible orders in a test.
:::

::: exercise A stop button
A worker counts in a loop until `main` raises a `STOP` flag, and then returns how far it got. Which ordering is enough for the flag?
---
```rust run
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;

static STOP: AtomicBool = AtomicBool::new(false);

fn main() {
    let worker = thread::spawn(|| {
        let mut rounds = 0u64;
        while !STOP.load(Ordering::Relaxed) {
            rounds += 1;
        }
        rounds
    });
    thread::sleep(std::time::Duration::from_millis(20));
    STOP.store(true, Ordering::Relaxed);
    println!("worked: {}", worker.join().unwrap() > 0);
}
```
`Relaxed` is enough. The flag does not hand over any other data. The result travels through `join`, and that brings its own ordering.
:::

::: quiz What does a `Release` store promise?
- [ ] The value is written at once
- [x] Whoever sees it with `Acquire` also sees everything written before it
- [ ] No other thread may write
---
It is about the order of **other** writes, not about speed.
:::

::: quiz Which ordering fits a counter of visitors?
- [x] `Relaxed`
- [ ] `Acquire`
- [ ] `AcqRel`
---
The additions are never lost with any ordering. Nothing else depends on the exact moment.
:::

::: recap
- Atomics do a read and a write as one step.
- A CAS loop builds any update: read, calculate, exchange, repeat if someone was faster.
- `Release` and `Acquire` hand over data. `Relaxed` is for lonely counters.
- When in doubt, take a `Mutex`.
:::
