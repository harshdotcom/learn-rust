---
title: Mutable borrowing
lead: Many readers, or one writer, but never both at the same time. This is the most important rule in Rust, and it has a very concrete reason.
---
## Lending a value to be changed

`&mut` lends a value and allows changes.

```rust run type
fn main() {
    let mut name = String::from("Asha");
    add_title(&mut name);
    println!("{name}");
}

fn add_title(who: &mut String) {
    who.push_str(" the brave");
}
```

The word `mut` appears in three places, and each says something different:

- `let mut name`: the owner allows this value to change.
- `&mut name`: I am lending it for changing, right here.
- `who: &mut String`: this function will change what you give it.

Nobody can change your value without you seeing `&mut` at the place where you lent it.

## The rule

::: idea Shared or changing, never both
At any moment, a value can have **either**

- any number of readers (`&`), **or**
- exactly one writer (`&mut`).
:::

::: predict A reader is still looking when someone writes. Allowed?
```rust fail=E0502
fn main() {
    let mut name = String::from("Asha");
    let look = &name;
    add_title(&mut name);
    println!("{look}");
}

fn add_title(who: &mut String) {
    who.push_str(" the brave");
}
```
---
Not allowed. The message has three marks. Read them in order as a small story: here someone started reading, here you tried to write, and here the reader was **still** reading.
:::

## Why such a strict rule?

Remember what a growing `String` or `Vec` does when it is full: it moves everything to a new address and frees the old place.

::: trace What would go wrong
```rust fail=E0502
fn main() {
    let mut list = vec![1, 2, 3];
    let first = &list[0];
    list.push(4);
    println!("{first}");
}
```
@ 2 | The list is full: three items, room for three.
```sketch w=600 h=240 alt="list owns 1 2 3 on the heap."
mem({frames:[{name:'main',vars:[['list',[['ptr','own:h'],['len','3'],['cap','3']],{c:'own'}]]}],heap:[{id:'h',cells:['1','2','3'],cw:40}]})
```
@ 3 | `first` points straight at the first item.
```sketch w=600 h=240 alt="list owns 1 2 3. first is a blue arrow to the item 1."
mem({frames:[{name:'main',vars:[['list',[['ptr','own:h'],['len','3'],['cap','3']],{c:'own'}],['first','ref:h[0]']]}],heap:[{id:'h',cells:['1','2','3'],cw:40}]})
```
@ 4 | No room for a fourth. The list moves to a bigger place, and the old place is freed. `first` still points there.
```sketch w=600 h=240 alt="list now owns 1 2 3 4 in a new place. first points at the old place, which has been freed."
mem({frames:[{name:'main',vars:[['list',[['ptr','own:h2'],['len','4'],['cap','6']],{c:'own'}],['first','ref:old']]}],heap:[{id:'h2',cells:['1','2','3','4'],cw:40},{id:'old',dead:true,text:'freed',w:120,y:166}]}); cross(456,183,13)
```
@ 5 | Reading `first` would read freed memory. Rust refuses to build this program at all.
```sketch w=600 h=240 alt="A red cross where first points."
mem({frames:[{name:'main',vars:[['list',[['ptr','own:h2'],['len','4'],['cap','6']],{c:'own'}],['first','ref:old']]}],heap:[{id:'h2',cells:['1','2','3','4'],cw:40},{id:'old',dead:true,text:'freed',w:120,y:166}]}); cross(456,183,13); text(312,140,'what is here now?',{size:19,c:'mut'})
```
:::

The same rule protects you when two threads run at once. If one writes while another reads, the reader may see half of the old value and half of the new one. That is a **data race**. With "many readers or one writer" there is nobody to race against.

## A borrow ends at its last use

A borrow does not last until the closing brace. It lasts until the reference is used for the last time.

::: predict Only one line moved. Does it compile now?
```rust run
fn main() {
    let mut name = String::from("Asha");
    let look = &name;
    println!("{look}");          // last use of `look`
    name.push_str(" the brave"); // the reader is finished, so this is fine
    println!("{name}");
}
```
---
Yes. The reader had finished before the writer started. So often the fix for E0502 is simply to finish reading first.
:::

## Two writers

Two `&mut` at once are not allowed either, for the same reason.

```rust fail=E0499
fn main() {
    let mut score = 10;
    let a = &mut score;
    let b = &mut score;
    *a += 1;
    *b += 1;
    println!("{score}");
}
```

Use one, finish with it, then make the next:

```rust run
fn main() {
    let mut score = 10;
    let a = &mut score;
    *a += 1;
    let b = &mut score;
    *b += 1;
    println!("{score}");
}
```

The `*` in `*a += 1` means "the number that `a` points to", not `a` itself.

## Changing every item in a list

Loop over `&mut list` to get a `&mut` to each item in turn.

```rust run
fn main() {
    let mut prices = vec![100, 250, 80];
    for p in &mut prices {
        *p += 10;
    }
    println!("{prices:?}");
}
```

Now you know the three ways to loop: `for x in list` takes the list apart and uses it up, `for x in &list` reads each item, and `for x in &mut list` changes each item.

::: exercise Find the smallest change
Make this compile without `clone`.

```rust fail=E0502
fn main() {
    let mut queue = vec!["Asha", "Ben"];
    let next = &queue[0];
    queue.push("Chen");
    println!("serving {next}, {} waiting", queue.len());
}
```
---
Finish with the reader before writing.

```rust run
fn main() {
    let mut queue = vec!["Asha", "Ben"];
    let next = &queue[0];
    println!("serving {next}");
    queue.push("Chen");
    println!("{} waiting", queue.len());
}
```
There is another good fix. `queue[0]` is a `&str`, which is a Copy type, so `let next = queue[0];` without the `&` copies it out, and then nobody is looking into the list any more.
:::

::: quiz Which of these can exist at the same moment for one value?
- [x] Five `&` references
- [ ] One `&` and one `&mut`, both still in use
- [ ] Two `&mut`, both still in use
---
Many readers, or one writer.
:::

::: quiz When does a borrow end?
- [ ] Always at the closing `}`
- [x] After the last time the reference is used
- [ ] When you write `drop`
---
This is why moving one line often fixes a borrow error.
:::

::: recap
- `&mut` lends a value for changing.
- Many readers or one writer. Never both.
- The reason is real: a write can move or half-change what a reader is looking at.
- A borrow ends at its last use, so try finishing the reading first.
:::
