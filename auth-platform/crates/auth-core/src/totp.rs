//! Time-based one-time codes (RFC 6238) as used by authenticator apps: SHA-1, 6 digits, 30 s.
use aws_lc_rs::hmac;

const STEP_SECS: u64 = 30;

/// A new 160-bit shared secret.
pub fn new_secret() -> [u8; 20] {
    let mut bytes = [0u8; 20];
    getrandom::fill(&mut bytes).expect("the operating system must provide randomness");
    bytes
}

fn code_at(secret: &[u8], step: u64) -> String {
    let key = hmac::Key::new(hmac::HMAC_SHA1_FOR_LEGACY_USE_ONLY, secret);
    let mac = hmac::sign(&key, &step.to_be_bytes());
    let mac = mac.as_ref();
    let at = usize::from(mac[mac.len() - 1] & 0x0f);
    let word = u32::from_be_bytes([mac[at], mac[at + 1], mac[at + 2], mac[at + 3]]) & 0x7fff_ffff;
    format!("{:06}", word % 1_000_000)
}

/// The time step a code belongs to, allowing one step of clock drift either way.
/// The caller must refuse a step it has already accepted.
pub fn matching_step(secret: &[u8], code: &str, unix_secs: u64) -> Option<u64> {
    let now = unix_secs / STEP_SECS;
    (now.saturating_sub(1)..=now + 1).find(|step| {
        aws_lc_rs::constant_time::verify_slices_are_equal(code_at(secret, *step).as_bytes(), code.as_bytes()).is_ok()
    })
}

pub fn current_code(secret: &[u8], unix_secs: u64) -> String {
    code_at(secret, unix_secs / STEP_SECS)
}

/// RFC 4648 base32 without padding, the form authenticator apps accept.
pub fn base32(bytes: &[u8]) -> String {
    const ALPHABET: &[u8; 32] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    let (mut out, mut buffer, mut bits) = (String::new(), 0u32, 0);
    for &b in bytes {
        buffer = (buffer << 8) | u32::from(b);
        bits += 8;
        while bits >= 5 {
            bits -= 5;
            out.push(char::from(ALPHABET[(buffer >> bits) as usize & 31]));
        }
    }
    if bits > 0 {
        out.push(char::from(ALPHABET[(buffer << (5 - bits)) as usize & 31]));
    }
    out
}

/// A single-use fallback code with 80 random bits, grouped for reading aloud or copying.
pub fn new_recovery_code() -> String {
    let mut bytes = [0u8; 10];
    getrandom::fill(&mut bytes).expect("the operating system must provide randomness");
    let text = base32(&bytes);
    format!("{}-{}-{}-{}", &text[0..4], &text[4..8], &text[8..12], &text[12..16])
}

/// Ignores case, spaces and dashes, so a retyped code still matches.
pub fn normalise_recovery_code(code: &str) -> String {
    code.chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .map(|c| c.to_ascii_uppercase())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rfc_6238_vectors() {
        let secret = b"12345678901234567890";
        for (time, code) in [
            (59, "287082"),
            (1111111109, "081804"),
            (1234567890, "005924"),
            (2000000000, "279037"),
        ] {
            assert_eq!(current_code(secret, time), code);
        }
    }

    #[test]
    fn drift_window_is_one_step() {
        let secret = new_secret();
        let code = current_code(&secret, 1_000_000);
        assert!(matching_step(&secret, &code, 1_000_030).is_some());
        assert!(matching_step(&secret, &code, 1_000_090).is_none());
    }

    #[test]
    fn encoding_and_recovery_codes() {
        assert_eq!(base32(b"foobar"), "MZXW6YTBOI");
        let code = new_recovery_code();
        assert_eq!(code.len(), 19);
        assert_eq!(normalise_recovery_code(&code.to_lowercase()), code.replace('-', ""));
    }
}
