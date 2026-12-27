---
title: Small devices and robots
lead: No operating system, no heap, 64 kilobytes of memory. The Rust you know still works, and its strictness is worth the most here.
---
## What is missing

A microcontroller costs as little as a cup of tea, and runs one program for years. There is no operating system. So there are no files, no threads, and nobody who hands out heap memory. Rust's standard library is built in layers for exactly this case.

```sketch w=600 h=235 alt="Three layers. core: types, Option, iterators, math, works everywhere. alloc: Box, Vec, String, needs an allocator. std: files, threads, network, needs an operating system."
box(14,160,572,56,'core: Option, slices, iterators, traits',{c:'ok',fill:'ok',size:20,tc:'ink'}); box(14,88,420,56,'alloc: Box, Vec, String, Arc',{c:'own',fill:'own',size:20,tc:'ink'}); box(14,16,280,56,'std: files, threads, net',{c:'ref',fill:'ref',size:20,tc:'ink'}); text(310,50,'needs an operating system',{size:17,c:'soft'}); text(446,112,'needs an\nallocator',{size:17,c:'soft'})
```

`#![no_std]` at the top of a crate says: give me only `core`. Nearly everything from this course is in there: ownership, traits, generics, iterators, `Option`, `Result`, atomics, and even async.

## A library that runs everywhere

This filter calculates the average of the last `N` readings. It needs no heap, because its size is part of its type.

```rust check kind=lib type file=src/lib.rs
#![no_std]

/// The average of the last `N` readings.
pub struct Smooth<const N: usize> {
    values: [f32; N],
    next: usize,
    count: usize,
}

impl<const N: usize> Smooth<N> {
    pub const fn new() -> Self {
        const { assert!(N > 0, "a filter needs at least one place") };
        Smooth { values: [0.0; N], next: 0, count: 0 }
    }

    pub fn add(&mut self, reading: f32) -> f32 {
        self.values[self.next] = reading;
        self.next = (self.next + 1) % N;
        self.count = (self.count + 1).min(N);
        self.values[..self.count].iter().sum::<f32>() / self.count as f32
    }
}

impl<const N: usize> Default for Smooth<N> {
    fn default() -> Self {
        Self::new()
    }
}
```

You can test it on your laptop with `cargo test`, because a `no_std` library also runs where there is an operating system. This is the most important habit in embedded work: keep the **calculating** apart from the **hardware**, and test it at your desk.

## Hardware is memory

On a small chip, you switch on a light by writing a number to a certain address. Such an address is called a **register**.

::: predict A loop waits until a sensor sets a bit. What may the optimiser do to it?
```rust plain
let status = 0x4002_1000 as *const u32;
while unsafe { *status } & 1 == 0 {}      // wait until bit 0 is set
```
---
The compiler sees that nobody in this program writes to that address. So it may read once, and then loop for ever. It cannot know that the **hardware** changes the value.

`read_volatile` says: "really read, every time". `write_volatile` does the same for writing.
:::

```rust run
use std::ptr;

struct Register(*mut u32);

impl Register {
    fn set_bit(&self, bit: u32) {
        // SAFETY: whoever makes a Register promises a valid address.
        unsafe {
            let old = ptr::read_volatile(self.0);
            ptr::write_volatile(self.0, old | (1 << bit));
        }
    }
}

fn main() {
    let mut fake_hardware = 0b0100u32;          // a stand-in for a real register
    let led = Register(&raw mut fake_hardware);
    led.set_bit(0);
    println!("{fake_hardware:04b}");
}
```

You will rarely do this yourself. For almost every chip there is a crate that was generated from the manufacturer's description, and that gives each register a name and a type.

## Types that know the wiring

The [typestate pattern](@patterns) is at home here. A pin is either an input or an output:

```rust run type
use std::marker::PhantomData;

struct Input;
struct Output;

struct Pin<Mode> {
    number: u8,
    _mode: PhantomData<Mode>,
}

impl Pin<Input> {
    fn new(number: u8) -> Self {
        Pin { number, _mode: PhantomData }
    }
    fn into_output(self) -> Pin<Output> {
        Pin { number: self.number, _mode: PhantomData }
    }
}

impl Pin<Output> {
    fn set_high(&mut self) {
        println!("pin {} is high", self.number);
    }
}

fn main() {
    let mut led = Pin::new(13).into_output();
    led.set_high();
    println!("{} bytes", size_of::<Pin<Output>>());
}
```

`PhantomData<Mode>` takes no memory. It only tells the compiler that the type has something to do with `Mode`. And ownership helps too. `into_output(self)` takes the pin, so two parts of the program can never both believe that pin 13 is theirs.

## One driver for every chip

The crate **embedded-hal** defines traits such as `OutputPin`, `SpiDevice` and `I2c`. A driver for a sensor is written against those traits. Chip makers' crates implement them. So one driver works on hundreds of chips, and you can test it with a fake pin:

```rust run
trait OutputPin {
    fn set(&mut self, high: bool);
}

struct Led<P: OutputPin> {
    pin: P,
}

impl<P: OutputPin> Led<P> {
    fn blink(&mut self, times: u32) {
        for _ in 0..times {
            self.pin.set(true);
            self.pin.set(false);
        }
    }
}

#[derive(Default)]
struct FakePin {
    history: Vec<bool>,
}

impl OutputPin for FakePin {
    fn set(&mut self, high: bool) {
        self.history.push(high);
    }
}

fn main() {
    let mut led = Led { pin: FakePin::default() };
    led.blink(2);
    println!("{:?}", led.pin.history);
}
```

## A complete program for a chip

On a real device you also need to say what happens at the start and in a panic. This is roughly what a blinking light looks like with [Embassy](https://embassy.dev/), a framework for async Rust on microcontrollers:

```rust plain file=src/main.rs
#![no_std]
#![no_main]

use embassy_executor::Spawner;
use embassy_rp::gpio::{Level, Output};
use embassy_time::Timer;
use {defmt_rtt as _, panic_probe as _};     // log output and panic handler

#[embassy_executor::main]
async fn main(_spawner: Spawner) {
    let p = embassy_rp::init(Default::default());
    let mut led = Output::new(p.PIN_25, Level::Low);
    loop {
        led.toggle();
        Timer::after_millis(500).await;
    }
}
```

It is the async that you know from [writing a runtime](@executor). While all tasks are waiting, the chip sleeps and saves power. An interrupt from the hardware is the bell that wakes it.

::: note Not tested here
The program above needs a Raspberry Pi Pico and its tools, so it was **not** compiled for this course. Take the current version from the Embassy examples. All other examples on this page were compiled.
:::

## Real time

In a robot, a control loop has to run, say, every millisecond, without fail. What helps:

- **No heap in the loop.** The allocator's time is hard to predict. Allocate everything at the start, or use fixed sizes, for example from the crate **heapless**.
- **No waiting in the loop.** Send log messages through a channel to a task with lower priority.
- **Measure the worst case**, not the average.
- **Say what happens on failure.** If a reading does not come, should the arm stop, or go on carefully? Write it as a `match`, and the compiler makes sure that you decide.

::: exercise Too many outliers
A distance sensor sometimes returns nonsense. Write a `no_std` type `Median3` that returns the middle one of the last three readings. Test it with 10, 11, 900, 12.
---
```rust test
pub struct Median3 {
    last: [u16; 3],
}

impl Median3 {
    pub const fn new(first: u16) -> Self {
        Median3 { last: [first; 3] }
    }

    pub fn add(&mut self, reading: u16) -> u16 {
        self.last.rotate_left(1);
        self.last[2] = reading;
        let mut sorted = self.last;
        sorted.sort_unstable();
        sorted[1]
    }
}

#[test]
fn one_wild_value_is_ignored() {
    let mut m = Median3::new(10);
    let out = [10, 11, 900, 12].map(|r| m.add(r));
    assert_eq!(out, [10, 10, 11, 12]);
}
```
An average would have jumped to about 300. The median does not even notice. `sort_unstable` works without a heap, `sort` needs one.
:::

::: quiz What does `#![no_std]` take away?
- [ ] Ownership and traits
- [x] Everything that needs an operating system or a heap
- [ ] Iterators
---
`core` stays, and it holds most of the language's tools.
:::

::: quiz Why read a hardware register with `read_volatile`?
- [ ] It is faster
- [x] The value can change without the program doing anything
- [ ] To avoid `unsafe`
---
Otherwise the optimiser may remember an old value.
:::

::: recap
- `core` works everywhere, `alloc` needs a heap, `std` needs an operating system.
- Keep calculations in `no_std` libraries and test them on your laptop.
- Types can guard pins, units and states, at no cost.
- `embedded-hal` separates drivers from chips.
:::
