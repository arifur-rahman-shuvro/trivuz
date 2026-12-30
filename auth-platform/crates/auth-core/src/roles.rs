//! Who may do what. One role per account; the names extend the current application's set.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Role {
    Student,
    Moderator,
    Editor,
    Reviewer,
    ExamManager,
    TournamentManager,
    Support,
    Admin,
    SuperAdmin,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Permission {
    Content,
    Review,
    Exams,
    Tournaments,
    Moderate,
    ReadUsers,
    SignOutUsers,
    SuspendUsers,
    AssignRoles,
    ReadAudit,
    ResetSecondFactor,
}

use Permission as P;

const ALL: [Role; 9] = [
    Role::Student,
    Role::Moderator,
    Role::Editor,
    Role::Reviewer,
    Role::ExamManager,
    Role::TournamentManager,
    Role::Support,
    Role::Admin,
    Role::SuperAdmin,
];

impl Role {
    pub fn name(self) -> &'static str {
        match self {
            Role::Student => "student",
            Role::Moderator => "moderator",
            Role::Editor => "editor",
            Role::Reviewer => "reviewer",
            Role::ExamManager => "exam_manager",
            Role::TournamentManager => "tournament_manager",
            Role::Support => "support",
            Role::Admin => "admin",
            Role::SuperAdmin => "super_admin",
        }
    }

    pub fn parse(name: &str) -> Option<Role> {
        ALL.into_iter().find(|r| r.name() == name)
    }

    /// Staff accounts must use two-step sign-in.
    pub fn is_staff(self) -> bool {
        self != Role::Student
    }

    fn rank(self) -> u8 {
        match self {
            Role::Student => 0,
            Role::Admin => 2,
            Role::SuperAdmin => 3,
            _ => 1,
        }
    }

    pub fn permissions(self) -> &'static [Permission] {
        match self {
            Role::Student => &[],
            Role::Moderator => &[P::Moderate],
            Role::Editor => &[P::Content],
            Role::Reviewer => &[P::Content, P::Review],
            Role::ExamManager => &[P::Exams],
            Role::TournamentManager => &[P::Tournaments],
            Role::Support => &[P::ReadUsers, P::SignOutUsers],
            Role::Admin => &[
                P::Content,
                P::Review,
                P::Exams,
                P::Tournaments,
                P::Moderate,
                P::ReadUsers,
                P::SignOutUsers,
                P::SuspendUsers,
                P::AssignRoles,
                P::ReadAudit,
            ],
            Role::SuperAdmin => &[
                P::Content,
                P::Review,
                P::Exams,
                P::Tournaments,
                P::Moderate,
                P::ReadUsers,
                P::SignOutUsers,
                P::SuspendUsers,
                P::AssignRoles,
                P::ReadAudit,
                P::ResetSecondFactor,
            ],
        }
    }

    pub fn can(self, permission: Permission) -> bool {
        self.permissions().contains(&permission)
    }

    /// Nobody acts on an equal or a superior, except that super admins manage each other.
    /// Granting a role follows the same rule.
    pub fn outranks(self, other: Role) -> bool {
        self == Role::SuperAdmin || self.rank() > other.rank()
    }
}

impl Permission {
    pub fn name(self) -> &'static str {
        match self {
            P::Content => "content",
            P::Review => "review",
            P::Exams => "exams",
            P::Tournaments => "tournaments",
            P::Moderate => "moderate",
            P::ReadUsers => "users.read",
            P::SignOutUsers => "users.sign_out",
            P::SuspendUsers => "users.suspend",
            P::AssignRoles => "roles.assign",
            P::ReadAudit => "audit.read",
            P::ResetSecondFactor => "users.reset_second_factor",
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_round_trip_and_hierarchy_holds() {
        for role in ALL {
            assert_eq!(Role::parse(role.name()), Some(role));
        }
        assert!(Role::Admin.outranks(Role::Support));
        assert!(!Role::Admin.outranks(Role::Admin));
        assert!(!Role::Admin.outranks(Role::SuperAdmin));
        assert!(Role::SuperAdmin.outranks(Role::SuperAdmin));
        assert!(!Role::Support.can(P::SuspendUsers));
        assert!(!Role::Admin.can(P::ResetSecondFactor));
        assert!(Role::Student.permissions().is_empty());
    }
}
