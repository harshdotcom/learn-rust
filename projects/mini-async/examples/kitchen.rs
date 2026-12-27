use mini_async::{executor, sleep};
use std::time::{Duration, Instant};

async fn tea() {
    println!("tea: water on");
    sleep(Duration::from_millis(300)).await;
    println!("tea: done");
}

async fn toast() {
    println!("toast: bread in");
    sleep(Duration::from_millis(200)).await;
    println!("toast: done");
}

fn main() {
    let start = Instant::now();
    let (executor, spawner) = executor();
    spawner.spawn(tea());
    spawner.spawn(toast());
    drop(spawner); // no more tasks will come, so `run` may end
    executor.run();
    println!("one thread, about {:.1} seconds", start.elapsed().as_secs_f64());
}
