---
title: Design patterns that fit Rust
lead: Good Rust puts knowledge into types, so that wrong programs do not compile. Five small patterns do most of the work.
---
## 1. Newtype: give a number its meaning

Three `u64`s in a row are an accident waiting to happen. Wrap each in a type of its own.

```rust fail=E0308
struct UserId(u64);
struct OrderId(u64);

fn cancel(order: OrderId) {
    println!("cancelled {}", order.0);
}

fn main() {
    let user = UserId(7);
    let _order = OrderId(1001);
    cancel(user);
}
```

A newtype costs nothing at run time. It also lets you add your own methods, and implement foreign traits, which the orphan rule would otherwise forbid.

## 2. Parse, do not validate

Check once, at the border, and let the **type** remember it. Then no function further inside has to check again.

```rust run type
mod email {
    #[derive(Debug, Clone)]
    pub struct Email(String);

    impl Email {
        pub fn parse(text: &str) -> Result<Email, String> {
            let text = text.trim();
            match text.split_once('@') {
                Some((name, host)) if !name.is_empty() && host.contains('.') => {
                    Ok(Email(text.to_lowercase()))
                }
                _ => Err(format!("{text:?} is not an email address")),
            }
        }

        pub fn as_str(&self) -> &str {
            &self.0
        }
    }
}

use email::Email;

fn send_welcome(to: &Email) {
    println!("welcome, {}", to.as_str());
}

fn main() {
    for text in ["Asha@Example.com ", "nobody"] {
        match Email::parse(text) {
            Ok(address) => send_welcome(&address),
            Err(e) => println!("{e}"),
        }
    }
}
```

The field is private, so `parse` is the only way to get an `Email`. Whoever holds one, holds proof.

```sketch w=600 h=170 alt="Loose text from outside passes one gate, parse. Inside, only the type Email travels, and nobody checks again."
box(14,46,130,60,'any text',{c:'mut',fill:'mut',tc:'ink'}); arrow([148,76],[196,76]); box(200,30,96,92,'parse',{c:'own',fill:'own',mono:true,size:18,tc:'ink'}); arrow([300,76],[346,76]); box(350,14,238,124,'',{c:'ok',fill:'ok'}); text(469,58,'Email everywhere',{size:21,anchor:'middle'}); text(469,92,'no more checks',{size:18,c:'soft',anchor:'middle'}); text(200,152,'one gate',{size:18,c:'soft'})
```

## 3. Builder: many options, clear calls

`Robot::new("Bolt", 80, true, false, None)` tells the reader nothing. A **builder** sets what differs from the default, by name.

```rust run type
#[derive(Debug, Clone)]
struct Robot {
    name: String,
    max_speed: u32,
    lights: bool,
}

struct RobotBuilder {
    robot: Robot,
}

impl Robot {
    fn builder(name: &str) -> RobotBuilder {
        RobotBuilder { robot: Robot { name: name.to_string(), max_speed: 10, lights: false } }
    }
}

impl RobotBuilder {
    fn max_speed(mut self, v: u32) -> Self {
        self.robot.max_speed = v;
        self
    }

    fn lights(mut self, on: bool) -> Self {
        self.robot.lights = on;
        self
    }

    fn build(self) -> Result<Robot, String> {
        if self.robot.max_speed > 100 {
            return Err(String::from("max_speed is at most 100"));
        }
        Ok(self.robot)
    }
}

fn main() {
    let r = Robot::builder("Bolt").max_speed(40).lights(true).build();
    println!("{r:?}");
}
```

Each step takes the builder and gives it back, and so the calls form a chain. For simple cases, a struct with `Default` and `..Default::default()` is enough.

## 4. Typestate: the wrong order does not compile

A motor must be armed before it can spin. You could check that at run time. Or you give each state its own type, and offer each method only where it makes sense.

```rust fail=E0599
struct Safe;
struct Armed;

struct Motor<State> {
    id: u32,
    _state: State,
}

impl Motor<Safe> {
    fn new(id: u32) -> Self {
        Motor { id, _state: Safe }
    }
    fn arm(self) -> Motor<Armed> {
        Motor { id: self.id, _state: Armed }
    }
}

impl Motor<Armed> {
    fn spin(&self, rpm: u32) {
        println!("motor {} at {rpm}", self.id);
    }
}

fn main() {
    let ready = Motor::new(1).arm();
    ready.spin(500);

    let cold = Motor::new(2);
    cold.spin(500);
}
```

The error says that `spin` exists for `Motor<Armed>` and not for `Motor<Safe>`. `arm` takes `self`, so the unarmed motor is gone afterwards. The states take no memory. Many libraries for small chips use this pattern, so that you cannot write to a pin that is set up for reading.

## 5. Functional core, thin shell

You used it in the [first project](@project-tasks). Keep decisions in functions that only turn inputs into outputs, and keep the reading, printing and waiting in a thin layer around them. The core is easy to test, and it tends to contain the bugs.

## Things to unlearn

- **Deep inheritance.** Rust has none. Combine small structs, and share behaviour through traits.
- **Getters and setters for everything.** If a struct has no rules to protect, make its fields `pub`.
- **`Rc<RefCell<...>>` as a first idea.** Ask who owns the data. There is usually an answer.
- **Clever generics too early.** Write it for one type. When the second one comes, make it generic.

::: exercise A percentage that is always valid
Create `Percent(u8)` that can only hold 0 to 100. Give it `new(u8) -> Option<Percent>`, `get`, and `const FULL`. Then write `fn set_brightness(p: Percent)`. What does this function no longer have to do?
---
```rust run
mod percent {
    #[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
    pub struct Percent(u8);

    impl Percent {
        pub const FULL: Percent = Percent(100);

        pub fn new(value: u8) -> Option<Percent> {
            (value <= 100).then_some(Percent(value))
        }

        pub fn get(self) -> u8 {
            self.0
        }
    }
}

use percent::Percent;

fn set_brightness(p: Percent) {
    println!("brightness {}", p.get());
}

fn main() {
    set_brightness(Percent::FULL);
    println!("{:?}", Percent::new(140));
    if let Some(p) = Percent::new(35) {
        set_brightness(p);
    }
}
```
It never has to check the range, and it cannot fail because of it.
:::

::: quiz What does "parse, do not validate" add to a simple check?
- [ ] It runs faster
- [x] The result is a new type that proves the check was done
- [ ] It avoids `Result`
---
A `bool` is forgotten on the next line. A type travels with the value.
:::

::: quiz In the typestate pattern, when is "spin before arm" found?
- [x] While compiling
- [ ] When the motor starts
- [ ] In a test
---
The method simply does not exist for that state.
:::

::: recap
- Newtypes give meaning, parsing at the border gives proof.
- Builders make options readable. Typestate makes a wrong order impossible.
- Keep the core pure and the shell thin.
:::
