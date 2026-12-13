"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import {
  AdminProviderRoute, AdminProviderRoutesResponse, CreateProviderRouteRequest,
  ProviderKind, ProviderCapability, ProviderPolicy, ProviderProbeResponse,
  ProviderRouteActionRequest, RotateProviderCredentialRequest,
} from "@sva/contracts";
import { accountFetch, type AccountResult, type AccountErrorCode } from "@/lib/account/client";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { SkeletonLines } from "@/components/ui/Skeleton";
import styles from "./Admin.module.css";

const path = "/api/v1/admin/providers";
type Route = z.infer<typeof AdminProviderRoute>;
type Run = (request: Promise<AccountResult<unknown>>, reset?: HTMLFormElement) => void;
type Controls = { busy: boolean; run: Run };

export function providerError(code: AccountErrorCode): MessageKey {
  switch (code) {
    case "CONFLICT": return "admin.providers.conflict";
    case "INVALID_INPUT": return "admin.providers.invalid";
    case "RATE_LIMITED": return "admin.providers.wait";
    case "PROVIDER_UNAVAILABLE": return "admin.providers.unavailable";
    default: return "admin.providers.failed";
  }
}

export function loadProviders(signal?: AbortSignal) {
  return accountFetch(path, AdminProviderRoutesResponse, { signal });
}

// Keep the secret out of React state, the route form and all response schemas.
export function rotateCredential(id: string, input: HTMLInputElement) {
  const parsed = RotateProviderCredentialRequest.safeParse({ key: input.value });
  input.value = "";
  if (!parsed.success) return null;
  return accountFetch(`${path}/${id}/credential`, z.undefined(), { method: "PUT", body: parsed.data });
}

function RouteForm({ route, busy, run }: Controls & { route?: Route }) {
  const t = useT();
  const [invalid, setInvalid] = useState(false);
  const policy = route?.policy;
  const limits = route?.limits;
  return (
    <details className={styles.provider}>
      <summary>{t(route ? "admin.providers.edit" : "admin.providers.create")}</summary>
      <form className={styles.form} onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = new FormData(form);
        const get = (key: string) => String(fields.get(key) ?? "").trim();
        const result = CreateProviderRouteRequest.safeParse({
          name: get("name"), kind: get("kind"), capability: get("capability"),
          baseUrl: get("baseUrl"), model: get("model"), upstream: get("upstream") || null,
          limits: {
            timeoutMs: Number(get("timeoutMs")), maxPayloadBytes: Number(get("maxPayloadBytes")),
            maxConcurrent: Number(get("maxConcurrent")),
          },
          policy: {
            retention: get("retention"), training: get("training"),
            retentionDays: get("retentionDays") ? Number(get("retentionDays")) : null,
            region: get("region") || null, reviewedOn: get("reviewedOn") || null,
            audienceCleared: fields.has("audienceCleared"),
          },
          monthlyBudgetPaise: Number(get("monthlyBudgetPaise")),
        });
        setInvalid(!result.success);
        if (!result.success) return;
        run(accountFetch(route ? `${path}/${route.id}` : path, AdminProviderRoute, {
          method: route ? "PATCH" : "POST", body: result.data,
        }), route ? undefined : form);
      }}>
        <div className={styles.providerFields}>
          {(["name", "baseUrl", "model", "upstream"] as const).map((name) => (
            <label className={styles.field} key={name}>
              {t(`admin.providers.${name}`)}
              <input className={styles.input} type={name === "baseUrl" ? "url" : "text"}
                name={name} defaultValue={route?.[name] ?? ""} required={name !== "upstream"}
                maxLength={name === "name" ? 60 : name === "baseUrl" ? 300 : 120} />
            </label>
          ))}
          {([
            ["kind", ProviderKind.options, route?.kind],
            ["capability", ProviderCapability.options, route?.capability],
            ["retention", ProviderPolicy.shape.retention.options, policy?.retention ?? "unknown"],
            ["training", ProviderPolicy.shape.training.options, policy?.training ?? "unknown"],
          ] as const).map(([name, options, value]) => (
            <label className={styles.field} key={name}>
              {t(`admin.providers.${name}`)}
              <select className={styles.input} name={name} defaultValue={value}>
                {options.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
          ))}
          {([
            ["timeoutMs", 1000, 60000, limits?.timeoutMs ?? 10000],
            ["maxPayloadBytes", 1, 10000000, limits?.maxPayloadBytes ?? 1048576],
            ["maxConcurrent", 1, 8, limits?.maxConcurrent ?? 1],
            ["monthlyBudgetPaise", 0, Number.MAX_SAFE_INTEGER, route?.monthlyBudgetPaise ?? 0],
            ["retentionDays", 0, 365, policy?.retentionDays ?? ""],
          ] as const).map(([name, min, max, value]) => (
            <label className={styles.field} key={name}>
              {t(`admin.providers.${name}`)}
              <input className={styles.input} type="number" name={name}
                min={min} max={max} defaultValue={value} required={name !== "retentionDays"} />
            </label>
          ))}
          <label className={styles.field}>{t("admin.providers.region")}
            <input className={styles.input} name="region" maxLength={40} defaultValue={policy?.region ?? ""} />
          </label>
          <label className={styles.field}>{t("admin.providers.reviewedOn")}
            <input className={styles.input} name="reviewedOn" type="date" defaultValue={policy?.reviewedOn ?? ""} />
          </label>
          <label><input type="checkbox" name="audienceCleared" defaultChecked={policy?.audienceCleared} />
            {t("admin.providers.audienceCleared")}
          </label>
        </div>
        {invalid && <p role="alert">{t("admin.providers.invalid")}</p>}
        <button className="button button-primary" disabled={busy}>
          {t(route ? "admin.providers.save" : "admin.providers.create")}
        </button>
      </form>
    </details>
  );
}

export function ProviderRow({ route, busy, run }: Controls & { route: Route }) {
  const t = useT();
  const [invalid, setInvalid] = useState(false);
  const { id, status, version, lastProbe, policy, limits } = route;
  // The server clears lastProbe on every version or credential change. Never
  // carry a successful POST result over to a different route snapshot.
  const ready = route.hasCredential && policy.reviewedOn && lastProbe?.ok && lastProbe.code === "ok";
  const action = (action: "enable" | "disable" | "rollback", toVersion: number | null = null) =>
    run(accountFetch(`${path}/${id}/action`, AdminProviderRoute, {
      method: "POST", body: ProviderRouteActionRequest.parse({ action, toVersion }),
    }));
  return (
    <article className={styles.provider}>
      <h3>{route.name} · v{version} · {t(`admin.providers.${status}`)}</h3>
      <p>{route.kind} · {route.capability} · {route.model} · {route.baseUrl} {route.upstream}</p>
      <dl className={styles.rows}>
        {([
          ["languages", t("admin.health.notAvailable")],
          ["credential", t(route.hasCredential ? "admin.providers.present" : "admin.providers.absent")],
          ["probe", lastProbe ? `${lastProbe.code} · ${t(`admin.providers.probe.${lastProbe.code}`)}` : t("admin.providers.untested")],
          ["latency", lastProbe?.latencyMs == null ? "–" : `${lastProbe.latencyMs} ms`],
          ["timeoutMs", limits.timeoutMs], ["maxPayloadBytes", limits.maxPayloadBytes],
          ["maxConcurrent", limits.maxConcurrent],
          ["monthlyBudgetPaise", `${route.spentPaise} / ${route.monthlyBudgetPaise}`],
          ["retention", policy.retention], ["retentionDays", policy.retentionDays ?? "–"],
          ["training", policy.training], ["region", policy.region ?? "–"],
          ["audienceCleared", policy.audienceCleared ? t("admin.providers.yes") : t("admin.providers.no")],
          ["reviewedOn", policy.reviewedOn ?? "–"],
        ] as const).map(([name, value]) => <div className={styles.row} key={name}>
          <dt>{t(`admin.providers.${name}`)}</dt><dd>{value}</dd>
        </div>)}
      </dl>
      <form className={styles.providerActions} autoComplete="off" onSubmit={(event) => {
        event.preventDefault();
        const input = event.currentTarget.querySelector("input")!;
        const request = rotateCredential(id, input);
        setInvalid(!request);
        if (request) run(request);
      }}>
        <label className={styles.field}>{t("admin.providers.key")}
          <input className={styles.input} type="password" autoComplete="off" required maxLength={400} disabled={busy} />
        </label>
        <button className="button button-ghost" disabled={busy}>{t("admin.providers.rotate")}</button>
        {invalid && <p role="alert">{t("admin.providers.invalid")}</p>}
      </form>
      <div className={styles.providerActions}>
        <button type="button" className="button button-ghost" disabled={busy || !route.hasCredential}
          onClick={() => run(accountFetch(`${path}/${id}/probe`, ProviderProbeResponse, { method: "POST" }))}>
          {t("admin.providers.probe")}
        </button>
        {status === "enabled"
          ? <button type="button" className="button button-ghost" disabled={busy} onClick={() => action("disable")}>{t("admin.providers.disable")}</button>
          : <button type="button" className="button button-primary" disabled={busy || !ready} onClick={() => action("enable")}>{t("admin.providers.enable")}</button>}
      </div>
      {!ready && status === "disabled" && <p className="hint">{t("admin.providers.requires")}</p>}
      {version > 1 && <form className={styles.providerActions} onSubmit={(event) => {
        event.preventDefault();
        action("rollback", Number(new FormData(event.currentTarget).get("version")));
      }}>
        <label className={styles.field}>{t("admin.providers.version")}
          <input className={styles.input} type="number" name="version" min={1} max={version - 1} required />
        </label>
        <button className="button button-ghost" disabled={busy}>{t("admin.providers.rollback")}</button>
      </form>}
      <RouteForm route={route} busy={busy} run={run} />
    </article>
  );
}

export function AdminProviders() {
  const t = useT();
  const [routes, setRoutes] = useState<Route[] | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const refresh = () => {
    setBusy(true);
    setAttempt(n => n + 1);
  };
  useEffect(() => {
    const ac = new AbortController();
    loadProviders(ac.signal).then(result => {
      if (ac.signal.aborted) return;
      setRoutes(result.ok ? result.data.routes : null);
      if (!result.ok) setError(providerError(result.code));
      setBusy(false);
    });
    return () => ac.abort();
  }, [attempt]);
  const run: Run = async (request, reset) => {
    setBusy(true);
    setError(null);
    const result = await request;
    if (!result.ok) setError(providerError(result.code));
    else reset?.reset();
    refresh();
  };
  return (
    <div aria-busy={busy}>
      {error && <p role="alert" className="notice">{t(error)}</p>}
      {!routes && busy && <SkeletonLines lines={3} label={t("admin.loading")} />}
      <button type="button" className="button button-ghost" disabled={busy}
        onClick={() => { setError(null); refresh(); }}>{t(error ? "admin.retry" : "admin.refresh")}</button>
      {routes && <>
        <RouteForm busy={busy} run={run} />
        {!routes.length && <p>{t("admin.providers.empty")}</p>}
        {routes.map(route => <ProviderRow key={route.id + ":" + route.version} route={route} busy={busy} run={run} />)}
      </>}
    </div>
  );
}
