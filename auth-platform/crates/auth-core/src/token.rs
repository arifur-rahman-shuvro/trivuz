//! Short-lived Ed25519 access tokens. A good signature is necessary but never sufficient:
//! the server also checks that the session is still live.
use aws_lc_rs::signature::{Ed25519KeyPair, KeyPair};
use base64::{engine::general_purpose::STANDARD, Engine};
use jsonwebtoken::{decode, decode_header, encode, Algorithm, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};
use std::time::{SystemTime, UNIX_EPOCH};
use uuid::Uuid;

pub const LIFETIME_SECS: u64 = 10 * 60;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Claims {
    pub iss: String,
    pub aud: String,
    pub sub: Uuid,
    pub sid: Uuid,
    pub iat: u64,
    pub exp: u64,
    pub jti: Uuid,
    pub auth_version: i32,
}

#[derive(Debug, PartialEq)]
pub struct Invalid;

pub struct Signer {
    kid: String,
    issuer: String,
    audience: String,
    signing: EncodingKey,
    /// Current key first, then retired keys still accepted during rotation.
    verifying: Vec<(String, DecodingKey)>,
}

/// A new private key as base64 PKCS#8.
pub fn new_private_key() -> String {
    let doc = Ed25519KeyPair::generate_pkcs8(&aws_lc_rs::rand::SystemRandom::new()).expect("key generation");
    STANDARD.encode(doc.as_ref())
}

fn key_pair(base64_pkcs8: &str) -> Result<(Vec<u8>, Ed25519KeyPair), Invalid> {
    let der = STANDARD.decode(base64_pkcs8.trim()).map_err(|_| Invalid)?;
    let pair = Ed25519KeyPair::from_pkcs8(&der).map_err(|_| Invalid)?;
    Ok((der, pair))
}

fn key_id(public: &[u8]) -> String {
    public.iter().take(8).map(|b| format!("{b:02x}")).collect()
}

impl Signer {
    pub fn new(private_key: &str, retired_keys: &[&str], issuer: &str, audience: &str) -> Result<Self, Invalid> {
        let (der, pair) = key_pair(private_key)?;
        let mut verifying = vec![];
        for (_, k) in std::iter::once(key_pair(private_key)?).chain(
            retired_keys
                .iter()
                .map(|k| key_pair(k))
                .collect::<Result<Vec<_>, _>>()?,
        ) {
            let public = k.public_key().as_ref();
            verifying.push((key_id(public), DecodingKey::from_ed_der(public)));
        }
        Ok(Self {
            kid: key_id(pair.public_key().as_ref()),
            issuer: issuer.into(),
            audience: audience.into(),
            signing: EncodingKey::from_ed_der(&der),
            verifying,
        })
    }

    pub fn issue(&self, user: Uuid, session: Uuid, auth_version: i32) -> String {
        let now = SystemTime::now().duration_since(UNIX_EPOCH).expect("clock").as_secs();
        let claims = Claims {
            iss: self.issuer.clone(),
            aud: self.audience.clone(),
            sub: user,
            sid: session,
            iat: now,
            exp: now + LIFETIME_SECS,
            jti: Uuid::new_v4(),
            auth_version,
        };
        let mut header = Header::new(Algorithm::EdDSA);
        header.kid = Some(self.kid.clone());
        encode(&header, &claims, &self.signing).expect("signing with a validated key")
    }

    pub fn verify(&self, token: &str) -> Result<Claims, Invalid> {
        let kid = decode_header(token).map_err(|_| Invalid)?.kid.ok_or(Invalid)?;
        let key = self.verifying.iter().find(|(id, _)| *id == kid).ok_or(Invalid)?;
        let mut rules = Validation::new(Algorithm::EdDSA);
        rules.set_issuer(&[&self.issuer]);
        rules.set_audience(&[&self.audience]);
        rules.set_required_spec_claims(&["exp", "iss", "aud", "sub"]);
        rules.leeway = 5;
        decode::<Claims>(token, &key.1, &rules)
            .map(|d| d.claims)
            .map_err(|_| Invalid)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn signer(key: &str, retired: &[&str], aud: &str) -> Signer {
        Signer::new(key, retired, "https://auth.test", aud).unwrap()
    }

    #[test]
    fn round_trip_and_rejections() {
        let key = new_private_key();
        let a = signer(&key, &[], "app");
        let token = a.issue(Uuid::new_v4(), Uuid::new_v4(), 1);
        assert_eq!(a.verify(&token).unwrap().auth_version, 1);
        assert!(signer(&key, &[], "other").verify(&token).is_err(), "audience");
        assert!(
            signer(&new_private_key(), &[], "app").verify(&token).is_err(),
            "unknown key"
        );
        assert!(a.verify(&format!("{token}x")).is_err(), "tampered");
    }

    #[test]
    fn retired_keys_still_verify_after_rotation() {
        let (old, new) = (new_private_key(), new_private_key());
        let token = signer(&old, &[], "app").issue(Uuid::new_v4(), Uuid::new_v4(), 1);
        assert!(signer(&new, &[&old], "app").verify(&token).is_ok());
        assert!(signer(&new, &[], "app").verify(&token).is_err());
    }
}
