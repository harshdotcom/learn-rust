::: trace Watch a value change hands
```rust fail=E0382 
fn main() {
    let name = String::from("Rust");
    let other = name;
    println!("{other}");
    println!("{name}");
}
```
@ 2 | The letters live on the heap. The variable `name` holds a pointer to them, and owns them.
```sketch w=600 h=215 alt="Stack: name holds ptr, len 4 and cap 4. An owner arrow runs from ptr to the letters R u s t on the heap."
mem({frames:[{name:'main',vars:[['name',[['ptr','own:h'],['len','4'],['cap','4']],{c:'own'}]]}],heap:[{id:'h',cells:['R','u','s','t'],cw:34}]})
```
@ 3 | Only the small record is copied. Two owners would both free the letters, so `name` gives up its claim. This is a **move**.
```sketch w=600 h=325 alt="The record of name is now empty and marked moved out. The variable other holds ptr, len and cap and owns the letters on the heap."
mem({frames:[{name:'main',vars:[['name',[['ptr','own:h'],['len','4'],['cap','4']],{gone:true}],['other',[['ptr','own:h'],['len','4'],['cap','4']],{c:'own'}]]}],heap:[{id:'h',cells:['R','u','s','t'],cw:34}]})
```
@ 5 | Reading `name` now is an error, and Rust finds it before the program ever runs.
```sketch w=600 h=325 alt="A red cross over an arrow from println to the empty record of name."
mem({frames:[{name:'main',vars:[['name',[['ptr','own:h'],['len','4'],['cap','4']],{gone:true}],['other',[['ptr','own:h'],['len','4'],['cap','4']],{c:'own'}]]}],heap:[{id:'h',cells:['R','u','s','t'],cw:34}]});
arrow([366,90],[246,110],{c:'mut'}); cross(304,100,13); text(376,84,'println!',{mono:true,size:17,c:'mut'}); text(376,108,'nothing to read',{size:17,c:'mut'})
```
:::
