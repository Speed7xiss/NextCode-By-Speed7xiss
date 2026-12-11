"use client"

import { useCallback, useEffect, useState } from "react"

type Account = {
  id: string
  discord_username: string
  avatar_url?: string | null
  profiles: Array<{ id: string; name: string }>
}
type Project = { id: string; name: string; description?: string | null; updated_at: string }

const navigation = [
  { label: "Visão geral", icon: "⌂", href: "#overview" },
  { label: "Projetos", icon: "▦", href: "#projects" },
  { label: "Tarefas", icon: "◷", href: "#tasks", soon: true },
  { label: "Dispositivos", icon: "⌘", href: "#devices", soon: true },
  { label: "Bots Discord", icon: "◎", href: "#bots", soon: true },
]

export default function Home() {
  const [account, setAccount] = useState<Account | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [health, setHealth] = useState<"online" | "offline" | "checking">("checking")
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeNav, setActiveNav] = useState("Visão geral")
  const [projectName, setProjectName] = useState("")
  const [saving, setSaving] = useState(false)
  const [projectError, setProjectError] = useState("")

  const loadProjects = useCallback(async (profileId: string) => {
    const response = await fetch(`/api/v1/projects?profileId=${encodeURIComponent(profileId)}`, { cache: "no-store" })
    if (!response.ok) return
    const data = await response.json()
    setProjects(data.projects ?? [])
  }, [])

  useEffect(() => {
    let alive = true
    fetch("/api/health").then(r => r.json()).then(data => {
      if (alive) setHealth(data.ok ? "online" : "offline")
    }).catch(() => alive && setHealth("offline"))
    fetch("/api/v1/me", { cache: "no-store" }).then(async response => {
      if (!response.ok) return null
      return response.json()
    }).then(async data => {
      if (!alive || !data?.authenticated || !data.account) return
      setAccount(data.account)
      const profile = data.account.profiles?.[0]
      if (profile?.id) await loadProjects(profile.id)
    }).catch(() => {}).finally(() => alive && setLoading(false))
    return () => { alive = false }
  }, [loadProjects])

  async function createProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const profileId = account?.profiles?.[0]?.id
    const name = projectName.trim()
    if (!profileId || !name || saving) return
    setSaving(true)
    setProjectError("")
    try {
      const response = await fetch("/api/v1/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId, name }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Não foi possível criar o projeto.")
      setProjectName("")
      await loadProjects(profileId)
    } catch (error) {
      setProjectError(error instanceof Error ? error.message : "Erro ao criar projeto.")
    } finally {
      setSaving(false)
    }
  }

  async function logout() {
    await fetch("/api/v1/auth/logout", { method: "POST" }).catch(() => {})
    setAccount(null)
    setProjects([])
    window.location.reload()
  }

  function navigate(label: string, href: string) {
    setActiveNav(label)
    setMenuOpen(false)
    if (href.startsWith("#")) document.querySelector(href)?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <main className="app-shell">
      {menuOpen && <button className="mobile-scrim" aria-label="Fechar menu" onClick={() => setMenuOpen(false)} />}
      <aside className={menuOpen ? "sidebar sidebar-open" : "sidebar"}>
        <a className="brand" href="#overview" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark">N</span><span>nextcode</span><span className="brand-cloud">cloud</span>
        </a>
        <button className="workspace-switcher" type="button">
          <span className="workspace-avatar">N</span>
          <span className="workspace-copy"><b>Meu workspace</b><small>Plano pessoal</small></span>
          <span className="workspace-chevron">⌄</span>
        </button>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Navegação principal">
          {navigation.map(item => (
            <a key={item.label} href={item.href}
              className={activeNav === item.label ? "nav-link nav-active" : "nav-link"}
              onClick={event => { event.preventDefault(); navigate(item.label, item.href) }}>
              <span className="nav-icon">{item.icon}</span><span>{item.label}</span>
              {item.soon && <span className="nav-soon">EM BREVE</span>}
            </a>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="api-state"><span className={health === "online" ? "state-dot state-online" : "state-dot"} />
          <span><b>NextCode API</b><small>{health === "online" ? "Conectada" : health === "checking" ? "Verificando conexão" : "Indisponível"}</small></span>
        </div>
        <div className="account-row">
          <div className="account-avatar">{account?.discord_username?.slice(0, 1).toUpperCase() || "?"}</div>
          <div className="account-copy"><b>{loading ? "Carregando..." : account?.discord_username || "Visitante"}</b><small>{account ? "Conta conectada" : "Não conectado"}</small></div>
          {account && <button className="account-menu" onClick={logout} aria-label="Sair da conta" title="Sair">⋯</button>}
        </div>
      </aside>

      <section className="main-area">
        <header className="mobile-header">
          <button className="menu-button" onClick={() => setMenuOpen(true)} aria-label="Abrir menu">☰</button>
          <a className="mobile-brand" href="#overview"><span className="brand-mark">N</span> nextcode</a>
          {account ? <div className="mobile-user">{account.discord_username.slice(0, 1).toUpperCase()}</div> : <a className="mobile-signin" href="/api/v1/auth/discord">Entrar</a>}
        </header>
        <header className="desktop-topbar">
          <div className="breadcrumb">Meu workspace <span>/</span> {activeNav}</div>
          <div className="topbar-right"><span className="topbar-status"><i className={health === "online" ? "state-dot state-online" : "state-dot"} />{health === "online" ? "Todos os sistemas operacionais" : "Cloud em configuração"}</span>
            {account ? <button className="topbar-signin topbar-logout" onClick={logout}>Sair</button> : <a className="topbar-signin" href="/api/v1/auth/discord">Entrar com Discord <span>↗</span></a>}
          </div>
        </header>

        <div className="page-content" id="overview">
          <div className="welcome-line"><span className="welcome-dot" /> SEU ESPAÇO DE DESENVOLVIMENTO</div>
          <div className="welcome-header">
            <div><h1>Bom te ver{account ? `, ${account.discord_username}` : ""}.</h1>
              <p>O que vamos construir hoje?</p></div>
            <span className="welcome-symbol">N<span>+</span></span>
          </div>

          {!account && <section className="signin-banner">
            <div className="signin-icon">↗</div><div className="signin-copy"><b>Entre para acessar seu workspace</b><p>Conecte sua conta Discord para sincronizar seus projetos e dispositivos NextCode.</p></div>
            <a href="/api/v1/auth/discord">Conectar conta <span>→</span></a>
          </section>}

          <section className="quick-section">
            <div className="section-title"><div><h2>Seu workspace</h2><p>Um resumo do que está acontecendo.</p></div></div>
            <div className="overview-grid">
              <article className="overview-card"><div className="overview-card-top"><span className="card-icon">▦</span><span className="card-label">PROJETOS</span></div><strong>{account ? projects.length : "—"}</strong><small>{account ? "Projetos neste perfil" : "Entre para visualizar"}</small></article>
              <article className="overview-card"><div className="overview-card-top"><span className="card-icon">⌘</span><span className="card-label">DISPOSITIVOS</span></div><strong>—</strong><small>Desktop e CLI</small></article>
              <article className="overview-card"><div className="overview-card-top"><span className="card-icon">◷</span><span className="card-label">TAREFAS</span></div><strong>—</strong><small>Execuções remotas</small></article>
            </div>
          </section>

          <section className="projects-section" id="projects">
            <div className="section-title project-heading"><div><h2>Seus projetos</h2><p>Continue de onde você parou.</p></div>
              {account && <span className="project-count">{projects.length} {projects.length === 1 ? "projeto" : "projetos"}</span>}
            </div>
            {account && <form className="new-project-form" onSubmit={createProject}>
              <span className="new-project-plus">＋</span><input aria-label="Nome do projeto" value={projectName} onChange={event => setProjectName(event.target.value)} placeholder="Comece um novo projeto..." maxLength={80} />
              <button type="submit" disabled={saving || !projectName.trim()}>{saving ? "Criando..." : "Criar projeto"}</button>
            </form>}
            {projectError && <p className="project-error">{projectError}</p>}
            {projects.length > 0 ? <div className="project-list">{projects.map(project => <article className="project-item" key={project.id}>
              <div className="project-file-icon">⌘</div><div className="project-info"><b>{project.name}</b><small>{project.description || "Projeto NextCode"}</small></div><span className="project-updated">Atualizado recentemente</span><span className="project-arrow">↗</span>
            </article>)}</div> : <div className="empty-state"><div className="empty-illustration">▱</div><b>{account ? "Seu próximo projeto começa aqui" : "Seus projetos em um só lugar"}</b><p>{account ? "Crie um projeto para organizar seu trabalho com o NextCode." : "Entre com Discord para visualizar e criar seus projetos."}</p></div>}
          </section>

          <section className="getting-started" id="tasks">
            <div className="section-title"><div><h2>Primeiros passos</h2><p>Configure seu ambiente para começar.</p></div></div>
            <div className="steps-list">
              <article className="step-item"><span className="step-number">1</span><div><b>Conecte sua conta</b><p>Use Discord para acessar o mesmo perfil no site, Desktop e CLI.</p></div><span className="step-status">{account ? "Conectado" : "Pendente"}</span></article>
              <article className="step-item" id="devices"><span className="step-number">2</span><div><b>Conecte seu dispositivo</b><p>Vincule o NextCode instalado no computador ao seu workspace.</p></div><span className="step-status">Em breve</span></article>
              <article className="step-item" id="bots"><span className="step-number">3</span><div><b>Configure seu bot Discord</b><p>Adicione seu bot para receber atualizações dos projetos.</p></div><span className="step-status">Em breve</span></article>
            </div>
          </section>
          <footer className="page-footer"><span>NextCode Cloud</span><span>Seu ambiente. Em qualquer lugar.</span></footer>
        </div>
      </section>
    </main>
  )
}
