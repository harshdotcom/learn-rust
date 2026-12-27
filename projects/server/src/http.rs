use std::fmt;
use std::io::{self, BufRead, Read, Write};

// region: request
const MAX_LINE: u64 = 8 * 1024;
const MAX_HEADERS: usize = 100;
const MAX_BODY: usize = 1024 * 1024;

#[derive(Debug, PartialEq)]
pub struct Request {
    pub method: String,
    pub path: String,
    pub body: Vec<u8>,
}

#[derive(Debug)]
pub enum BadRequest {
    Malformed(&'static str),
    TooLarge(&'static str),
    Io(io::Error),
}

impl From<io::Error> for BadRequest {
    fn from(e: io::Error) -> Self {
        BadRequest::Io(e)
    }
}

impl fmt::Display for BadRequest {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            BadRequest::Malformed(what) => write!(f, "{what} is malformed"),
            BadRequest::TooLarge(what) => write!(f, "{what} is too large"),
            BadRequest::Io(e) => write!(f, "{e}"),
        }
    }
}

impl Request {
    pub fn read(mut input: impl BufRead) -> Result<Request, BadRequest> {
        let first = read_line(&mut input)?;
        let mut parts = first.split(' ');
        let (Some(method), Some(path), Some(version), None) =
            (parts.next(), parts.next(), parts.next(), parts.next())
        else {
            return Err(BadRequest::Malformed("the first line"));
        };
        if !path.starts_with('/') || !version.starts_with("HTTP/1.") {
            return Err(BadRequest::Malformed("the first line"));
        }

        let mut length = 0;
        for count in 0.. {
            let line = read_line(&mut input)?;
            if line.is_empty() {
                break; // an empty line ends the headers
            }
            if count == MAX_HEADERS {
                return Err(BadRequest::TooLarge("the list of headers"));
            }
            let (name, value) = line.split_once(':').ok_or(BadRequest::Malformed("a header"))?;
            if name.eq_ignore_ascii_case("content-length") {
                length =
                    value.trim().parse().map_err(|_| BadRequest::Malformed("content-length"))?;
            }
        }
        if length > MAX_BODY {
            return Err(BadRequest::TooLarge("the body"));
        }

        let (method, path) = (method.to_string(), path.to_string());
        let mut body = vec![0; length];
        input.read_exact(&mut body)?;
        Ok(Request { method, path, body })
    }
}

/// Reads one line without its end, and never more than `MAX_LINE` bytes.
fn read_line(input: &mut impl BufRead) -> Result<String, BadRequest> {
    let mut line = Vec::new();
    input.take(MAX_LINE).read_until(b'\n', &mut line)?;
    if line.pop() != Some(b'\n') {
        let cut = line.len() as u64 + 1 >= MAX_LINE;
        return Err(if cut {
            BadRequest::TooLarge("a line")
        } else {
            BadRequest::Malformed("the end of the request")
        });
    }
    if line.last() == Some(&b'\r') {
        line.pop();
    }
    String::from_utf8(line).map_err(|_| BadRequest::Malformed("the text"))
}
// endregion

// region: response
#[derive(Debug, PartialEq)]
pub struct Response {
    pub status: u16,
    pub kind: &'static str,
    pub body: Vec<u8>,
}

impl Response {
    pub fn text(status: u16, body: &str) -> Response {
        Response { status, kind: "text/plain; charset=utf-8", body: body.into() }
    }

    pub fn write(&self, out: &mut impl Write) -> io::Result<()> {
        let reason = match self.status {
            200 => "OK",
            201 => "Created",
            400 => "Bad Request",
            404 => "Not Found",
            405 => "Method Not Allowed",
            _ => "Status",
        };
        let head = format!(
            "HTTP/1.1 {} {reason}\r\nContent-Type: {}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
            self.status,
            self.kind,
            self.body.len()
        );
        out.write_all(head.as_bytes())?;
        out.write_all(&self.body)?;
        out.flush()
    }
}
// endregion

// region: tests
#[cfg(test)]
mod tests {
    use super::*;

    fn read(text: &str) -> Result<Request, String> {
        Request::read(text.as_bytes()).map_err(|e| e.to_string())
    }

    #[test]
    fn reads_method_path_and_body() {
        let r = read("POST /notes HTTP/1.1\r\nHost: x\r\nContent-Length: 5\r\n\r\nhello").unwrap();
        assert_eq!((r.method.as_str(), r.path.as_str()), ("POST", "/notes"));
        assert_eq!(r.body, b"hello");
    }

    #[test]
    fn refuses_rubbish() {
        assert!(read("").is_err());
        assert!(read("hello\r\n\r\n").is_err());
        assert!(read("GET / HTTP/1.1\r\nno colon\r\n\r\n").is_err());
        assert!(read("GET / HTTP/1.1\r\nContent-Length: -4\r\n\r\n").is_err());
        assert!(read("POST / HTTP/1.1\r\nContent-Length: 9\r\n\r\nshort").is_err());
    }

    #[test]
    fn refuses_what_would_eat_all_memory() {
        let long = format!("GET /{} HTTP/1.1\r\n\r\n", "a".repeat(20_000));
        assert_eq!(read(&long), Err(String::from("a line is too large")));
        let huge = "POST / HTTP/1.1\r\nContent-Length: 99999999999\r\n\r\n";
        assert_eq!(read(huge), Err(String::from("the body is too large")));
    }
}
// endregion
