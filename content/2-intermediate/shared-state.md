---
title: Sharing data between threads
lead: Sometimes many threads must change the same thing. A Mutex makes them take turns, and Rust makes it impossible to forget.
---
## The problem: two people, one whiteboard

Two threads want to add one to a counter. That sounds like one step, and it is three: read, add, write. If they mix, one of the additions is lost.

```sketch w=600 h=235 alt="Thread A reads 5, thread B reads 5, A writes 6, B writes 6. Two additions, but the counter only went up by one."
text(14,40,'thread A',{size:20,c:'own'}); text(14,110,'thread B',{size:20,c:'mut'}); arrow([110,150],[586,150],{c:'soft'}); text(536,172,'time',{size:17,c:'soft'});
box(120,14,100,44,'read 5',{c:'own',fill:'own',size:18,tc:'ink'}); box(180,84,100,44,'read 5',{c:'mut',fill:'mut',size:18,tc:'ink'}); box(310,14,100,44,'write 6',{c:'own',fill:'own',size:18,tc:'ink'}); box(430,84,100,44,'write 6',{c:'mut',fill:'mut',size:18,tc:'ink'}); text(14,212,'two additions, and the result is 6, not 7',{size:21,c:'mut'})
```

This is a **data race**. In C++ it compiles, works on your laptop, and fails once a week in production. Rust refuses to build it.

## Mutex: one at a time

A **mutex** ("mutual exclusion") is a room with one key. To touch what is inside, you take the key. Everybody else waits.

```rust run type
use std::sync::Mutex;
use std::thread;

fn main() {
    let counter = Mutex::new(0);

    thread::scope(|s| {
        for _ in 0..4 {
            s.spawn(|| {
                for _ in 0..1000 {
                    let mut n = counter.lock().unwrap();
                    *n += 1;
                }   // `n` is dropped here, and the key goes back
            });
        }
    });

    println!("{}", counter.lock().unwrap());
}
```

Look at what is different from other languages. The number is **inside** the mutex. There is no other way to reach it than through `lock()`. So you cannot forget to lock. And the key goes back by itself, because `lock` returns a guard that unlocks when it is dropped.

(`lock()` returns a `Result`, because another thread may have panicked while it held the key. This is called poisoning. Most programs use `unwrap` here: if one thread crashed in the middle of a change, it is better to stop.)

## Arc: many owners across threads

Scoped threads can borrow the mutex. Threads made with `spawn` cannot, because they may outlive you. They need shared ownership. You know `Rc`:

::: predict Give an Rc to a thread.
```rust fail=E0277
use std::rc::Rc;
use std::sync::Mutex;
use std::thread;

fn main() {
    let counter = Rc::new(Mutex::new(0));
    let c = Rc::clone(&counter);
    let t = thread::spawn(move || {
        *c.lock().unwrap() += 1;
    });
    t.join().unwrap();
    println!("{}", counter.lock().unwrap());
}
```
---
`Rc` counts its owners with an ordinary number. Two threads changing that number would be the very data race from above. The compiler knows this and says: `Rc` cannot be sent between threads safely. How it knows is the topic of the [next lesson](@send-sync).
:::

`Arc`, **atomically** reference counted, uses a counter that is safe for threads. It costs slightly more, so the two types are separate.

```rust run type
use std::sync::{Arc, Mutex};
use std::thread;

fn main() {
    let log = Arc::new(Mutex::new(Vec::new()));
    let mut workers = Vec::new();

    for id in 0..3 {
        let log = Arc::clone(&log);
        workers.push(thread::spawn(move || {
            log.lock().unwrap().push(id * 10);
        }));
    }
    for w in workers {
        w.join().unwrap();
    }

    let mut entries = log.lock().unwrap().clone();
    entries.sort();
    println!("{entries:?}");
}
```

| One thread | Many threads |
|---|---|
| `Rc<T>` | `Arc<T>` |
| `RefCell<T>` | `Mutex<T>` or `RwLock<T>` |
| `Cell<u32>` | `AtomicU32` |

## Hold the key for a short time

While you hold the lock, everybody waits. So calculate first, then lock, change, and let go.

```rust run
use std::sync::Mutex;

fn slow_work(n: u32) -> u32 {
    n * n
}

fn main() {
    let results = Mutex::new(vec![]);

    let value = slow_work(12);              // no lock held here
    results.lock().unwrap().push(value);    // locked only for this line

    {
        let mut r = results.lock().unwrap();
        r.push(1);
        r.push(2);
    }                                       // released here
    println!("{:?}", results.lock().unwrap());
}
```

::: trap Two keys: the deadlock
Thread A holds key 1 and waits for key 2. Thread B holds key 2 and waits for key 1. Both wait for ever. Rust does **not** prevent this. It is not a memory error, only a very quiet program.

To avoid it: always take locks in the same order, hold one at a time if you can, and do not call unknown code while you hold one. Locking the same `Mutex` twice in one thread is a deadlock (or a panic) too.
:::

## RwLock: many readers or one writer

This name should sound familiar. `RwLock` is the borrow rule as a lock. Any number of threads may read at once, or one may write. It helps when reading is frequent and takes time, and writing is rare. For very short steps, a `Mutex` is usually just as fast.

```rust run
use std::sync::RwLock;

fn main() {
    let map = RwLock::new(vec!["hall", "kitchen"]);
    {
        let a = map.read().unwrap();
        let b = map.read().unwrap();        // a second reader is fine
        println!("{} {}", a.len(), b[0]);
    }
    map.write().unwrap().push("garage");
    println!("{}", map.read().unwrap().len());
}
```

## Something made once, used by all

For a value that every part of the program needs, such as settings, use `OnceLock` or `LazyLock`. It is made on first use, only once, even if ten threads ask at the same moment.

```rust run
use std::sync::LazyLock;

static WORDS: LazyLock<Vec<&'static str>> = LazyLock::new(|| {
    println!("loading");
    vec!["left", "right"]
});

fn main() {
    println!("start");
    println!("{}", WORDS.len());
    println!("{}", WORDS[0]);
}
```

::: exercise Word count with four hands
Count words in several texts, one thread for each, with a shared `Mutex<HashMap<String, usize>>`. Then improve it: let each thread count into its own map, and lock only once to merge.
---
```rust run
use std::collections::{BTreeMap, HashMap};
use std::sync::Mutex;
use std::thread;

fn main() {
    let texts = ["a b a", "b c", "a c c"];
    let total: Mutex<HashMap<String, usize>> = Mutex::new(HashMap::new());

    thread::scope(|s| {
        for text in texts {
            let total = &total;
            s.spawn(move || {
                let mut mine: HashMap<&str, usize> = HashMap::new();
                for w in text.split(' ') {
                    *mine.entry(w).or_default() += 1;
                }
                let mut all = total.lock().unwrap();     // one lock per thread
                for (w, n) in mine {
                    *all.entry(w.to_string()).or_default() += n;
                }
            });
        }
    });

    let sorted: BTreeMap<_, _> = total.into_inner().unwrap().into_iter().collect();
    println!("{sorted:?}");
}
```
`into_inner` takes the map out of the mutex without locking. That is safe, because owning the mutex proves that no one else has it.
:::

::: quiz What stops you from reading the number without the lock?
- [ ] A comment in the documentation
- [x] The number is inside the `Mutex`, and `lock` is the only way in
- [ ] The operating system
---
The rule is part of the type, so the compiler checks it everywhere.
:::

::: quiz Which problem can still happen in safe Rust?
- [ ] A data race
- [ ] Use after free
- [x] A deadlock
---
Rust prevents memory errors. A program that waits for ever is not one.
:::

::: recap
- `Mutex<T>` holds the data and gives it out one at a time. The guard unlocks when dropped.
- `Arc` shares ownership across threads. `Rc` stays in one.
- Hold locks briefly and in a fixed order.
:::
