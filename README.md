# Track Setup — Le Mans Ultimate

Circuiti, auto, riferimenti di guida (frenate, marce, gas), setup e tempi per Le Mans Ultimate.

- `server/`: Fastify + Drizzle ORM su Postgres (Neon), porta 8020
- `web/`: React + Vite + Tailwind + TanStack Query, porta 5175

## Avvio

```bash
npm install
# compila DATABASE_URL e DATABASE_URL_UNPOOLED in .env (vedi .env.example)
npm run db:migrate   # crea le tabelle (migrazioni in server/drizzle)
npm run db:seed      # circuiti, layout e auto
npm run dev
```

Dopo una modifica a `server/src/db/schema.ts`: `npm run db:generate` e poi `npm run db:migrate`.

## Modello dati

| Tabella | Contenuto |
| --- | --- |
| `tracks` / `track_layouts` | circuiti e varianti di tracciato |
| `corners` | curve per layout, con distanza dal traguardo |
| `cars` | auto per classe (Hypercar, LMP2, LMP3, LMGT3, LMGTE) |
| `corner_refs` | per curva + auto: punto di frenata, pressione, marce, velocità minima, gas |
| `setups` | setup per auto + layout; parametri in JSON con le sezioni del file `.svm`, più il file originale |
| `lap_times` | tempi con settori, velocità massima, gomme, condizioni, versione del gioco; quelli importati da LMU hanno il numero del giro |
| `users` / `sessions` | account (auth fatta in casa: password con scrypt, nel DB solo l'hash del token di sessione, che ruota ogni 15 minuti di attività) |
| `retired_session_tokens` | token già sostituiti: se uno torna dopo 30 secondi il cookie è stato copiato e la sessione si chiude |
| `auth_events` | registro di accessi, tentativi falliti, uscite e sessioni chiuse, con IP, browser e nome del PC; si conserva per sempre |

Su `corner_refs`, `setups` e `lap_times`, `user_id` nullo indica un dato di riferimento; altrimenti il dato appartiene all'utente.

## Fonti dati

- Tempi sul giro: il server legge i file che LMU scrive a fine sessione in `UserData/Log/Results` (all'avvio e ogni volta che ne arriva uno nuovo) e salva i giri validi nell'account il cui nome pilota, impostato nel Profilo, compare nel file. La cartella del gioco si cambia con `LMU_DIR` nel `.env`.

- Lista circuiti e auto: [lemansultimate.wiki.gg](https://lemansultimate.wiki.gg/wiki/DLC), da verificare in gioco.
- Immagini dei circuiti: `npm run tracks:images` genera gli SVG in `web/public/tracks` da [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits) (MIT). Le Mans, Sebring, Fuji, Daytona e Laguna Seca non ci sono e mostrano un segnaposto.
