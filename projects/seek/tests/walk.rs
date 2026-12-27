use std::fs;

use seek::walk::files_under;

#[test]
fn walks_folders_and_skips_hidden_ones() {
    let root = std::env::temp_dir().join(format!("seek-test-{}", std::process::id()));
    fs::create_dir_all(root.join("notes/deep")).unwrap();
    fs::create_dir_all(root.join(".git")).unwrap();
    fs::write(root.join("a.txt"), "one").unwrap();
    fs::write(root.join("notes/deep/b.txt"), "two").unwrap();
    fs::write(root.join(".git/secret"), "three").unwrap();

    let found = files_under(&root).unwrap();
    let names: Vec<_> = found.iter().map(|p| p.strip_prefix(&root).unwrap().to_owned()).collect();
    fs::remove_dir_all(&root).unwrap();

    assert_eq!(names, ["a.txt", "notes/deep/b.txt"].map(std::path::PathBuf::from));
}
