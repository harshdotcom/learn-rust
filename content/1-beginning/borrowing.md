---
title: Borrowing
lead: Most of the time you do not want to give a value away. You want to let someone look at it. A reference does exactly that.
---
## The problem: giving away too much

In the last lesson, printing a name with a function meant losing the name. You could clone it, or hand it back each time. Neither is pleasant. In real life you would **lend** it.

```rust run type
fn main() {
    let name = String::from("Asha");
    greet(&name);
    println!("bye {name}");
}

fn greet(who: &String) {
    println!("hello {who}");
}
```

`&name` makes a **reference**: a pointer to `name` that does not own it. Making one is called **borrowing**. The type `&String` says "a borrowed String".

```sketch w=600 h=270 alt="name in main owns the letters on the heap. who in greet is a blue arrow pointing at name. It owns nothing."
mem({frames:[{name:'main',vars:[['name',[['ptr','own:h'],['len','4'],['cap','4']],{c:'own'}]]},{name:'greet',vars:[['who','ref:name',{note:'borrows'}]]}],heap:[{id:'h',cells:[...'Asha'],cw:34}]}); text(312,150,'yellow owns,\nblue only looks',{size:19,c:'soft'})
```

When `greet` ends, its reference goes away. Nothing is freed, because the reference never owned anything. The owner is still `main`.

::: idea Two ways to pass a value
`fn f(x: String)` says **give it to me**. `fn f(x: &String)` says **let me look**. You can read what a function will do with your value from its first line.
:::

## Looking is not changing

::: predict Can a function change something it only borrowed?
```rust fail=E0596
fn main() {
    let name = String::from("Asha");
    add_title(&name);
    println!("{name}");
}

fn add_title(who: &String) {
    who.push_str(" the brave");
}
```
---
No. A plain `&` reference is for reading only. That is a promise to the owner: "I lent it to you, and it will be the same when I look again". To allow changes, you need a different kind of reference, which is the [next lesson](@mutable-borrowing).
:::

## Many readers are fine

Any number of people can read the same page at the same time. So you can have as many `&` references as you like.

```rust run
fn main() {
    let page = String::from("chapter one");
    let ben = &page;
    let chen = &page;
    println!("{ben}, {chen}, {page}");
}
```

## A reference can never outlive its owner

What if the owner goes away while someone still holds a reference? The reference would point at freed memory. That is called a **dangling** pointer, and in C it is one of the most common serious bugs.

::: predict The inner block ends. Who still has the value?
```rust fail=E0597
fn main() {
    let view;
    {
        let word = String::from("gone");
        view = &word;
    }
    println!("{view}");
}
```
---
`word` is freed at the inner `}`. `view` would then point at nothing. The compiler compares how long each one lives, and stops you. The message says it in plain words: `word` does not live long enough.
:::

```sketch w=600 h=210 alt="Two bars on a time line. word lives for a short time. view is used later, after word has ended, and that part is marked with a red cross."
arrow([16,186],[584,186],{c:'soft'}); text(500,176,'time',{size:18,c:'soft'});
box(90,24,250,44,'word is alive',{c:'own',fill:'own',tc:'ink',size:19}); box(180,92,340,44,'',{c:'ref',fill:'ref'}); text(200,120,'view looks',{size:19}); line(340,14,340,160,{c:'mut',dash:true}); text(350,48,'freed here',{size:18,c:'mut'}); text(356,120,'at what?',{size:19,c:'mut'}); cross(470,114,13)
```

The same goes for functions. You cannot return a reference to a local variable, because the tray it lives on is about to be removed. Return the value itself, and ownership moves out safely.

```rust fail=E0106
fn main() {
    let text = make();
    println!("{text}");
}

fn make() -> &String {
    let s = String::from("hi");
    &s
}
```

The error talks about a "lifetime". That word gets its own lesson in [Sprint 2](@lifetimes). For now, take the advice in the last `help`: return `String`.

## Following a reference

A reference is an address. To reach the value behind it, put `*` in front. This is called **dereferencing**.

```rust run
fn main() {
    let x: i32 = 5;
    let r = &x;
    println!("{}", *r + 1);
    println!("{}", r.pow(2));    // a dot follows the reference for you
    println!("{}", *r == 5);
}
```

You will not need `*` often. The dot and `println!` follow references by themselves.

::: exercise Count without taking
Write `total(items: &Vec<i32>) -> i32`, so that the list can still be printed afterwards. Loop with `for i in items`.
---
```rust run
fn main() {
    let list = vec![1, 2, 3];
    let sum = total(&list);
    println!("{list:?} adds up to {sum}");
}

fn total(items: &Vec<i32>) -> i32 {
    let mut sum = 0;
    for i in items {
        sum += i;
    }
    sum
}
```
Looping over a borrowed list gives you a reference to each item, so nothing is moved out. `sum += i` works because Rust can add a borrowed number to a number.
:::

::: quiz What does a function get when you call `show(&text)`?
- [ ] A full copy of the text
- [ ] Ownership of the text
- [x] The address of the text, for reading
---
Only an address is passed, so lending is cheap, however long the text is.
:::

::: quiz What happens to the value when a reference goes out of scope?
- [x] Nothing, a reference does not own it
- [ ] It is freed
- [ ] It moves back to `main`
---
Only the owner frees. A borrower just stops looking.
:::

::: recap
- `&x` lends `x` for reading. The owner keeps it.
- Any number of readers may look at once.
- A reference may never outlive the value it points to, and the compiler checks this.
:::
