//! `POST /api/rpc/{function}` with a JSON object of named arguments.
use crate::{
    http::{ApiError, SignedIn},
    App,
};
use auth_store::Called;
use axum::{
    extract::{Path, State},
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use serde_json::{json, Map, Value};

pub async fn call(
    State(app): State<App>,
    signed: SignedIn,
    Path(function): Path<String>,
    Json(arguments): Json<Map<String, Value>>,
) -> Result<Response, ApiError> {
    match app
        .store
        .call_function(signed.user.id, signed.session, &function, &arguments)
        .await?
    {
        Called::Value(value) => Ok(Json(value).into_response()),
        Called::NoSuchFunction => Err(ApiError::NotFound),
        Called::SecondFactorRequired => Err(ApiError::SecondFactorRequired),
        Called::Refused { code, message } => {
            let status = if code == "42501" {
                StatusCode::FORBIDDEN
            } else {
                StatusCode::BAD_REQUEST
            };
            Ok((
                status,
                Json(json!({ "error": "refused", "code": code, "message": message })),
            )
                .into_response())
        }
    }
}
