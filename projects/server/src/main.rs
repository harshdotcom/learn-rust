// region: main
use std::io;
use std::sync::{Arc, RwLock};

use server::Server;
use server::http::Response;
use server::router::Router;

fn main() -> io::Result<()> {
    let notes = Arc::new(RwLock::new(Vec::<String>::new()));
    let (all, one, add) = (Arc::clone(&notes), Arc::clone(&notes), notes);

    let router = Router::default()
        .on("GET", "/notes", move |_, _| {
            let notes = all.read().unwrap();
            let lines = notes.iter().enumerate().map(|(i, n)| format!("{}. {n}\n", i + 1));
            Response::text(200, &lines.collect::<String>())
        })
        .on("GET", "/notes/*", move |_, number| {
            let notes = one.read().unwrap();
            let index = number.parse::<usize>().ok().and_then(|n| n.checked_sub(1));
            match index.and_then(|i| notes.get(i)) {
                Some(note) => Response::text(200, &format!("{note}\n")),
                None => Response::text(404, "no such note\n"),
            }
        })
        .on("POST", "/notes", move |request, _| match str::from_utf8(&request.body) {
            Ok(text) if !text.trim().is_empty() => {
                let mut notes = add.write().unwrap();
                notes.push(text.trim().to_string());
                Response::text(201, &format!("saved as {}\n", notes.len()))
            }
            _ => Response::text(400, "a note needs some text\n"),
        });

    let server = Server::bind("127.0.0.1:7878", router)?;
    println!("listening on http://{}", server.address());
    server.run(4);
    Ok(())
}
// endregion
