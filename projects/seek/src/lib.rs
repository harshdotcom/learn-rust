//! Finds lines of text. This part knows nothing about files or threads.

pub mod walk;

// region: query
#[derive(Debug, Clone)]
pub struct Query {
    needle: String,
    ignore_case: bool,
}

#[derive(Debug, PartialEq)]
pub struct Hit<'a> {
    pub line: usize,
    pub text: &'a str,
}

impl Query {
    pub fn new(needle: &str, ignore_case: bool) -> Option<Query> {
        if needle.is_empty() {
            return None;
        }
        let needle = if ignore_case { needle.to_lowercase() } else { needle.to_string() };
        Some(Query { needle, ignore_case })
    }

    fn matches(&self, line: &str) -> bool {
        if self.ignore_case {
            line.to_lowercase().contains(&self.needle)
        } else {
            line.contains(&self.needle)
        }
    }

    pub fn search<'a>(&self, text: &'a str) -> impl Iterator<Item = Hit<'a>> {
        text.lines()
            .enumerate()
            .filter(|(_, line)| self.matches(line))
            .map(|(i, text)| Hit { line: i + 1, text })
    }
}
// endregion

// region: tests
#[cfg(test)]
mod tests {
    use super::*;

    const POEM: &str = "Rust never sleeps\nthe crab walks\nTRUST the crab";

    fn lines(needle: &str, ignore_case: bool) -> Vec<usize> {
        let query = Query::new(needle, ignore_case).unwrap();
        query.search(POEM).map(|hit| hit.line).collect()
    }

    #[test]
    fn finds_lines_and_counts_from_one() {
        assert_eq!(lines("crab", false), [2, 3]);
        assert_eq!(lines("robot", false), []);
    }

    #[test]
    fn case_matters_only_when_asked() {
        assert_eq!(lines("rust", false), []);
        assert_eq!(lines("rust", true), [1, 3]);
    }

    #[test]
    fn a_hit_outlives_the_query() {
        let hit = {
            let query = Query::new("walks", false).unwrap();
            query.search(POEM).next()
        };
        assert_eq!(hit, Some(Hit { line: 2, text: "the crab walks" }));
    }

    #[test]
    fn an_empty_needle_is_refused() {
        assert!(Query::new("", false).is_none());
    }
}
// endregion
