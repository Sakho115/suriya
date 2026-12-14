import Link from "next/link";
import { DeveloperDirectory } from "@/components/developer-directory";

export default function DevelopersPage() {
  return (
    <main className="shell page">
      <div className="eyebrow">Community / Student builders</div>
      <h1 className="page-title">Find verified campus builders.</h1>
      <p className="page-lead">
        Browse student engineers, designers, and researchers by skill, course,
        and verification status. Public profiles never expose email addresses or
        private ID documents.
      </p>
      <div style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap" }}>
        <Link href="/post-project" className="btn btn-primary">
          + Post a project
        </Link>
        <Link href="/profile" className="btn">
          Update my portfolio
        </Link>
      </div>
      <DeveloperDirectory />
    </main>
  );
}
