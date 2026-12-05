import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ChangeEvent, type FormEvent } from "react";
import AccountSecurity from "../components/AccountSecurity";
import ImportPanel, { IMPORTS_KEY } from "../components/ImportPanel";
import QueryStatus from "../components/QueryStatus";
import TextField from "../components/TextField";
import { api } from "../lib/api";
import { MINE } from "../lib/auth";
import type { Profile, User } from "../lib/types";

const PROFILE_KEY = [MINE, "profile"];

function ProfileForm({ profile }: { profile: Profile }) {
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [driverName, setDriverName] = useState(profile.lmuDriverName ?? "");

  const save = useMutation({
    mutationFn: api.saveProfile,
    onSuccess: (saved) => {
      queryClient.setQueryData<Profile>(PROFILE_KEY, (old) => old && { ...old, ...saved });
      // Il nome nell'intestazione viene da /me: senza questo resterebbe quello vecchio fino al ricaricamento
      queryClient.setQueryData<{ user: User | null }>(["me"], (old) =>
        old?.user ? { user: { ...old.user, displayName: saved.displayName } } : old,
      );
      setDisplayName(saved.displayName);
      setDriverName(saved.lmuDriverName ?? "");
      // Il server ha appena avviato l'import con il nome nuovo
      void queryClient.invalidateQueries({ queryKey: IMPORTS_KEY });
    },
  });

  const edit = (set: (value: string) => void) => (event: ChangeEvent<HTMLInputElement>) => {
    set(event.target.value);
    if (!save.isIdle) save.reset();
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate({ displayName, lmuDriverName: driverName.trim() || null });
  };

  const detected = profile.detectedDriverName;
  const suggestion = detected && detected !== driverName.trim() ? detected : null;

  return (
    <form onSubmit={onSubmit} className="grid gap-6 border border-line bg-night-2 p-6 sm:p-8">
      <div className="grid gap-1.5 text-sm">
        <span className="text-mist">Email</span>
        <span className="text-base break-all">{profile.email}</span>
      </div>
      <TextField
        label="Nome"
        name="displayName"
        value={displayName}
        onChange={edit(setDisplayName)}
        required
        maxLength={40}
        autoComplete="nickname"
      />
      <div className="grid gap-3">
        <TextField
          label="Nome pilota in LMU"
          name="lmuDriverName"
          value={driverName}
          onChange={edit(setDriverName)}
          maxLength={64}
          autoComplete="off"
          spellCheck={false}
          hint="Scritto esattamente come in gioco: serve a riconoscere i tuoi giri nei risultati, anche nelle gare online."
        />
        {suggestion && (
          <div className="flex flex-wrap items-center gap-x-4 border-l-2 border-sky bg-night px-4 py-1.5 text-sm">
            <span className="py-1.5">
              Su questo PC LMU usa il nome <strong className="font-semibold">{suggestion}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setDriverName(suggestion);
                if (!save.isIdle) save.reset();
              }}
              className="min-h-11 font-semibold text-sky transition-colors hover:text-white"
            >
              Usa questo
            </button>
          </div>
        )}
      </div>
      {save.isError && (
        <p role="alert" className="border-l-2 border-signal bg-night px-4 py-3 text-sm">
          {save.error.message}
        </p>
      )}
      <div className="flex items-center gap-5">
        <button
          type="submit"
          disabled={save.isPending}
          className="skew bg-signal px-6 py-3 font-semibold transition-colors hover:bg-flame disabled:opacity-60"
        >
          <span>{save.isPending ? "Salvataggio…" : "Salva"}</span>
        </button>
        <p role="status" className="text-sm text-mist">
          {save.isSuccess ? "Salvato" : ""}
        </p>
      </div>
    </form>
  );
}

export default function ProfilePage() {
  const profile = useQuery({ queryKey: PROFILE_KEY, queryFn: api.profile });
  return (
    <>
      <div className="max-w-xl">
        <h1 className="display text-6xl sm:text-7xl">Profilo</h1>
        <div className="mt-8">{profile.data ? <ProfileForm profile={profile.data} /> : <QueryStatus query={profile} />}</div>
        <ImportPanel />
      </div>
      {/* Più largo del modulo: l'elenco degli accessi ha quattro colonne */}
      <div className="max-w-4xl">
        <AccountSecurity />
      </div>
    </>
  );
}
