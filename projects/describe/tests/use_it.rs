// region: use
use describe::Describe;

#[derive(Describe)]
#[allow(dead_code)]
struct Motor {
    name: String,
    max_speed: u32,
    #[describe(skip)]
    secret: u64,
}
// endregion

// region: tests
#[test]
fn lists_names_and_types() {
    assert_eq!(Motor::describe(), [("name", "String"), ("max_speed", "u32")]);
}

#[derive(Describe)]
#[allow(dead_code)]
struct Pair<T> {
    both: Vec<T>,
}

#[test]
fn works_with_generics() {
    assert_eq!(Pair::<u8>::describe(), [("both", "Vec<T>")]);
}
// endregion
