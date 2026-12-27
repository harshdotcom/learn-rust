---
title: Talking to C
lead: Operating systems, drivers and thirty years of libraries speak C. Rust can call them, and can be called by them, at no extra cost.
---
## Two sides of a border

C is the common language of computers. If two languages want to talk to each other, they usually do it with the calling rules of C, its **ABI**. Rust knows them.

The compiler cannot see what happens on the other side. So the border is `unsafe`, and your job is to build a safe gate there.

```sketch w=600 h=200 alt="Left: your safe Rust program. Middle: a thin safe wrapper that checks and converts. Right: the C library, with raw pointers and error codes."
box(10,30,170,96,'your\nprogram',{c:'ok',fill:'ok',size:20,tc:'ink'}); box(214,30,172,96,'safe\nwrapper',{c:'own',fill:'own',size:20,tc:'ink'}); box(420,30,170,96,'C library',{c:'mut',fill:'mut',size:20,tc:'ink'}); arrow([184,78],[210,78]); arrow([390,78],[416,78]); text(10,158,'&str, Result,\nownership',{size:17,c:'soft'}); text(214,158,'checks, converts,\nfrees',{size:17,c:'soft'}); text(420,158,'pointers, codes,\nrules in a manual',{size:17,c:'soft'})
```

## Calling C from Rust

The C standard library is already linked into most Rust programs, so you can try it at once.

```rust run type
use std::ffi::{CStr, CString, c_char, c_int};

unsafe extern "C" {
    safe fn getpid() -> c_int;
    fn strlen(text: *const c_char) -> usize;
    fn getenv(name: *const c_char) -> *const c_char;
}

fn c_length(text: &str) -> Option<usize> {
    let text = CString::new(text).ok()?;        // adds the final 0
    // SAFETY: a CString is valid, ends with 0, and lives until after the call.
    Some(unsafe { strlen(text.as_ptr()) })
}

fn env(name: &str) -> Option<String> {
    let name = CString::new(name).ok()?;
    // SAFETY: name is a valid C string. The result is null or a C string that
    // stays valid while nobody changes the environment. We copy it at once.
    unsafe {
        let value = getenv(name.as_ptr());
        if value.is_null() {
            return None;
        }
        Some(CStr::from_ptr(value).to_string_lossy().into_owned())
    }
}

fn main() {
    println!("{}", u32::try_from(getpid()) == Ok(std::process::id()));
    println!("{:?}", c_length("hello"));
    println!("{:?}", c_length("he\0llo"));
    println!("{:?}", env("NO_SUCH_VARIABLE"));
}
```

- `unsafe extern "C" { ... }` lists functions from the other side. If you get a type wrong here, nobody notices until it crashes. That is why the block itself is marked `unsafe`.
- `safe fn` marks those that can be called without danger, whatever the input is. `getpid`, the number of this process, takes no input at all. (It exists on Mac and Linux.)
- `c_int` and `c_char` are the C types for the machine at hand.

## Text is different

| | Rust `&str` | C `char *` |
|---|---|---|
| Where does it end? | the length is stored | at the first zero byte |
| Contents | always UTF-8 | any bytes |
| Who frees it? | the owner | read the manual |

`CString` owns text with a zero at the end, and `CStr` borrows it. For fixed text there is `c"hello"`.

::: trap The classic mistake
```rust warn
use std::ffi::{CString, c_char};

fn main() {
    let p: *const c_char = CString::new("hi").unwrap().as_ptr();
    println!("{}", p.is_null());
}
```
The `CString` is a temporary value. It is freed at the end of the line, and `p` points at nothing. Keep the `CString` in a variable as long as the pointer is used. Rust warns you about this one.
:::

## Letting C call Rust

```rust src=for-c/src/lib.rs region=api plain
```

- `extern "C"` uses the calling rules of C.
- `#[unsafe(no_mangle)]` keeps the name as it is written. Normally Rust adds something to each name. It is marked `unsafe` because two functions with the same name would be a problem for the whole program.
- `#[repr(C)]` fixes the [order of the fields](@layout).

A panic must not run across the border into C. With `extern "C"`, Rust ends the program in that case. If you want to report the failure, use `std::panic::catch_unwind`.

In `Cargo.toml`, ask for a library that C can link:

```toml src=for-c/Cargo.toml
```

And the C side:

```c src=for-c/demo.c
```

```sh
$ cargo build --release
$ cc demo.c -L target/release -lfor_c -o demo
$ LD_LIBRARY_PATH=target/release ./demo
average 2.0 of 3 readings
```

On a Mac, the last variable is called `DYLD_LIBRARY_PATH`.

## Handing over ownership

The most important question at the border: **who frees it?** Memory from Rust's allocator must be freed by Rust, and memory from C's `malloc` by C's `free`. Never mix them.

The usual pattern is a pair of functions, one that makes and one that frees:

- `Box::into_raw(b)` gives ownership away and returns a raw pointer.
- `Box::from_raw(p)` takes it back. After that, the box frees the value as usual.

You see both in `log_new` and `log_free` above. For C, the pointer is **opaque**: it can pass it around, and cannot look inside.

## You do not have to write it by hand

- **bindgen** reads a C header and writes the `extern` block.
- **cbindgen** reads your Rust code and writes a C header.
- **PyO3** builds Python modules in Rust, a popular way to make a slow Python part fast.
- **cxx** makes a safe bridge to C++.
- Crates that end in `-sys` hold raw bindings. The crate without this ending is the safe wrapper around it.

::: exercise Wrap a C function
`atoi` turns text into a number, and gives 0 for rubbish. Write a safe wrapper `fn parse_c(text: &str) -> Option<i32>`. What does it have to do so that "0" and "abc" can be told apart?
---
```rust run
use std::ffi::{CString, c_char, c_int};

unsafe extern "C" {
    fn atoi(text: *const c_char) -> c_int;
}

fn parse_c(text: &str) -> Option<i32> {
    let digits = text.strip_prefix('-').unwrap_or(text);
    if digits.is_empty() || digits.len() > 9 || !digits.bytes().all(|b| b.is_ascii_digit()) {
        return None;            // atoi cannot report these
    }
    let c = CString::new(text).ok()?;
    // SAFETY: c is a valid C string that lives until after the call.
    Some(unsafe { atoi(c.as_ptr()) })
}

fn main() {
    for t in ["42", "-7", "0", "abc", ""] {
        println!("{t:?} {:?}", parse_c(t));
    }
}
```
The wrapper checks everything that C does not report. In the end the Rust side does most of the work, and `text.parse::<i32>()` would be better. That is a common finding too.
:::

::: quiz Why does `CString::new("a\0b")` fail?
- [ ] Zero is not UTF-8
- [x] C would think that the text ends at the zero
- [ ] The text is too short
---
Everything after it would be lost without a word. So the conversion returns a `Result`.
:::

::: quiz C calls your `log_new` and later wants to free the pointer. How?
- [ ] With `free()`
- [x] With your function `log_free`
- [ ] Not at all
---
The memory came from Rust's allocator, so it has to go back there.
:::

::: recap
- `unsafe extern "C"` declares foreign functions, and `extern "C" fn` offers your own.
- Text crosses the border as `CString` and `CStr`.
- Whoever allocates also frees.
- Put a small safe wrapper around it, and keep `unsafe` out of the rest.
:::
