import { useMutation } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import TextField from "../components/TextField";
import { api } from "../lib/api";
import { useMe, useSetUser } from "../lib/auth";

type Mode = "login" | "register";

const COPY = {
  login: {
    title: "Accedi",
    submit: "Accedi",
    pending: "Accesso…",
    other: { text: "Non hai un account?", link: "Registrati", to: "/registrati" },
  },
  register: {
    title: "Registrati",
    submit: "Crea account",
    pending: "Creazione…",
    other: { text: "Hai già un account?", link: "Accedi", to: "/accedi" },
  },
};

// Solo percorsi interni: "//sito" o "/\sito" il browser li tratterebbe come un altro dominio
const safeReturnPath = (path: string | null) =>
  path && path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\") ? path : null;

export default function AuthPage({ mode }: { mode: Mode }) {
  const me = useMe();
  const setUser = useSetUser();
  const copy = COPY[mode];
  const [params] = useSearchParams();
  const returnPath = safeReturnPath(params.get("da"));

  const submit = useMutation({
    mutationFn: (form: FormData) => {
      const credentials = {
        email: String(form.get("email")),
        password: String(form.get("password")),
        remember: form.get("remember") === "on",
      };
      return mode === "login"
        ? api.login(credentials)
        : api.register({ ...credentials, displayName: String(form.get("displayName")) });
    },
    onSuccess: ({ user }) => setUser(user),
  });

  if (me.data) return <Navigate to={returnPath ?? "/"} replace />;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit.mutate(new FormData(event.currentTarget));
  };

  return (
    <div className="max-w-md">
      <h1 className="display text-6xl sm:text-7xl">{copy.title}</h1>
      <form onSubmit={onSubmit} className="mt-8 grid gap-5 border border-line bg-night-2 p-6 sm:p-8">
        {mode === "register" && <TextField label="Nome" name="displayName" autoComplete="nickname" maxLength={40} required />}
        <TextField label="Email" name="email" type="email" autoComplete="email" maxLength={254} required />
        <TextField
          label="Password"
          required
          name="password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          minLength={mode === "register" ? 8 : undefined}
          maxLength={200}
          hint={mode === "register" ? "Almeno 8 caratteri" : undefined}
        />
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" name="remember" className="size-4 accent-signal" />
          <span>
            Ricordami <span className="text-mist">— resti dentro anche dopo aver chiuso il browser</span>
          </span>
        </label>
        {submit.isError && (
          <p role="alert" className="border-l-2 border-signal bg-night px-4 py-3 text-sm">
            {submit.error.message}
          </p>
        )}
        <button
          type="submit"
          disabled={submit.isPending}
          className="skew mt-1 justify-self-start bg-signal px-6 py-3 font-semibold transition-colors hover:bg-flame disabled:opacity-60"
        >
          <span>{submit.isPending ? copy.pending : copy.submit}</span>
        </button>
      </form>
      <p className="mt-5 text-sm text-mist">
        {copy.other.text}{" "}
        <Link
          to={returnPath ? `${copy.other.to}?da=${encodeURIComponent(returnPath)}` : copy.other.to}
          className="font-semibold text-white underline decoration-signal underline-offset-4 hover:text-signal">
          {copy.other.link}
        </Link>
      </p>
    </div>
  );
}
