//! Opaque random tokens. Only their SHA-256 digest is ever stored.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use sha2::{Digest, Sha256};

/// 256 bits from the operating system.
pub fn generate() -> String {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).expect("the operating system must provide randomness");
    URL_SAFE_NO_PAD.encode(bytes)
}

pub fn digest(token: &str) -> Vec<u8> {
    Sha256::digest(token.as_bytes()).to_vec()
}

#[cfg(test)]
mod tests {
    #[test]
    fn unique_and_digested() {
        let (a, b) = (super::generate(), super::generate());
        assert_eq!(a.len(), 43);
        assert_ne!(a, b);
        assert_eq!(super::digest(&a).len(), 32);
    }
}
