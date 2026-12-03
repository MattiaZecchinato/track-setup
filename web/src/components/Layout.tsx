import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useActiveIndicator } from "../lib/useActiveIndicator";

const NAV = [
  { to: "/circuiti", label: "Circuiti" },
  { to: "/auto", label: "Auto" },
];

export default function Layout() {
  const { pathname } = useLocation();
  const [navRef, indicator] = useActiveIndicator<HTMLElement>(pathname);

  return (
    <div className="min-h-dvh">
      <header className="border-b border-line">
        <nav ref={navRef} className="relative mx-auto flex max-w-7xl items-stretch gap-8 px-4 sm:px-6">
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
                    `flex items-center font-medium transition-colors ${isActive ? "text-white" : "text-mist hover:text-white"}`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
          {indicator && (
            // Largo 1px e scalato alla larghezza della voce: scorre e si allarga solo con transform
            <span
              aria-hidden
              className="absolute bottom-0 left-0 h-[3px] w-px origin-left bg-signal transition-transform duration-250 ease-[cubic-bezier(0.77,0,0.175,1)] motion-reduce:transition-none"
              style={{ transform: `translateX(${indicator.x}px) skewX(-12deg) scaleX(${indicator.width})` }}
            />
          )}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>
    </div>
  );
}
