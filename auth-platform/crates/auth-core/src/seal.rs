//! AES-256-GCM for the few secrets that must be readable again (authenticator seeds).
//! The key lives outside the database, so a database copy alone reveals nothing.
use aws_lc_rs::aead::{Aad, LessSafeKey, Nonce, UnboundKey, AES_256_GCM, NONCE_LEN};
use base64::{engine::general_purpose::STANDARD, Engine};

pub struct Sealer(LessSafeKey);

#[derive(Debug, PartialEq)]
pub struct Failed;

/// A new base64 encryption key.
pub fn new_key() -> String {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).expect("the operating system must provide randomness");
    STANDARD.encode(bytes)
}

impl Sealer {
    pub fn new(base64_key: &str) -> Result<Self, Failed> {
        let bytes = STANDARD.decode(base64_key.trim()).map_err(|_| Failed)?;
        Ok(Self(LessSafeKey::new(
            UnboundKey::new(&AES_256_GCM, &bytes).map_err(|_| Failed)?,
        )))
    }

    /// `owner` is authenticated with the data, so a value copied to another row will not open.
    pub fn seal(&self, plain: &[u8], owner: &[u8]) -> Vec<u8> {
        let mut nonce = [0u8; NONCE_LEN];
        getrandom::fill(&mut nonce).expect("the operating system must provide randomness");
        let mut data = plain.to_vec();
        self.0
            .seal_in_place_append_tag(Nonce::assume_unique_for_key(nonce), Aad::from(owner), &mut data)
            .expect("sealing a short value");
        [nonce.as_slice(), &data].concat()
    }

    pub fn open(&self, sealed: &[u8], owner: &[u8]) -> Result<Vec<u8>, Failed> {
        let (nonce, data) = sealed.split_at_checked(NONCE_LEN).ok_or(Failed)?;
        let nonce = Nonce::try_assume_unique_for_key(nonce).map_err(|_| Failed)?;
        let mut data = data.to_vec();
        self.0
            .open_in_place(nonce, Aad::from(owner), &mut data)
            .map(|p| p.to_vec())
            .map_err(|_| Failed)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn opens_only_with_the_same_key_and_owner() {
        let key = new_key();
        let sealer = Sealer::new(&key).unwrap();
        let sealed = sealer.seal(b"seed", b"alice");
        assert_eq!(sealer.open(&sealed, b"alice").unwrap(), b"seed");
        assert!(sealer.open(&sealed, b"bob").is_err());
        assert!(Sealer::new(&new_key()).unwrap().open(&sealed, b"alice").is_err());
        assert!(sealer.open(b"short", b"alice").is_err());
    }
}
