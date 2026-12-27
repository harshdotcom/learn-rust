---
title: Testing
lead: A test is a small program that checks your program. Rust has everything built in, and even the examples in your documentation are tested.
---
## The problem: it worked yesterday

You change one function and something else breaks. Without tests you find out next month, from a user. With tests you find out in two seconds.

```rust test type file=src/lib.rs
pub fn clamp_speed(percent: i32) -> i32 {
    if percent < 0 {
        0
    } else if percent > 100 {
        100
    } else {
        percent
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normal_values_stay() {
        assert_eq!(clamp_speed(40), 40);
    }

    #[test]
    fn limits_hold() {
        assert_eq!(clamp_speed(-5), 0);
        assert_eq!(clamp_speed(101), 100);
    }
}
```

Run it with `cargo test`.

- `#[test]` marks a function as a test. It passes if it does not panic.
- `assert_eq!(left, right)` panics if the two differ, and prints both.
- `#[cfg(test)]` means "compile this module only for testing", so tests never end up in your finished program.
- `use super::*` brings in everything from the module around it, private functions as well.

## What a failure looks like

```rust test exit=101
pub fn average(values: &[f64]) -> f64 {
    values.iter().sum::<f64>() / values.len() as f64
}

#[test]
fn average_of_nothing_is_zero() {
    assert_eq!(average(&[]), 0.0, "an empty list needs a decision");
}
```

The test found a real question: what is the average of nothing? As you know, `Option` is the honest answer.

## What to test

```sketch w=600 h=250 alt="Three layers. Many unit tests, small and fast, for one function. Some integration tests that use the library from outside. A few that run the whole program."
box(14,170,572,60,'many unit tests: one function, private parts too',{c:'ok',fill:'ok',size:19,tc:'ink'}); box(90,96,420,60,'some integration tests: from outside',{c:'ref',fill:'ref',size:19,tc:'ink'}); box(160,22,280,60,'a few that run it all',{c:'own',fill:'own',size:19,tc:'ink'}); text(456,56,'slower, realistic',{size:17,c:'soft'})
```

- **The normal case**, once.
- **The edges**: empty, one item, the largest value, zero, exactly on the limit.
- **Each error** that your function promises to return.
- **Every bug you fix.** First write a test that fails because of the bug. Then fix it. It will never come back unnoticed.

For decimals, compare with a tolerance: `assert!((a - b).abs() < 1e-9)`.

## Testing for errors and panics

```rust test type
fn parse_id(text: &str) -> Result<u32, String> {
    text.parse().map_err(|_| format!("bad id {text:?}"))
}

fn must_be_small(n: u32) {
    assert!(n < 10, "{n} is too big");
}

#[test]
fn bad_ids_are_reported() {
    assert_eq!(parse_id("x7"), Err(String::from("bad id \"x7\"")));
}

#[test]
#[should_panic(expected = "too big")]
fn big_numbers_panic() {
    must_be_small(99);
}

#[test]
fn a_test_may_use_question_marks() -> Result<(), String> {
    let id = parse_id("7")?;
    assert_eq!(id, 7);
    Ok(())
}
```

## From outside: integration tests

Files in a folder `tests/`, next to `src/`, are separate programs that use your library as any other user would. They only see what is `pub`.

```rust plain file=tests/task_list.rs
use tasks::TaskList;

#[test]
fn adding_then_finishing() {
    let mut list = TaskList::default();
    list.add("write a test").unwrap();
    assert!(list.finish(1).unwrap().done);
}
```

This is why the real work belongs in `lib.rs`: a program that only has a `main.rs` cannot be tested from outside.

## Documentation that cannot lie

Comments with three slashes are documentation. `cargo doc --open` turns them into a website. And code inside them is compiled and run by `cargo test`.

```text
/// Keeps a speed between 0 and 100.
///
/// ```
/// assert_eq!(robot::clamp_speed(250), 100);
/// ```
pub fn clamp_speed(percent: i32) -> i32 {
```

If you change the function and forget the example, the test fails. So the examples in Rust documentation are nearly always right.

## Useful commands

```sh
$ cargo test                  # everything
$ cargo test limits           # only tests with "limits" in the name
$ cargo test -- --nocapture   # show what the tests print
```

::: exercise Find the bug with a test
This function should say whether a year is a leap year: every 4 years, but not every 100, except every 400. Write tests for 2024, 2023, 1900 and 2000. Then fix the function.

```rust check kind=lib
pub fn is_leap(year: u32) -> bool {
    year % 4 == 0 && year % 100 != 0
}
```
---
```rust test
pub fn is_leap(year: u32) -> bool {
    year % 4 == 0 && (year % 100 != 0 || year % 400 == 0)
}

#[test]
fn ordinary_years() {
    assert!(is_leap(2024));
    assert!(!is_leap(2023));
}

#[test]
fn century_years() {
    assert!(!is_leap(1900));
    assert!(is_leap(2000));
}
```
The year 2000 was the one that failed. Tests at the edges of a rule find the most.
:::

::: quiz You fix a bug. When do you write its test?
- [x] Before the fix, and you watch it fail
- [ ] After the release
- [ ] Never, the bug is gone
---
If you never saw the test fail, you do not know whether it can.
:::

::: quiz What can a file in `tests/` see?
- [ ] Everything, private functions included
- [x] Only what is `pub`
- [ ] Only `main`
---
It stands where your users stand.
:::

::: recap
- `#[test]`, `assert!`, `assert_eq!` and `cargo test` are all you need to start.
- Test the edges, the errors, and every bug you fix.
- Examples in documentation are tests too.
:::
