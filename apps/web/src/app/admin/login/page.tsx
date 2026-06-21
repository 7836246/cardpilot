import { loginAction } from '@/app/actions';

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <div className="container container-narrow">
      <div className="card">
        <h1>管理员登录</h1>
        {error && <div className="notice error">用户名或密码错误</div>}
        <form action={loginAction}>
          <label className="label">用户名</label>
          <input className="input" name="username" defaultValue="admin" autoComplete="username" />
          <label className="label">密码</label>
          <input className="input" type="password" name="password" autoComplete="current-password" />
          <div style={{ marginTop: 16 }}>
            <button className="btn btn-primary" type="submit">
              登录
            </button>
          </div>
        </form>
        <p className="muted small">默认账号见根目录 .env（ADMIN_USERNAME / ADMIN_PASSWORD）。</p>
      </div>
    </div>
  );
}
