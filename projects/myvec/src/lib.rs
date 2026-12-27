//! A small Vec, written to be read. Use the real one in your programs.

// region: grow
use std::alloc::{self, Layout};
use std::ops::{Deref, DerefMut};
use std::ptr::{self, NonNull};
use std::slice;

pub struct MyVec<T> {
    ptr: NonNull<T>,
    len: usize,
    cap: usize,
}

impl<T> MyVec<T> {
    pub fn new() -> Self {
        assert!(size_of::<T>() != 0, "types without a size are not supported");
        MyVec { ptr: NonNull::dangling(), len: 0, cap: 0 }
    }

    fn grow(&mut self) {
        let new_cap = if self.cap == 0 { 4 } else { self.cap * 2 };
        // Layout::array refuses sizes that do not fit into memory.
        let new_layout = Layout::array::<T>(new_cap).expect("too large");

        let raw = if self.cap == 0 {
            // SAFETY: the size is not zero, because T has a size and new_cap >= 4.
            unsafe { alloc::alloc(new_layout) }
        } else {
            let old_layout = Layout::array::<T>(self.cap).expect("it was allocated before");
            // SAFETY: ptr came from this allocator with old_layout (invariant 3),
            // and the new size is not zero.
            unsafe { alloc::realloc(self.ptr.as_ptr().cast(), old_layout, new_layout.size()) }
        };

        let Some(ptr) = NonNull::new(raw.cast::<T>()) else {
            alloc::handle_alloc_error(new_layout);
        };
        self.ptr = ptr;
        self.cap = new_cap;
    }
}
// endregion

impl<T> Default for MyVec<T> {
    fn default() -> Self {
        Self::new()
    }
}

// region: push
impl<T> MyVec<T> {
    pub fn push(&mut self, value: T) {
        if self.len == self.cap {
            self.grow();
        }
        // SAFETY: len < cap now, so this place is inside our memory and empty.
        unsafe { ptr::write(self.ptr.as_ptr().add(self.len), value) };
        self.len += 1;
    }

    pub fn pop(&mut self) -> Option<T> {
        if self.len == 0 {
            return None;
        }
        self.len -= 1;
        // SAFETY: this place held a value (invariant 2). It is now outside the
        // first `len` places, so nobody will read or drop it again.
        Some(unsafe { ptr::read(self.ptr.as_ptr().add(self.len)) })
    }
}
// endregion

// region: insert
impl<T> MyVec<T> {
    pub fn insert(&mut self, at: usize, value: T) {
        assert!(at <= self.len, "position {at} is past the end {}", self.len);
        if self.len == self.cap {
            self.grow();
        }
        // SAFETY: at <= len < cap, so both areas are inside our memory, and the
        // place `at` is overwritten without being dropped.
        unsafe {
            let place = self.ptr.as_ptr().add(at);
            ptr::copy(place, place.add(1), self.len - at);
            ptr::write(place, value);
        }
        self.len += 1;
    }

    pub fn with_capacity(n: usize) -> Self {
        let mut v = Self::new();
        while v.cap < n {
            v.grow(); // simple, not the fastest way
        }
        v
    }
}
// endregion

// region: deref
impl<T> Deref for MyVec<T> {
    type Target = [T];

    fn deref(&self) -> &[T] {
        // SAFETY: the first len places hold values, and ptr is aligned even
        // when the list is empty.
        unsafe { slice::from_raw_parts(self.ptr.as_ptr(), self.len) }
    }
}

impl<T> DerefMut for MyVec<T> {
    fn deref_mut(&mut self) -> &mut [T] {
        // SAFETY: as above, and &mut self means nobody else is looking.
        unsafe { slice::from_raw_parts_mut(self.ptr.as_ptr(), self.len) }
    }
}
// endregion

// region: drop
impl<T> Drop for MyVec<T> {
    fn drop(&mut self) {
        while self.pop().is_some() {}
        if self.cap != 0 {
            let layout = Layout::array::<T>(self.cap).expect("it was allocated before");
            // SAFETY: ptr came from the allocator with exactly this layout.
            unsafe { alloc::dealloc(self.ptr.as_ptr().cast(), layout) };
        }
    }
}
// endregion

// region: send
// SAFETY: MyVec owns its values, and nothing else points to them.
unsafe impl<T: Send> Send for MyVec<T> {}
// SAFETY: a shared MyVec only gives out shared references to its values.
unsafe impl<T: Sync> Sync for MyVec<T> {}
// endregion

// region: tests
#[cfg(test)]
mod tests {
    use super::*;
    use std::rc::Rc;

    #[test]
    fn behaves_like_a_list() {
        let mut v = MyVec::new();
        for i in 0..10 {
            v.push(i.to_string());
        }
        v.insert(1, String::from("new"));
        assert_eq!(v.len(), 11);
        assert_eq!(v[..3], ["0", "new", "1"]);
        assert_eq!(v.pop().as_deref(), Some("9"));
        v.sort();
        assert_eq!(v.last().map(String::as_str), Some("new"));
    }

    #[test]
    fn every_value_is_dropped_exactly_once() {
        let counter = Rc::new(());
        let mut v = MyVec::new();
        for _ in 0..9 {
            v.push(Rc::clone(&counter));
        }
        let taken = v.pop();
        assert_eq!(Rc::strong_count(&counter), 10);
        drop(v);
        assert_eq!(Rc::strong_count(&counter), 2);
        drop(taken);
        assert_eq!(Rc::strong_count(&counter), 1);
    }

    #[test]
    fn empty_lists_need_no_memory() {
        let v: MyVec<u64> = MyVec::new();
        assert_eq!(v.cap, 0);
        assert!(v.is_empty());
        assert!(MyVec::<u8>::with_capacity(5).cap >= 5);
    }
}
// endregion
