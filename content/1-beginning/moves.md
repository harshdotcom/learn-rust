---
title: Moves, copies and clones
lead: Writing let b = a can hand over a value or duplicate it. Which one depends on the type, and there is a simple reason why.
---
## Handing over

::: predict Two names, one piece of text. Does it compile?
```rust fail=E0382
fn main() {
    let a = String::from("hello");
    let b = a;
    println!("{b}");
    println!("{a}");
}
```
---
It does not. `let b = a;` **moved** the text from `a` to `b`. There can be only one owner, so `a` gave up its claim, and the compiler will not let you use it.

Read the message closely. It shows where `a` was made, where the value moved, and where you tried to use it afterwards. Then it suggests a fix.
:::

::: trace What a move really does
```rust run
fn main() {
    let a = String::from("hello");
    let b = a;
    println!("{b}");
}
```
@ 2 | `a` owns the letters.
```sketch w=600 h=325 alt="a owns the letters h e l l o on the heap."
mem({frames:[{name:'main',vars:[['a',[['ptr','own:h'],['len','5'],['cap','5']],{c:'own'}]]}],heap:[{id:'h',cells:[...'hello'],cw:34}]})
```
@ 3 | The three small numbers are copied to `b`. The letters stay where they are. From now on `a` does not count.
```sketch w=600 h=325 alt="a is marked as moved out. b now owns the same letters."
mem({frames:[{name:'main',vars:[['a',[['ptr','own:h'],['len','5'],['cap','5']],{gone:true}],['b',[['ptr','own:h'],['len','5'],['cap','5']],{c:'own'}]]}],heap:[{id:'h',cells:[...'hello'],cw:34}]})
```
@ 5 | At the end only `b` frees the letters. Exactly once.
```sketch w=600 h=325 alt="b goes out of scope and the letters are freed once."
mem({frames:[{name:'main',vars:[['a',[['ptr','own:h'],['len','5'],['cap','5']],{gone:true}],['b',[['ptr','own:h'],['len','5'],['cap','5']],{gone:true,goneText:'gone'}]]}],heap:[{id:'h',dead:true,text:'freed once',y:66}]})
```
:::

A move is cheap. A text of a million letters moves as fast as a text of five, because only three numbers are copied.

## Functions take ownership too

Giving a value to a function works like `let`: the function becomes the owner.

```rust fail=E0382
fn main() {
    let name = String::from("Asha");
    greet(name);
    println!("bye {name}");
}

fn greet(who: String) {
    println!("hello {who}");
}   // `who` goes out of scope here, and the text is freed
```

A function can hand a value back by returning it, and then ownership moves to the caller.

```rust run
fn main() {
    let name = make_name();
    let name = add_title(name);
    println!("{name}");
}

fn make_name() -> String {
    String::from("Asha")
}

fn add_title(name: String) -> String {
    format!("Dr {name}")
}
```

Passing things in and out like this gets tiring. The next lesson shows how to **lend** a value.

## Small things are copied

::: predict The same program with a number. Does this compile?
```rust run
fn main() {
    let a = 5;
    let b = a;
    println!("{a} {b}");
}
```
---
Yes. An `i32` lives completely on the stack. Copying it copies the whole value, and there is nothing to free, so two of them cannot cause a double free.
:::

Types like this are called **Copy** types. `let b = a` duplicates them, and both names stay valid.

```sketch w=600 h=240 alt="Is there anything to clean up when the value goes away? If no, it is a Copy type: numbers, bool, char, tuples and arrays of those. If yes, it moves: String, Vec, files."
box(120,10,360,54,'is there something to clean up?',{c:'soft',size:20,tc:'ink'}); arrow([210,68],[140,112]); arrow([390,68],[460,112]); text(128,92,'no',{size:19}); text(446,92,'yes',{size:19});
box(12,118,262,48,'it is copied',{c:'ref',fill:'ref',tc:'ink'}); box(326,118,262,48,'it moves',{c:'own',fill:'own',tc:'ink'});
text(12,196,'numbers, bool, char,\ntuples and arrays of them',{size:18,c:'soft'}); text(326,196,'String, Vec, open files,\nanything that holds them',{size:18,c:'soft'})
```

## Asking for a real copy

If you truly want two separate texts, say so with `.clone()`.

```rust run type
fn main() {
    let a = String::from("hello");
    let b = a.clone();
    println!("{a} and {b}");
}
```

```sketch w=600 h=325 alt="a and b each own their own letters on the heap."
mem({frames:[{name:'main',vars:[['a',[['ptr','own:h1'],['len','5'],['cap','5']],{c:'own'}],['b',[['ptr','own:h2'],['len','5'],['cap','5']],{c:'own'}]]}],heap:[{id:'h1',cells:[...'hello'],cw:34},{id:'h2',cells:[...'hello'],cw:34}]})
```

Now the letters themselves are duplicated, and that costs time and memory. Rust makes you write it so that the cost is visible. While you are learning, using `.clone()` to get past a problem is fine. Later you will need it less.

::: trap Moving inside a loop
```rust fail=E0382
fn main() {
    let word = String::from("hey");
    for _ in 0..2 {
        shout(word);
    }
}

fn shout(w: String) {
    println!("{w}!");
}
```
The first round gives `word` away. In the second round there is nothing left to give. The compiler sees this without running the loop.
:::

::: exercise Make both lines print
Fix this in two ways: once with `clone`, and once by changing only the order of the lines.

```rust fail=E0382
fn main() {
    let list = vec![1, 2, 3];
    let sum = total(list);
    println!("{list:?}");
    println!("{sum}");
}

fn total(items: Vec<i32>) -> i32 {
    let mut sum = 0;
    for i in items {
        sum += i;
    }
    sum
}
```
---
Lend a duplicate:

```rust run
fn main() {
    let list = vec![1, 2, 3];
    let sum = total(list.clone());
    println!("{list:?}");
    println!("{sum}");
}

fn total(items: Vec<i32>) -> i32 {
    let mut sum = 0;
    for i in items {
        sum += i;
    }
    sum
}
```

Or print the list **before** giving it away: swap the two lines, so that `println!("{list:?}")` comes before `total(list)`. No copy is needed at all. Often the best fix is just the order.
:::

::: quiz After `let b = a;` with a `String`, what was copied?
- [ ] The letters
- [x] Only the pointer, the length and the capacity
- [ ] Nothing at all
---
That is why a move is cheap, whatever the size of the text.
:::

::: quiz Why is `i32` a Copy type and `String` is not?
- [ ] Numbers are more important
- [x] A `String` owns heap memory that must be freed exactly once
- [ ] A `String` is always larger
---
If copying the small part is a complete copy and nothing needs cleaning up, a type can be Copy.
:::

::: recap
- `let b = a` moves a value that owns something, and `a` can no longer be used.
- Passing a value to a function moves it in the same way.
- Numbers, `bool` and `char` are copied instead.
- `.clone()` makes a full second copy, and you can see the cost in the code.
:::
