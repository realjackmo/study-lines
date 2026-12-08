import { AdminTabs } from "@/components/admin-bits";
import { getTeamData } from "@/lib/admin-data";

/** Title, counts and section tabs shared by the admin pages. */
export async function AdminHeader({ on }: { on: Parameters<typeof AdminTabs>[0]["on"] }) {
  const { courses, people } = await getTeamData();
  const pub = courses.filter((c) => c.status === "published").length;
  return (
    <>
      <div className="lib-h">
        <div>
          <h1>Admin</h1>
          <p>Create courses, review lessons before they go live, manage your people and follow how your team is doing.</p>
        </div>
        <div className="stats">
          <div><b>{pub}</b><span>published</span></div>
          <div><b>{courses.length - pub}</b><span>drafts</span></div>
          <div><b>{people.length}</b><span>people</span></div>
        </div>
      </div>
      <AdminTabs on={on} />
    </>
  );
}

