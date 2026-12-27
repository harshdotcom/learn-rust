---
title: Project: a web server from nothing
lead: Sockets, a protocol, a thread pool, a router and an orderly stop. No crates. This is the whole course in one program.
---
## What you are building

```sh
$ cargo run
listening on http://127.0.0.1:7878
```

and in a second terminal:

```sh
$ curl -d "learn atomics" localhost:7878/notes
saved as 1
$ curl localhost:7878/notes
1. learn atomics
$ curl localhost:7878/notes/9
no such note
```

```sketch w=600 h=235 alt="A visitor connects. The listener accepts and puts the job into a queue. Four workers take jobs. Each reads the request, asks the router, and writes the response."
box(10,80,96,60,'visitor',{c:'soft',size:19,tc:'ink'}); box(140,80,96,60,'listener',{c:'own',fill:'own',size:19,tc:'ink'}); box(270,80,86,60,'queue',{c:'heap',fill:'heap',size:19,tc:'ink'}); [8,64,120,176].forEach((y,i)=>{box(390,y,86,44,'worker',{c:'ref',fill:'ref',size:17,tc:'ink'}); arrow([360,110],[386,y+22],{c:'soft'})}); box(510,80,80,60,'router',{c:'mut',fill:'mut',size:18,tc:'ink'}); arrow([110,110],[136,110]); arrow([240,110],[266,110]); [30,86,142,198].forEach((y,i)=>arrow([480,y],[506,98+i*8])); text(10,214,'one thread accepts, four do the work',{size:19,c:'soft'})
```

There are five files. Each has one task, and only `main.rs` knows about notes.

| File | Knows about |
|---|---|
| `http.rs` | bytes and the protocol |
| `pool.rs` | threads and jobs |
| `router.rs` | paths and handlers |
| `lib.rs` | connections, and stopping |
| `main.rs` | what this server is for |

## 1. The protocol

HTTP/1.1 is text. A request looks like this, with `\r\n` at the end of each line:

```text
POST /notes HTTP/1.1
Host: localhost:7878
Content-Length: 13

learn atomics
```

```rust src=server/src/http.rs region=request plain
```

Three decisions here deserve a look.

- **`read` takes `impl BufRead`**, and not a socket. So the tests can pass in a `&[u8]`. No network is needed to test the parser.
- **Everything has a limit.** Never trust what comes from outside. Without `MAX_LINE`, one visitor could send an endless line and fill your memory. Without `MAX_BODY`, a single false number in `Content-Length` would allocate gigabytes.
- **The errors are an enum**, and `?` turns `io::Error` into it, through `From`.

```rust src=server/src/http.rs region=response plain
```

```rust src=server/src/http.rs region=tests plain
```

## 2. The thread pool

Starting a thread for each visitor would let 10,000 visitors start 10,000 threads. A pool has a fixed number, and the rest of the jobs wait in a queue.

```rust src=server/src/pool.rs region=pool plain
```

- A `Job` is a `Box<dyn FnOnce() + Send>`: any closure, called once, on another thread. Each word in this type is one of your lessons.
- The receiver of a channel is not `Sync`, so the workers share it in an `Arc<Mutex<...>>`.
- **Look at `next`.** `let next = jobs.lock()....recv();` keeps the guard only until the end of the line. If you wrote `while let Ok(job) = jobs.lock().unwrap().recv() { job() }`, the guard would live through the whole loop body, and only one worker could ever be busy. This is a famous trap.
- `Drop` closes the queue first and joins afterwards. In the other order it would wait for ever.

```rust src=server/src/pool.rs region=tests plain
```

## 3. The router

```rust src=server/src/router.rs region=router plain
```

The handlers have different types, because each closure has its own. So they are stored as `Box<dyn Fn>`. `Send + Sync` is needed since several workers use the same router at once.

`matches` borrows from `path`, and the result borrows from it too, not from the pattern. That is what `'p` says.

## 4. Accepting, and stopping

```rust src=server/src/lib.rs region=serve plain
```

Stopping is the difficult part of many servers. `accept` waits until somebody comes, so a flag alone would not be noticed. The trick is to set the flag, and then to **visit yourself once**. After that, `run` leaves the loop, the pool is dropped, and its `Drop` waits until all accepted requests are answered.

Do you see the `Release` and `Acquire`? The flag hands over no other data, so `Relaxed` would be enough. The stronger order costs nothing here, and is easier to defend in a review.

The timeouts are important as well. Without them, a visitor who connects and says nothing blocks a worker for ever. Four of them, and your server is dead.

## 5. The application

```rust src=server/src/main.rs region=main plain
```

An `RwLock` fits: many read, few write. Each closure owns its own `Arc`.

## 6. Test it over a real connection

```rust src=server/tests/over_the_wire.rs plain
```

Port 0 means "give me any free port", so tests can run side by side. The handler `/broken` panics on purpose, and the tests after it prove that the server survived.

::: exercise Take it further
Choose what interests you most.

1. **Keep-alive.** Answer several requests on one connection. When do you close it?
2. **Files.** Serve a folder. How do you prevent a request for `/../../etc/passwd`?
3. **JSON.** Return the notes with `serde_json`.
4. **Async.** Rebuild it with [Tokio](@tokio), or on your [own runtime](@executor). Which files stay the same?
5. **Measure.** Try it with a tool such as `oha` or `wrk`. Where is the time going?
---
For number 2: do not try to clean the text. Join the path to your folder, call `canonicalize()` on it, and check with `starts_with` that the result is still inside your folder. An attacker always knows one more way to write `..` than you do.

For number 4: `http.rs` needs a new way to read, `pool.rs` disappears, and `router.rs` can stay if the handlers do not wait for anything. That is the reward for keeping the parts separate.
:::

::: trap This server is for learning
It has no encryption, and it does not know all the rules of HTTP. For real use, take **axum** or **hyper**. Now you can read their code.
:::

::: quiz Why may only the line with `recv` hold the lock?
- [x] Otherwise one worker would keep the queue locked during its whole job
- [ ] `recv` needs no lock
- [ ] To avoid poisoning
---
Then all others would wait, and four workers would be as slow as one.
:::

::: quiz Why does the parser have limits for lines, headers and body?
- [ ] HTTP demands it
- [x] The size comes from a stranger, who could otherwise use up your memory
- [ ] To be faster
---
Every number from outside is a wish and not a fact.
:::

::: recap You have finished the third sprint. You can now
- say what every part of a program costs, down to the byte and the instruction,
- write small, proven `unsafe` code behind a safe wall,
- build a lock, a runtime, a macro and a server, and so read those of others,
- and choose the simple solution, because you know the complicated one.
:::
