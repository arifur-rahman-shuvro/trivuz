//! Pure security primitives: password hashing, opaque tokens and signed access tokens.
//! Nothing here touches the network or the database.
pub mod password;
pub mod roles;
pub mod seal;
pub mod secret;
pub mod token;
pub mod totp;
