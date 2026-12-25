import { test } from "node:test";
import assert from "node:assert/strict";
import { can, ROLE_LABELS, type Role } from "../lib/roles.ts";
import { ADMIN_LINKS } from "../shell/adminNav.ts";
import { describe, type Entry } from "../lib/audit.ts";

const open = (role: Role) => ADMIN_LINKS.filter((l) => can(role, l.perm)).map((l) => l.href);

test("each role sees only its own sections", () => {
  assert.deepEqual(open("student"), []);
  assert.equal(open("admin").length, ADMIN_LINKS.length);
  assert.ok(!open("editor").includes("/admin/review"));
  assert.ok(open("reviewer").includes("/admin/review"));
  assert.deepEqual(open("exam_manager"), ["/admin", "/admin/exams"]);
  assert.deepEqual(open("tournament_manager"), ["/admin", "/admin/tournaments"]);
  assert.deepEqual(open("support"), ["/admin", "/admin/users", "/admin/matches", "/admin/players"]);
});

test("only the admin role has admin rights", () => {
  for (const role of Object.keys(ROLE_LABELS) as Role[]) assert.equal(can(role, "admin"), role === "admin");
});

test("audit rows read as sentences", () => {
  const e = (x: Partial<Entry>) => ({ id: 1, actor: null, target_id: null, at: "", ...x }) as Entry;
  assert.equal(describe(e({ action: "update", target: "profiles", detail: { name: "Rafi", role: "editor", was: "student" } })), "changed Rafi's role from student to editor");
  assert.equal(describe(e({ action: "update", target: "questions", detail: { status: "published", was: "draft" } })), "moved a question from draft to published");
  assert.equal(describe(e({ action: "insert", target: "exams", detail: { name: "Model 1" } })), 'added an exam "Model 1"');
});
