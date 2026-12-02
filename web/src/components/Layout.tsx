import { Link, NavLink, Outlet } from "react-router-dom";

const NAV = [
  { to: "/circuiti", label: "Circuiti" },
  { to: "/auto", label: "Auto" },
];

export default function Layout() {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line">
        <nav className="mx-auto flex max-w-7xl items-stretch gap-8 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 py-4">
            <span aria-hidden className="skew block h-5 w-3 bg-signal" />
            <span className="display text-2xl tracking-wide">Track Setup</span>
          </Link>
          <ul className="flex items-stretch gap-6">
            {NAV.map((item) => (
              <li key={item.to} className="flex">
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    `relative flex items-center font-medium transition-colors ${
                      isActive
                        ? "text-white after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:skew-x-[-12deg] after:bg-signal"
                        : "text-mist hover:text-white"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>
    </div>
  );
}
