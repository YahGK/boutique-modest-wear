import { Link } from 'react-router-dom'
import { useAuthStore } from '../../stores/authStore'

export function AdminHeader() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)

  return (
    <header
      className="h-[68px] flex items-center justify-between px-6 lg:px-8 border-b shrink-0"
      style={{
        backgroundColor: 'var(--ivory)',
        borderColor: 'rgba(26, 61, 46, 0.1)',
      }}
    >
      <div className="text-[11px] tracking-[.14em] uppercase text-muted">
        Administration <span className="mx-1.5" style={{ color: 'var(--gold-brush)' }}>/</span>
        <span className="text-ink font-medium">Espace admin</span>
      </div>

      <div className="flex items-center gap-4">
        {user && (
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-full grid place-items-center text-[13px] font-medium"
              style={{
                backgroundColor: 'rgba(26, 61, 46, 0.08)',
                color: 'var(--forest)',
              }}
            >
              {(user.first_name?.[0] || user.email[0] || 'A').toUpperCase()}
            </div>
            <div className="text-right hidden sm:block">
              <div className="text-[12px] text-ink leading-tight">{user.email}</div>
              <div className="text-[10px] text-muted">Administrateur</div>
            </div>
          </div>
        )}

        <Link
          to="/logout"
          onClick={() => logout()}
          className="px-3 py-1.5 text-[11px] tracking-[.12em] uppercase border transition-colors"
          style={{
            borderColor: 'rgba(26, 61, 46, 0.22)',
            color: 'var(--forest)',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--forest)'
            e.currentTarget.style.color = 'white'
            e.currentTarget.style.borderColor = 'var(--forest)'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'transparent'
            e.currentTarget.style.color = 'var(--forest)'
            e.currentTarget.style.borderColor = 'rgba(26, 61, 46, 0.22)'
          }}
        >
          Déconnexion
        </Link>
      </div>
    </header>
  )
}