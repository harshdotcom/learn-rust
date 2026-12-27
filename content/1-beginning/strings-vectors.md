---
title: String and Vec, things that grow
lead: Both are the same idea. A small record on the stack looks after a row of items on the heap, and moves them when they need more room.
---
## Vec: a list that can grow

An array has a fixed length. A **vector**, written `Vec`, does not.

```rust run type
fn main() {
    let mut scores = Vec::new();
    scores.push(70);
    scores.push(85);
    scores.push(91);
    println!("{scores:?}");
    println!("{} items, first is {}", scores.len(), scores[0]);
}
```

`Vec::new()` makes an empty list. The `::` means "the function `new` that belongs to `Vec`". `scores.push(70)` uses a dot, because it works on one particular list.

If you know the items already, use the short form `vec![70, 85, 91]`.

## What it is made of

A `Vec` is three numbers on the stack: a **pointer** to the items, the **length** (how many there are) and the **capacity** (how many there is room for).

```sketch w=600 h=250 alt="scores holds ptr, len 3 and cap 4. ptr owns four places on the heap, holding 70, 85, 91 and one empty place."
mem({frames:[{name:'main',vars:[['scores',[['ptr','own:h'],['len','3'],['cap','4']],{c:'own'}]]}],heap:[{id:'h',cells:['70','85','91',null],cw:44,label:'one place is still free'}]}); text(12,206,'len: how many there are',{size:18,c:'soft'}); text(12,232,'cap: how many fit before it must move',{size:18,c:'soft'})
```

## What happens when it is full?

The items must be side by side, and the memory next to them may belong to someone else. So the list asks for a bigger piece, copies everything over and frees the old one.

```rust run
fn main() {
    let mut list = Vec::new();
    let mut last = list.capacity();
    println!("start: room for {last}");
    for i in 0..20 {
        list.push(i);
        if list.capacity() != last {
            last = list.capacity();
            println!("after {:>2} items: room for {last}", list.len());
        }
    }
}
```

The room doubles each time. That is on purpose. If the list grew by one place at a time, adding 1,000 items would mean 1,000 moves. By doubling, it moves only a few times, so on average `push` stays cheap.

::: idea Remember this picture
Adding to a list can **move all its items** to a new address. Anyone who remembered the old address would now be pointing at freed memory. This one fact explains a rule that you will meet in [mutable borrowing](@mutable-borrowing).
:::

If you know roughly how many items will come, ask for the room at once: `Vec::with_capacity(1000)`.

## Everyday Vec

```rust run
fn main() {
    let mut names = vec!["Asha", "Ben", "Chen"];
    names.push("Dina");
    println!("{:?}", names.pop());          // takes the last one out
    names.insert(1, "Zoe");                 // squeezes one in
    names.remove(0);                        // takes one out, the rest move up
    println!("{names:?}");
    println!("{}", names.contains(&"Chen"));
}
```

`pop` prints `Some("Dina")`, not just `"Dina"`. The list might have been empty, so the answer is wrapped. You will learn to unwrap it in [Option](@option). The `&` in `contains` lends the value for a look, and that is [two lessons away](@borrowing).

## String: a Vec of bytes that is always text

A `String` is a `Vec<u8>` with one extra promise: the bytes are always valid text.

```rust run type
fn main() {
    let mut line = String::from("Hello");
    line.push(' ');
    line.push_str("world");
    line += "!";
    println!("{line}");
    println!("{} bytes, room for {}", line.len(), line.capacity());
}
```

So why was `"Hello"` in quotes not enough? Text in quotes is part of the program file itself. It has a fixed length, and you cannot change it. Its type is `&str`. A `String` lives on the heap, and it can grow. `String::from` and `.to_string()` make one from the other.

`format!` builds a `String` the same way `println!` prints a line:

```rust run
fn main() {
    let user = "asha";
    let id = 7;
    let label = format!("{user}-{id:03}");
    println!("{label}");
}
```

## Letters are not bytes

::: predict How long is "é"? And what is the first letter of "नमस्ते"?
```rust run
fn main() {
    let a = String::from("é");
    println!("{} bytes, {} char", a.len(), a.chars().count());

    let hello = String::from("नमस्ते");
    println!("{} bytes, {} chars", hello.len(), hello.chars().count());
    println!("{:?}", hello.chars().next());
}
```
---
`len` counts **bytes**, not letters. Text is stored as UTF-8, where a character takes one to four bytes. English letters take one, `é` takes two, and Hindi letters take three. What a person sees as one letter can even be several characters.
:::

For that reason, `text[0]` does not compile. Would you want the first byte, the first character, or the first thing a person calls a letter? Rust makes you say which.

```rust fail=E0277
fn main() {
    let word = String::from("hello");
    println!("{}", word[0]);
}
```

Say `word.chars().next()` for the first character, or `word.as_bytes()[0]` for the first byte.

::: exercise Shout
Build a new `String` with every letter of `"rust"` in upper case and a `!` after each one, giving `R!U!S!T!`. Use a `for` loop over `.chars()` and the method `.to_ascii_uppercase()` on each `char`.
---
```rust run
fn main() {
    let mut out = String::new();
    for c in "rust".chars() {
        out.push(c.to_ascii_uppercase());
        out.push('!');
    }
    println!("{out}");
}
```
:::

::: quiz A `Vec` has length 4 and capacity 4. You push one more. What happens?
- [ ] The program panics
- [x] It gets a bigger piece of memory and moves the items there
- [ ] The first item is overwritten
---
That is why pointers into a growing list are dangerous, and why Rust watches them so closely.
:::

::: quiz What does `"é".len()` count?
- [ ] Letters
- [ ] Characters
- [x] Bytes
---
`é` takes two bytes in UTF-8. Use `.chars().count()` for characters.
:::

::: recap
- `Vec` and `String` are a pointer, a length and a capacity on the stack, and data on the heap.
- When full, they move to a bigger place, usually twice the size.
- A `String` holds UTF-8 bytes. A byte is not always a letter.
:::
