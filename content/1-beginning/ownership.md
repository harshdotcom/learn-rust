---
title: Ownership
lead: Every value has one owner. When the owner goes away, the value is freed. Three short rules replace the garbage collector.
---
## The problem, once more

Heap memory must be given back exactly once, after the last use. People forget. Rust gives the job to something that never forgets: the closing brace `}`.

::: idea The three rules
1. Every value has an **owner**: a variable that is responsible for it.
2. There is only **one** owner at a time.
3. When the owner goes out of scope, the value is **dropped**: its memory is freed.
:::

A **scope** is the part of the code where a name exists, normally from its `let` to the `}` of the block it is in.

::: trace A value lives and dies with its owner
```rust run
fn main() {
    println!("start");
    {
        let word = String::from("hi");
        println!("{word}");
    }
    println!("end");
}
```
@ 2 | Nothing on the heap yet.
```sketch w=600 h=190 alt="An empty frame main and an empty heap."
mem({frames:[{name:'main',vars:[]}],heap:[]}); text(312,20,'heap',{c:'dim',size:18}); text(312,70,'(empty)',{size:18,c:'dim'})
```
@ 4 | `word` is made. It owns two bytes on the heap.
```sketch w=600 h=190 alt="word owns the letters h and i on the heap."
mem({frames:[{name:'main',vars:[['word',[['ptr','own:h'],['len','2'],['cap','2']],{c:'own'}]]}],heap:[{id:'h',cells:['h','i'],cw:34}]})
```
@ 6 | The inner block ends, so `word` goes out of scope. Rust frees the heap memory right here.
```sketch w=600 h=190 alt="word is gone and its heap memory has been freed."
mem({frames:[{name:'main',vars:[['word',[['ptr','own:h'],['len','2'],['cap','2']],{gone:true,goneText:'gone'}]]}],heap:[{id:'h',dead:true,y:66,text:'freed'}]})
```
:::

You did not write "free". You will never write it. The compiler sees where each owner's scope ends, and puts the cleaning code in that place. There is nothing to search for while the program runs, so there is no collector.

## See it happen

You can watch the moment of dropping. The next program defines a type that prints a line when it is dropped. You have not learned `struct` and `impl` yet, so just read the output.

```rust run
struct Noisy(&'static str);

impl Drop for Noisy {
    fn drop(&mut self) {
        println!("  dropping {}", self.0);
    }
}

fn main() {
    let _a = Noisy("a");
    let _b = Noisy("b");
    {
        let _c = Noisy("c");
        println!("inner block ends");
    }
    println!("main ends");
}
```

Two things to notice. `c` is dropped at the end of **its** block, before `main` ends. And `b` goes before `a`: the last one made is the first one dropped, like taking plates off a pile. That order is safe, because a later value may depend on an earlier one.

## Why only one owner?

Suppose two variables owned the same letters. At the closing brace both would free them. The second time, that memory may already belong to something else.

```sketch w=600 h=240 alt="Two variables, a and b, both with owner arrows to the same letters, marked with a red cross: both would free the same memory."
mem({frames:[{name:'main',vars:[['a','own:h',{note:'owner'}],['b','own:h',{note:'owner'}]]}],heap:[{id:'h',cells:['h','i'],cw:34}]}); cross(274,74,15); text(12,180,'both would free it at the end: a double free',{size:20,c:'mut'}); text(12,210,'so Rust does not allow this picture',{size:19,c:'soft'})
```

So what does `let b = a;` do, if there can be only one owner? That is the next lesson, and it is the one that surprises everybody.

## Not just memory

The same idea works for anything that must be given back: an open file, a network connection, a lock. In Rust a file closes when its owner goes out of scope. You cannot forget to close it. In C++ this idea is known as RAII. Rust builds the whole language on it.

::: exercise Where is it freed?
Mark the line where each `String` is freed.

```rust run
fn main() {
    let a = String::from("one");
    if a.len() > 2 {
        let b = String::from("two");
        println!("{a} {b}");
    }
    let c = String::from("three");
    println!("{a} {c}");
}
```
---
`b` is freed at the `}` that closes the `if`. At the end of `main`, `c` is freed first and then `a`, in the reverse of the order they were made.
:::

::: quiz When is the memory of a `String` freed?
- [ ] When the garbage collector next runs
- [x] When its owner goes out of scope
- [ ] When you call `free`
---
The compiler knows that place in advance, so it can put the cleaning code there.
:::

::: quiz `x` was made before `y` in the same block. Which is dropped first?
- [ ] `x`
- [x] `y`
- [ ] It depends on their size
---
Last made, first dropped. `y` may have been built using `x`, so `x` must last longer.
:::

::: recap
- One value, one owner. When the owner's scope ends, the value is dropped.
- You never free memory by hand, and nothing searches for it while the program runs.
- The same rule closes files, connections and locks.
:::
