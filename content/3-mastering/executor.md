---
title: Write your own async runtime
lead: async needs somebody who polls. Build that somebody in about a hundred lines, and libraries like Tokio stop being a mystery.
---
## Three roles

```sketch w=600 h=235 alt="The executor takes a task from the queue and polls it. The task is pending and gives its waker to the timer. When the time is up, the timer wakes the task, which puts it back into the queue."
box(14,90,140,60,'queue',{c:'own',fill:'own',size:21,tc:'ink'}); box(230,14,150,60,'executor',{c:'ref',fill:'ref',size:21,tc:'ink'}); box(446,90,140,60,'task',{c:'heap',fill:'heap',size:21,tc:'ink'}); box(230,166,150,60,'timer',{c:'mut',fill:'mut',size:21,tc:'ink'});
arrow([110,86],[226,48],{bend:-.1}); arrow([384,48],[500,86],{bend:-.1}); arrow([500,154],[384,196],{bend:-.1}); arrow([226,196],[110,154],{bend:-.1}); text(120,48,'take',{size:18,c:'soft',anchor:'middle'}); text(476,42,'poll',{size:18,c:'soft'}); text(462,196,'"wake me"',{size:18,c:'soft'}); text(60,214,'wake: put back',{size:18,c:'soft'})
```

- An **executor** takes tasks from a queue and polls them.
- A **task** is a future plus the knowledge of how to get back into the queue.
- A **reactor** knows when something has happened. For us it is a simple timer. In a real runtime it is the operating system's network events.

## Step 1: run one future

The smallest executor runs a single future and puts the thread to sleep while it waits. A waker is made from any type with the trait `Wake`.

```rust run type
use std::future::Future;
use std::pin::pin;
use std::sync::Arc;
use std::task::{Context, Poll, Wake, Waker};
use std::thread::{self, Thread};

struct WakeThread(Thread);

impl Wake for WakeThread {
    fn wake(self: Arc<Self>) {
        self.0.unpark();
    }
}

fn block_on<F: Future>(future: F) -> F::Output {
    let mut future = pin!(future);
    let waker = Waker::from(Arc::new(WakeThread(thread::current())));
    let mut cx = Context::from_waker(&waker);
    loop {
        match future.as_mut().poll(&mut cx) {
            Poll::Ready(value) => return value,
            Poll::Pending => thread::park(),    // sleep until someone calls wake
        }
    }
}

async fn add(a: i32, b: i32) -> i32 {
    a + b
}

fn main() {
    let answer = block_on(async {
        let x = add(1, 2).await;
        add(x, 10).await
    });
    println!("{answer}");
}
```

`park` puts the thread to sleep, `unpark` wakes it up. If `unpark` comes first, then the next `park` returns at once, so no bell is ever missed.

## Step 2: something to wait for

A timer is a future that sets its waker to be called later. Ours simply starts a thread that sleeps. That is wasteful, and easy to read.

```rust src=mini-async/src/lib.rs region=sleep plain
```

Look at the order inside `poll`. It locks the state, checks whether the time is up, and stores the waker **while still holding the lock**. If it checked first and stored afterwards without the lock, then the timer could finish exactly in between, find no waker, and nobody would ever ring. This kind of error is called a **lost wake-up**.

It also stores a fresh waker on every poll, because the future may have moved to another task since the last time.

## Step 3: many tasks

```rust src=mini-async/src/lib.rs region=executor plain
```

- A task holds its future in a `Mutex<Option<...>>`. The `Option` lets us take the future out and drop it when it is done.
- `Pin<Box<dyn Future>>`: different async functions have different types, so we need `dyn` to keep them in one queue.
- **Waking a task means putting it back into the queue.** That one line is the heart of every runtime.
- `run` ends when the channel is closed. That happens when no task and no `Spawner` hold a sender any more.

## Try it

```rust src=mini-async/examples/kitchen.rs plain
```

```sh
$ cargo run --example kitchen
tea: water on
toast: bread in
toast: done
tea: done
one thread, about 0.3 seconds
```

The jobs need 0.3 and 0.2 seconds, and together they take only as long as the longer one, on a single thread.

## What a real runtime adds

| Ours | Tokio and others |
|---|---|
| one worker thread | many, and idle ones steal work from busy ones |
| one thread for each timer | one sorted structure for all timers |
| only timers | sockets, files, signals, through `epoll`, `kqueue` or IOCP |
| `spawn` returns nothing | a handle to wait for the result or to cancel |

The basic idea does not change: a queue, a poll, and a waker that puts the task back.

::: trap Never block inside async
`std::thread::sleep` in an async function puts the **whole worker** to sleep, and with it every task in the queue. The same goes for long calculations. Give the thread back at an `.await`, or move the work to a thread of its own.
:::

::: exercise Give it a result
Write a function `join_all` for futures that return `T`, which runs them side by side in **one** task and returns a `Vec<T>` in the original order. A tip: keep a `Vec<Pin<Box<dyn Future<Output = T>>>>` and a `Vec<Option<T>>`, and use `std::future::poll_fn`.
---
```rust src=mini-async/src/lib.rs region=join plain
```

`poll_fn` makes a future out of a closure. All futures share the same waker, so when one of them rings, all unfinished ones are asked. For a few futures this is fine. For thousands, the crate **futures** offers `FuturesUnordered`, which knows who rang.
:::

::: quiz What does `wake` do in an executor?
- [ ] It polls the future
- [x] It puts the task back into the queue
- [ ] It starts a thread
---
The executor polls later, when it is the task's turn.
:::

::: quiz One task calls `std::thread::sleep(5s)` on our executor. What happens to the others?
- [x] They all wait for five seconds
- [ ] They go on as usual
- [ ] They are cancelled
---
There is one worker, and it is asleep. Only an `.await` gives it back.
:::

::: recap
- Executor: a queue and a loop that polls. Waker: puts a task back into the queue.
- Store the waker before you let go of the lock, or a wake-up may be lost.
- Blocking calls stop every task on that thread.
:::
