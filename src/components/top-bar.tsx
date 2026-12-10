import Link from "next/link";
import { Suspense } from "react";
import { BrandMark } from "./brand";
import { firstName, getMe } from "@/lib/auth";
import { signOut } from "@/app/actions/auth";

async function Nav() {
  const me = await getMe();
  if (!me) return null;
  const admin = me.role === "admin";
  return (
    <nav>
      <Link className="nl" href="/dashboard">
        Home
      </Link>
      <Link className="nl" href="/courses">
        Courses
      </Link>
      {admin && (
        <>
          <Link className="nl" href="/admin">
            Admin
          </Link>
          <Link className="btn nb" href="/admin/courses/new">
            New course
          </Link>
        </>
      )}
      <details className="me">
        <summary aria-label="Account menu">{firstName(me)[0]}</summary>
        <div className="menu">
          <b>{me.email}</b>
          <span className="mute sm">{admin ? "Admin" : "Employee"}</span>
          <Link href="/dashboard">My dashboard</Link>
          <Link href="/account/password">Change password</Link>
          <form action={signOut}>
            <button type="submit" className="link" style={{ padding: 0, textAlign: "left" }}>
              Sign out
            </button>
          </form>
        </div>
      </details>
    </nav>
  );
}

export function TopBar() {
  return (
    <header className="top">
      <div className="wrap top-in">
        <Link className="brand" href="/">
          <BrandMark />
          <span>briefed</span>
        </Link>
        <Suspense fallback={<nav />}>
          <Nav />
        </Suspense>
      </div>
    </header>
  );
}
