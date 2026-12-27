---
title: Send and Sync
lead: How does Rust know that Rc must not cross to another thread? Two tiny traits, without a single method, carry the whole idea.
---
## Two questions about every type

For threads, only two questions matter.

- **May I give this value to another thread?** If so, the type is `Send`.
- **May several threads look at it at the same time?** If so, it is `Sync`.

```sketch w=600 h=210 alt="Send: the value moves to another thread. Sync: two threads hold a reference to the same value at once."
text(14,28,'Send: hand it over',{size:21}); box(14,50,90,56,'A',{c:'soft',size:20,tc:'ink'}); box(190,50,90,56,'B',{c:'soft',size:20,tc:'ink'}); arrow([108,78],[186,78],{c:'own'}); text(128,66,'T',{mono:true,size:18,c:'own'});
text(330,28,'Sync: look at it together',{size:21}); box(330,50,70,56,'A',{c:'soft',size:20,tc:'ink'}); box(516,50,70,56,'B',{c:'soft',size:20,tc:'ink'}); box(424,120,70,46,'T',{c:'own',fill:'own',mono:true,size:19,tc:'ink'}); arrow([370,108],[420,140],{c:'ref'}); arrow([548,108],[498,140],{c:'ref'}); text(14,196,'T is Sync exactly when &T is Send',{size:19,c:'soft'})
```

Both are traits with no methods. They are labels, called **marker traits**. `thread::spawn` asks for `Send` in its bounds, and that one word is what refused your `Rc`.

## You get them for free

You nearly never write these traits yourself. The compiler works them out. A struct is `Send` if all its fields are `Send`, and the same goes for `Sync`. They are therefore called **auto traits**.

```rust run type
use std::sync::{Arc, Mutex};

struct Robot {
    name: String,
    position: Arc<Mutex<(f64, f64)>>,
}

fn must_be_send<T: Send>(_: &T) {
    println!("ok to give away");
}
fn must_be_sync<T: Sync>(_: &T) {
    println!("ok to share");
}

fn main() {
    let r = Robot { name: "Bolt".into(), position: Arc::new(Mutex::new((0.0, 0.0))) };
    must_be_send(&r);
    must_be_sync(&r);
    println!("{} {:?}", r.name, r.position.lock().unwrap());
}
```

::: predict Add one Rc deep inside. Who notices?
```rust fail=E0277
use std::rc::Rc;

struct Label {
    text: Rc<String>,
}

struct Robot {
    label: Label,
}

fn must_be_send<T: Send>(_: &T) {}

fn main() {
    let r = Robot { label: Label { text: Rc::new("Bolt".into()) } };
    must_be_send(&r);
    println!("{}", r.label.text);
}
```
---
The compiler does, and it shows the path: `Robot` contains `Label`, and that contains `Rc<String>`. One field, three levels down, decides for the whole type. No human review would be as reliable.
:::

## Who is what?

| Type | Send | Sync | Why |
|---|---|---|---|
| `i32`, `String`, `Vec<T>` | yes | yes | plain data |
| `Rc<T>` | no | no | its counter is not safe for threads |
| `Arc<T>` | yes, if `T` is both | yes, if `T` is both | safe counter, but it shares `T` |
| `Cell<T>`, `RefCell<T>` | yes | no | changes through `&`, without a lock |
| `Mutex<T>` | yes, if `T: Send` | yes, if `T: Send` | the lock makes sharing safe |
| `MutexGuard<T>` | no | yes, if `T: Sync` | must unlock in the thread that locked |

Look at `Mutex` once more. It turns something that may be **sent** into something that may be **shared**. That is its whole purpose, written in types.

And why does `Arc<RefCell<T>>` not work across threads? `Arc` gives many threads a `&RefCell`, which needs `RefCell` to be `Sync`, and it is not. The compiler follows the same reasoning that you would.

## No special rules in the language

This is worth a moment. The compiler has no built-in knowledge about threads. `thread::spawn` is an ordinary library function. All the safety comes from things you already know:

- Ownership: a moved value has one user.
- Borrowing: many readers or one writer.
- Traits: `Send` and `Sync` as bounds.

The three together exclude data races. The Rust community calls this **fearless concurrency**.

::: deep Writing Send by hand
If you build a type from raw pointers, the compiler cannot judge it, so it is neither `Send` nor `Sync`. If you are sure, you can promise it yourself: `unsafe impl Send for MyType {}`. The word `unsafe` says that now you carry the proof. You will do this in [Sprint 3](@spin-lock).
:::

::: exercise Predict four answers
Which of these can be moved into `thread::spawn`?

1. `Vec<Rc<i32>>`
2. `Arc<Mutex<Vec<i32>>>`
3. `Arc<Cell<i32>>`
4. `std::sync::mpsc::Receiver<i32>`

Check each with the function `must_be_send`.
---
1. No, because of the `Rc` inside.
2. Yes.
3. No. `Arc<T>` is only `Send` if `T` is also `Sync`, and `Cell` is not.
4. Yes. A receiver may move to another thread. It is not `Sync`, though, so two threads cannot use one receiver at the same time.

```rust run
use std::sync::{Arc, Mutex, mpsc::Receiver};

fn must_be_send<T: Send>() -> &'static str {
    "yes"
}

fn main() {
    println!("{}", must_be_send::<Arc<Mutex<Vec<i32>>>>());
    println!("{}", must_be_send::<Receiver<i32>>());
}
```
:::

::: quiz What does it mean that a type is `Sync`?
- [ ] It locks itself
- [x] References to it may be used from several threads at once
- [ ] It is copied to each thread
---
`T: Sync` says the same as `&T: Send`.
:::

::: quiz Who decides that your struct is `Send`?
- [x] The compiler, from its fields
- [ ] You, with `derive`
- [ ] The operating system
---
Every field must be `Send`. One exception is enough to change the answer.
:::

::: recap
- `Send`: may move to another thread. `Sync`: may be shared by reference.
- Both are worked out from the fields.
- Freedom from data races follows from ownership, borrowing and these two traits.
:::
