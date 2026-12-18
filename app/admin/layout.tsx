import "./admin.css";

// Tema terang admin. Stylesheet hanya dimuat di rute /admin, sehingga tema publik tidak terpengaruh.
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="admin-theme">{children}</div>;
}
