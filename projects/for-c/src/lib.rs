//! A Rust library with an interface for C.

// region: api
#[repr(C)]
pub struct Average {
    pub value: f64,
    pub count: u32,
}

pub struct Log {
    readings: Vec<f64>,
}

#[unsafe(no_mangle)]
pub extern "C" fn log_new() -> *mut Log {
    Box::into_raw(Box::new(Log { readings: Vec::new() }))
}

/// # Safety
/// `log` must come from `log_new` and must not have been freed.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn log_add(log: *mut Log, reading: f64) {
    // SAFETY: the caller promises a valid pointer. Null gives None.
    if let Some(log) = unsafe { log.as_mut() } {
        log.readings.push(reading);
    }
}

/// # Safety
/// As for `log_add`.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn log_average(log: *const Log) -> Average {
    // SAFETY: as above.
    let readings = unsafe { log.as_ref() }.map_or(&[][..], |l| &l.readings);
    let count = readings.len() as u32;
    let value = readings.iter().sum::<f64>() / f64::from(count.max(1));
    Average { value, count }
}

/// # Safety
/// `log` must come from `log_new`. It must not be used after this call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn log_free(log: *mut Log) {
    if !log.is_null() {
        // SAFETY: the pointer came from Box::into_raw and is given back once.
        drop(unsafe { Box::from_raw(log) });
    }
}
// endregion

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn works_through_the_c_interface() {
        let log = log_new();
        // SAFETY: log comes from log_new and is freed once, at the end.
        unsafe {
            assert_eq!(log_average(log).count, 0);
            for r in [1.0, 2.0, 6.0] {
                log_add(log, r);
            }
            let a = log_average(log);
            assert_eq!((a.value, a.count), (3.0, 3));
            log_free(log);
            log_free(std::ptr::null_mut());
        }
    }
}
