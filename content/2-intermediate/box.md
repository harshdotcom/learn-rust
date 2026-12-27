---
title: Box and recursive types
lead: Box is the simplest smart pointer. It owns exactly one value on the heap, and it makes types possible that contain themselves.
---
## One value, on the heap

```rust run type
fn main() {
    let b = Box::new(5);
    println!("{}", *b + 1);
}   // the box is dropped here, and the heap memory is freed
```

```sketch w=600 h=130 alt="b on the stack is a pointer that owns the value 5 on the heap."
mem({frames:[{name:'main',vars:[['b','own:h',{note:'Box'}]]}],heap:[{id:'h',cells:['5'],cw:44}]})
```

It follows the ownership rules you know: one owner, moved by default, freed at the end of the scope. Putting a single number on the heap is useless, though. So when do you need a box?

1. **The type contains itself**, so its size cannot be known otherwise.
2. **The value is behind a trait**, as in `Box<dyn Sensor>`.
3. **The value is large**, and you want to move it without copying all of it.

## A type that contains itself

Think of a sum such as `(1 + 2) * 3`. An expression is a number, **or** two expressions with a sign between them.

::: predict Write it down directly.
```rust fail=E0072
enum Expr {
    Number(f64),
    Add(Expr, Expr),
}

fn main() {}
```
---
How many bytes does an `Expr` need? At least two `Expr`s. And each of those needs two more, and so on for ever. The compiler says "recursive type has infinite size" and suggests the solution.
:::

A box has a known size, one pointer, whatever it points to. It breaks the circle.

```rust run type
enum Expr {
    Number(f64),
    Add(Box<Expr>, Box<Expr>),
    Mul(Box<Expr>, Box<Expr>),
}

use Expr::{Add, Mul, Number};

fn eval(e: &Expr) -> f64 {
    match e {
        Number(n) => *n,
        Add(a, b) => eval(a) + eval(b),
        Mul(a, b) => eval(a) * eval(b),
    }
}

fn main() {
    let sum = Add(Box::new(Number(1.0)), Box::new(Number(2.0)));
    let all = Mul(Box::new(sum), Box::new(Number(3.0)));
    println!("{}", eval(&all));
}
```

```sketch w=600 h=265 alt="A tree. Mul at the top owns Add and Number 3. Add owns Number 1 and Number 2."
const b=(x,y,t,c)=>box(x,y,110,48,t,{c,fill:c,size:20,tc:'ink'}); b(260,10,'Mul','own'); b(130,104,'Add','own'); b(390,104,'3','heap'); b(50,200,'1','heap'); b(210,200,'2','heap');
arrow([290,60],[200,100],{c:'own'}); arrow([345,60],[430,100],{c:'own'}); arrow([165,154],[112,196],{c:'own'}); arrow([205,154],[256,196],{c:'own'}); text(340,196,'each arrow is a Box:\ndrop the top, and the\nwhole tree is freed',{size:18,c:'soft'})
```

`eval` calls itself for the smaller parts. This is called **recursion**. It ends because each part is smaller than the whole. Compilers, spreadsheets and calculators all work on trees like this one.

## A linked list

The classic example is a list where each item owns the next.

```rust run type
struct Node {
    value: i32,
    next: Option<Box<Node>>,
}

struct List {
    head: Option<Box<Node>>,
}

impl List {
    fn push(&mut self, value: i32) {
        let old = self.head.take();
        self.head = Some(Box::new(Node { value, next: old }));
    }

    fn pop(&mut self) -> Option<i32> {
        let node = self.head.take()?;
        self.head = node.next;
        Some(node.value)
    }
}

fn main() {
    let mut list = List { head: None };
    for v in [1, 2, 3] {
        list.push(v);
    }
    while let Some(v) = list.pop() {
        print!("{v} ");
    }
    println!();
}
```

`Option<Box<Node>>` means "maybe a next node". The key trick is `.take()`: it takes the value out of the `Option` and leaves `None` behind. You cannot simply move `self.head` out, because `self` is only lent to you, and it must stay whole.

::: trap Learn from linked lists, but rarely use them
In real programs, `Vec` beats a linked list nearly always. Its items sit side by side, and the processor reads ahead. In a linked list every step jumps to another place in memory.
:::

## An empty box costs nothing

```rust run
fn main() {
    println!("{}", size_of::<Box<i32>>());
    println!("{}", size_of::<Option<Box<i32>>>());
}
```

Both have the same size. A box is never address zero, so Rust uses zero to mean `None`. You get the safety of `Option` for the price of a null pointer.

::: exercise How deep is the tree?
Add `depth(e: &Expr) -> usize` for the expression type above. A `Number` has depth 1. Anything else is one more than its deeper side.
---
```rust run
enum Expr {
    Number(f64),
    Add(Box<Expr>, Box<Expr>),
    Mul(Box<Expr>, Box<Expr>),
}

use Expr::{Add, Mul, Number};

fn depth(e: &Expr) -> usize {
    match e {
        Number(_) => 1,
        Add(a, b) | Mul(a, b) => 1 + depth(a).max(depth(b)),
    }
}

fn main() {
    let n = |x| Box::new(Number(x));
    let e = Mul(Box::new(Add(n(1.0), n(2.0))), n(3.0));
    println!("{}", depth(&e));
}
```
`Add(a, b) | Mul(a, b)` handles both cases in one arm, because both give the same names to the same types.
:::

::: quiz Why does a recursive type need a `Box`?
- [ ] To make it faster
- [x] So that its size is known: a pointer has a fixed size
- [ ] Because enums live on the heap
---
Any pointer would do. `Box` is the one that simply owns.
:::

::: quiz What does `.take()` do on an `Option`?
- [x] Moves the value out and leaves `None`
- [ ] Copies the value
- [ ] Panics when it is `None`
---
It lets you move something out of a place that you only borrowed mutably, because the place stays valid.
:::

::: recap
- `Box<T>` owns one value on the heap and is one pointer wide.
- It makes self-containing types possible, such as trees.
- `Option<Box<T>>` is as small as a pointer, and `.take()` moves out of it.
:::
