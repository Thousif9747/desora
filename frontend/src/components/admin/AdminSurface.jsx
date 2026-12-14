export function AdminPageHeader({ eyebrow, title, description, actions, meta }) {
  return (
    <header className="admin-page-header">
      <div className="admin-page-header__copy">
        {eyebrow && <p className="admin-page-header__eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="admin-page-header__description">{description}</p>}
      </div>
      {(actions || meta) && (
        <div className="admin-page-header__actions">
          {meta}
          {actions}
        </div>
      )}
    </header>
  )
}

export function AdminPanel({ as: Component = 'section', className = '', children }) {
  return <Component className={`admin-panel ${className}`}>{children}</Component>
}

export function AdminStat({ label, value, tone = 'green', hint }) {
  return (
    <div className={`admin-stat admin-stat--${tone}`}>
      <span className="admin-stat__mark" aria-hidden="true" />
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        {hint && <small>{hint}</small>}
      </div>
    </div>
  )
}

export function AdminEmptyState({ icon, title, description, action }) {
  return (
    <div className="admin-empty">
      {icon && <span className="admin-empty__icon" aria-hidden="true">{icon}</span>}
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action}
    </div>
  )
}
