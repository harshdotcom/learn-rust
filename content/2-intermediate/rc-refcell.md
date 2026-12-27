---
title: Shared ownership with Rc and RefCell
lead: One owner is the rule. Here are the two tools for the honest exceptions, and what each of them costs.
---
## The problem: no clear owner

In a map of rooms, two doors lead to the same kitchen. Which door owns the kitchen? Neither should delete it while the other still needs it. The last one to leave should turn off the light.

`Rc<T>`, **reference counted**, does precisely that. It keeps the value on the heap together with a counter of its owners.

```rust run type
use std::rc::Rc;

fn main() {
    let kitchen = Rc::new(String::from("kitchen"));
    println!("owners: {}", Rc::strong_count(&kitchen));

    let door_a = Rc::clone(&kitchen);
    {
        let door_b = Rc::clone(&kitchen);
        println!("{door_a}, {door_b}, owners: {}", Rc::strong_count(&kitchen));
    }
    println!("owners: {}", Rc::strong_count(&kitchen));
}
```

```sketch w=600 h=220 alt="kitchen, door_a and door_b all point to one block on the heap that holds the count 3 and the text kitchen."
mem({frames:[{name:'main',vars:[['kitchen','own:h',{note:'Rc'}],['door_a','own:h',{note:'Rc'}],['door_b','own:h',{note:'Rc'}]]}],heap:[{id:'h',text:'count 3 | "kitchen"',w:220,h:44,y:92,mono:true}]}); text(312,170,'freed when the count\nreaches zero',{size:19,c:'soft'})
```

`Rc::clone` does not copy the text. It adds one to the counter and hands out another pointer. When an `Rc` is dropped, the counter goes down. At zero, the value is freed.

An `Rc` only lends its value for **reading**, because there may be other owners.

## Changing what is shared

::: predict Push onto a shared list.
```rust fail=E0596
use std::rc::Rc;

fn main() {
    let list = Rc::new(vec![1, 2]);
    let other = Rc::clone(&list);
    list.push(3);
    println!("{other:?}");
}
```
---
Many readers, so no writer. The rule still holds.
:::

`RefCell<T>` moves the borrow check from compile time to run time. You ask for access while the program runs. `borrow()` gives you a reader and `borrow_mut()` a writer, and the cell keeps count.

```rust run type
use std::cell::RefCell;
use std::rc::Rc;

fn main() {
    let list = Rc::new(RefCell::new(vec![1, 2]));
    let other = Rc::clone(&list);
    list.borrow_mut().push(3);
    println!("{:?}", other.borrow());
}
```

The rule did not go away. It is still many readers or one writer. If you break it, the program panics:

```rust panic
use std::cell::RefCell;

fn main() {
    let cell = RefCell::new(5);
    let reader = cell.borrow();
    let mut writer = cell.borrow_mut();
    *writer += 1;
    println!("{reader}");
}
```

::: idea The trade
A normal borrow is checked while compiling, costs nothing and cannot fail later. A `RefCell` is checked while running, costs a little, and can panic. Use it when you know that the rule holds, and the compiler cannot see it.
:::

This ability to change something through a shared reference is called **interior mutability**. For small Copy values there is a simpler version, `Cell`, with `get` and `set`, which never panics.

```rust run
use std::cell::Cell;

struct Door {
    opened: Cell<u32>,
}

impl Door {
    fn open(&self) {                    // &self, not &mut self
        self.opened.set(self.opened.get() + 1);
    }
}

fn main() {
    let d = Door { opened: Cell::new(0) };
    d.open();
    d.open();
    println!("{}", d.opened.get());
}
```

## Circles that never end

If A owns B and B owns A, both counters stay at one for ever, and neither is freed. That is a leak. The answer is a pointer that does not count: `Weak`.

```rust run type
use std::cell::RefCell;
use std::rc::{Rc, Weak};

struct Part {
    name: &'static str,
    parent: RefCell<Weak<Part>>,         // looks up, does not own
    children: RefCell<Vec<Rc<Part>>>,    // owns
}

impl Part {
    fn new(name: &'static str) -> Rc<Part> {
        Rc::new(Part { name, parent: RefCell::new(Weak::new()), children: RefCell::new(vec![]) })
    }

    fn add(parent: &Rc<Part>, child: Rc<Part>) {
        *child.parent.borrow_mut() = Rc::downgrade(parent);
        parent.children.borrow_mut().push(child);
    }
}

impl Drop for Part {
    fn drop(&mut self) {
        println!("freed {}", self.name);
    }
}

fn main() {
    let arm = Part::new("arm");
    let hand = Part::new("hand");
    Part::add(&arm, Rc::clone(&hand));

    if let Some(p) = hand.parent.borrow().upgrade() {
        println!("{} belongs to {}", hand.name, p.name);
    }
    println!("arm has {} child", arm.children.borrow().len());
}
```

```sketch w=600 h=190 alt="arm owns hand with a solid yellow arrow. hand points back to arm with a dashed arrow that does not count."
box(40,50,170,70,'arm',{c:'heap',fill:'heap',size:22,tc:'ink'}); box(390,50,170,70,'hand',{c:'heap',fill:'heap',size:22,tc:'ink'}); arrow([214,68],[384,68],{c:'own'}); arrow([386,104],[216,104],{c:'soft',dash:true}); text(300,46,'Rc: owns',{size:19,c:'own',anchor:'middle'}); text(300,136,'Weak: only looks',{size:19,c:'soft',anchor:'middle'}); text(40,178,'owning goes down the tree, looking goes up',{size:19,c:'soft'})
```

`upgrade()` returns an `Option<Rc<T>>`, because the owner may be gone already.

## Before you reach for Rc<RefCell<T>>

People who come from Python or JavaScript often use it everywhere, because it feels like home. It works, but you lose the compile-time checks, and the code gets noisy. Try these first:

- Can one part own the data and lend it to the others?
- Can you keep everything in a `Vec` and refer to items by their **index**? Many games and robot programs do exactly this.
- Can the parts send each other messages?

::: exercise A shared account
Two people share one account. Make `Person { name, account: Rc<RefCell<u32>> }` with `pay(&self, amount: u32) -> bool`. After both have paid, print what is left.
---
```rust run
use std::cell::RefCell;
use std::rc::Rc;

struct Person {
    name: &'static str,
    account: Rc<RefCell<u32>>,
}

impl Person {
    fn pay(&self, amount: u32) -> bool {
        let mut balance = self.account.borrow_mut();
        if *balance < amount {
            println!("{} cannot pay {amount}", self.name);
            return false;
        }
        *balance -= amount;
        true
    }
}

fn main() {
    let account = Rc::new(RefCell::new(100));
    let asha = Person { name: "Asha", account: Rc::clone(&account) };
    let ben = Person { name: "Ben", account: Rc::clone(&account) };
    asha.pay(70);
    ben.pay(50);
    println!("{}", account.borrow());
}
```
The `borrow_mut` guard is dropped at the end of `pay`, so the next call finds the cell free.
:::

::: quiz What does `Rc::clone(&x)` do?
- [ ] Copies the value on the heap
- [x] Adds one to a counter and returns another pointer
- [ ] Moves ownership away from `x`
---
Writing `Rc::clone(&x)` and not `x.clone()` makes it easy to see that it is cheap.
:::

::: quiz What happens when you call `borrow_mut()` while a `borrow()` is still active?
- [ ] A compile error
- [ ] Both work
- [x] A panic at run time
---
`RefCell` checks the same rule, only later. `try_borrow_mut` returns a `Result` if you want to handle it.
:::

::: recap
- `Rc` lets a value have several owners, by counting them. It is for one thread only.
- `RefCell` checks the borrow rule at run time, and panics when it is broken.
- `Weak` looks without owning, and prevents circles.
- First try one clear owner.
:::
