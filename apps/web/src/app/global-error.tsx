'use client';

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="zh-CN">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'system-ui, sans-serif',
          background: '#0b0c10',
          color: '#e6e8ee',
        }}
      >
        <h1>服务异常</h1>
        <p style={{ color: '#9aa0ad' }}>系统遇到问题，请稍后重试。</p>
        <button
          onClick={() => reset()}
          style={{ padding: '9px 16px', borderRadius: 8, border: '1px solid #4f8cff', background: '#4f8cff', color: '#fff', cursor: 'pointer' }}
        >
          重试
        </button>
      </body>
    </html>
  );
}
