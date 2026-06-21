'use client';

import { useEffect } from 'react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container container-narrow" style={{ textAlign: 'center', paddingTop: 80 }}>
      <div style={{ fontSize: 56, fontWeight: 800, color: 'var(--danger)' }}>!</div>
      <h1>出错了</h1>
      <p className="muted">页面加载时出现问题{error.digest ? `（${error.digest}）` : ''}。</p>
      <button className="btn btn-primary" onClick={() => reset()}>
        重试
      </button>
    </div>
  );
}
