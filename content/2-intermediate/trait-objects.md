---
title: Trait objects
lead: Generics choose a type while compiling. Sometimes you only know the type while running. Then you need dyn.
---
## The problem: a mixed list

You have a robot with different sensors, and you want them all in one list. But a `Vec<T>` holds one type.

::: predict Two types in one Vec.
```rust fail=E0308
struct Camera;
struct Lidar;

fn main() {
    let sensors = vec![Camera, Lidar];
    println!("{}", sensors.len());
}
```
---
The items of a `Vec` sit side by side and must have the same size and type. A `Camera` is not a `Lidar`.
:::

But both can do the same thing: give a reading. So ask for "some type that has this trait, I do not care which". That is written `dyn Trait`, short for **dynamic**.

```rust run type
trait Sensor {
    fn read(&self) -> f64;
}

struct Camera;
struct Lidar {
    offset: f64,
}

impl Sensor for Camera {
    fn read(&self) -> f64 {
        0.8
    }
}

impl Sensor for Lidar {
    fn read(&self) -> f64 {
        12.5 + self.offset
    }
}

fn main() {
    let sensors: Vec<Box<dyn Sensor>> = vec![Box::new(Camera), Box::new(Lidar { offset: 0.5 })];
    for s in &sensors {
        println!("{}", s.read());
    }
}
```

`Box<T>` puts a value on the heap and owns it. The [next lesson](@box) is about it. Here it solves a size problem: a camera and a lidar have different sizes, and two boxes do not. A box is only a pointer.

## How does it find the right method?

At `s.read()` the compiler does not know which `read` to call. So the pointer carries a note with it.

```sketch w=600 h=260 alt="A Box of dyn Sensor is two pointers. One points to the data on the heap. The other points to a table of functions for Lidar: read, drop, size."
box(14,60,190,44,'data',{c:'own',fill:'own',size:19,align:'left',tc:'ink'}); box(14,104,190,44,'table',{c:'ref',fill:'ref',size:19,align:'left',tc:'ink'}); text(14,48,'Box<dyn Sensor>',{mono:true,size:16});
box(330,20,250,48,'offset: 0.5',{c:'heap',fill:'heap',mono:true,size:17,tc:'ink'}); text(330,92,'the Lidar itself, on the heap',{size:17,c:'soft'}); arrow([180,82],[326,46],{c:'own'});
box(330,120,250,34,'read -> Lidar::read',{c:'ref',mono:true,size:15,tc:'ink'}); box(330,154,250,34,'how to drop a Lidar',{c:'ref',size:17,tc:'ink'}); box(330,188,250,34,'size and alignment',{c:'ref',size:17,tc:'ink'}); arrow([180,126],[326,136],{c:'ref'}); text(330,246,'one table for each type',{size:17,c:'soft'})
```

A **trait object** is two pointers: one to the data, and one to a table of functions for its real type, called the **vtable**. A call looks up the function in the table and jumps there. This is **dynamic dispatch**. Generics use **static dispatch**: the target is fixed while compiling.

```rust run
trait Sensor {
    fn read(&self) -> f64;
}

fn main() {
    println!("&u8:         {} bytes", size_of::<&u8>());
    println!("&dyn Sensor: {} bytes", size_of::<&dyn Sensor>());
}
```

## Which one to use?

| | Generic, `impl Trait` | `dyn Trait` |
|---|---|---|
| Type chosen | while compiling | while running |
| Mixed types in one list | no | yes |
| Cost of a call | none extra, can be inlined | one look-up and a jump |
| Program size | one copy for each type | one copy in total |

::: idea A simple way to choose
Start with generics. Use `dyn` when the set of types is decided at run time or must be mixed: plugins, lists of widgets, message handlers. If you know all the types yourself, an [enum](@enums) is often the best answer.
:::

The cost of `dyn` is small, a few nanoseconds for each call. It only matters inside a very hot loop.

## You do not always need a Box

Any pointer will do. For an input, `&dyn Sensor` is enough.

```rust run
use std::fmt::Display;

fn show_all(items: &[&dyn Display]) {
    for i in items {
        print!("{i} ");
    }
    println!();
}

fn main() {
    show_all(&[&1, &"two", &3.5, &'4']);
}
```

## Not every trait can be used with dyn

::: predict A trait with a method that returns Self.
```rust fail=E0038
trait Shape {
    fn copy(&self) -> Self;
}

struct Square;

impl Shape for Square {
    fn copy(&self) -> Self {
        Square
    }
}

fn main() {
    let s: Box<dyn Shape> = Box::new(Square);
    s.copy();
}
```
---
`copy` returns `Self`. How many bytes is that? With `dyn` nobody knows. A trait must be **dyn compatible**: in short, its methods must work without knowing the real type. Methods that return `Self` or that are generic themselves are the usual obstacles.

If you add `where Self: Sized` to such a method, the rest of the trait can still be used with `dyn`.
:::

::: exercise Undo history
Make a trait `Action` with `apply(&self, text: &mut String)` and `name(&self) -> String`. Write `Append(String)` and `Upper`, put both in a `Vec<Box<dyn Action>>`, and apply them in order to `"hi"`.
---
```rust run
trait Action {
    fn apply(&self, text: &mut String);
    fn name(&self) -> String;
}

struct Append(String);
struct Upper;

impl Action for Append {
    fn apply(&self, text: &mut String) {
        text.push_str(&self.0);
    }
    fn name(&self) -> String {
        format!("append {:?}", self.0)
    }
}

impl Action for Upper {
    fn apply(&self, text: &mut String) {
        *text = text.to_uppercase();
    }
    fn name(&self) -> String {
        String::from("upper")
    }
}

fn main() {
    let steps: Vec<Box<dyn Action>> = vec![Box::new(Append(" there".into())), Box::new(Upper)];
    let mut text = String::from("hi");
    for s in &steps {
        s.apply(&mut text);
        println!("{} gives {text}", s.name());
    }
}
```
`" there".into()` turns the `&str` into a `String`, because the field asks for one.
:::

::: quiz What are the two pointers in a `Box<dyn Sensor>`?
- [ ] Two copies of the data
- [x] One to the data, one to a table of functions
- [ ] One to the stack, one to the heap
---
The table tells Rust which `read` to call, and how to drop the value.
:::

::: quiz You need one list with three known kinds of message. What fits best?
- [x] An enum with three cases
- [ ] `Vec<Box<dyn Message>>`
- [ ] Three generic types
---
If the kinds are known and few, an enum is simpler and faster, and `match` checks that you cover them all.
:::

::: recap
- `dyn Trait` means "some type with this trait, known only at run time".
- It is a data pointer plus a table pointer, so it always sits behind a reference or a box.
- Prefer generics or an enum, and use `dyn` for open, mixed sets.
:::
