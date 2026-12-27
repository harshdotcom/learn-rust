use std::io::ErrorKind;
use std::{env, fs, process};

use tasks::{Command, TaskList};

const FILE: &str = "tasks.txt";

// region: main
fn main() {
    if let Err(message) = run() {
        eprintln!("error: {message}");
        process::exit(1);
    }
}
// endregion

// region: run
fn run() -> Result<(), String> {
    let args: Vec<String> = env::args().skip(1).collect();
    let command = Command::parse(&args)?;
    let mut list = load()?;

    match command {
        Command::List => {
            for (i, t) in list.tasks().iter().enumerate() {
                let mark = if t.done { "x" } else { " " };
                println!("{:>2} [{mark}] {}", i + 1, t.title);
            }
            return Ok(()); // nothing changed, so there is nothing to save
        }
        Command::Add(title) => list.add(&title)?,
        Command::Done(number) => {
            let task = list.finish(number)?;
            println!("done: {}", task.title);
        }
        Command::Clear => println!("removed {}", list.clear_done()),
    }
    fs::write(FILE, list.to_text()).map_err(|e| format!("cannot save {FILE}: {e}"))
}
// endregion

// region: load
fn load() -> Result<TaskList, String> {
    match fs::read_to_string(FILE) {
        Ok(text) => TaskList::from_text(&text),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(TaskList::default()),
        Err(e) => Err(format!("cannot read {FILE}: {e}")),
    }
}
// endregion
