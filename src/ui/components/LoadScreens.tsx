/**
 * Screens of the loading (docs/02-PHASES.md P1): a loading state while the dataset is fetched and validated,
 * and a clear screen for each failure, with what to do.
 */
import type { LoadError } from '../state/load.ts';

export function LoadingScreen() {
  return (
    <main class="screen" aria-busy="true">
      <div class="box" style={{ textAlign: 'center' }}>
        <div class="spinner" />
        <h1>Chargement du dataset…</h1>
        <p class="muted">
          Lecture et validation de <code>data/dataset.json</code>.
        </p>
      </div>
    </main>
  );
}

type ScreenText = { title: string; body: string; command: string | null; after: string };

const RELOAD = 'puis recharge cette page (F5).';

export function errorText(error: LoadError): ScreenText {
  switch (error.code) {
    case 'missing':
      return {
        title: 'Pas encore de données',
        body: "Le fichier data/dataset.json n'existe pas : la préparation n'a jamais tourné, ou il a été supprimé.",
        command: 'npm run ingest',
        after: `Lance la préparation, ${RELOAD} Ou ferme cette page et lance npm start, qui prépare et ouvre tout.`,
      };
    case 'network':
      return {
        title: 'Serveur local injoignable',
        body: "La page n'a pas pu demander le dataset au serveur local : il a sans doute été arrêté.",
        command: 'npm start',
        after: 'Relance le tableau de bord.',
      };
    case 'http':
      return {
        title: `Le serveur local a répondu ${error.status}`,
        body: 'Le dataset n’a pas pu être lu.',
        command: 'npm start',
        after: 'Relance le tableau de bord.',
      };
    case 'not_json':
      return {
        title: 'Dataset illisible',
        body: "data/dataset.json n'est pas un document JSON (fichier tronqué ou abîmé).",
        command: 'npm run ingest -- --force',
        after: `Refais-le, ${RELOAD}`,
      };
    case 'not_a_dataset':
      return {
        title: "Ce n'est pas un dataset de YT-HD",
        body: 'data/dataset.json est un JSON, mais pas un dataset préparé par ce projet.',
        command: 'npm run ingest -- --force',
        after: `Refais-le, ${RELOAD}`,
      };
    case 'unsupported_version':
      return {
        title: "Dataset d'une autre version",
        body: 'Il a été préparé par une autre version du code que celle de cette page.',
        command: 'npm run ingest',
        after: `Relance la préparation, ${RELOAD}`,
      };
    case 'invalid':
      return {
        title: 'Dataset invalide',
        body: 'data/dataset.json ne respecte pas le contrat du dataset (01 §6.2) : les premiers problèmes sont listés ci-dessous.',
        command: 'npm run ingest -- --force',
        after: `Refais-le, ${RELOAD} Si le problème revient, c'est un défaut de la préparation à corriger.`,
      };
  }
}

export function ErrorScreen(props: { error: LoadError }) {
  const text = errorText(props.error);
  const details = 'message' in props.error ? props.error.message : null;
  return (
    <div class="screen" role="alert" data-code={props.error.code}>
      <div class="box">
        <h1>⚠ {text.title}</h1>
        <p>{text.body}</p>
        {text.command === null ? null : <pre>{text.command}</pre>}
        <p>{text.after}</p>
        {details === null ? null : <p class="details">Détail technique : {details}</p>}
      </div>
    </div>
  );
}
