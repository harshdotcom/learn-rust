---
title: Your first program
lead: A computer only understands numbers. Before writing Rust, see how your words become something it can run.
---
## The problem: two very different readers

Your computer's processor can do a few tiny things: add two numbers, copy a number from one place to another, compare, jump. Each of those steps is itself a number, called **machine code**. People cannot comfortably write programs that way.

So we write text that people can read, and use a program to translate it. For Rust that program is the **compiler**, `rustc`.

```sketch w=600 h=190 alt="main.rs, text for people, goes into rustc, the compiler, which either produces a program the computer can run or an error message for you."
box(12,22,150,64,'main.rs',{c:'ref',fill:'ref',mono:true,size:19,tc:'ink'}); text(12,112,'text, for people',{size:18,c:'soft'});
box(226,22,150,64,'rustc',{c:'own',fill:'own',mono:true,size:19,tc:'ink'}); text(226,112,'the compiler',{size:18,c:'soft'});
box(440,22,148,64,'program',{c:'ok',fill:'ok',size:21,tc:'ink'}); text(440,112,'numbers, for\nthe machine',{size:18,c:'soft'});
arrow([166,54],[222,54]); arrow([380,54],[436,54]); arrow([300,124],[300,156],{c:'mut'}); text(300,180,'or an error, for you',{size:18,c:'mut',anchor:'middle'})
```

This happens **before** the program runs. That matters. A language like Python reads your text while the program is running, so it can only notice many mistakes when it reaches them. Rust checks the whole text first, and refuses to build a program it cannot trust.

## Write it

Make a folder, make a file in it called `main.rs`, and type this.

```rust run type
fn main() {
    println!("Hello, Rust!");
}
```

Then, in a terminal inside that folder:

```sh
$ rustc main.rs
$ ./main
Hello, Rust!
```

On Windows the second command is `.\main.exe`. The first command translates. The second runs the result. You could now delete `main.rs`, and the program would still run.

## Read it, piece by piece

- `fn` means "here is a **function**": a named piece of work.
- `main` is its name. This name is special, because the program always starts there.
- `()` holds the inputs. There are none, so it is empty.
- `{` and `}` mark where the work begins and ends.
- `println!` prints a line of text. The `!` means it is a **macro**, which writes some code for you. You will build your own in [Sprint 3](@macros). For now, read it as "print this".
- `"Hello, Rust!"` is text. Text in quotes is called a **string**.
- `;` ends the step, like a full stop.

A line that starts with `//` is a **comment**. The compiler skips it. Comments are for people.

```rust run
fn main() {
    // Steps run from top to bottom, one after another.
    println!("First");
    println!("Second");
}
```

## Break it on purpose

You learn a language's rules fastest by breaking them. Guess first.

::: predict The first semicolon is missing. What happens?
```rust fail=syntax
fn main() {
    println!("First")
    println!("Second");
}
```
---
Read the message from the top. The first line says what is wrong. The arrow line gives the file, the line and the column. The marks underneath show the exact spot, and often the fix itself. This is your main tool from now on, so get used to reading it slowly.

One `;` ends one step. Without it, Rust thinks the step goes on, and then meets a second `println!` that makes no sense there.
:::

::: trap A small detail that surprises people
The **last** line inside `{ }` can sometimes leave out its `;` and still compile. That is not an accident. You will see the reason in [functions](@functions). Until then, end every step with `;`.
:::

::: exercise Print a small sign
Print these three lines, exactly:

```text
+-------+
| RUST  |
+-------+
```
---
```rust run
fn main() {
    println!("+-------+");
    println!("| RUST  |");
    println!("+-------+");
}
```
:::

::: quiz When does Rust find a missing semicolon?
- [x] While compiling, before the program exists
- [ ] When the program reaches that line
- [ ] Never, it guesses what you meant
---
The compiler reads the whole file first. If anything is wrong, no program is made at all.
:::

::: quiz What does the computer need to run your finished program?
- [ ] The file `main.rs`
- [ ] The Rust compiler
- [x] Only the compiled program
---
The compiled file holds machine code. That is why you can hand a Rust program to someone who has never installed Rust.
:::

::: recap
- A compiler turns text for people into numbers for the machine, before anything runs.
- Every program starts at `fn main()`.
- An error message has a reason, a place, and often a fix.
:::
