---
title: How the borrow checker thinks
lead: After Sprint 1 you know the rules. Now learn to see your code the way the compiler sees it, so that its objections stop being a surprise.
---
## What it really checks

The part of the compiler that enforces borrowing is called the **borrow checker**. It does not run your program. It reads each function on its own and asks three questions at every line:

1. Which borrows are still going to be used later?
2. Does this line touch something that is borrowed?
3. If so, is that kind of touch allowed right now?

A borrow is **live** from the place where it is made to the place where it is last used. That stretch is all that counts.

::: trace Follow the live borrows
```rust run
fn main() {
    let mut list = vec![1, 2, 3];
    let first = &list[0];
    println!("{first}");
    list.push(4);
    let last = list.last();
    println!("{last:?}");
}
```
@ 3 | `first` starts to borrow from `list`. From now on, `list` may be read and may not be changed.
```sketch w=560 h=190 alt="A time line of lines 2 to 7. The bar for first starts at line 3."
['2','3','4','5','6','7'].forEach((n,i)=>text(60+i*84,24,'line '+n,{size:16,c:'dim',anchor:'middle'})); box(20,44,524,34,'list',{c:'own',fill:'own',size:18,tc:'ink'}); box(110,92,120,34,'first',{c:'ref',fill:'ref',size:18,tc:'ink'}); text(20,172,'blue: a borrow that is still needed',{size:18,c:'soft'})
```
@ 4 | This is the last use of `first`. The borrow ends here.
```sketch w=560 h=190 alt="The bar for first ends at line 4."
['2','3','4','5','6','7'].forEach((n,i)=>text(60+i*84,24,'line '+n,{size:16,c:'dim',anchor:'middle'})); box(20,44,524,34,'list',{c:'own',fill:'own',size:18,tc:'ink'}); box(110,92,120,34,'first',{c:'ref',fill:'ref',size:18,tc:'ink'}); line(232,86,232,140,{c:'mut',dash:true}); text(242,116,'ends here',{size:18,c:'mut'})
```
@ 5 | `push` needs `&mut list`. No borrow is live, so it is allowed.
```sketch w=560 h=190 alt="At line 5 a short exclusive borrow by push. Nothing overlaps it."
['2','3','4','5','6','7'].forEach((n,i)=>text(60+i*84,24,'line '+n,{size:16,c:'dim',anchor:'middle'})); box(20,44,524,34,'list',{c:'own',fill:'own',size:18,tc:'ink'}); box(110,92,120,34,'first',{c:'ref',fill:'ref',size:18,tc:'ink'}); box(278,92,70,34,'push',{c:'mut',fill:'mut',size:18,tc:'ink'}); text(20,172,'no overlap, so no objection',{size:18,c:'soft'})
```
@ 6-7 | A new borrow, `last`, lives from here to line 7.
```sketch w=560 h=190 alt="last borrows from line 6 to line 7."
['2','3','4','5','6','7'].forEach((n,i)=>text(60+i*84,24,'line '+n,{size:16,c:'dim',anchor:'middle'})); box(20,44,524,34,'list',{c:'own',fill:'own',size:18,tc:'ink'}); box(110,92,120,34,'first',{c:'ref',fill:'ref',size:18,tc:'ink'}); box(278,92,70,34,'push',{c:'mut',fill:'mut',size:18,tc:'ink'}); box(362,92,152,34,'last',{c:'ref',fill:'ref',size:18,tc:'ink'}); text(20,172,'errors are overlaps: look for them',{size:18,c:'soft'})
```
:::

::: idea Draw the bars
For any borrow error, find three lines: where the borrow starts, where the conflict is, and where the borrow is used again. The message marks exactly these three. To fix it, remove the overlap.
:::

## It trusts signatures, not bodies

::: predict The method `name` only looks at one field. Why is this rejected?
```rust fail=E0502
struct Robot {
    name: String,
    steps: u32,
}

impl Robot {
    fn name(&self) -> &str {
        &self.name
    }

    fn walk(&mut self) {
        self.steps += 1;
    }
}

fn main() {
    let mut r = Robot { name: String::from("Bolt"), steps: 0 };
    let name = r.name();
    r.walk();
    println!("{name} walked {}", r.steps);
}
```
---
`fn name(&self) -> &str` says: "the result borrows from the whole of `self`". The checker reads that line and does not look inside. So while `name` is needed, all of `r` is lent out.

This is on purpose. If it looked inside, then changing the body of `name` could break code far away. The first line of a function is a contract.
:::

Reaching for the field directly is fine, because inside one function the checker sees that these are two different fields:

```rust run
struct Robot {
    name: String,
    steps: u32,
}

fn main() {
    let mut r = Robot { name: String::from("Bolt"), steps: 0 };
    let name = &r.name;      // borrows only the field `name`
    r.steps += 1;            // changes only the field `steps`
    println!("{name} walked {}", r.steps);
}
```

This is called a **split borrow**.

## Splitting a list

With a list, the checker cannot know whether `i` and `j` are different positions, so it says no:

```rust fail=E0499
fn main() {
    let mut scores = [10, 20, 30];
    let (i, j) = (0, 2);
    let a = &mut scores[i];
    let b = &mut scores[j];
    *a += *b;
    *b = 0;
    println!("{scores:?}");
}
```

The standard library has safe tools for this:

```rust run
fn main() {
    let mut scores = [10, 20, 30];

    let (left, right) = scores.split_at_mut(1);
    left[0] += right[1];

    scores.swap(0, 2);

    if let Ok([a, b]) = scores.get_disjoint_mut([0, 1]) {
        std::mem::swap(a, b);
    }
    println!("{scores:?}");
}
```

`split_at_mut` cuts the list into two parts that cannot overlap. `get_disjoint_mut` checks that the positions differ, and reports an error if they do not.

## Five fixes, in the order to try them

1. **Finish reading first.** Move the last use up, above the change.
2. **Copy out the small thing.** `let n = list[0];` for numbers, or `let len = list.len();` before you change the list.
3. **Borrow less.** Use the field itself, or pass only the parts that a function needs.
4. **Take it out, work, put it back.** `std::mem::take(&mut self.items)` leaves an empty list behind and gives you the full one.
5. **Clone.** It is honest and often cheap enough. Measure before you worry.

```rust run type
struct Game {
    queue: Vec<String>,
    log: Vec<String>,
}

impl Game {
    fn handle(&mut self, event: &str) {
        self.log.push(format!("handled {event}"));
    }

    fn run(&mut self) {
        let events = std::mem::take(&mut self.queue);   // fix 4
        for e in &events {
            self.handle(e);          // needs all of self, and that is free now
        }
    }
}

fn main() {
    let mut g = Game {
        queue: vec!["start".to_string(), "jump".to_string()],
        log: vec![],
    };
    g.run();
    println!("{:?}, {} left", g.log, g.queue.len());
}
```

::: deep When the checker is too careful
Some correct programs are still rejected. The best known case is a function that looks something up, returns the borrow if it is found, and changes the map if not. Rust's team is testing a new version of the checker, called Polonius, that accepts more of these. In August 2026 it was [switched on for nightly builds](https://blog.rust-lang.org/2026/08/04/enabling-polonius-alpha-on-nightly), with a stable release planned after that. Until it arrives, one of the five fixes above will help.
:::

::: exercise Three errors, three fixes
Repair this without `clone`.

```rust fail=E0502
fn main() {
    let mut words = vec![String::from("one"), String::from("two")];
    for w in &words {
        if w.len() == 3 {
            words.push(format!("{w}!"));
        }
    }
    println!("{words:?}");
}
```
---
The loop reads `words` from start to end, so nothing may be added while it runs. Collect the additions first.

```rust run
fn main() {
    let mut words = vec![String::from("one"), String::from("two")];
    let mut extra = Vec::new();
    for w in &words {
        if w.len() == 3 {
            extra.push(format!("{w}!"));
        }
    }
    words.append(&mut extra);
    println!("{words:?}");
}
```
In many other languages the first version loops forever or crashes, because the list keeps growing under the loop.
:::

::: quiz When you call a function, what does the borrow checker look at?
- [ ] The whole body of that function
- [x] Only its first line, the signature
- [ ] What happened in earlier runs
---
That keeps errors local. Changing a body cannot break a caller, only changing the signature can.
:::

::: quiz Why does `&mut v[i]` together with `&mut v[j]` fail, even if `i` and `j` differ?
- [x] The checker does not work out the values of `i` and `j`
- [ ] Lists can only be borrowed once in a program
- [ ] The two items have different types
---
It sees two exclusive borrows of `v`. Tools like `split_at_mut` make the separation visible.
:::

::: recap
- A borrow lives from its creation to its last use. Errors are overlaps.
- The checker trusts function signatures and sees separate fields as separate.
- Try the five fixes in order, and clone last.
:::
