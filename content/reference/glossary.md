---
title: Glossary
lead: The words of this course in one sentence each, with the lesson that explains them.
---
| Word | Meaning |
|---|---|
| **alignment** | The number that an address must be a multiple of. [Layout](@layout) |
| **arc** | Shared ownership with a counter that is safe for threads. [Shared state](@shared-state) |
| **associated type** | A type that belongs to a trait, chosen by each implementation. [Traits](@traits) |
| **async** | Makes a function that can pause while it waits. [Futures](@futures) |
| **atomic** | A read and a write in one step that cannot be split. [Atomics](@atomics) |
| **binary** | A finished program that a computer can run. [First program](@first-program) |
| **borrow** | To lend a value without giving it away. [Borrowing](@borrowing) |
| **borrow checker** | The part of the compiler that checks who may look and who may change. [Lesson](@borrow-checker) |
| **bound** | What a generic type must be able to do, such as `T: Display`. [Generics](@generics) |
| **box** | A pointer that owns one value on the heap. [Box](@box) |
| **capture** | How a closure keeps a variable from around it. [Closures](@closures) |
| **clone** | A full second copy, asked for openly. [Moves](@moves) |
| **closure** | A function without a name that can use the variables around it. [Closures](@closures) |
| **coherence** | The rule that there is only one implementation of a trait for a type. [Advanced traits](@advanced-traits) |
| **compiler** | The program that turns your text into a program. [First program](@first-program) |
| **copy type** | A type that is duplicated and not moved. [Moves](@moves) |
| **crate** | One thing the compiler builds, a program or a library. [Modules](@modules) |
| **data race** | Two threads use the same place at once, and at least one writes. [Shared state](@shared-state) |
| **deadlock** | Two threads wait for each other for ever. [Shared state](@shared-state) |
| **dereference** | To follow a pointer to its value, with `*`. [Borrowing](@borrowing) |
| **derive** | To let the compiler write a trait for you. [Everyday traits](@std-traits) |
| **drop** | The clean-up when an owner goes away. [Ownership](@ownership) |
| **dyn** | A type that is known only while running. [Trait objects](@trait-objects) |
| **edition** | A set of language rules that a project chooses. [Cargo](@cargo) |
| **enum** | A type that is exactly one of several cases. [Enums](@enums) |
| **executor** | The loop that polls futures. [Executor](@executor) |
| **expression** | Code that works out to a value. [Functions](@functions) |
| **FFI** | Calling code in another language, usually C. [FFI](@ffi) |
| **future** | A job that can stop and go on later. [Futures](@futures) |
| **generic** | Code with types as inputs. [Generics](@generics) |
| **guard** | A value that gives something back when it is dropped. [Deref and Drop](@deref-drop) |
| **heap** | Memory of any size that must be given back. [Stack and heap](@stack-heap) |
| **interior mutability** | Changing something through a shared reference. [Rc and RefCell](@rc-refcell) |
| **invariant** | Something that must be true at every moment. [Build a Vec](@build-vec) |
| **iterator** | Something that hands out one value after another. [Iterators](@iterators) |
| **lifetime** | A name for how long a borrow is valid. [Lifetimes](@lifetimes) |
| **macro** | Code that writes code. [Macros](@macros) |
| **monomorphization** | Making one version of generic code for each type. [Generics](@generics) |
| **move** | To hand ownership to a new owner. [Moves](@moves) |
| **mutex** | A lock that lets in one thread at a time. [Shared state](@shared-state) |
| **newtype** | A struct around one value, to give it a meaning. [Patterns](@patterns) |
| **niche** | A pattern of bits that a type never uses. [Layout](@layout) |
| **owner** | The variable that is responsible for a value. [Ownership](@ownership) |
| **panic** | An orderly stop because of a bug. [When things go wrong](@result) |
| **pin** | A promise that a value will not be moved. [Futures](@futures) |
| **pointer** | A variable that holds an address. [Stack and heap](@stack-heap) |
| **reference** | A pointer that borrows, `&` or `&mut`. [Borrowing](@borrowing) |
| **scope** | The part of the code where a name exists. [Ownership](@ownership) |
| **send and sync** | May move to another thread, and may be shared between threads. [Send and Sync](@send-sync) |
| **shadowing** | A second `let` with the same name. [Variables](@variables) |
| **slice** | A borrowed window onto a row of items. [Slices](@slices) |
| **stack** | The pile of trays for running functions. [Stack and heap](@stack-heap) |
| **trait** | A promise about what a type can do. [Traits](@traits) |
| **undefined behaviour** | When a rule was broken and nothing can be trusted any more. [Unsafe](@unsafe) |
| **unsafe** | Code where you carry the proof and not the compiler. [Unsafe](@unsafe) |
| **variance** | When one lifetime may stand in for another. [Variance](@variance) |
| **vtable** | The table of functions behind a `dyn`. [Trait objects](@trait-objects) |
| **waker** | The bell that says a future can go on. [Futures](@futures) |
