---
title: Where to go from here
lead: Mastery is not the end of a course. It comes from building things, reading good code, and explaining it to somebody else.
---
## Build one thing that matters to you

Choose a project that you would use yourself, and that is slightly too big for you. Finish it, even if it is not pretty. Some ideas, from small to large:

- a command-line tool that replaces a script you run every week,
- a parser for a file format you deal with,
- a bot or a small web service with a database,
- a key-value store that survives a crash,
- a game on a small chip with a screen.

## The official books

This course is its own path with its own words. These are the primary sources, written by the people who make Rust. All of them are free.

- [The Rust Programming Language](https://doc.rust-lang.org/book/), known as "the Book". Read it now, quickly, from start to end. You will know most of it, and the gaps will show.
- [Rust by Example](https://doc.rust-lang.org/rust-by-example/): short programs for each topic.
- [Rustlings](https://rustlings.rust-lang.org/): small exercises in which you repair broken code.
- [The standard library](https://doc.rust-lang.org/std/): the reference you will use every day.
- [The Cargo Book](https://doc.rust-lang.org/cargo/): everything about builds and dependencies.
- [The Rust Reference](https://doc.rust-lang.org/reference/): the exact rules of the language.
- [The Rustonomicon](https://doc.rust-lang.org/nomicon/): the dark corners of `unsafe`.
- [The Embedded Book](https://doc.rust-lang.org/embedded-book/): Rust on small devices.
- [The error index](https://doc.rust-lang.org/error-index.html): every error code, officially explained.

New versions come out every six weeks. The [release notes](https://doc.rust-lang.org/stable/releases.html) are a pleasant habit, and take five minutes. This course was checked with Rust {{rust}}. When it was written, in December 2026, the newest stable version was 1.101.0.

## If you want to go on to Physical AI

Physical AI means programs that sense and move in the real world: robots, drones, vehicles, smart machines. Nearly everything you need for that you have already practised.

```sketch w=600 h=250 alt="The robot loop. Sensors, then estimate the state, then decide, then motors, and the world closes the loop. Under each step is the Rust lesson that serves it."
flow(10,40,[['sense','ref'],['estimate','heap'],['decide','own'],['move','mut']],{bh:64,size:21,gap:34}); arrow([530,110],[70,110],{bend:-.08,c:'soft'}); text(300,166,'the real world answers',{size:18,c:'soft',anchor:'middle'});
text(10,204,'channels,\nasync',{size:17,c:'soft'}); text(164,204,'const generics,\nmatrices',{size:17,c:'soft'}); text(318,204,'enums, threads,\nC libraries',{size:17,c:'soft'}); text(472,204,'no_std,\ntypestate',{size:17,c:'soft'})
```

A sensible order:

1. **Read a sensor.** A cheap microcontroller, one distance sensor, and [Embassy](https://embassy.dev/book). Use your filter from the [embedded lesson](@embedded).
2. **Move something.** A motor with a simple feedback loop: measure, compare with the goal, correct.
3. **Connect the parts.** Learn ROS 2, which passes messages between the programs of a robot. The Rust client library is [rclrs](https://github.com/ros2-rust/ros2_rust).
4. **Simulate.** Try your control code in a simulator before it moves real metal.
5. **Add learning.** Train models in Python, where the tools are. Run them from Rust, near the hardware, where time matters.

Be realistic about the borders. Much of robotics still lives in C++, and most of machine learning in Python. Rust is strongest where they meet the machine: drivers, control loops, message passing, and everything that must run for months. So [talking to C](@ffi) is worth more than you may think.

## Keep it alive

- Do the [review questions](@review) once a week for the next two months.
- Read a crate that you like for half an hour each week.
- Answer a question in the [users forum](https://users.rust-lang.org). Explaining is the hardest test of all.
- Come back to one lesson of the first sprint now and then. It will look different.

::: idea One last thought
You started with "who owns this value, and who else is looking at it?". Good engineers ask the same about data, about machines and about decisions. Keep asking.
:::
