import { NavLink, Outlet } from "react-router-dom";

const NAV = [
  { to: "/circuiti", label: "Circuiti" },
  { to: "/auto", label: "Auto" },
];

export default function Layout() {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-zinc-800">
        <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
          <span className="font-semibold tracking-tight">Track Setup</span>
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => (isActive ? "text-white" : "text-zinc-400 hover:text-zinc-200")}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
