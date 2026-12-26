/**
 * Contract HTTP client with a browser fallback so a static preview can still open
 * /contract when the API is not reachable. Demo tokens return an encrypted privacy payload.
 */
import {
  adminContractView, applySignature, buildContract, ContractError, DEMO_SIGN_PATH,
  encryptedDemoContractView, isDemoContractToken, MemoryContractRepo, MemoryContractSettingsRepo,
  publicContractView,
  type CreateContractInput, type EncryptedContractView, type RentalContract, type SignContractInput,
} from '../core/contracts';

const BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') ?? '';
const LOCAL_KEY = 'pp-contracts-preview';
const DEV_PASS = 'perfect-dev';

class LocalRepo extends MemoryContractRepo {
  constructor() {
    super();
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (raw) (JSON.parse(raw) as RentalContract[]).forEach((c) => this.items.set(c.id, c));
    } catch { /* private mode */ }
  }
  override async save(c: RentalContract) {
    await super.save(c);
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(this.snapshot())); } catch { /* quota / private */ }
  }
}

let local: LocalRepo | null = null;
const localRepo = () => (local ??= new LocalRepo());
const LOCAL_SIG = 'pp-first-party-signature';
const localSettings = new MemoryContractSettingsRepo();
try { const saved = localStorage.getItem(LOCAL_SIG); if (saved) void localSettings.saveFirstPartySignature(saved); } catch { /* private mode */ }
let apiUp: boolean | null = null;

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(BASE + path, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
  const type = res.headers.get('content-type') ?? '';
  if (!type.includes('application/json')) throw new TypeError('no-api');
  const body = await res.json();
  if (!res.ok) throw new ContractError(body.code ?? 'invalid', body.error ?? `HTTP ${res.status}`);
  return body as T;
}

async function withApi<T>(remote: () => Promise<T>, fallback: () => Promise<T>): Promise<T> {
  if (apiUp === false) return fallback();
  try {
    const r = await remote();
    apiUp = true;
    return r;
  } catch (e) {
    if (e instanceof ContractError) throw e;
    apiUp = false;
    return fallback();
  }
}

export async function contractMeta() {
  return withApi(
    () => http<{ configured: boolean; devFallback: boolean; demoSignPath?: string }>('/api/admin/contracts/meta'),
    async () => ({ configured: true, devFallback: true, demoSignPath: DEMO_SIGN_PATH }),
  );
}

export async function contractLogin(passcode: string) {
  return withApi(
    () => http<{ ok: true; token: string }>('/api/admin/contracts/login', { method: 'POST', body: JSON.stringify({ passcode }) }),
    async () => {
      if (passcode !== DEV_PASS) throw new ContractError('unauthorized', 'Wrong passcode');
      return { ok: true as const, token: DEV_PASS };
    },
  );
}

export async function listContracts(token: string) {
  return withApi(
    () => http<{ data: ReturnType<typeof adminContractView>[] }>('/api/admin/contracts', { headers: { Authorization: `Bearer ${token}` } }),
    async () => {
      if (token !== DEV_PASS) throw new ContractError('unauthorized', 'Admin token required');
      const sig = await localSettings.getFirstPartySignature();
      return { data: (await localRepo().list()).map((row) => adminContractView(row, sig)) };
    },
  );
}

export async function createContract(token: string, input: CreateContractInput) {
  return withApi(
    () => http<ReturnType<typeof adminContractView>>('/api/admin/contracts', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(input) }),
    async () => {
      if (token !== DEV_PASS) throw new ContractError('unauthorized', 'Admin token required');
      const created = buildContract(input);
      await localRepo().save(created);
      return adminContractView(created, await localSettings.getFirstPartySignature());
    },
  );
}

export async function resetDemoContract(token: string) {
  return withApi(
    () => http<{ ok: true; status: 'encrypted' }>('/api/admin/contracts/demo/reset', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }),
    async () => {
      if (token !== DEV_PASS) throw new ContractError('unauthorized', 'Admin token required');
      return { ok: true as const, status: 'encrypted' as const };
    },
  );
}

export async function loadSignContract(token: string) {
  return withApi(
    () => http<ReturnType<typeof publicContractView> | EncryptedContractView>(`/api/contracts/sign/${encodeURIComponent(token)}`),
    async () => {
      if (isDemoContractToken(token)) return encryptedDemoContractView(token);
      const row = await localRepo().getByToken(token);
      if (!row) throw new ContractError('not_found', 'Contract not found');
      return publicContractView(row, await localSettings.getFirstPartySignature());
    },
  );
}

export async function loadFirstPartySignature(token: string) {
  return withApi(
    () => http<{ signatureDataUrl: string | null }>('/api/admin/contracts/signature', { headers: { Authorization: `Bearer ${token}` } }),
    async () => {
      if (token !== DEV_PASS) throw new ContractError('unauthorized', 'Admin token required');
      return { signatureDataUrl: await localSettings.getFirstPartySignature() };
    },
  );
}

export async function saveFirstPartySignature(token: string, signatureDataUrl: string) {
  return withApi(
    () => http<{ signatureDataUrl: string }>('/api/admin/contracts/signature', { method: 'PUT', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ signatureDataUrl }) }),
    async () => {
      if (token !== DEV_PASS) throw new ContractError('unauthorized', 'Admin token required');
      await localSettings.saveFirstPartySignature(signatureDataUrl);
      try { localStorage.setItem(LOCAL_SIG, signatureDataUrl); } catch { /* quota */ }
      return { signatureDataUrl };
    },
  );
}

export async function submitSignContract(token: string, input: SignContractInput) {
  return withApi(
    () => http<ReturnType<typeof publicContractView> | EncryptedContractView>(`/api/contracts/sign/${encodeURIComponent(token)}`, { method: 'POST', body: JSON.stringify(input) }),
    async () => {
      if (isDemoContractToken(token)) return encryptedDemoContractView(token);
      const row = await localRepo().getByToken(token);
      if (!row) throw new ContractError('not_found', 'Contract not found');
      const signed = applySignature(row, input, { ip: null, userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : null });
      await localRepo().save(signed);
      return publicContractView(signed, await localSettings.getFirstPartySignature());
    },
  );
}
