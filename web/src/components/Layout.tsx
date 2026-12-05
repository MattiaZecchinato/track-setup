import { useMutation } from "@tanstack/react-query";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { api } from "../lib/api";
import { useMe, useSetUser } from "../lib/auth";
import { useActiveIndicator } from "../lib/useActiveIndicator";

const NAV = [
  { to: "/circuiti", label: "Circuiti" },
  { to: "/auto", label: "Auto" },
];

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center font-medium transition-colors ${isActive ? "text-white" : "text-mist hover:text-white"}`;

function UserMenu() {
  const me = useMe();
  const setUser = useSetUser();
  const logout = useMutation({ mutationFn: api.logout, onSuccess: () => setUser(null) });

  if (me.isPending) return null;
  if (!me.data) {
    return (
      <NavLink to="/accedi" className={navLinkClass}>
        Accedi
      </NavLink>
    );
  }
  return (
    <div className="flex min-w-0 items-stretch gap-4 text-sm">
      <NavLink to="/profilo" title={me.data.displayName} className={navLinkClass}>
        <span className="max-w-24 truncate font-semibold sm:max-w-48">{me.data.displayName}</span>
      </NavLink>
      <button
        type="button"
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
        className="min-h-11 font-medium text-mist transition-colors hover:text-white"
      >
        Esci
      </button>
    </div>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  const [navRef, indicator] = useActiveIndicator<HTMLElement>(pathname);

  return (
    <div className="min-h-dvh">
      <header className="border-b border-line">
        <nav ref={navRef} className="relative mx-auto flex max-w-7xl items-stretch gap-5 px-4 sm:gap-8 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 py-4">
            <span aria-hidden className="skew block h-5 w-3 bg-signal" />
            {/* Sul telefono il nome non ci sta accanto a menu e account: resta il segno rosso */}
            <span className="display text-2xl tracking-wide max-sm:sr-only">Track Setup</span>
          </Link>
          <ul className="flex items-stretch gap-5 sm:gap-6">
            {NAV.map((item) => (
              <li key={item.to} className="flex">
                <NavLink to={item.to} className={navLinkClass}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="ml-auto flex items-stretch">
            <UserMenu />
          </div>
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
