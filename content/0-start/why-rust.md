---
title: Why learn Rust
lead: Most languages make you choose between speed and safety. Rust removes that choice, and the way it does so will change how you think in every language.
---
## The problem, from the beginning

Every program borrows memory from the computer, uses it, and gives it back. Someone has to decide **when** to give it back. For decades there were two answers.

```sketch w=600 h=330 alt="Two old answers. By hand: fast, but a mistake becomes a crash or a security hole. By garbage collector: safe, but it costs memory, CPU and control. Rust's third answer: the compiler works it out before the program runs."
box(14,14,270,120,'',{c:'mut',fill:'mut'}); text(30,46,'You free it by hand',{size:22}); text(30,76,'C, C++',{size:18,c:'soft'}); text(30,108,'fast, but one slip is a crash',{size:18});
box(316,14,270,120,'',{c:'ref',fill:'ref'}); text(332,46,'A collector frees it',{size:22}); text(332,76,'Java, Go, JavaScript',{size:18,c:'soft'}); text(332,108,'safe, but it runs beside you',{size:18});
box(90,200,420,116,'',{c:'own',fill:'own'}); text(300,236,'The compiler works it out',{size:24,anchor:'middle'}); text(300,266,'Rust',{size:18,c:'soft',anchor:'middle'}); text(300,298,'checked while building, no cost after',{size:18,anchor:'middle'});
arrow([150,140],[210,194]); arrow([450,140],[390,194])
```

**By hand.** In C you ask for memory and you release it. It is fast and exact. But if you release it twice, or keep using it after releasing it, the program may crash, or quietly do the wrong thing, or let an attacker in. Microsoft reported that [about 70% of the vulnerabilities it assigns a CVE each year](https://www.microsoft.com/en-us/msrc/blog/2019/07/we-need-a-safer-systems-programming-language) are memory safety issues. The Chromium team found [the same share](https://chromium.org/Home/chromium-security/memory-safety) among 912 serious bugs.

**By collector.** Languages like Java and Go run a garbage collector beside your program. It finds memory that nobody can reach and frees it. That is safe, and for most web apps it is a fine trade. But it needs spare memory and CPU time, and you do not decide when it runs.

**Rust's answer.** Give every value exactly one owner. When the owner goes away, the value is freed. The compiler checks this rule while it builds your program, so nothing extra runs later. You will learn this rule in [lesson 10](@ownership), and most of what is special about Rust follows from it.

## What you get for the effort

**Whole groups of bugs are gone.** In safe Rust you cannot use memory after it was freed, free it twice, read past the end of a list, or change data from two threads at once without protection. These are compile errors or clean stops, not mysteries at 3 a.m.

**Speed you can predict.** Rust compiles to machine code, like C. There is no collector and no interpreter. Cloudflare wrote its proxy, Pingora, in Rust and reported [about 70% less CPU and 67% less memory](https://blog.cloudflare.com/how-we-built-pingora-the-proxy-that-connects-cloudflare-to-the-internet/) than its older service under the same traffic.

**A compiler that teaches.** Rust errors point at the exact spot, say why, and often give the fix. You will see dozens of real ones here.

**Good tools from day one.** One command, `cargo`, builds, tests, formats, documents and shares your code.

**Evidence at scale.** Google reported in November 2025 that memory safety bugs in Android had [fallen below 20% of its vulnerabilities](https://blog.google/security/rust-in-android-move-fast-fix-things/) for the first time, and that its Rust changes were rolled back about four times less often than its C++ changes and spent about 25% less time in review.

## What it costs

A good reason to learn something includes the price.

- **The start is slow.** You will fight the compiler for the first weeks. It rejects programs that would run elsewhere, sometimes ones that would have been fine.
- **Compiling takes time.** The checks and the optimising happen while you build, so large projects build more slowly than in Go.
- **Python and JavaScript have more libraries** for data science and web pages. Many teams use Rust for the part that must be fast or correct and keep the rest.

## When not to use it

Rust is a poor fit for a quick script you run once, for exploring data in a notebook, or when your team has a week and already knows another language that does the job.

It fits well when the program must be fast, run for months, use little memory, handle many things at once, or never fail in a strange way. Robots, databases, browsers, operating systems and tools for developers are all on that list.

## Why it is worth learning even if you never ship it

Rust makes you name things that other languages hide. Who owns this data? Who else can change it? What happens if this fails? Can two threads touch it? After a few months you will ask those questions in Python and Go too, and your code there gets better.

It is also well liked by the people who use it. In the 2026 Stack Overflow survey, [as reported by TechRepublic](https://www.techrepublic.com/article/news-stack-overflow-2026-javascript-rust-python/), 18% of respondents used Rust, up from 14.9% a year earlier, and about two thirds of its users wanted to keep using it.

::: quiz What decides when memory is freed in Rust?
- [ ] A garbage collector that runs beside the program
- [ ] The programmer, by calling a free function each time
- [x] Ownership rules that the compiler checks while building
---
Each value has one owner, and the compiler places the clean-up where that owner goes away. Nothing has to search for unused memory while the program runs.
:::

::: quiz Which job is the weakest fit for Rust?
- [ ] The control loop of a robot arm
- [x] A ten-line script you will run once today
- [ ] A network proxy handling many connections
---
Rust pays you back over the life of a program. A script that runs once has no life to pay you back over.
:::
