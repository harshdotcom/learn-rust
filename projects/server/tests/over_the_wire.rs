use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::thread;

use server::Server;
use server::http::Response;
use server::router::Router;

fn ask(address: SocketAddr, text: &str) -> String {
    let mut stream = TcpStream::connect(address).unwrap();
    stream.write_all(text.as_bytes()).unwrap();
    let mut answer = String::new();
    stream.read_to_string(&mut answer).unwrap();
    answer
}

#[test]
fn answers_many_visitors_and_then_stops() {
    let router = Router::default()
        .on("GET", "/hello/*", |_, name| Response::text(200, &format!("hello {name}")))
        .on("GET", "/broken", |_, _| panic!("on purpose"));
    let server = Server::bind("127.0.0.1:0", router).unwrap();
    let (address, stop) = (server.address(), server.stop_handle());
    let running = thread::spawn(move || server.run(2));

    thread::scope(|s| {
        for i in 0..8 {
            s.spawn(move || {
                let answer = ask(address, &format!("GET /hello/{i} HTTP/1.1\r\n\r\n"));
                assert!(answer.starts_with("HTTP/1.1 200 OK\r\n"), "{answer}");
                assert!(answer.ends_with(&format!("hello {i}")));
            });
        }
    });
    assert_eq!(ask(address, "GET /broken HTTP/1.1\r\n\r\n"), "");
    assert!(ask(address, "GET /nowhere HTTP/1.1\r\n\r\n").contains(" 404 "));
    assert!(ask(address, "POST /hello/x HTTP/1.1\r\n\r\n").contains(" 405 "));
    assert!(ask(address, "rubbish\r\n\r\n").contains(" 400 "));

    stop.stop();
    running.join().unwrap();
}
