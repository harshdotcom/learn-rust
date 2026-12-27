---
title: The stack and the heap
lead: Memory is one long street of numbered boxes. Your program uses it in two very different ways, and everything special about Rust starts here.
---
## Memory is a numbered street

Every byte in memory has a number, its **address**. A program needs places to put its values, and it must know which places are free. There are two systems for that. Both are just parts of the same memory.

## The stack: a pile of trays

When a function starts, it gets a tray for its variables. When it calls another function, a new tray goes on top. When that function ends, its tray is taken away, and everything on it is gone. This pile is the **stack**, and each tray is a **stack frame**.

::: trace Watch the trays
```rust run
fn main() {
    let a = 2;
    let b = double(a);
    println!("{b}");
}

fn double(n: i32) -> i32 {
    let result = n * 2;
    result
}
```
@ 2 | `main` has a tray. It holds `a`.
```sketch w=560 h=190 alt="One frame named main holding a equals 2."
mem({frames:[{name:'main',vars:[['a','2']]}],heap:[]})
```
@ 7-8 | Calling `double` puts a second tray on the pile. It has its own copy of the number.
```sketch w=560 h=250 alt="Frame main holding a equals 2, and frame double holding n equals 2 and result equals 4."
mem({frames:[{name:'main',vars:[['a','2']]},{name:'double',vars:[['n','2'],['result','4']]}],heap:[]}); text(310,175,'on top of the pile:\nthis one is working',{size:18,c:'soft'})
```
@ 3 | `double` has finished. Its tray is gone, and only the answer was handed back.
```sketch w=560 h=250 alt="Frame main holding a equals 2 and b equals 4. The frame of double is gone."
mem({frames:[{name:'main',vars:[['a','2'],['b','4']]},{name:'double (gone)',gone:true,vars:[['n','2',{goneText:' '}]]}],heap:[]})
```
:::

The stack is extremely fast. To make room, the computer moves one number, the position of the top. To clean up, it moves it back. But this speed has two conditions.

1. **The size must be known in advance.** A tray is laid out while compiling.
2. **A value cannot outlive its function.** When the tray goes, so does the value.

## The heap: a warehouse

What about text that a person types? You cannot know its length while compiling. And what about a list that must stay alive after the function that built it has ended?

For that there is the **heap**. You ask for a piece of memory of any size, and you get back its address. The piece stays yours until someone gives it back.

```sketch w=600 h=220 alt="On the stack, a small variable of known size holds an address. On the heap is the text itself, as long as it needs to be. The address points to it."
mem({frames:[{name:'main',vars:[['word',[['address','own:h'],['length','5']],{c:'own'}]]}],heap:[{id:'h',cells:['h','e','l','l','o'],cw:34}]}); text(12,180,'small, size known',{size:19,c:'soft'}); text(312,180,'any size, can grow',{size:19,c:'soft'}); text(12,206,'cleaned up with the tray',{size:18,c:'soft'}); text(312,206,'someone must free it',{size:18,c:'mut'})
```

An address stored in a variable is called a **pointer**. The picture shows the usual pattern: a small part of known size on the stack, pointing to the real data on the heap.

| | Stack | Heap |
|---|---|---|
| Getting memory | instant | takes some work to find a free piece |
| Size | known while compiling | decided while running |
| Lives until | the function ends | someone frees it |
| In Rust | numbers, tuples, arrays, all local variables | the contents of `String`, `Vec`, `Box` |

## The question behind this whole language

The stack cleans itself. The heap does not. So: **who frees the heap memory, and when?**

- Too early, and someone is still using it. That is called **use after free**.
- Twice, and you may damage memory that now belongs to something else. That is a **double free**.
- Never, and the program slowly eats all the memory. That is a **leak**.

C leaves this to you. Java and Go give it to a garbage collector. Rust has a third answer, and it uses the one thing that already cleans up by itself: the stack. If every piece of heap memory belongs to exactly one variable on the stack, then when that variable's tray goes away, the heap memory can go with it.

That is **ownership**. First you will meet the two types that need it most.

::: deep See the addresses yourself
You can ask Rust where a value lives. `{:p}` prints an address, and `&` means "the place of", which you will learn fully soon.

```rust run vary
fn main() {
    let a = 1;
    let b = 2;
    let text = String::from("hi");
    println!("a is at    {:p}", &a);
    println!("b is at    {:p}", &b);
    println!("text is at {:p}", &text);
    println!("its letters are at {:p}", text.as_ptr());
}
```

The first three addresses are close together, on the stack. The letters are far away, on the heap. Your numbers will differ on every run.
:::

::: quiz A user types their name. Where do the letters go?
- [ ] On the stack, because it is faster
- [x] On the heap, because the length is not known while compiling
- [ ] In the compiled program
---
The stack needs sizes in advance. The small part that points to the letters does live on the stack.
:::

::: quiz What happens to a function's local variables when it returns?
- [x] They are gone, because its tray is removed
- [ ] They stay until you free them
- [ ] A garbage collector finds them later
---
Removing the tray is a single step, however many variables it held.
:::

::: recap
- The stack is a pile of trays, one for each running function. It cleans itself.
- The heap gives memory of any size, and someone has to return it.
- A pointer is a variable that holds an address.
- Rust ties each piece of heap memory to one variable on the stack.
:::
