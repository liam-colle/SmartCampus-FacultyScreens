/**
 * The screen speaks the language of the campus, which the server sends with the state. English is the key and the fallback: a
 * sentence without a French entry shows in English, never blank.
 */
const FR: Record<string, string> = {
  "Faculty information": "Informations de la faculté",
  "Information board": "Panneau d’information",
  "No staff member is listed.": "Aucun membre du personnel n’est listé.",
  "Nothing is scheduled for the rest of the day.": "Rien n’est prévu pour le reste de la journée.",
  "No room is booked.": "Aucune salle n’est réservée.",
  "No announcement.": "Aucune annonce.",
  "No news at the moment.": "Aucune actualité pour le moment.",
  Room: "Salle",
  Time: "Horaire",
  "Reserved for": "Réservé pour",
  Status: "Statut",
  "In use": "Occupée",
  Reserved: "Réservée",
  "Offline, showing the last known content": "Hors ligne, dernier contenu connu affiché",
  "Waiting for the screen agent": "En attente de l’agent de l’écran",
  "Live radio": "Radio en direct",
  "Reconnecting…": "Reconnexion…",
  "Sound off": "Son coupé",
  "On air": "À l’antenne",
  "Web page": "Page web",
  "Connect this screen": "Connecter cet écran",
  "Sending the connection request…": "Envoi de la demande de connexion…",
  "Waiting for an administrator to approve this screen.": "En attente de l’approbation de cet écran par un administrateur.",
  "The request was denied.": "La demande a été refusée.",
  "The request expired without an answer.": "La demande a expiré sans réponse.",
  "The server cannot be reached.": "Le serveur est injoignable.",
  "Key fingerprint": "Empreinte de la clé",
  NOW: "EN COURS",
  NEXT: "SUIVANT",
  LATER: "PLUS TARD",
  INFO: "INFO",
  IMPORTANT: "IMPORTANT",
  URGENT: "URGENT",
  "Current events": "Événements en cours",
  Today: "Aujourd’hui",
  "Reserved rooms": "Salles réservées",
  "Staff availability": "Disponibilité du personnel",
  News: "Actualités",
  Announcements: "Annonces",
  YouTube: "YouTube",
  "Stream unavailable, trying again": "Flux indisponible, nouvelle tentative",
  "Sound is blocked by the browser. Touch the screen to turn it on.": "Le son est bloqué par le navigateur. Touchez l’écran pour l’activer.",
  "Waiting for the picture…": "En attente de l’image…",
  "In the console, open Devices and approve the request after checking that the fingerprint below is the same.": "Dans la console, ouvrez Appareils et approuvez la demande après avoir vérifié que l’empreinte ci-dessous est la même.",
  "ALERT OVER": "FIN D’ALERTE",
};

let current = "en";

/** Called with the language the server sent; anything this screen has no French for stays English. */
export function setLocale(tag: string | null | undefined): void {
  current = tag?.toLowerCase().startsWith("fr") ? "fr" : "en";
}

export const locale = (): string => current;

export function t(text: string): string {
  return current === "fr" ? (FR[text] ?? text) : text;
}

/** The language tag dates are written in: French follows the server's choice, English is written day first (see format.ts). */
export function dateLocale(): string {
  if (current === "fr") return "fr-FR";
  return typeof navigator !== "undefined" && navigator.language && !navigator.language.startsWith("en") ? navigator.language : "en-GB";
}
