---
title: Structs and methods
lead: Give your data a shape and a name, and keep the code that works on it close by.
---
## The problem: loose values

A rectangle is a width and a height. If you pass them around as two numbers, nothing stops you from mixing them up with an age and a price. A **struct** ties values together and gives each one a name.

```rust run type
struct Robot {
    name: String,
    battery: u32,
    x: i32,
    y: i32,
}

fn main() {
    let r = Robot {
        name: String::from("Bolt"),
        battery: 80,
        x: 0,
        y: 0,
    };
    println!("{} is at {},{} with {}%", r.name, r.x, r.y, r.battery);
}
```

`struct Robot { ... }` describes the shape, like a form with empty fields. `Robot { name: ..., ... }` fills one in. Each value inside is called a **field**, and you reach it with a dot.

```sketch w=600 h=265 alt="r is one block on the stack with fields name, battery, x and y. name owns the letters Bolt on the heap."
mem({frames:[{name:'main',vars:[['r',[['name','own:h'],['battery','80'],['x','0'],['y','0']],{c:'own'}]]}],heap:[{id:'h',cells:[...'Bolt'],cw:34}]}); text(12,236,'r owns its fields, and they are dropped with it',{size:19,c:'soft'})
```

If `r` is declared with `let mut`, you can change its fields: `r.battery = 70;`.

## Methods: functions that belong to a type

Put functions for `Robot` in an `impl` block. A function whose first input is some form of `self` is a **method**, and you call it with a dot.

```rust run type
struct Robot {
    name: String,
    battery: u32,
    x: i32,
}

impl Robot {
    fn new(name: &str) -> Robot {
        Robot { name: name.to_string(), battery: 100, x: 0 }
    }

    fn report(&self) {
        println!("{}: x={} battery={}%", self.name, self.x, self.battery);
    }

    fn walk(&mut self, steps: i32) {
        self.x += steps;
        self.battery -= 5;
    }

    fn retire(self) -> String {
        format!("{} has retired", self.name)
    }
}

fn main() {
    let mut r = Robot::new("Bolt");
    r.walk(3);
    r.report();
    println!("{}", r.retire());
}
```

The three forms of `self` are the three ways to pass a value that you already know:

| Written | Means | Use it to |
|---|---|---|
| `&self` | lend me for reading | look at the value |
| `&mut self` | lend me for changing | update it |
| `self` | give me away | use it up |

`new` has no `self`, so you call it with `::` on the type itself, `Robot::new("Bolt")`. It is an ordinary function. The name `new` is only a habit that everybody follows.

::: predict Use the robot after it has retired. What does Rust say?
```rust fail=E0382
struct Robot {
    name: String,
}

impl Robot {
    fn retire(self) -> String {
        format!("{} has retired", self.name)
    }
}

fn main() {
    let r = Robot { name: String::from("Bolt") };
    println!("{}", r.retire());
    println!("{}", r.name);
}
```
---
`retire(self)` takes ownership, so `r` is moved into it and gone afterwards. This is useful. A type can make a last step truly final, and the compiler makes sure that nobody uses the value after it.
:::

## Printing a struct

`println!("{r}")` does not work for your own type, because Rust does not know how you want it to look. Ask for the programmer's view with `#[derive(Debug)]` and print with `{:?}`, or `{:#?}` for a taller layout.

```rust run
#[derive(Debug, Clone, PartialEq)]
struct Point {
    x: f64,
    y: f64,
}

fn main() {
    let a = Point { x: 1.0, y: 2.5 };
    let b = Point { x: 9.0, ..a.clone() };
    println!("{a:?}");
    println!("{b:#?}");
    println!("same? {}", a == b);
}
```

`derive` writes ordinary code for you. `Debug` lets you print it, `Clone` adds `.clone()`, and `PartialEq` adds `==`. The `..a.clone()` part means "take the other fields from there".

## Small structs without field names

A **tuple struct** gives a name to a tuple. It is most useful for keeping two kinds of number apart.

```rust fail=E0308
struct Meters(f64);
struct Feet(f64);

fn main() {
    let height = Feet(6.0);
    print_meters(height);
}

fn print_meters(m: Meters) {
    println!("{} m", m.0);
}
```

In 1999 NASA lost a Mars orbiter because one team's software used one unit and another team's software expected a different one. A type that costs nothing while running can stop that kind of mistake.

::: exercise A bank account
Make a struct `Account` with an `owner` and a `balance` in whole cents. Add `new`, `deposit(&mut self, cents: u64)` and `withdraw(&mut self, cents: u64) -> bool`, which returns `false` and changes nothing if there is not enough money.
---
```rust run
#[derive(Debug)]
struct Account {
    owner: String,
    balance: u64,
}

impl Account {
    fn new(owner: &str) -> Account {
        Account { owner: owner.to_string(), balance: 0 }
    }

    fn deposit(&mut self, cents: u64) {
        self.balance += cents;
    }

    fn withdraw(&mut self, cents: u64) -> bool {
        if cents > self.balance {
            return false;
        }
        self.balance -= cents;
        true
    }
}

fn main() {
    let mut a = Account::new("Asha");
    a.deposit(500);
    println!("{}", a.withdraw(200));
    println!("{}", a.withdraw(999));
    println!("{a:?}");
}
```
:::

::: quiz A method only reads the value. Which first input fits?
- [ ] `self`
- [x] `&self`
- [ ] `&mut self`
---
Ask for as little as you need. A reader should not demand the right to change, or take the value away.
:::

::: quiz What does `#[derive(Debug)]` do?
- [ ] It turns on a debugger
- [x] It writes the code that lets you print the value with `{:?}`
- [ ] It makes the program slower
---
You could write that code by hand. `derive` saves you the typing.
:::

::: recap
- A struct names a group of values. It owns its fields.
- Methods live in `impl`. `&self` reads, `&mut self` changes, `self` uses up.
- `derive` gives you printing, cloning and comparing.
:::
