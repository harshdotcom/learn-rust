---
title: Threads
lead: Your computer can do many things at once. The rules you already know are exactly the ones that make this safe.
---
## The problem: one worker, eight desks

A modern processor has several **cores**. A program with one thread uses one of them, and the others wait. A **thread** is a separate line of work with its own stack. All threads of a program share the same heap.

```rust run type
use std::thread;

fn main() {
    let worker = thread::spawn(|| {
        let mut sum = 0u64;
        for n in 1..=1_000_000 {
            sum += n;
        }
        sum
    });

    println!("main keeps working");
    let answer = worker.join().unwrap();
    println!("the worker found {answer}");
}
```

`spawn` starts a thread and returns at once, with a handle. `join` waits for the end and gives you the result. It is a `Result`, because the thread may have panicked.

```sketch w=600 h=190 alt="Time runs to the right. main goes on. At spawn a second line begins, and at join the two meet again."
line(20,60,580,60,{c:'own',sw:3}); text(20,46,'main',{size:19,c:'own'}); arrow([140,62],[190,128],{c:'ref'}); line(190,130,430,130,{c:'ref',sw:3}); arrow([430,128],[476,66],{c:'ref'}); text(250,156,'the worker counts',{size:19,c:'ref'}); text(112,46,'spawn',{mono:true,size:16}); text(456,46,'join',{mono:true,size:16}); text(20,182,'if main ends first, the other threads are stopped',{size:18,c:'soft'})
```

## A thread may outlive its parent

::: predict Use a list from main inside the thread.
```rust fail=E0373
use std::thread;

fn main() {
    let data = vec![1, 2, 3];
    let worker = thread::spawn(|| {
        println!("{data:?}");
    });
    worker.join().unwrap();
}
```
---
The closure only borrows `data`. The compiler does not know how long the thread will run. It might still be running after `main` has freed the list. So a plain borrow is refused, and the message suggests `move`.
:::

With `move`, the thread owns what it uses.

```rust run type
use std::thread;

fn main() {
    let data = vec![1, 2, 3];
    let worker = thread::spawn(move || data.iter().sum::<i32>());
    println!("{}", worker.join().unwrap());
}
```

After that, `main` cannot use `data` any more, by the usual rule. So the two threads can never argue about it.

## Borrowing safely: scoped threads

Often you do want to lend, because you know that you will wait. `thread::scope` makes that knowledge visible: it does not return until every thread inside it has finished.

```rust run type
use std::thread;

fn main() {
    let numbers: Vec<u64> = (1..=1000).collect();
    let half = numbers.len() / 2;
    let (left, right) = numbers.split_at(half);

    let (a, b) = thread::scope(|s| {
        let a = s.spawn(|| left.iter().sum::<u64>());
        let b = s.spawn(|| right.iter().sum::<u64>());
        (a.join().unwrap(), b.join().unwrap())
    });

    println!("{a} + {b} = {}", a + b);
    println!("still mine: {} numbers", numbers.len());
}
```

No copies, no `move`, and the list is still yours afterwards.

## Give every core some work

```rust run
use std::thread;

fn count_primes(from: u32, to: u32) -> usize {
    (from..to)
        .filter(|n| *n > 1 && (2..).take_while(|d| d * d <= *n).all(|d| n % d != 0))
        .count()
}

fn main() {
    let limit = 20_000;
    let workers = 4;
    let step = limit / workers;

    let total: usize = thread::scope(|s| {
        let handles: Vec<_> = (0..workers)
            .map(|i| s.spawn(move || count_primes(i * step, (i + 1) * step)))
            .collect();
        handles.into_iter().map(|h| h.join().unwrap()).sum()
    });
    println!("{total} primes below {limit}");
}
```

::: trap A lazy mistake
If you wrote `.map(|i| s.spawn(...)).map(|h| h.join())` in one chain, each thread would be started and **finished** before the next one began. Iterators are lazy. The `collect` in the middle starts all of them first.
:::

`std::thread::available_parallelism()` tells you how many threads make sense. More threads than cores do not help with calculations. In everyday work, the crate **rayon** turns `.iter()` into `.par_iter()` and does all of this for you.

## Sending messages

Threads can also talk. A **channel** is a pipe with a sender and a receiver.

```rust run type
use std::sync::mpsc;
use std::thread;

fn main() {
    let (sender, receiver) = mpsc::channel();

    for id in 1..=2 {
        let sender = sender.clone();
        thread::spawn(move || {
            for step in 1..=2 {
                sender.send((id, step)).unwrap();
            }
        });
    }
    drop(sender);           // main will not send anything

    let mut got: Vec<(i32, i32)> = receiver.iter().collect();
    got.sort();             // the order of arrival is not fixed
    println!("{got:?}");
}
```

`mpsc` means "many producers, single consumer". `send` **moves** the value into the pipe, so the sender cannot touch it afterwards. The receiver's loop ends when all senders are gone. That is why `drop(sender)` matters: without it, the program would wait for ever.

::: idea A good habit
Do not communicate by sharing memory. Share memory by communicating. This saying comes from the Go community, and it fits Rust well: a value that has moved through a channel has one owner at every moment.
:::

::: exercise Longest word, in parallel
Split a `Vec<&str>` into chunks with `.chunks(2)`, find the longest word of each chunk in its own scoped thread, and then the longest of all.
---
```rust run
use std::thread;

fn main() {
    let words = vec!["ant", "elephant", "cat", "hippopotamus", "dog"];

    let best = thread::scope(|s| {
        let handles: Vec<_> = words
            .chunks(2)
            .map(|part| s.spawn(move || part.iter().max_by_key(|w| w.len())))
            .collect();
        handles
            .into_iter()
            .filter_map(|h| h.join().unwrap())
            .max_by_key(|w| w.len())
    });
    println!("{best:?}");
}
```
For five words, starting threads costs far more than it saves. Threads pay off when each has at least some milliseconds of work.
:::

::: quiz Why does `thread::spawn` insist on `move` here?
- [ ] Threads cannot read
- [x] The thread might still run after the variable is gone
- [ ] To make it faster
---
`thread::scope` proves that the thread ends in time, so it allows borrowing.
:::

::: quiz The receiver's loop never ends. What did you probably forget?
- [ ] `join`
- [x] To drop the original sender
- [ ] `sort`
---
As long as one sender exists, another message could still come.
:::

::: recap
- `spawn` starts a thread, `join` waits and brings back the result.
- `move` gives the thread its data. `thread::scope` lets it borrow.
- Channels move values from thread to thread, with one owner at every moment.
:::
