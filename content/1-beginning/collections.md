---
title: Collections in practice
lead: Lists, look-up tables and sets cover most of what everyday programs store. Knowing how each one finds things tells you which to pick.
---
## Three questions, three containers

- **"What is at position 5?"** Use a `Vec`.
- **"What belongs to this name?"** Use a `HashMap`.
- **"Have I seen this before?"** Use a `HashSet`.

## HashMap: look up by name

To find a phone number in an unsorted list of a million people, you might have to read all of them. A **hash map** calculates where to look instead.

```sketch w=600 h=240 alt="The key Ben goes into a hash function, which gives shelf 2. On shelf 2 is the pair Ben, 31. Only that shelf is read."
box(14,82,96,50,'"Ben"',{c:'ref',fill:'ref',mono:true,size:18,tc:'ink'}); arrow([114,107],[156,107]); oval(160,68,130,78,'hash',{c:'own',fill:'own',tc:'ink'}); arrow([294,107],[356,107]); text(312,96,'2',{size:20,c:'own'});
['','"Asha": 28','"Ben": 31',''].forEach((t,i)=>{box(384,14+i*50,204,50,t,{c:i==2?'heap':'dim',fill:i==2?'heap':undefined,mono:true,size:17,tc:i==2?'ink':'dim'}); text(364,46+i*50,String(i),{size:17,c:'dim'})}); text(14,200,'a sum turns the key into',{size:18,c:'soft'}); text(14,226,'a shelf number, so there is no search',{size:18,c:'soft'})
```

The calculation is called a **hash**. It turns the key into a shelf number, and only that shelf is read. A map with ten entries and one with ten million take about the same time per look-up.

```rust run type
use std::collections::HashMap;

fn main() {
    let mut ages = HashMap::new();
    ages.insert("Asha", 28);
    ages.insert("Ben", 31);

    println!("{:?}", ages.get("Ben"));
    println!("{:?}", ages.get("Zoe"));

    ages.insert("Ben", 32);                 // same key: the old value is replaced
    if let Some(age) = ages.get("Ben") {
        println!("Ben is {age}");
    }
    println!("{} people", ages.len());
}
```

`HashMap` is not available automatically like `Vec`, so the first line brings it in. `get` returns an `Option`, because the name may not be there.

## The entry pattern: count things

"Add one to this word's count, or start at zero" comes up all the time. `entry` does it with a single look-up.

```rust run type
use std::collections::HashMap;

fn main() {
    let text = "the cat and the dog and the bird";
    let mut counts = HashMap::new();
    for word in text.split_whitespace() {
        *counts.entry(word).or_insert(0) += 1;
    }

    let mut list: Vec<_> = counts.into_iter().collect();
    list.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(b.0)));
    for (word, n) in list {
        println!("{n} {word}");
    }
}
```

Read the middle line slowly. `entry(word)` goes to the shelf. `or_insert(0)` puts a 0 there if it is empty, and gives back a `&mut` to the number. `*... += 1` adds one to it.

A hash map has **no order**, and the order can differ on every run. So for printing, the program turns the pairs into a list and sorts it: first by count, larger first, then by word. (`Vec<_>` means "a `Vec` of whatever fits". `collect` gathers items into a container.)

If you want the keys always sorted, use `BTreeMap`. It has nearly the same methods, and keeps its keys in order.

## HashSet: only the keys

```rust run
use std::collections::HashSet;

fn main() {
    let mut seen = HashSet::new();
    for n in [4, 7, 4, 9, 7] {
        if !seen.insert(n) {
            println!("{n} again");
        }
    }
    println!("{} different numbers", seen.len());
}
```

`insert` returns `false` when the value was already there.

## Sorting and searching a list

```rust run
fn main() {
    let mut names = vec!["Chen", "asha", "Ben"];
    names.sort();
    println!("{names:?}");                     // capitals come first
    names.sort_by_key(|n| n.to_lowercase());
    println!("{names:?}");

    let mut scores = vec![88, 42, 97, 42];
    scores.sort_unstable_by(|a, b| b.cmp(a));  // largest first
    scores.dedup();                            // drop neighbours that are equal
    println!("{scores:?}");
}
```

## Who owns the contents?

A container owns what you put in it. Put a `String` in a map, and it moves in.

::: predict Use the name after inserting it.
```rust fail=E0382
use std::collections::HashMap;

fn main() {
    let name = String::from("Asha");
    let mut ages = HashMap::new();
    ages.insert(name, 28);
    println!("{name}: {}", ages["Asha"]);
}
```
---
`insert` took ownership of the key. You can insert `name.clone()`, or look the name up in the map afterwards. When the map is dropped, all its keys and values are dropped with it.
:::

## Which one?

| You need | Use | Finding by key |
|---|---|---|
| a list in order, or access by position | `Vec` | reads each item |
| look-up by key | `HashMap` | goes straight there |
| look-up, with sorted keys | `BTreeMap` | halves the search each step |
| "is it in there?" | `HashSet` | goes straight there |
| adding and removing at both ends | `VecDeque` | reads each item |

When in doubt, start with `Vec`. For small amounts of data it is often the fastest too, because its items sit side by side in memory.

::: exercise Group by length
Turn `["ant", "bee", "crab", "deer", "eel"]` into a map from word length to a list of words. Use a `BTreeMap<usize, Vec<&str>>` and `or_insert_with(Vec::new)`, then print each length.
---
```rust run
use std::collections::BTreeMap;

fn main() {
    let mut groups: BTreeMap<usize, Vec<&str>> = BTreeMap::new();
    for word in ["ant", "bee", "crab", "deer", "eel"] {
        groups.entry(word.len()).or_insert_with(Vec::new).push(word);
    }
    for (length, words) in &groups {
        println!("{length}: {words:?}");
    }
}
```
Clippy suggests the shorter `.or_default()`, which does the same.
:::

::: quiz Why does `map.get(key)` return an `Option`?
- [ ] Because maps are slow
- [x] Because the key may not be in the map
- [ ] Because values are on the heap
---
There is no null to fall back on, so the type tells the truth.
:::

::: quiz You print a `HashMap` twice in two runs. The order differs. Why?
- [ ] It is a bug
- [x] A hash map keeps no order, and its hash is started differently each time
- [ ] The values changed
---
The random start also protects servers from attackers who pick keys that all land on the same shelf.
:::

::: recap
- `Vec` by position, `HashMap` by key, `HashSet` for "seen it?".
- `*map.entry(k).or_insert(0) += 1` is the counting pattern.
- Containers own their contents.
:::
