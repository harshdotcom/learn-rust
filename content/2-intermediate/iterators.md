---
title: Iterators
lead: Describe what you want from a row of values, step by step, and let the compiler turn it into one tight loop.
---
## The problem: loops hide the meaning

This loop adds up the prices of the items that are in stock:

```rust run
fn main() {
    let items = [("cable", 5, true), ("motor", 40, false), ("wheel", 12, true)];
    let mut total = 0;
    for (_, price, in_stock) in items {
        if in_stock {
            total += price;
        }
    }
    println!("{total}");
}
```

You must read all of it to know what it is for. The next version says the same as a sentence:

```rust run type
fn main() {
    let items = [("cable", 5, true), ("motor", 40, false), ("wheel", 12, true)];
    let total: i32 = items
        .iter()
        .filter(|(_, _, in_stock)| *in_stock)
        .map(|(_, price, _)| price)
        .sum();
    println!("{total}");
}
```

Take the items, keep those in stock, take their prices, add them up.

## A conveyor belt

An **iterator** is anything that can hand out a next value: the one method `next()`, which returns `Some(value)` or `None`. Methods such as `map` and `filter` put a station on the belt.

```sketch w=600 h=210 alt="A conveyor belt: iter gives out values, filter lets some pass, map changes each, and sum at the end pulls them through."
const s=[['iter','own'],['filter','ref'],['map','ref'],['sum','mut']]; s.forEach(([n,c],i)=>{box(14+i*150,60,116,60,n,{c,fill:c,mono:true,size:19,tc:'ink'}); if(i) arrow([14+i*150-31,90],[14+i*150-3,90])});
text(14,150,'gives out\nvalues',{size:18,c:'soft'}); text(164,150,'stations on the belt:\nthey only describe',{size:18,c:'soft'}); text(464,150,'the motor:\nit pulls',{size:18,c:'mut'}); arrow([520,50],[72,50],{bend:.07,c:'mut'}); text(300,20,'"next, please"',{size:18,c:'mut',anchor:'middle'})
```

::: predict What does this print?
```rust warn
fn main() {
    let numbers = [1, 2, 3];
    numbers.iter().map(|n| println!("{n}"));
}
```
---
It prints nothing. The compiler warns you. `map` only builds a station. Nobody pulls at the end of the belt, so nothing moves. Iterators are **lazy**.

Something at the end has to ask for values: a `for` loop, `sum`, `count`, `collect`, or `for_each`.
:::

Because only one value travels at a time, no list is built in between. This even works on a belt that never ends:

```rust run
fn main() {
    let first_big: Vec<u64> = (1..)
        .map(|n| n * n)
        .filter(|n| n % 7 == 1)
        .take(4)
        .collect();
    println!("{first_big:?}");
}
```

## Three ways to begin

They match the three ways to pass a value:

| Start | You get | The list afterwards |
|---|---|---|
| `list.iter()` | `&T`, look at each | still there |
| `list.iter_mut()` | `&mut T`, change each | still there, changed |
| `list.into_iter()` | `T`, take each | used up |

## collect: where the values land

`collect` can build many containers. You say which one, on the left or with `::<>`.

```rust run type
use std::collections::HashMap;

fn main() {
    let names = ["asha", "ben"];
    let upper: Vec<String> = names.iter().map(|n| n.to_uppercase()).collect();
    let lengths: HashMap<&str, usize> = names.iter().map(|n| (*n, n.len())).collect();
    let line = upper.join(" & ");
    println!("{line}, {}", lengths["asha"]);

    let good: Result<Vec<i32>, _> = "1 2 3".split(' ').map(|t| t.parse::<i32>()).collect();
    let bad: Result<Vec<i32>, _> = "1 x 3".split(' ').map(|t| t.parse::<i32>()).collect();
    println!("{good:?}");
    println!("{bad:?}");
}
```

The last two are worth remembering. Many `Result`s can be collected into **one** `Result`. It stops at the first error.

## A useful set

```rust run
fn main() {
    let temps = [21, 25, 19, 30, 24];

    println!("{:?}", temps.iter().max());
    println!("{}", temps.iter().any(|t| *t > 28));
    println!("{:?}", temps.iter().position(|t| *t == 19));
    println!("{:?}", temps.iter().skip(1).step_by(2).collect::<Vec<_>>());

    for (day, t) in temps.iter().enumerate().take(2) {
        println!("day {day}: {t}");
    }
    let rises = temps.windows(2).filter(|w| w[1] > w[0]).count();
    println!("{rises} rises");

    let longest = ["a", "ccc", "bb"].into_iter().max_by_key(|w| w.len());
    println!("{longest:?}");
    let product = (1..=5).fold(1, |so_far, n| so_far * n);
    println!("{product}");
}
```

`fold` is the general form: start with a value, and combine it with each item. `sum`, `max` and `count` are all special cases of it.

## Is it slower than a loop?

No. After optimising, a chain like the one above becomes one loop, with no list in between and no function calls. The iterator can even be faster than a loop with `list[i]`, because it never goes past the end and so needs no index check. Use whichever is easier to read. When there is a lot of branching or several things change at once, a plain `for` is often clearer.

::: exercise Read the log
Given lines like `"WARN 12"` and `"INFO 7"`, add up the numbers of the `WARN` lines and ignore lines you cannot read. Try `filter_map`, which keeps the `Some` values and drops the `None`s.
---
```rust run
fn main() {
    let log = "INFO 7\nWARN 12\nbroken\nWARN 30\nWARN x";
    let total: u32 = log
        .lines()
        .filter_map(|line| line.split_once(' '))
        .filter(|(level, _)| *level == "WARN")
        .filter_map(|(_, n)| n.parse::<u32>().ok())
        .sum();
    println!("{total}");
}
```
`.ok()` turns a `Result` into an `Option` and forgets the reason. That is right here, because we were told to ignore bad lines. Often you should not ignore them.
:::

::: quiz Why does `v.iter().map(f);` do nothing?
- [ ] `map` needs a `Vec`
- [x] Iterators are lazy, and nothing asks for the values
- [ ] `f` is never compiled
---
Add something that pulls: `collect`, `sum`, `for_each`, or a `for` loop.
:::

::: quiz Which one leaves you owning each item?
- [ ] `iter()`
- [ ] `iter_mut()`
- [x] `into_iter()`
---
"Into" means that the list turns into its items. Afterwards the list is gone.
:::

::: recap
- An iterator hands out one value at a time through `next`.
- Stations such as `map` and `filter` describe. A consumer such as `sum` or `collect` pulls.
- Many `Result`s can be collected into one.
- It compiles to a plain loop.
:::
