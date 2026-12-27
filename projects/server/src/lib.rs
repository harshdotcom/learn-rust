//! A small HTTP server on nothing but the standard library. For learning, not for the open internet.

pub mod http;
pub mod pool;
pub mod router;

// region: serve
use std::io::{self, BufReader};
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use http::{Request, Response};
use pool::ThreadPool;
use router::Router;

#[derive(Clone)]
pub struct StopHandle {
    stop: Arc<AtomicBool>,
    address: SocketAddr,
}

impl StopHandle {
    pub fn stop(&self) {
        self.stop.store(true, Ordering::Release);
        // `accept` is waiting for a visitor, so visit it once.
        let _ = TcpStream::connect(self.address);
    }
}

pub struct Server {
    listener: TcpListener,
    router: Arc<Router>,
    handle: StopHandle,
}

impl Server {
    pub fn bind(address: &str, router: Router) -> io::Result<Server> {
        let listener = TcpListener::bind(address)?;
        let handle = StopHandle { stop: Arc::default(), address: listener.local_addr()? };
        Ok(Server { listener, router: Arc::new(router), handle })
    }

    pub fn address(&self) -> SocketAddr {
        self.handle.address
    }

    pub fn stop_handle(&self) -> StopHandle {
        self.handle.clone()
    }

    /// Serves until `stop` is called, then finishes the requests already accepted.
    pub fn run(self, workers: usize) {
        let pool = ThreadPool::new(workers);
        for stream in self.listener.incoming() {
            if self.handle.stop.load(Ordering::Acquire) {
                break;
            }
            let Ok(stream) = stream else { continue };
            let router = Arc::clone(&self.router);
            pool.run(move || {
                if let Err(e) = answer(stream, &router) {
                    eprintln!("connection lost: {e}");
                }
            });
        }
    } // the pool is dropped here, and that waits for its workers
}

fn answer(mut stream: TcpStream, router: &Router) -> io::Result<()> {
    stream.set_read_timeout(Some(Duration::from_secs(5)))?;
    stream.set_write_timeout(Some(Duration::from_secs(5)))?;
    let response = match Request::read(BufReader::new(&stream)) {
        Ok(request) => router.handle(&request),
        Err(problem) => Response::text(400, &format!("bad request: {problem}\n")),
    };
    response.write(&mut stream)
}
// endregion
