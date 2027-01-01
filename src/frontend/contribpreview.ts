// 2027-01-01: what sending an observation takes, shown before anyone signs in. Text only: no field, no button that sends, nothing
// stored and nothing asked of the server. It says what the form (contrib.ts) and the server's checks (src/worker/index.ts) do;
// change them together. Pure; tests/contribpreview.test.mts.
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);

export interface PreviewConfig { supported_licenses?: string[]; max_upload_bytes?: number; max_media_per_observation?: number; gbif_publishing?: boolean }

export function previewHtml(cfg: PreviewConfig = {}): string {
  const mb = Math.round((cfg.max_upload_bytes || 15728640) / 1048576), photos = cfg.max_media_per_observation || 10;
  const licenses = (cfg.supported_licenses || ["CC-BY 4.0", "CC0 1.0"]).map(esc).join(" or ");
  const row = (name: string, need: string, text: string) => `<div><dt>${name} <span class="cp-need">${need}</span></dt><dd>${text}</dd></div>`;
  const fold = (title: string, text: string) => `<details><summary>${title}</summary><p>${text}</p></details>`;
  return `<section class="contrib-preview" aria-labelledby="cp-h">
    <h3 id="cp-h">What you will be asked for</h3>
    <p class="muted-note">You are reading a description. Nothing is sent or stored before you sign in and press “Submit for review”.</p>
    <dl>
      ${row("Species", "required", "The scientific name, as exact as you can be sure of. Names are suggested while you type. A genus is better than a guessed species; say in the notes how you identified it.")}
      ${row("Date", "required", "The day you saw it. One record is for one day and one place, so several visits are several records.")}
      ${row("Place", "required", "Latitude and longitude: typed, picked on the map, or from your device if you allow it. A name for the place is optional and helps reviewers.")}
      ${row("How exact the place is", "set to 30 m", "The distance within which the true spot lies, from 1 m to 100 km. Raise it if you picked the spot from memory.")}
      ${row("Photos", "optional", `Up to ${photos} photos of ${mb} MB each. They are the best evidence for a name. The location hidden in the photo file is removed.`)}
      ${row("Native or introduced", "only if asked", "If the species is not known from that basin, you can say whether people brought it there.")}
      ${row("License", "required", `${licenses}, for the record and its photos, and the name of the rights holder. Others may then reuse them under that license.`)}
    </dl>
    <h3>What happens next</h3>
    <ol>
      <li><strong>You submit it to basinmap.org.</strong> It waits in a queue, and only you and the reviewers see it.</li>
      <li><strong>A person reviews it.</strong> A reviewer approves it, or sends it back with a question. You can correct it and send it again under “My submissions”.</li>
      <li><strong>If approved, it appears on this map</strong> with your name and its license.</li>
      <li><strong>GBIF comes later and is a separate step.</strong> ${cfg.gbif_publishing
        ? "Approved records go into the basinmap.org dataset, which GBIF reads on its own schedule."
        : "The basinmap.org dataset is not registered with GBIF yet. Approved records are kept for it and are offered to GBIF once it is."} Sending a record here does not put it on GBIF.</li>
    </ol>
    ${fold("Threatened and sensitive species", "Species on our list of sensitive ones are recognized by name, and you can mark any place as sensitive yourself. The public position is then rounded to 0.1 degree, about 11 km. Only you and the reviewers see the exact one.")}
    ${fold("Why ORCID, and how you are credited", "ORCID is a free identifier for people who contribute to research. We read your name and your iD, not your password or e-mail address. An approved record names you as the person who recorded it, with your iD beside it. If a reviewer changes the identification, the new name is credited to them. If someone else saw the fish, say so in the notes before you submit.")}
  </section>`;
}
