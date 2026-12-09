import { useEffect, useState } from 'react';
import type { AppInfo } from '@shared/ipc';

export function App() {
  const [info, setInfo] = useState<AppInfo | null>(null);

  useEffect(() => {
    let active = true;
    void window.yot.getAppInfo().then((result) => {
      if (active) {
        setInfo(result);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="hello-shell">
      <section className="hello-card">
        <h1>Yot Terminal</h1>
        <p>Phase 0 skeleton is running cleanly.</p>
        {info ? (
          <p className="hello-meta">
            v{info.version} &middot; {info.platform}
          </p>
        ) : (
          <p className="hello-meta">Loading app info...</p>
        )}
      </section>
    </main>
  );
}
