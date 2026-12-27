//! The rules of the task list. Nothing here prints or touches a file.

// region: types
#[derive(Debug, Clone, PartialEq)]
pub struct Task {
    pub title: String,
    pub done: bool,
}

#[derive(Debug, Default, PartialEq)]
pub struct TaskList {
    tasks: Vec<Task>,
}
// endregion

// region: methods
impl TaskList {
    pub fn add(&mut self, title: &str) -> Result<(), String> {
        let title = title.trim();
        if title.is_empty() || title.contains('\n') {
            return Err(String::from("a task needs one line of text"));
        }
        self.tasks.push(Task { title: title.to_string(), done: false });
        Ok(())
    }

    /// People count from 1, a `Vec` counts from 0. Convert here, once.
    pub fn finish(&mut self, number: usize) -> Result<&Task, String> {
        let count = self.tasks.len();
        let index = number.checked_sub(1).ok_or("tasks are numbered from 1")?;
        let Some(task) = self.tasks.get_mut(index) else {
            return Err(format!("there is no task {number}, only {count}"));
        };
        task.done = true;
        Ok(task)
    }

    pub fn clear_done(&mut self) -> usize {
        let before = self.tasks.len();
        self.tasks.retain(|t| !t.done);
        before - self.tasks.len()
    }

    pub fn tasks(&self) -> &[Task] {
        &self.tasks
    }
}
// endregion

// region: text
impl TaskList {
    pub fn to_text(&self) -> String {
        let mut out = String::new();
        for t in &self.tasks {
            let mark = if t.done { 'x' } else { ' ' };
            out.push_str(&format!("[{mark}] {}\n", t.title));
        }
        out
    }

    pub fn from_text(text: &str) -> Result<TaskList, String> {
        let mut list = TaskList::default();
        for (i, line) in text.lines().enumerate() {
            let (done, title) = if let Some(rest) = line.strip_prefix("[x] ") {
                (true, rest)
            } else if let Some(rest) = line.strip_prefix("[ ] ") {
                (false, rest)
            } else {
                return Err(format!("line {} is not a task: {line:?}", i + 1));
            };
            list.tasks.push(Task { title: title.to_string(), done });
        }
        Ok(list)
    }
}
// endregion

// region: command
#[derive(Debug, PartialEq)]
pub enum Command {
    List,
    Add(String),
    Done(usize),
    Clear,
}

impl Command {
    pub fn parse(args: &[String]) -> Result<Command, String> {
        let Some(name) = args.first() else {
            return Ok(Command::List);
        };
        match name.as_str() {
            "list" => Ok(Command::List),
            "clear" => Ok(Command::Clear),
            "add" => Ok(Command::Add(args[1..].join(" "))),
            "done" => {
                let number = args.get(1).ok_or("which one? try: done 2")?;
                let number = number.parse().map_err(|_| format!("{number:?} is not a number"))?;
                Ok(Command::Done(number))
            }
            other => Err(format!("unknown command {other:?}, try list, add, done or clear")),
        }
    }
}
// endregion

// region: tests
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_list_survives_saving_and_loading() {
        let mut list = TaskList::default();
        list.add("learn ownership").unwrap();
        list.add("build a robot").unwrap();
        list.finish(1).unwrap();
        let copy = TaskList::from_text(&list.to_text()).unwrap();
        assert_eq!(copy, list);
    }

    #[test]
    fn finishing_a_missing_task_is_an_error() {
        let mut list = TaskList::default();
        assert!(list.finish(0).is_err());
        assert!(list.finish(1).is_err());
    }

    #[test]
    fn words_after_add_become_one_title() {
        let args = ["add", "buy", "milk"].map(String::from);
        assert_eq!(Command::parse(&args), Ok(Command::Add(String::from("buy milk"))));
    }
}
// endregion
