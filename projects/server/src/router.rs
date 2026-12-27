// region: router
use crate::http::{Request, Response};

type Handler = Box<dyn Fn(&Request, &str) -> Response + Send + Sync>;

/// Finds the handler for a request. A path that ends in `/*` passes the rest on.
#[derive(Default)]
pub struct Router {
    routes: Vec<(&'static str, &'static str, Handler)>,
}

impl Router {
    pub fn on(
        mut self,
        method: &'static str,
        path: &'static str,
        handler: impl Fn(&Request, &str) -> Response + Send + Sync + 'static,
    ) -> Router {
        self.routes.push((method, path, Box::new(handler)));
        self
    }

    pub fn handle(&self, request: &Request) -> Response {
        let mut path_exists = false;
        for (method, pattern, handler) in &self.routes {
            let Some(rest) = matches(pattern, &request.path) else { continue };
            if *method == request.method {
                return handler(request, rest);
            }
            path_exists = true;
        }
        if path_exists {
            Response::text(405, "not with this method\n")
        } else {
            Response::text(404, "nothing here\n")
        }
    }
}

fn matches<'p>(pattern: &str, path: &'p str) -> Option<&'p str> {
    match pattern.strip_suffix('*') {
        Some(start) => path.strip_prefix(start).filter(|rest| !rest.is_empty()),
        None => (pattern == path).then_some(""),
    }
}
// endregion
