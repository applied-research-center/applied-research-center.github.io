export async function resolveWorkspace(supabase, userId, role) {
  if (role === "founder" || role === "recruitment_admin") return { label: "Admin Dashboard", href: "/admin/" };
  if (role === "advisor") return { label: "Advisor Dashboard", href: "/advisor-dashboard/" };
  if (role !== "applicant") throw new Error("Unsupported account role.");
  const [assignment, membership] = await Promise.all([
    supabase.from("projects").select("id").eq("supervisor_id", userId).limit(1),
    supabase.from("researcher_memberships").select("id,status,membership_type").eq("profile_id", userId).eq("status", "active").maybeSingle()
  ]);
  if (!assignment.error && assignment.data?.length) return { label: "Supervisor Dashboard", href: "/supervisor-dashboard/" };
  if (assignment.error) console.warn("Supervisor assignment lookup unavailable", assignment.error.message);
  if (membership.error) throw membership.error;
  if (membership.data?.membership_type === "research_intern") return { label: "Intern Dashboard", href: "/intern-dashboard/" };
  if (membership.data?.membership_type === "research_associate") return { label: "Researcher Dashboard", href: "/researcher-dashboard/" };
  return { label: "Applicant Dashboard", href: "/applicant-dashboard/" };
}
