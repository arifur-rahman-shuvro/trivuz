import { test } from "node:test";
import assert from "node:assert/strict";
import { signupProfile } from "../lib/signup.ts";

test("complete details become a profile update", () => {
  assert.deepEqual(signupProfile({ level: "HSC", group_name: "Science", consent_by: "self", guardian_name: "x" }),
    { level: "HSC", group_name: "Science", consent_by: "self", guardian_name: null });
});

test("missing level or consent, or an unnamed guardian, is ignored", () => {
  assert.equal(signupProfile(undefined), null);
  assert.equal(signupProfile({ level: "SSC" }), null);
  assert.equal(signupProfile({ level: "JSC", consent_by: "self" }), null);
  assert.equal(signupProfile({ level: "SSC", consent_by: "guardian", guardian_name: "  " }), null);
});

test("unknown group is dropped", () => {
  assert.equal(signupProfile({ level: "SSC", group_name: "Magic", consent_by: "self" })?.group_name, null);
});
