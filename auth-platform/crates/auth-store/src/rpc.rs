//! Runs the application's existing database functions as a signed-in user, so their
//! permission checks and row-level security keep working without Supabase's API.
use crate::{Result, Store};
use serde_json::{Map, Value};
use sqlx::AssertSqlSafe;
use uuid::Uuid;

#[derive(Debug)]
pub enum Called {
    Value(Value),
    /// Not exposed to signed-in users, or the arguments fit no version of it.
    NoSuchFunction,
    /// A staff profile needs a session that used two-step sign-in.
    SecondFactorRequired,
    /// Refused by a rule inside the database. `code` is the SQLSTATE.
    Refused {
        code: String,
        message: String,
    },
}

#[derive(sqlx::FromRow)]
struct Signature {
    returns_set: bool,
    returns_void: bool,
    defaults: i16,
    names: Vec<String>,
    types: Vec<String>,
}

fn quoted(name: &str) -> String {
    format!("\"{}\"", name.replace('"', "\"\""))
}

/// Every identifier and type comes from the database catalogue; caller input is only ever a parameter.
fn statement(function: &str, signature: &Signature, given: &Map<String, Value>) -> String {
    let used: Vec<(String, &String)> = signature
        .names
        .iter()
        .zip(&signature.types)
        .filter(|(name, _)| given.contains_key(*name))
        .map(|(name, kind)| (quoted(name), kind))
        .collect();
    let arguments: Vec<String> = used.iter().map(|(n, _)| format!("{n} => args.{n}")).collect();
    let call = format!("public.{}({})", quoted(function), arguments.join(", "));
    let columns: Vec<String> = used.iter().map(|(n, t)| format!("{n} {t}")).collect();
    let source = if used.is_empty() {
        String::new()
    } else {
        format!("jsonb_to_record($1) as args({})", columns.join(", "))
    };
    let from = |extra: &str| {
        let items: Vec<&str> = [source.as_str(), extra].into_iter().filter(|s| !s.is_empty()).collect();
        if items.is_empty() {
            String::new()
        } else {
            format!(" from {}", items.join(", lateral "))
        }
    };
    if signature.returns_set {
        format!(
            "select coalesce(jsonb_agg(result), '[]'::jsonb){}",
            from(&format!("{call} as result"))
        )
    } else if signature.returns_void {
        format!("select to_jsonb({call}::text){}", from(""))
    } else {
        format!("select to_jsonb({call}){}", from(""))
    }
}

impl Store {
    pub async fn call_function(
        &self,
        user: Uuid,
        session: Uuid,
        function: &str,
        given: &Map<String, Value>,
    ) -> Result<Called> {
        let candidates: Vec<Signature> = sqlx::query_as(
            "select p.proretset as returns_set, p.prorettype = 'void'::regtype as returns_void, \
                    p.pronargdefaults as defaults, \
                    coalesce(p.proargnames[1:p.pronargs], '{}') as names, \
                    array(select format_type(t, null) from unnest(p.proargtypes) with ordinality u(t, o) order by o) as types \
             from pg_proc p \
             where p.pronamespace = 'public'::regnamespace and p.proname = $1 and p.prokind = 'f' \
               and p.prorettype <> 'trigger'::regtype and has_function_privilege('authenticated', p.oid, 'execute')",
        )
        .bind(function)
        .fetch_all(&self.pool)
        .await?;
        let mut fitting = candidates.iter().filter(|s| {
            let required = s.names.len().saturating_sub(s.defaults.max(0) as usize);
            s.names.len() == s.types.len()
                && given.keys().all(|k| s.names.contains(k))
                && s.names[..required].iter().all(|n| given.contains_key(n))
        });
        let (Some(signature), None) = (fitting.next(), fitting.next()) else {
            return Ok(Called::NoSuchFunction);
        };

        let mut tx = self.pool.begin().await?;
        // Staff powers in the application come from profiles.role, so they need the same proof as ours.
        let (needs_factor,): (bool,) = sqlx::query_as(
            "select exists (select 1 from public.profiles where id = $1 and role <> 'student') \
             and not exists (select 1 from iam.sessions where id = $2 and mfa_at is not null)",
        )
        .bind(user)
        .bind(session)
        .fetch_one(&mut *tx)
        .await?;
        if needs_factor {
            return Ok(Called::SecondFactorRequired);
        }
        // Both settings last only until this transaction ends, so the pooled connection stays clean.
        let claims = serde_json::json!({ "sub": user, "role": "authenticated", "session_id": session });
        sqlx::query("select set_config('request.jwt.claims', $1, true)")
            .bind(claims.to_string())
            .execute(&mut *tx)
            .await?;
        sqlx::query("set local role authenticated").execute(&mut *tx).await?;

        let sql = statement(function, signature, given);
        let mut query = sqlx::query_as::<_, (Option<Value>,)>(AssertSqlSafe(sql));
        if !given.is_empty() {
            query = query.bind(Value::Object(given.clone()));
        }
        match query.fetch_one(&mut *tx).await {
            Ok((value,)) => {
                tx.commit().await?;
                let value = if signature.returns_void {
                    Value::Null
                } else {
                    value.unwrap_or(Value::Null)
                };
                Ok(Called::Value(value))
            }
            Err(error) => match error
                .as_database_error()
                .and_then(|d| d.code().map(|c| (c.into_owned(), d.message().to_string())))
            {
                // Raised by the application's own code, or a permission or input problem.
                Some((code, message))
                    if code == "P0001" || code == "42501" || code.starts_with("22") || code.starts_with("23") =>
                {
                    Ok(Called::Refused { code, message })
                }
                _ => Err(error),
            },
        }
    }
}
