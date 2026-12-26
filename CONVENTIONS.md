# Bob in Blood: porting conventions

The upstream Bob Rattle tree (https://github.com/Bndrwe/bob, files `src/*.rt` and
`kernel/src/lib.rt`) is the reference. Every Blood file mirrors one Rattle file, keeping module,
type and function names so upstream diffs can be compared by name. The port is a direct rewrite,
not a generator.

## Namespaces
- One file per Rattle module, namespace `bob.<module>` (e.g. `bob.math`, `bob.text`).
- Cross-module calls use full dot paths: `bob.math.v3(...)`, `bob.text.cat2(...)`.
- No `use`, no `crate::`, no `mod`.

## Types and values
- `usize` -> `u64`. There is no `u128` in Blood.
- `String` -> `str`; `&str`/`&String` -> `str` (a bare `str` parameter is borrowed; an owned value is
  returned; `s.clone()` duplicates a `str`).
- `Option`/`Result`: `.Some(x)`, `.None`, `.Ok(x)`, `.Err(e)` (`Option.Some(x)` if the type is not
  inferable). Pattern-match arms use `.Some(x)`, `.None`.
- `&T` parameters -> `T` (Blood read-borrows by default). `&mut T` parameters -> `mut x: T`.
  `&[T]` -> `[T]`, `&mut [T]` -> `mut x: [T]`, `&mut Vec<T>` -> `mut v: Vec<T>`.
- `Real` does not exist in Blood: use `f64`. `Real(x)` -> `(x)`, `rl(x)` -> `(x)`, `x.0`/`x.get()`
  on a Real -> `x`.
- Conversion methods: `.f64()`/`.f64_in()` -> `.to_f64()`, `.u32()`/`.u32_in()` -> `.to_u32()`,
  `.i64()` (on Real) -> `.to_i64()`, `.to_usize()`/`.to_usize_in()` -> `.to_u64()`,
  `.to_f32()` -> `.to_f32()`. `ToF64`/`ToU32`/`ToI64`/`ToUsize` traits are not ported.
- `b'x'` byte literals are not Blood syntax: write `120u8` (decimal byte value).

## Operators and attributes
- `Strict` methods: `.plus(x)` -> `+ x` (parenthesize when needed), `.minus` -> `-`,
  `.times` -> `*`, `.over` -> `/`, `.modulo` -> `%`, `.up()` -> `+ 1`.
- `Shift`: `.lsh(n)` -> `<< n`, `.rsh(n)` -> `>> n`.
- Blood arithmetic traps on overflow like Rattle's checked operators. A function that relies on
  wrapping arithmetic (hashes, RNG, LCG) gets `@overflow(wrap)` and uses ordinary operators.
- Attributes: `#[inline(never)]` -> `@inline(never)`, `#[inline(always)]` -> `@inline(always)`,
  `#[inline]` -> `@inline`; drop `#[cold]` and `#[allow]`; `#[derive(Copy, Clone)]` -> `@derive(Copy)`;
  `#[derive(Drop)]` is not needed; `#[derive(Debug, PartialEq)]` -> `@derive(Show, Eq)` as needed.
- `let mut x = ...` -> `let x = ...`; locals are mutable by default until borrowed.

## Methods and traits
- Blood has no inherent `impl Type { ... }` blocks. Write free methods with the type as namespace:
  `pub fn V3.dot(a: V3, o: V3) -> f64 { ... }`, called as `a.dot(o)`.
- There is no `self` parameter name. Name the receiver (`a`, `v`, `m`, ...) and rewrite `self.` to it.
- `fn foo(&mut self, ...)` -> `pub fn Type.foo(mut v: Type, ...)`.
- Trait impls keep `impl Trait for Type { fn eq(a: Self, b: Self) -> bool { ... } }`.
  Trait methods take explicit parameters (`Self`), not `self`.
- Primitive types cannot be extended with new dot-called methods in a package; use free
  functions/operators instead.

## Indexing
- `v.at(i)` -> `v[i]`, `*v.at(i)` -> `v[i]`, `*v.at_mut(i) = x` -> `v[i] = x`.
- `v.span(lo, hi)` -> `v[lo..hi]`; `v.span_mut(lo, hi)` -> `v[lo..hi]` (mut context).
- Blood indexing traps out of bounds, matching `at()`.
- `s.as_bytes()`: index a string with `s.byte(i)` or bind `let b: [u8] = s`; compare byte slices
  with `std.bytes.eq(a, b)` or loop.

## Strings and macros
- `cat!(a, b, ...)` -> `bob.text.cat2(a, b)` ... `bob.text.cat33(...)` (generated up to arity 33).
- `put!(out, a, b, ...)` -> `bob.text.put2(mut out, a, b)` ... `bob.text.put20(...)`.
- `w!("short text")` -> `"short text"` (literal `str`); `Word` is not ported.
- `Fixed(x, n)` -> `bob.text.fixed(x, n)`; `Quoted(s, c)` -> `bob.text.quoted(s, c)`;
  `Sep` value -> `bob.text.sep()`.
- `vec![a, b]` -> `[a, b]`; `vec![x; n]` -> `bob.math.filled(n, x)`.
- There is no `macro_rules!`; inline the few helper macros manually.

## Loops, closures, collections
- `for x in v.iter()` -> `for x in v` (read borrow); `for x in v.iter_mut()` -> `for x in mut v`;
  `for x in v.into_iter()` -> `for x in move v`.
- `(i, x)` with `.enumerate()` or `.zip()`: rewrite as `while i < n` loops and index.
- `.any(...)` / `.all(...)` / `.map(...).collect()` / `.filter(...)`: rewrite as explicit loops.
- Blood closures are second-class inline literals: `{ x => x + 1 }` or
  `{ (a: u64, b: u64) -> bool => ... }`. A closure cannot be stored in a local/field or passed as
  `&dyn Fn`; inline it or pass a generic function / strategy enum.
- `std.mem.swap(mut a, mut b)`, `std.mem.take(mut x)`, `std.mem.replace(mut x, move v)`.
- `v.push(x)` takes `move x`; `.pop()` fails `std.NotFound` (use `try_pop()` / `??`).

## Modules that are intentionally not ported
- `at.rt`, `conv.rt`, `real.rt` disappear; the rules above replace them.
- `num.rt`: parsing goes through `bob.text.parse_usize`, `bob.text.parse_i64`, and `bob.num.parse_f64`
  (wrapping `std.num.parse_f64`); formatting goes through `bob.text.put_*`.
- `kernel` contracts/proofs (`.antt`) are Rattle-only and are not translated; runtime checks live
  where the algorithm checks bounds.

## Shared state, IO and parallel workers
- `Arc<T>`/`Rc<T>`/`Cell<T>` became owned values/clones or plain fields; no hidden refcounts.
- Aggregates holding views stay outside `Vec` until the Blood lowering limitation is lifted.
- Effects (`std::io`, `std::fs`) move to Blood services (`std.sys.Fs`, `std.sys.Stdio`,
  `std.sys.Env`, `std.sys.Clock`) and `needs { ... }` rows.
- Threaded code uses `std.tasks.run_workers` with concrete inline closures; worker closures cannot
  capture a generic closure parameter (`|T| -> U`), so parallel helpers are written per data type.
  Callers up the stack carry `needs { std.tasks.Tasks }`; entry `bob.main` provides
  `std.tasks.PoolTasks`.
