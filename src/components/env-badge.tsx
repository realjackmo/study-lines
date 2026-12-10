import { deployEnv, isLive, usesLiveData } from "@/lib/site";

/** A small label on every page of the dev site (and locally), so it is never mistaken for briefedwork.com. */
export function EnvBadge() {
  if (isLive) return null;
  const where = deployEnv === "preview" ? "Dev site" : "Local";
  return (
    <div className={`env-badge${usesLiveData ? " live" : ""}`} role="note">
      {where} · {usesLiveData ? "live data" : "test data"}
    </div>
  );
}
