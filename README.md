# Rust from First Principles

A Rust course from zero to mastery: 3 opening pages, 62 lessons in three sprints,
an error decoder, a glossary and review questions. It is a plain static site.
There is no server, no tracking and nothing to install to build it except Node.

## Look at it

```sh
node tools/build.mjs
```

Then open `dist/index.html` in a browser. Node 20 or newer is enough.

`node tools/build.mjs --single` also writes `dist-single/index.html`, the whole
course in one file that you can send or keep offline.

## Put it on GitHub Pages

1. Make a repository on GitHub. On a free plan it has to be public.
2. In the repository, open **Settings**, then **Pages**, and set **Source** to **GitHub Actions**.
3. Push this folder to the `main` branch:

   ```sh
   git init -b main
   git add .
   git commit -m "Add the Rust course"
   git remote add origin https://github.com/YOUR-NAME/YOUR-REPOSITORY.git
   git push -u origin main
   ```

The workflow in `.github/workflows/deploy.yml` builds the site and publishes it at
`https://YOUR-NAME.github.io/YOUR-REPOSITORY/`. Every later push updates it.
All links are relative, so it works under any repository name and any domain.

**Anyone on the internet can open a GitHub Pages site**, also when its repository
is private. (Only GitHub Enterprise Cloud can limit who sees one.)

## Change a lesson

| Folder | What is in it |
| --- | --- |
| `content/` | The lessons, in Markdown |
| `projects/` | The complete programs that the lessons build |
| `assets/` | Style (base.css, look.css), script and fonts |
| `tools/look.mjs` | The look of this course: title pictures, home sections, chapter pages |
| `tools/` | The build, the drawing tool and the checker |
| `verified/` | What the compiler said about every example |

The order of the lessons is in `tools/course.mjs`.

A code block says what must happen to it:

- `rust run`: compiles, runs, and its output is shown
- `rust fail=E0382`: must fail with exactly this error
- `rust panic`: must compile and then panic
- `rust test`, `rust warn`, `rust check`: tests pass, warns, only compiles
- `rust plain`: a fragment. The page says so, unless it is taken from `projects/`

After you change an example, run the checker, then the build:

```sh
node tools/verify.mjs              # compiles what changed
node tools/verify.mjs --projects   # also tests and lints the projects
node tools/verify.mjs --all        # compiles everything again
node tools/build.mjs
```

The output on the pages is what the compiler really printed. The build stops if an
example was not compiled, or if a link inside the site is broken.

The checker uses the `rustc` and `cargo` on your computer, and some examples
download crates from crates.io. The recorded results come from Rust **1.100.1**,
edition 2024. A newer compiler may word some messages differently: run with `--all`
once after an update, and read what changed.

## What was not compiled

Fragments marked "sketch, not a full program" on the page, and the microcontroller
program in the embedded lesson, which needs a board's toolchain.

See `LICENSES.md` for the fonts and libraries.
