---
title: Slices
lead: Sometimes you want to lend only a part. A slice is a pointer with a length, a window onto somebody else's data.
---
## The problem: a position that goes stale

Let us find the first word in a line. One idea is to return where it ends.

```rust run
fn main() {
    let mut line = String::from("hello world");
    let end = first_word_end(&line);
    line.clear();                       // now the text is empty
    println!("word ends at {end}");     // and this number means nothing
}

fn first_word_end(text: &String) -> usize {
    for (i, byte) in text.bytes().enumerate() {
        if byte == b' ' {
            return i;
        }
    }
    text.len()
}
```

It compiles and it is wrong. `end` is just a number. It has no link to the text, so nobody notices that the text changed. (`enumerate` gives each item together with its position.)

## A window instead of a number

A **slice** is a reference to a part of a row of items. It holds a pointer to the first item and a length.

```rust run type
fn main() {
    let line = String::from("hello world");
    let hello = &line[0..5];
    let world = &line[6..];
    println!("{world} {hello}");
}
```

```sketch w=600 h=265 alt="line owns eleven letters on the heap. hello is a pointer to the first letter with length 5. world is a pointer to letter 6 with length 5."
cells(150,30,[...'hello world'],{cw:36,h:42,size:20,idx:true});
box(12,30,100,42,'line',{c:'own',fill:'own',mono:true,size:18,tc:'ink'}); arrow([114,51],[146,51],{c:'own'});
box(60,170,150,40,'ptr',{c:'ref',fill:'ref',size:18,align:'left',tc:'ink'}); box(60,210,150,40,'len 5',{c:'ref',fill:'ref',size:18,align:'left',tc:'ink'}); text(8,216,'hello',{mono:true,size:15}); arrow([170,168],[168,98],{c:'ref'});
box(330,170,150,40,'ptr',{c:'ref',fill:'ref',size:18,align:'left',tc:'ink'}); box(330,210,150,40,'len 5',{c:'ref',fill:'ref',size:18,align:'left',tc:'ink'}); text(274,216,'world',{mono:true,size:15}); arrow([400,168],[386,98],{c:'ref'})
```

The type of a piece of text is `&str`, said "string slice". You have been using it from the first day: `"hello"` in quotes is a `&str` that points into the program file itself.

The range works as in loops: `[0..5]` starts at 0 and stops before 5. Leave out the start or the end to mean "from the beginning" or "to the end".

## Now the compiler is on your side

```rust fail=E0502
fn main() {
    let mut line = String::from("hello world");
    let word = first_word(&line);
    line.clear();
    println!("{word}");
}

fn first_word(text: &str) -> &str {
    for (i, byte) in text.bytes().enumerate() {
        if byte == b' ' {
            return &text[..i];
        }
    }
    text
}
```

The same mistake as before is now impossible. `word` is a borrow of `line`, so `line` cannot be changed while `word` is still needed. The bug became a compile error.

## Take the wider type

Notice that `first_word` takes `&str`, not `&String`. That is better, because a `&str` can come from a `String`, from quotes, or from another slice.

```rust run
fn main() {
    let owned = String::from("good morning");
    println!("{}", first_word(&owned));        // a String, lent
    println!("{}", first_word("good night"));  // text in quotes
    println!("{}", first_word(&owned[5..]));   // part of it
}

fn first_word(text: &str) -> &str {
    text.split(' ').next().unwrap_or("")
}
```

::: idea A habit for function inputs
Take `&str` instead of `&String`, and `&[T]` instead of `&Vec<T>`. The function does the same work and accepts more.
:::

## Slices of lists

The same works for arrays and vectors. `&[i32]` is a window onto a row of numbers, whatever holds them.

```rust run
fn main() {
    let array = [3, 9, 2];
    let list = vec![5, 1, 8, 4];
    println!("{}", largest(&array));
    println!("{}", largest(&list));
    println!("{}", largest(&list[1..3]));
}

fn largest(values: &[i32]) -> i32 {
    let mut best = values[0];
    for v in values {
        if *v > best {
            best = *v;
        }
    }
    best
}
```

This solves the problem from the [arrays lesson](@tuples-arrays): one function, any length. `values[0]` still panics for an empty list, and [Option](@option) will take care of that.

::: trap Cutting a letter in half
Text slices count in **bytes**. If you cut in the middle of a character, the program panics.

```rust panic
fn main() {
    let word = String::from("été");
    println!("{}", &word[0..1]);
}
```

When the text can hold more than English letters, find positions with methods like `find`, `split` or `char_indices` and do not guess them.
:::

::: exercise Trim the ends
Write `middle(items: &[i32]) -> &[i32]` that returns everything except the first and last item. For lists shorter than two, return an empty slice, `&[]`.
---
```rust run
fn main() {
    println!("{:?}", middle(&[1, 2, 3, 4]));
    println!("{:?}", middle(&[1, 2]));
    println!("{:?}", middle(&[1]));
}

fn middle(items: &[i32]) -> &[i32] {
    if items.len() < 2 {
        return &[];
    }
    &items[1..items.len() - 1]
}
```
Without the check, an empty list would calculate `0 - 1` on a `usize`, and that panics.
:::

::: quiz What is inside a `&str`?
- [ ] A copy of the text
- [x] A pointer and a length
- [ ] A pointer, a length and a capacity
---
A slice cannot grow, so it needs no capacity. It only looks.
:::

::: quiz Which input type accepts the most callers?
- [ ] `String`
- [ ] `&String`
- [x] `&str`
---
A `&String` turns into a `&str` by itself. The other way round does not work.
:::

::: recap
- A slice is a borrowed window: a pointer and a length.
- `&str` is a slice of text, `&[T]` is a slice of a list.
- Because it is a borrow, the data cannot change under it.
- Prefer `&str` and `&[T]` for inputs.
:::
