//! Argon2id for new passwords. bcrypt is accepted only to move old accounts across.
use argon2::{Argon2, PasswordHash, PasswordHasher, PasswordVerifier};

pub const MIN_CHARS: usize = 10;
pub const MAX_BYTES: usize = 1024;

/// Length only: composition rules push people to weaker passwords.
pub fn acceptable(password: &str) -> bool {
    password.chars().count() >= MIN_CHARS && password.len() <= MAX_BYTES
}

pub fn hash(password: &str) -> Result<String, argon2::password_hash::Error> {
    Ok(Argon2::default().hash_password(password.as_bytes())?.to_string())
}

#[derive(Debug, PartialEq)]
pub enum Verdict {
    Wrong,
    Right,
    /// Right, but the stored hash is old and should be replaced now.
    RightButOutdated,
}

pub fn verify(password: &str, stored: &str) -> Verdict {
    if password.len() > MAX_BYTES {
        return Verdict::Wrong;
    }
    if stored.starts_with("$2") {
        return match bcrypt::verify(password, stored) {
            Ok(true) => Verdict::RightButOutdated,
            _ => Verdict::Wrong,
        };
    }
    let Ok(parsed) = PasswordHash::new(stored) else {
        return Verdict::Wrong;
    };
    if Argon2::default().verify_password(password.as_bytes(), &parsed).is_err() {
        return Verdict::Wrong;
    }
    let current = argon2::Params::default();
    let outdated = argon2::Params::try_from(&parsed)
        .map(|p| p.m_cost() < current.m_cost() || p.t_cost() < current.t_cost())
        .unwrap_or(true);
    if outdated {
        Verdict::RightButOutdated
    } else {
        Verdict::Right
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hashes_are_salted_and_verify() {
        let (a, b) = (
            hash("correct horse battery").unwrap(),
            hash("correct horse battery").unwrap(),
        );
        assert_ne!(a, b);
        assert!(a.starts_with("$argon2id$"));
        assert_eq!(verify("correct horse battery", &a), Verdict::Right);
        assert_eq!(verify("wrong horse battery", &a), Verdict::Wrong);
    }

    #[test]
    fn old_bcrypt_hashes_work_and_ask_to_be_replaced() {
        let old = bcrypt::hash("correct horse battery", 4).unwrap();
        assert_eq!(verify("correct horse battery", &old), Verdict::RightButOutdated);
        assert_eq!(verify("nope", &old), Verdict::Wrong);
    }

    #[test]
    fn length_policy() {
        assert!(!acceptable("short"));
        assert!(acceptable("a long passphrase"));
        assert!(!acceptable(&"x".repeat(MAX_BYTES + 1)));
    }
}
