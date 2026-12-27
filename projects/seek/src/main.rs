use std::fmt::Write;
use std::path::{Path, PathBuf};
use std::{env, fs, process, thread};

use seek::{Query, walk};

// region: args
struct Args {
    query: Query,
    root: PathBuf,
}

fn parse_args(args: impl Iterator<Item = String>) -> Result<Args, String> {
    let mut ignore_case = false;
    let mut words = Vec::new();
    for arg in args {
        match arg.as_str() {
            "-i" => ignore_case = true,
            flag if flag.starts_with('-') => return Err(format!("unknown option {flag}")),
            _ => words.push(arg),
        }
    }
    let (needle, root) = match words.as_slice() {
        [needle] => (needle, "."),
        [needle, root] => (needle, root.as_str()),
        _ => return Err(String::from("usage: seek [-i] TEXT [FOLDER]")),
    };
    let query = Query::new(needle, ignore_case).ok_or("the text to find is empty")?;
    Ok(Args { query, root: PathBuf::from(root) })
}
// endregion

// region: file
/// Everything found in one file, ready to print.
fn search_file(query: &Query, path: &Path) -> String {
    let mut out = String::new();
    let bytes = match fs::read(path) {
        Ok(bytes) => bytes,
        Err(e) => {
            eprintln!("skipped {}: {e}", path.display());
            return out;
        }
    };
    let Ok(text) = str::from_utf8(&bytes) else {
        return out; // a picture or a program, not text
    };
    for hit in query.search(text) {
        writeln!(out, "{}:{}: {}", path.display(), hit.line, hit.text.trim())
            .expect("writing to a String cannot fail");
    }
    out
}
// endregion

// region: threads
fn search_all(query: &Query, files: &[PathBuf]) -> String {
    let workers = thread::available_parallelism().map_or(1, |n| n.get());
    let share = files.len().div_ceil(workers).max(1);

    thread::scope(|s| {
        let handles: Vec<_> = files
            .chunks(share)
            .map(|part| {
                s.spawn(move || -> String { part.iter().map(|p| search_file(query, p)).collect() })
            })
            .collect();
        handles.into_iter().map(|h| h.join().expect("a worker panicked")).collect()
    })
}
// endregion

// region: main
fn run() -> Result<bool, String> {
    let args = parse_args(env::args().skip(1))?;
    let files = walk::files_under(&args.root)
        .map_err(|e| format!("cannot read {}: {e}", args.root.display()))?;
    let found = search_all(&args.query, &files);
    print!("{found}");
    Ok(!found.is_empty())
}

fn main() {
    match run() {
        Ok(true) => {}
        Ok(false) => process::exit(1), // nothing found, as grep does
        Err(message) => {
            eprintln!("error: {message}");
            process::exit(2);
        }
    }
}
// endregion
