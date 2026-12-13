// External-provider consent for the agent. Memory only, per profile, like lib/consent/grants:
// a reload drops it. The UI shows the notice, then calls grantAgentConsent.
const granted = new Set<string>();

export const grantAgentConsent = (profileId: string): void => void granted.add(profileId);
export const revokeAgentConsent = (profileId: string): void => void granted.delete(profileId);
export const hasAgentConsent = (profileId: string): boolean => granted.has(profileId);
