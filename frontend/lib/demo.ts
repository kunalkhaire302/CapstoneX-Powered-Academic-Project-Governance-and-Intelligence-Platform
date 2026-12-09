export type DemoRole = 'admin' | 'mentor' | 'student';
export type Persona = { id: string; role: DemoRole; name: string; label: string };
export type DemoSession = {
  accessToken: string;
  role: DemoRole;
  personId: string;
  people: Persona[];
  expiresAt: string;
  datasetVersion: string;
};
const storageKey = 'capstonex.demo.v1';
export const demoApi = (process.env.NEXT_PUBLIC_DEMO_API_URL || '').replace(/\/$/, '');
export function demoSession(): DemoSession | null {
  if (typeof window === 'undefined') return null;
  try {
    return JSON.parse(sessionStorage.getItem(storageKey) || 'null');
  } catch {
    return null;
  }
}
export function endDemo() {
  sessionStorage.removeItem(storageKey);
  sessionStorage.removeItem('capstonex.demo.sandbox.v1');
  sessionStorage.removeItem('capstonex.demo.guideOpen');
  sessionStorage.removeItem('capstonex.demo.entry');
  sessionStorage.removeItem('capstonex.demo.tour');
  sessionStorage.removeItem('user');
}
export async function demoCommand(
  action: 'start' | 'role' | 'reset' | 'exit',
  body: Record<string, string> = {}
) {
  if (!demoApi) {
    const { sandboxCommand } = await import('./demoSandbox');
    return sandboxCommand(action, body);
  }
  const current = demoSession();
  if (action === 'start') {
    const key =
      sessionStorage.getItem('capstonex.demo.entry') ||
      Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
        n.toString(16).padStart(2, '0')
      ).join('');
    sessionStorage.setItem('capstonex.demo.entry', key);
    body = { ...body, key };
  }
  const response = await fetch(demoApi + '/demo/' + action, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(action !== 'start' && current ? { Authorization: 'Bearer ' + current.accessToken } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 410) endDemo();
    throw new Error(
      (await response.json().catch(() => ({}))).error || 'The demo workspace could not be opened.'
    );
  }
  if (action === 'exit') {
    endDemo();
    return;
  }
  const session: DemoSession = await response.json();
  sessionStorage.removeItem('capstonex.demo.entry');
  sessionStorage.setItem(storageKey, JSON.stringify(session));
  sessionStorage.setItem('user', JSON.stringify(session.people.find((p) => p.id === session.personId)));
  if (action === 'reset') {
    sessionStorage.removeItem('capstonex.demo.tour');
    sessionStorage.removeItem('capstonex.demo.guideOpen');
  }
  window.location.assign('/' + session.role);
}

export function profileStorage() {
  return demoSession() ? sessionStorage : localStorage;
}
