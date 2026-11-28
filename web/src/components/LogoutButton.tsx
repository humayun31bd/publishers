'use client';
export default function LogoutButton() {
  return (
    <button className="text-sm text-stone-500" onClick={async () => { await fetch('/api/auth/me', { method: 'DELETE' }); location.href = '/'; }}>
      Logout
    </button>
  );
}
