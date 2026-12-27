// region: pool
use std::panic::{self, AssertUnwindSafe};
use std::sync::mpsc::{self, Receiver, Sender};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};

type Job = Box<dyn FnOnce() + Send>;

pub struct ThreadPool {
    queue: Option<Sender<Job>>,
    workers: Vec<JoinHandle<()>>,
}

impl ThreadPool {
    pub fn new(size: usize) -> ThreadPool {
        let (queue, jobs) = mpsc::channel();
        let jobs = Arc::new(Mutex::new(jobs));
        let workers = (0..size.max(1))
            .map(|_| {
                let jobs = Arc::clone(&jobs);
                thread::spawn(move || work(&jobs))
            })
            .collect();
        ThreadPool { queue: Some(queue), workers }
    }

    pub fn run(&self, job: impl FnOnce() + Send + 'static) {
        let queue = self.queue.as_ref().expect("the queue is open until drop");
        queue.send(Box::new(job)).expect("workers live as long as the pool");
    }
}

fn work(jobs: &Mutex<Receiver<Job>>) {
    loop {
        // The lock is held only while taking a job, not while doing it.
        let next = jobs.lock().expect("no worker panics while it holds the lock").recv();
        let Ok(job) = next else { return };
        // One broken job must not cost us a worker.
        if panic::catch_unwind(AssertUnwindSafe(job)).is_err() {
            eprintln!("a job panicked");
        }
    }
}

impl Drop for ThreadPool {
    fn drop(&mut self) {
        drop(self.queue.take()); // close the queue: recv returns Err when it is empty
        for worker in self.workers.drain(..) {
            let _ = worker.join();
        }
    }
}
// endregion

// region: tests
#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU32, Ordering};

    #[test]
    fn dropping_the_pool_finishes_every_job() {
        let done = Arc::new(AtomicU32::new(0));
        let pool = ThreadPool::new(3);
        for i in 0..20 {
            let done = Arc::clone(&done);
            pool.run(move || {
                assert!(i != 7, "job 7 is broken on purpose");
                done.fetch_add(1, Ordering::Relaxed);
            });
        }
        drop(pool);
        assert_eq!(done.load(Ordering::Relaxed), 19);
    }
}
// endregion
