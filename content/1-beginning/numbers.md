---
title: Numbers, down to the bits
lead: Why does Rust have twelve kinds of whole number? Because memory is made of switches, and you decide how many to use.
---
## The problem: a number needs a size

Memory is a long row of tiny switches. Each is off or on, 0 or 1, and is called a **bit**. Eight bits together are a **byte**. With 8 switches you can make 2 x 2 x 2 x 2 x 2 x 2 x 2 x 2 = 256 patterns, so one byte can tell 256 numbers apart: 0 to 255.

```sketch w=600 h=165 alt="Eight switches showing 0 0 1 0 1 0 1 0. Their places are worth 128, 64, 32, 16, 8, 4, 2 and 1. The ones that are on are 32, 8 and 2, which add up to 42."
const v=[128,64,32,16,8,4,2,1],b=[0,0,1,0,1,0,1,0]; v.forEach((n,i)=>{text(46+i*66,24,String(n),{size:18,c:b[i]?'own':'dim',anchor:'middle'}); box(20+i*66,34,52,52,String(b[i]),{c:b[i]?'own':'dim',fill:b[i]?'own':undefined,mono:true,size:24,tc:b[i]?'ink':'dim'})});
text(300,122,'32 + 8 + 2 = 42',{size:24,anchor:'middle'}); text(300,152,'one byte, the type u8',{size:18,c:'soft',anchor:'middle'})
```

More bits means a bigger range, and more memory. Rust lets you choose, and puts the choice in the name.

| Type | Bits | Smallest | Largest |
|---|---|---|---|
| `u8` | 8 | 0 | 255 |
| `i8` | 8 | -128 | 127 |
| `u16` | 16 | 0 | 65,535 |
| `i32` | 32 | about -2.1 billion | about 2.1 billion |
| `u64` | 64 | 0 | about 18 billion billion |
| `usize` | as wide as an address | 0 | depends on the machine |

`u` means **unsigned**: zero and up. `i` means **integer with a sign**: it can be negative. The number is how many bits. There are also `u32`, `i16`, `i64`, `u128`, `i128` and `isize`.

**Which one should you use?** `i32` for ordinary whole numbers, and it is what Rust picks if you do not say. `usize` for counting things in memory, because it is as wide as a memory address. `u8` for raw bytes. Choose others when you have a reason.

## What if it does not fit?

::: predict A `u8` holds 255. Add one. What happens when you run it?
```rust panic
fn main() {
    let text = "255";
    let full: u8 = text.parse().unwrap();
    let more = full + 1;
    println!("{more}");
}
```
---
The program stops with a clear message. In C, an unsigned byte would silently become 0, and the wrong number would travel on through your program. Rust calls a stop like this a **panic**.

This check is on in debug builds. In release builds it is off by default for speed, and the value wraps around to 0. So if a number might overflow, say what you want, as below.
:::

Say what you mean, and the behaviour is the same in every build:

```rust run
fn main() {
    let full: u8 = 255;
    println!("{}", full.wrapping_add(1));    // go round to 0
    println!("{}", full.saturating_add(1));  // stay at the top
    println!("{:?}", full.checked_add(1));   // tell me if it failed
}
```

`None` means "there is no answer". You will use it properly in [Option](@option).

## Dividing

```rust run
fn main() {
    println!("{}", 7 / 2);        // whole numbers: the rest is dropped
    println!("{}", 7 % 2);        // the rest
    println!("{}", 7.0 / 2.0);    // decimals keep it
}
```

Whole number division is not rounding. `7 / 2` is 3, and `-7 / 2` is -3. Dividing a whole number by zero panics.

## Decimals are close, not exact

`f64` and `f32` hold numbers with a decimal point, called **floating point**. They store a number in powers of two, so many ordinary decimals have no exact form. It is like writing one third as 0.333.

```rust run
fn main() {
    let sum: f64 = 0.1 + 0.2;
    println!("{sum}");
    println!("{}", sum == 0.3);
    println!("{}", (sum - 0.3).abs() < 1e-9);   // close enough?
}
```

So do not compare calculated decimals with `==`, and never keep money in them. Store money as whole cents or paise.

## Rust will not mix types for you

```rust fail=E0308
fn main() {
    let count: i32 = 3;
    let price: f64 = 2.5;
    let total: f64 = price * f64::from(count);
    let wrong: i64 = count;
    println!("{total} {wrong}");
}
```

The `total` line is fine, because it converts openly. The `wrong` line is not, even though every `i32` fits in an `i64`. Rust wants each conversion to be visible.

There are two common ways to convert:

```rust run
fn main() {
    let small: i32 = 300;
    let safe: i64 = i64::from(small);   // only exists when nothing can be lost
    let cut = small as u8;              // always works, may cut bits off
    println!("{safe} {cut}");
}
```

300 needs nine bits. `as u8` keeps the lowest eight, and 44 is what is left. Use `from` when it exists. Use `as` only when you want the cutting.

## Characters are numbers too

A `char` is one character from Unicode, a list that gives a number to nearly every letter, sign and emoji in the world. It takes four bytes, enough for any of them.

```rust run
fn main() {
    println!("{} {}", 'A', 'A' as u32);
    println!("{} {}", 'é', 'é' as u32);
    println!("{}", (b'A' + 2) as char);     // b'A' is the byte 65
}
```

::: exercise Seconds to a clock
Turn `let total: u32 = 7384;` seconds into hours, minutes and seconds, and print `2:03:04`. (Hint: `{m:02}` prints at least two digits.)
---
```rust run
fn main() {
    let total: u32 = 7384;
    let h = total / 3600;
    let m = total % 3600 / 60;
    let s = total % 60;
    println!("{h}:{m:02}:{s:02}");
}
```
:::

::: quiz Which type fits the number of items in a list?
- [ ] `i32`
- [x] `usize`
- [ ] `f64`
---
`usize` is as wide as a memory address, so it can count anything that fits in memory. Rust uses it for every length and position.
:::

::: quiz What is `x as u8` when `x` is the `i32` 300?
- [ ] An error
- [ ] 255
- [x] 44
---
`as` keeps the lowest 8 bits and drops the rest: 300 - 256 = 44. That is why `from` is the safer choice.
:::

::: recap
- A type like `u8` says how many bits, and whether there is a sign.
- Too big a number panics in debug builds. Use `checked_add` and its family to choose.
- Decimals are approximate. Conversions are always written out.
:::
