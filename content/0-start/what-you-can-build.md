---
title: What you can build with Rust
lead: The same language runs on a chip with a few kilobytes of memory and in some of the largest data centres in the world. Here is why, and where to look.
---
## One language, from the chip to the cloud

Rust can do this because it needs very little underneath it. There is no virtual machine to install and no collector to run. You can even switch off the standard library and run on bare metal, as you will in [Sprint 3](@embedded).

```sketch w=600 h=330 alt="A tower of layers from small to large: microcontrollers, operating systems, command-line tools, web services, desktop apps and games, all built with the same language."
const L=[['tiny chips and robots','heap','no operating system'],['operating systems and drivers','mut','close to the hardware'],['command-line tools','own','one file to copy'],['web services and databases','ref','many users at once'],['desktop apps and games','ok','fast on the screen']];
L.forEach(([a,c,b],i)=>{const y=272-i*62; box(14,y,350,50,a,{c,fill:c,tc:'ink',size:21}); text(386,y+32,b,{size:18,c:'soft'})})
```

## Command-line tools

A Rust tool compiles to one file that starts at once, with nothing else to install. That is why so many new developer tools are written in it. [ripgrep](https://github.com/BurntSushi/ripgrep) searches code, [uv](https://github.com/astral-sh/uv) manages Python packages, and OpenAI [rewrote its Codex command-line agent](https://www.infoq.com/news/2025/06/codex-cli-rust-native-rewrite) in Rust.

**In this course:** you build a [task list](@project-tasks) in Sprint 1 and a [search tool](@project-search) in Sprint 2.

## Web services and networks

A server spends its life waiting for many slow things at once. Rust's async code handles thousands of waiting jobs with little memory, and the compiler stops the bugs that appear when jobs share data. [Pingora](https://blog.cloudflare.com/pingora-open-source), Cloudflare's proxy framework, is built this way.

**In this course:** you write an [async runtime](@executor) by hand, use [Tokio](@tokio), and finish with an [HTTP server](@project-server).

## Operating systems and virtual machines

Kernel code cannot stop for a garbage collector, and a bug there can take down the machine. At the 2025 Linux Kernel Maintainers Summit, the people who look after Linux [agreed that the Rust experiment in the kernel had succeeded](https://lwn.net/Articles/1050174/). Amazon's [Firecracker](https://aws.amazon.com/blogs/opensource/firecracker-open-source-secure-fast-microvm-serverless), the small virtual machine behind AWS Lambda, is written in Rust too.

**In this course:** [memory layout](@layout), [unsafe code](@unsafe) and [talking to C](@ffi).

## Small devices and robots

A robot has hard limits. The control loop must finish on time, every time, and a crash moves real metal. Rust gives you C-like control without the collector pauses, and catches data races between the sensor code and the motor code while you build.

- [Embassy](https://embassy.dev/) runs async Rust on microcontrollers such as the STM32, nRF and Raspberry Pi RP2040 families.
- [rclrs](https://discourse.openrobotics.org/t/announcement-rclrs-0-8-0-release/58347) is the Rust client library for ROS 2, the common software base for robots. Version 0.8.0 came out in September 2026.

**In this course:** a [sensor filter with no standard library](@embedded), and a [reading list for Physical AI](@next-steps) at the end.

## Desktop apps, games and the browser

[Tauri](https://tauri.app) builds small desktop and phone apps with a web page in front and Rust behind it. [Bevy](https://bevy.org) is a game engine written in Rust. Rust also compiles to WebAssembly, so the same code can run inside a browser at close to native speed.

## Data and AI tools

Python stays in front, and Rust does the heavy work behind it. The [Polars](https://polars.io) data frame library is written this way. You keep the friendly language and move only the slow part.

## How to choose your direction

You do not need to choose now. All of these use the same core: ownership, traits, errors and threads. That core is Sprints 1 and 2. Specialise after that.

::: quiz Why can the same language run on a tiny chip and in a data centre?
- [ ] Rust ships a small virtual machine for each device
- [x] Rust compiles to machine code and needs almost nothing underneath it
- [ ] Tiny chips have a garbage collector built in
---
There is no virtual machine and no collector. Even the standard library is optional.
:::
