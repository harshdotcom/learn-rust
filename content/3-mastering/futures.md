---
title: Async from first principles
lead: A thread for every waiting customer is expensive. A future is a job that can stop in the middle and be picked up again later.
---
## The problem: mostly waiting

A server has 10,000 open connections. Nearly all of them are waiting: for the next message, for a disk, for a database. With one thread each, you need 10,000 stacks, and the system spends its time switching between them.

Think of a waiter. A bad one takes an order, stands in the kitchen until the food is ready, and only then goes to the next table. A good one takes the order, goes on to the next table, and comes back **when the bell rings**. One person serves the whole room.

```sketch w=600 h=215 alt="One thread per job: three lines, each mostly waiting. Async: one thread that does a little of each job in turn while the others wait."
text(14,22,'three threads, mostly waiting',{size:18,c:'soft'}); [[34,'own'],[62,'ref'],[90,'heap']].forEach(([y,c],i)=>{box(14,y,50,20,'',{c,fill:c}); line(66,y+10,214,y+10,{c:'dim',dash:true}); box(216+i*20,y,40,20,'',{c,fill:c})});
text(14,152,'one thread, never waiting',{size:18,c:'soft'}); [['own',50],['ref',50],['heap',50],['own',40],['ref',40],['heap',40]].reduce((x,[c,ww])=>{box(x,166,ww,24,'',{c,fill:c}); return x+ww+4},14); text(330,58,'waiting costs a\nwhole stack each',{size:18}); text(330,170,'waiting costs a\nfew bytes',{size:18})
```

That needs jobs that can **pause** and give the thread back. In Rust, such a job is called a **future**.

## One trait

```rust plain
pub trait Future {
    type Output;
    fn poll(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Self::Output>;
}

pub enum Poll<T> {
    Ready(T),
    Pending,
}
```

`poll` means "go on as far as you can". The future answers with either `Ready(result)`, or `Pending`: "I have to wait, ask me later". `Pin` and `Context` will be explained soon. Leave them aside for a moment.

Let us write a future by hand. It needs to be asked three times.

```rust run type
use std::future::Future;
use std::pin::{Pin, pin};
use std::task::{Context, Poll, Waker};

struct Countdown(u32);

impl Future for Countdown {
    type Output = &'static str;

    fn poll(mut self: Pin<&mut Self>, _cx: &mut Context<'_>) -> Poll<Self::Output> {
        if self.0 == 0 {
            return Poll::Ready("lift off");
        }
        println!("  {} to go, come back later", self.0);
        self.0 -= 1;
        Poll::Pending
    }
}

fn main() {
    let mut job = pin!(Countdown(2));
    let mut cx = Context::from_waker(Waker::noop());
    loop {
        println!("polling");
        if let Poll::Ready(answer) = job.as_mut().poll(&mut cx) {
            println!("{answer}");
            break;
        }
    }
}
```

There is no magic here: a struct that remembers where it was, and a method that continues. Between two polls, the thread is free to do anything else.

## async and await write it for you

Writing such structs by hand is tedious. `async` makes the compiler do it.

::: predict What does this print?
```rust run
async fn brew() -> &'static str {
    println!("brewing");
    "coffee"
}

fn main() {
    let job = brew();
    println!("ordered, {} bytes", size_of_val(&job));
}
```
---
"brewing" is never printed. Calling an `async fn` only **builds** the future. Nothing runs until somebody polls it. Like iterators, futures are lazy.
:::

`.await` means: poll this future. If it is `Pending`, then I am `Pending` too, and I will go on from here next time.

```rust plain
async fn breakfast() -> String {
    let water = boil().await;        // may pause here
    let egg = cook(water).await;     // and here
    format!("{egg} is ready")
}
```

The compiler turns this into an **enum with one case for each place where it can pause**. Each case holds the variables that are still needed there.

```sketch w=600 h=180 alt="A state machine: Start, then waiting for boil, then waiting for cook holding water, then Done."
const b=(x,t,s,c)=>{box(x,40,122,62,t,{c,fill:c,size:18,tc:'ink'}); text(x,128,s,{size:17,c:'soft'})}; b(10,'Start','',  'soft'); b(162,'waiting\nfor boil','','own'); b(314,'waiting\nfor cook','keeps: water','ref'); b(466,'Done','','ok'); [136,288,440].forEach(x=>arrow([x-2,71],[x+22,71])); text(10,24,'enum Breakfast',{mono:true,size:16,c:'soft'}); text(10,166,'each poll moves as far to the right as it can',{size:19,c:'soft'})
```

So a paused job costs only as many bytes as its largest state. There is no stack of its own. This is why one machine can hold hundreds of thousands of them.

## Who rings the bell?

In our loop above we asked again and again. That keeps the processor fully busy, like a waiter who runs to the kitchen every second. The `Context` solves it. It carries a **waker**. Before a future returns `Pending`, it gives a copy of the waker to whoever will know when to go on: a timer, a network driver, another thread. When the time has come, that one calls `waker.wake()`, and the future is polled again.

::: idea The contract
A future that returns `Pending` must have made sure that its waker will be called. If it forgets, nobody ever asks again, and the job sleeps for ever.
:::

In the [next lesson](@executor) you will write a waker and the loop that uses it.

## And what is Pin?

Look at the state machine again. An async function can hold a borrow across an `.await`:

```rust plain
let text = String::from("hello");
let word = &text[..];     // points into this same future
send(word).await;         // paused: both are stored in one struct
```

In this state the struct has a field that points to **another field of the same struct**. If you moved the struct, the pointer would still show the old place. In [structs that borrow](@lifetimes-structs) you learned that Rust normally forbids this kind of thing.

`Pin<&mut T>` is the solution: a pointer with the promise "the value behind this will not be moved any more, until it is dropped". `poll` demands a `Pin`, so a future can rely on it after the first poll. You make one with `pin!(future)` on the stack, or with `Box::pin(future)` on the heap.

For most types this makes no difference, because they do not point into themselves. They are `Unpin`, and `Pin` has no effect on them. `Countdown` above is such a type, and that is why `self.0 -= 1` was allowed.

::: exercise Two in turn
Write `struct Both<A, B>` as a future that polls two futures of type `Unpin` in turn, until both are done. Output: `()`. Test it with two `Countdown`s, and watch the lines mix.
---
```rust run
use std::future::Future;
use std::pin::{Pin, pin};
use std::task::{Context, Poll, Waker};

struct Countdown(&'static str, u32);

impl Future for Countdown {
    type Output = ();
    fn poll(mut self: Pin<&mut Self>, _cx: &mut Context<'_>) -> Poll<()> {
        if self.1 == 0 {
            return Poll::Ready(());
        }
        println!("{} {}", self.0, self.1);
        self.1 -= 1;
        Poll::Pending
    }
}

struct Both<A, B> {
    a: Option<A>,
    b: Option<B>,
}

impl<A, B> Future for Both<A, B>
where
    A: Future<Output = ()> + Unpin,
    B: Future<Output = ()> + Unpin,
{
    type Output = ();
    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<()> {
        if let Some(a) = &mut self.a
            && Pin::new(a).poll(cx).is_ready()
        {
            self.a = None;
        }
        if let Some(b) = &mut self.b
            && Pin::new(b).poll(cx).is_ready()
        {
            self.b = None;
        }
        if self.a.is_none() && self.b.is_none() { Poll::Ready(()) } else { Poll::Pending }
    }
}

fn main() {
    let mut both = pin!(Both { a: Some(Countdown("A", 2)), b: Some(Countdown("B", 3)) });
    let mut cx = Context::from_waker(Waker::noop());
    while both.as_mut().poll(&mut cx).is_pending() {}
}
```
Two jobs, one thread, no waiting. A finished future must not be polled again, and so each is replaced by `None`. This is what `join!` does in the async libraries. (`if let ... && ...` joins a pattern with a condition.)
:::

::: quiz What happens when you call an `async fn` and do nothing with the result?
- [ ] It runs in the background
- [x] Nothing. It only builds a future
- [ ] It blocks until it is done
---
Rust warns you: "futures do nothing unless you `.await` or poll them".
:::

::: quiz Why does `poll` need a `Pin`?
- [ ] For speed
- [x] A paused future may contain pointers to its own fields, so it must not move
- [ ] To lock the thread
---
After pinning, the address stays the same until the future is dropped.
:::

::: recap
- A future is a job that can be continued: `poll` returns `Ready` or `Pending`.
- `async` builds a state machine, and `.await` marks the places where it can pause.
- A waker says when it makes sense to ask again. `Pin` promises that the future stays where it is.
:::
