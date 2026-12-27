---
title: Procedural macros
lead: derive(Debug) is a Rust program that reads your struct and writes code. You can write such a program yourself.
---
## A function from code to code

A **procedural macro** is an ordinary Rust function that the compiler calls while it builds your program. It gets a stream of tokens, and returns a new one. There are three kinds:

| Kind | Looks like | Known from |
|---|---|---|
| derive | `#[derive(Name)]` | `Debug`, serde's `Serialize` |
| attribute | `#[name]` | `#[tokio::main]` |
| function-like | `name!(...)` | `sqlx::query!` |

```sketch w=600 h=180 alt="The struct Motor goes to your macro. syn turns the tokens into a tree. Your code looks at the fields. quote writes an impl block, which is compiled with the rest."
flow(8,40,[['struct\nMotor { .. }','soft'],['syn: read\ninto a tree','ref'],['your code\ndecides','own'],['quote: write\nan impl','ok']],{bh:72,size:17,gap:30}); text(8,24,'tokens in',{size:17,c:'soft'}); text(592,24,'tokens out',{size:17,c:'soft',anchor:'end'}); text(8,160,'it runs inside the compiler, on your machine',{size:19,c:'soft'})
```

Such a macro must live in a crate of its own, because it has to be finished before the crate that uses it can be compiled. Two libraries do the hard part: **syn** reads Rust code into a tree, and **quote** turns a template back into tokens.

## The goal

We want to print the names and types of all fields of a struct, for example to make a settings page:

```rust src=describe/tests/use_it.rs region=use plain
```

Then `Motor::describe()` should return `[("name", "String"), ("max_speed", "u32")]`. Real derives usually implement a trait. For simplicity, ours adds an ordinary function to the type.

## The crate

```toml src=describe/Cargo.toml
```

`proc-macro = true` tells Cargo that this crate runs inside the compiler.

```rust src=describe/src/lib.rs region=derive plain
```

Step by step:

1. **`parse_macro_input!`** reads the tokens into a `DeriveInput`: name, generics, fields.
2. We accept only structs with named fields. For everything else, we return a **compile error** that points at the user's code. `syn::Error` with a `span` does that. A plain `panic!` would only give an unhelpful message.
3. **`split_for_impl`** divides the generics into the three places where they are needed. So the macro also works for `struct Pair<T>`.
4. **`quote!`** is a template. `#name` puts in a variable, and `#(...)*` repeats, much as in `macro_rules!`.

## Reading extra instructions

You have seen `#[serde(default)]` on a field. Such **helper attributes** must be declared, as in `attributes(describe)`. Ours is `#[describe(skip)]`, and it leaves a field out.

```rust src=describe/src/lib.rs region=skip plain
```

## Testing

Test it like any other library, from `tests/`:

```rust src=describe/tests/use_it.rs region=tests plain
```

To see the code that a macro wrote, install `cargo-expand` and run `cargo expand`. The crate **trybuild** tests that wrong uses give the right **error message**. A macro is only as good as its messages.

::: trap A macro runs code on your machine
A procedural macro is a program that runs while you build, with all your rights. That is one more reason to choose your dependencies carefully.
:::

## When is it worth it?

A procedural macro costs compile time, and it needs a crate of its own. It is worth it when many types need the same mechanical code, and that code depends on their fields. For a few similar items, `macro_rules!` is enough.

::: exercise Extend it
1. Add a function `field_count()` to the generated code.
2. Give fields a readable name: `#[describe(name = "top speed")]`. In `parse_nested_meta`, read the value with `meta.value()?.parse::<syn::LitStr>()?`.
3. What happens with an enum? Try it and read the message.
---
For the first one, count while you write the template:

```rust plain
let count = names.len();
quote! {
    pub fn field_count() -> usize {
        #count
    }
}
```

`#count` puts the number into the code as `3usize`. The count is made while compiling, and the finished function only returns a constant.
:::

::: quiz Why must a derive macro live in its own crate?
- [ ] For better speed
- [x] It must be compiled before the code that uses it
- [ ] Because of the orphan rule
---
The compiler loads it as a finished program and calls it.
:::

::: quiz How should a macro report wrong input?
- [ ] With `panic!`
- [x] With `syn::Error` and the span of the wrong place
- [ ] By writing nothing
---
Then the error appears at the right place in the user's code, as with a normal compiler error.
:::

::: recap
- A procedural macro is a function from tokens to tokens, run by the compiler.
- `syn` reads, your code decides, `quote` writes.
- Good spans make good error messages.
:::
