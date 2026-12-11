import type { TemplateTable } from "./types";

export const en: TemplateTable = {
  generic_update: { title: "Sva", text: "Sva: you have an update.", reviewed: true },
  missed_dose: { title: "Dose not reported", text: "{name}'s {time} dose is not reported yet.", reviewed: true },
  sos_alert: { title: "SOS", text: "{name} pressed SOS at {time}. Please call them. In an emergency call 112.", reviewed: true },
  daily_digest: { title: "Today's summary", text: "{name}: {taken} of {total} doses reported taken today.", reviewed: true },
  link_joined: { title: "Care circle", text: "{name} joined your care circle.", reviewed: true },
  blood_request: { title: "Blood needed nearby", text: "Someone in {district} needs {units} unit(s) of {component}, group {group}. If you can help, open /blood/respond?id={requestId}. The blood centre decides whether you can give. Never pay for blood.", reviewed: true },
};
