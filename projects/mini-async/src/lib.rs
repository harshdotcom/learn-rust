//! An async runtime small enough to read in one sitting.

// region: sleep
use std::future::Future;
use std::pin::Pin;
use std::sync::{Arc, Mutex};
use std::task::{Context, Poll, Waker};
use std::thread;
use std::time::Duration;

struct TimerState {
    done: bool,
    waker: Option<Waker>,
}

pub struct Sleep(Arc<Mutex<TimerState>>);

pub fn sleep(time: Duration) -> Sleep {
    let state = Arc::new(Mutex::new(TimerState { done: false, waker: None }));
    let shared = Arc::clone(&state);
    thread::spawn(move || {
        thread::sleep(time);
        let mut state = shared.lock().unwrap();
        state.done = true;
        if let Some(waker) = state.waker.take() {
            waker.wake();
        }
    });
    Sleep(state)
}

impl Future for Sleep {
    type Output = ();

    fn poll(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<()> {
        let mut state = self.0.lock().unwrap();
        if state.done {
            return Poll::Ready(());
        }
        state.waker = Some(cx.waker().clone());
        Poll::Pending
    }
}
// endregion

// region: executor
use std::sync::mpsc::{Receiver, Sender, channel};
use std::task::Wake;

type Job = Pin<Box<dyn Future<Output = ()> + Send>>;

struct Task {
    job: Mutex<Option<Job>>,
    queue: Sender<Arc<Task>>,
}

impl Wake for Task {
    fn wake(self: Arc<Self>) {
        let queue = self.queue.clone();
        // If the executor is gone, there is nobody left to wake.
        let _ = queue.send(self);
    }
}

pub struct Executor {
    ready: Receiver<Arc<Task>>,
}

#[derive(Clone)]
pub struct Spawner {
    queue: Sender<Arc<Task>>,
}

pub fn executor() -> (Executor, Spawner) {
    let (queue, ready) = channel();
    (Executor { ready }, Spawner { queue })
}

impl Spawner {
    pub fn spawn(&self, job: impl Future<Output = ()> + Send + 'static) {
        let job = Mutex::new(Some(Box::pin(job) as Job));
        Arc::new(Task { job, queue: self.queue.clone() }).wake();
    }
}

impl Executor {
    /// Runs until every task is finished and every `Spawner` is dropped.
    pub fn run(self) {
        while let Ok(task) = self.ready.recv() {
            let waker = Waker::from(Arc::clone(&task));
            let mut slot = task.job.lock().unwrap();
            if let Some(job) = slot.as_mut()
                && job.as_mut().poll(&mut Context::from_waker(&waker)).is_ready()
            {
                *slot = None; // done: drop the future
            }
        }
    }
}
// endregion

// region: join
pub async fn join_all<T>(jobs: Vec<Pin<Box<dyn Future<Output = T> + Send>>>) -> Vec<T> {
    let mut jobs: Vec<_> = jobs.into_iter().map(Some).collect();
    let mut results: Vec<Option<T>> = jobs.iter().map(|_| None).collect();

    std::future::poll_fn(move |cx| {
        for (job, result) in jobs.iter_mut().zip(&mut results) {
            if let Some(future) = job
                && let Poll::Ready(value) = future.as_mut().poll(cx)
            {
                *result = Some(value);
                *job = None; // never poll a finished future again
            }
        }
        if jobs.iter().any(Option::is_some) {
            return Poll::Pending;
        }
        Poll::Ready(results.iter_mut().filter_map(Option::take).collect())
    })
    .await
}
// endregion

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Instant;

    #[test]
    fn tasks_wait_side_by_side() {
        let (executor, spawner) = executor();
        let log = Arc::new(Mutex::new(vec![]));
        for (name, ms) in [("slow", 120), ("quick", 40)] {
            let log = Arc::clone(&log);
            spawner.spawn(async move {
                sleep(Duration::from_millis(ms)).await;
                log.lock().unwrap().push(name);
            });
        }
        drop(spawner);
        let start = Instant::now();
        executor.run();
        assert_eq!(*log.lock().unwrap(), ["quick", "slow"]);
        assert!(start.elapsed() >= Duration::from_millis(110));
    }

    #[test]
    fn join_all_keeps_the_order() {
        let (executor, spawner) = executor();
        let (send, receive) = channel();
        spawner.spawn(async move {
            let jobs: Vec<Pin<Box<dyn Future<Output = u64> + Send>>> = [30, 10, 20]
                .map(|ms| {
                    Box::pin(async move {
                        sleep(Duration::from_millis(ms)).await;
                        ms
                    }) as _
                })
                .into();
            send.send(join_all(jobs).await).unwrap();
        });
        drop(spawner);
        executor.run();
        assert_eq!(receive.recv().unwrap(), [30, 10, 20]);
    }
}
