---
title: How to use this course
lead: Set up your machine once, then work through one small lesson at a time with your hands on the keyboard.
---
## The three sprints

The course is one long path. Every lesson uses only what came before it, so if something looks unfamiliar, it is explained above, not below.

```sketch w=600 h=300 alt="A rising path in three stages. Beginning: write programs and say who owns what. Intermediate: write code others build on. Mastering: open the parts others treat as magic."
box(10,170,176,66,'Beginning',{c:'own',fill:'own',size:23,tc:'ink'}); box(212,94,176,66,'Intermediate',{c:'ref',fill:'ref',size:23,tc:'ink'}); box(414,18,176,66,'Mastering',{c:'mut',fill:'mut',size:23,tc:'ink'});
arrow([98,164],[206,128],{bend:.25}); arrow([300,88],[408,52],{bend:.25});
text(12,262,'write programs, say\nwho owns what',{size:18,c:'soft'}); text(214,186,'write code others\ncan build on',{size:18,c:'soft'}); text(416,110,'open the parts\nothers treat as\nmagic',{size:18,c:'soft'})
```

- **Sprint 1, Beginning.** Values, memory, ownership, borrowing, your own types, and errors. You finish with a command-line program that saves its data.
- **Sprint 2, Intermediate.** Generics, traits, lifetimes, closures, iterators, smart pointers, tests and threads. You finish with a fast search tool.
- **Sprint 3, Mastering.** Memory layout, `unsafe`, atomics, async from scratch, macros, talking to C, small devices and speed. You finish with a web server built from nothing but the standard library.

## Set up your machine

You need two things: the Rust tools and a text editor.

**On a Mac or Linux**, open a terminal and run the official installer from [rustup.rs](https://rustup.rs):

```sh
$ curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

Press Enter to accept the default. If it later says a linker is missing on a Mac, run `xcode-select --install`.

**On Windows**, download and run the installer from [rustup.rs](https://rustup.rs). It also tells you if you need the Visual Studio C++ build tools.

Open a **new** terminal window and check that it worked:

```sh
$ rustc --version
rustc {{rust}}
```

Your number may be higher. Newer versions still run everything here, because Rust promises not to break old code.

For the editor, [VS Code](https://code.visualstudio.com) with the **rust-analyzer** extension works well. It underlines mistakes while you type.

## How a lesson works

Look for these five things in each lesson.

- **Predict.** Stop and guess before you open the answer. A wrong guess is worth more than a right one, because you will remember it.
- **Type it here.** Many programs have this button. It lets you type over the faded code, and shows the first wrong character at once.
- **Playground.** It opens the program in the official Rust Playground, where you can change it and run it without installing anything.
- **Exercise.** A small task with a hidden solution. Try for at least ten minutes before you look.
- **Questions.** The questions at the end of each lesson come back later on the [review page](@review), at growing gaps.

::: idea The habit that matters most
Type the code. Do not paste it. Then change one thing and guess what will happen. Do this for ten minutes every day, and it beats three hours on Sunday.
:::

## What the colours mean

The drawings always use the same four colours.

```sketch w=600 h=150 alt="Yellow is the owner of a value, blue is a shared borrow that can read, red is an exclusive borrow that can change, purple is data on the heap."
box(14,16,132,50,'owner',{c:'own',fill:'own',tc:'ink'}); text(14,96,'must free\nthe value',{size:18,c:'soft'});
box(162,16,132,50,'reader',{c:'ref',fill:'ref',tc:'ink'}); text(162,96,'may look,\nmay not change',{size:18,c:'soft'});
box(310,16,132,50,'writer',{c:'mut',fill:'mut',tc:'ink'}); text(310,96,'the only one\nwith access',{size:18,c:'soft'});
box(458,16,128,50,'heap data',{c:'heap',fill:'heap',tc:'ink'}); text(458,96,'the value\nitself',{size:18,c:'soft'});
```

You do not need to know what these words mean yet. Come back here when you meet them.

## When you get stuck

Being stuck is a normal part of learning Rust, because the compiler refuses programs that other languages would run. When it happens:

1. Read the first line of the error, then the line that starts with `help`.
2. Look the code up in the [error decoder](@errors), for example [E0382](!E0382).
3. Draw the memory on paper: who owns the value, and who is looking at it?
4. Go back one lesson. Ownership and borrowing often need two passes, and so does almost everyone who learns them.

You are ready. [Write your first program](@first-program).
