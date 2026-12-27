---
title: Async in practice with Tokio
lead: You know what happens underneath. Now use the runtime that most Rust servers use, and learn the handful of habits that keep it healthy.
---
## Setting it up

```sh
$ cargo add tokio --features full
```

```rust run crate=tokio type
use std::time::Duration;
use tokio::time::sleep;

async fn fetch(name: &str, ms: u64) -> String {
    sleep(Duration::from_millis(ms)).await;     // stands for a slow network call
    format!("{name} after {ms} ms")
}

#[tokio::main]
async fn main() {
    let (a, b) = tokio::join!(fetch("map", 30), fetch("weather", 20));
    println!("{a}, {b}");
}
```

`#[tokio::main]` writes the `block_on` for you. `join!` runs several futures side by side in the **same** task, and waits for all of them. It is the `join_all` of the last lesson, for a fixed number of futures.

Note the difference. This runs them one **after** the other, and takes 50 milliseconds, not 30:

```rust plain
let a = fetch("map", 30).await;
let b = fetch("weather", 20).await;
```

## Tasks

`tokio::spawn` hands a future to the runtime as a task of its own. It may run on another thread, so it must be `Send + 'static`, like the closure for `thread::spawn`.

```rust run crate=tokio type
use std::time::Duration;
use tokio::time::sleep;

#[tokio::main]
async fn main() {
    let mut jobs = Vec::new();
    for id in 0..3u64 {
        jobs.push(tokio::spawn(async move {
            sleep(Duration::from_millis(10 * (3 - id))).await;
            id * id
        }));
    }
    for job in jobs {
        println!("{}", job.await.unwrap());
    }
}
```

::: predict Keep an Rc across an .await inside a task.
```rust fail=syntax crate=tokio
use std::rc::Rc;

async fn tick() {}

#[tokio::main]
async fn main() {
    tokio::spawn(async {
        let shared = Rc::new(5);
        tick().await;
        println!("{shared}");
    });
}
```
---
At an `.await` the task can move to another thread, and everything it still needs moves along. So all variables that live across an `.await` must be `Send`. The message names the variable and the `.await`. End the variable's life before it, with a block, or use `Arc`.
:::

The same happens with a `MutexGuard` of the standard library, and there it even prevents a real problem: a lock that is held while the task sleeps.

## Whichever comes first: select

`select!` waits for several futures, takes the first one that finishes, and **drops** the others.

```rust run crate=tokio type
use std::time::Duration;
use tokio::sync::mpsc;
use tokio::time::sleep;

#[tokio::main]
async fn main() {
    let (send, mut orders) = mpsc::channel::<&str>(8);
    tokio::spawn(async move {
        send.send("turn left").await.unwrap();
        sleep(Duration::from_millis(20)).await;
        send.send("stop").await.unwrap();
        sleep(Duration::from_millis(500)).await;
    });

    loop {
        tokio::select! {
            order = orders.recv() => match order {
                Some(text) => println!("order: {text}"),
                None => break,
            },
            _ = sleep(Duration::from_millis(100)) => {
                println!("no orders for a while, going to sleep");
                break;
            }
        }
    }
}
```

```sketch w=600 h=180 alt="select waits for two futures. The one that finishes first wins, and the other is dropped at its last await."
box(14,20,180,50,'orders.recv()',{c:'ok',fill:'ok',mono:true,size:17,tc:'ink'}); box(14,100,180,50,'sleep(100 ms)',{c:'dim',dash:true,mono:true,size:17,tc:'dim'}); oval(280,48,120,76,'select!',{c:'own',fill:'own',mono:true,size:17,tc:'ink'}); arrow([198,45],[278,76],{c:'ok'}); arrow([198,125],[278,98],{c:'dim',dash:true}); arrow([404,86],[450,86]); text(464,82,'the first one\nwins',{size:18}); text(214,168,'the loser is dropped',{size:18,c:'mut'})
```

::: trap A dropped future stops in the middle
Cancelling in Rust means dropping. The future ends at the `.await` where it was waiting, and nothing after that line runs. If it had read half of a message by then, that half is lost. The documentation of each Tokio method says whether it is **cancel safe**. `recv` on a channel is.
:::

`tokio::time::timeout(duration, future)` is a ready-made `select!` with a clock.

## Channels that push back

`mpsc::channel(8)` holds at most eight messages. If it is full, `send(...).await` waits. This is called **backpressure**: a fast sender automatically slows down to the speed of the receiver. Without a limit, the memory of a busy server grows until it falls over. Prefer channels with a limit.

| Channel | For |
|---|---|
| `mpsc` | many senders, one receiver |
| `oneshot` | a single answer to a question |
| `broadcast` | everyone gets every message |
| `watch` | only the newest value counts, such as a setting or a position |

## An echo server

```rust run crate=tokio type
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::net::{TcpListener, TcpStream};

async fn serve(stream: TcpStream) -> std::io::Result<()> {
    let (reader, mut writer) = stream.into_split();
    let mut lines = BufReader::new(reader).lines();
    while let Some(line) = lines.next_line().await? {
        writer.write_all(format!("echo: {line}\n").as_bytes()).await?;
    }
    Ok(())
}

#[tokio::main]
async fn main() -> std::io::Result<()> {
    let listener = TcpListener::bind("127.0.0.1:0").await?;
    let address = listener.local_addr()?;
    tokio::spawn(async move {
        while let Ok((stream, _)) = listener.accept().await {
            tokio::spawn(async move {
                if let Err(e) = serve(stream).await {
                    eprintln!("connection ended: {e}");
                }
            });
        }
    });

    // a small client, so that the example can test itself
    let mut client = TcpStream::connect(address).await?;
    client.write_all(b"hello\nworld\n").await?;
    let mut answers = BufReader::new(client).lines();
    for _ in 0..2 {
        println!("{}", answers.next_line().await?.unwrap_or_default());
    }
    Ok(())
}
```

One task for each connection. It reads like simple code for a single customer, and serves thousands.

## When not to use async

- **Calculating.** Async helps with waiting, not with computing. Use threads or `rayon`.
- **A handful of connections.** Threads are simpler, and are fine for dozens of them.
- **Blocking libraries.** Put them in `tokio::task::spawn_blocking(|| ...)`, which has its own threads.

If a program is mostly waiting for many things at once, async is the right tool.

::: exercise Ask with a time limit
Write `async fn ask(name: &str, ms: u64) -> Result<String, String>` that calls `fetch` and gives up after 50 ms with `timeout`. Call it for a fast and a slow source, side by side.
---
```rust run crate=tokio
use std::time::Duration;
use tokio::time::{sleep, timeout};

async fn fetch(name: &str, ms: u64) -> String {
    sleep(Duration::from_millis(ms)).await;
    format!("{name} answered")
}

async fn ask(name: &str, ms: u64) -> Result<String, String> {
    timeout(Duration::from_millis(50), fetch(name, ms))
        .await
        .map_err(|_| format!("{name} took too long"))
}

#[tokio::main]
async fn main() {
    let (a, b) = tokio::join!(ask("cache", 5), ask("archive", 2000));
    println!("{a:?}");
    println!("{b:?}");
}
```
The whole program takes 50 milliseconds, not two seconds. Everything that talks to the outside world should have a time limit.
:::

::: quiz Two `.await`s on two lines, one after the other. Do they run side by side?
- [ ] Yes, that is what async is for
- [x] No, the second one starts when the first is finished
- [ ] Only with several threads
---
Use `join!`, or `spawn`, to run them at the same time.
:::

::: quiz What does `select!` do with the futures that lose?
- [x] It drops them, so they stop at their last `.await`
- [ ] They go on in the background
- [ ] It waits for them as well
---
That is why you need to know which operations are cancel safe.
:::

::: recap
- `join!` for a few at once, `spawn` for independent tasks, `select!` for the first to finish.
- What lives across an `.await` in a spawned task must be `Send`.
- Give channels a limit and every request a deadline.
- Async is for waiting. Threads are for calculating.
:::
