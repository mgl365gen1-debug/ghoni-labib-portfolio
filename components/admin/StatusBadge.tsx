export type ProjectStatus = "draft" | "published" | "archived";

const LABEL: Record<ProjectStatus, string> = {
  draft: "Draft",
  published: "Published",
  archived: "Archived",
};

export function StatusBadge({ status }: { status: ProjectStatus }) {
  return <span className={`badge badge-${status}`}>{LABEL[status]}</span>;
}
