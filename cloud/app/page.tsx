"use client"

import { useCallback, useEffect, useState } from "react"

type Account = {
  id: string
  discord_username: string
  avatar_url?: string | null
  profiles: Array<{ id: string; name: string }>
}
type Project = { id: string; name: string; description?: string | null; updated_at: string }
type Community = {
  name: string
  iconUrl: string | null
  memberCount: number | null
  onlineCount: number | null
  inviteUrl: string
}

const navigation = [
  { label: "Visão geral", icon: "⌂", href: "#overview" },
  { label: "Projetos", icon: "▦", href: "#projects" },
  { label: "Comunidade", icon: "◉", href: "#community" },
  { label: "Colaborar", icon: "↗", href: "#collaborate" },
]

const PIX_KEY = "67998803840"
const DISCORD_INVITE = "https://discord.gg/zjfGphePaf"

function formatCount(value: number | null) {
  return value === null ? "—" : new Intl.NumberFormat("pt-BR").format(value)
}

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
  const [community, setCommunity] = useState<Community>({
    name: "Next Projects",
    iconUrl: null,
    memberCount: null,
    onlineCount: null,
    inviteUrl: DISCORD_INVITE,
  })
  const [toast, setToast] = useState("")

  const loadProjects = useCallback(async (profileId: string) => {
    const response = await fetch(`/api/v1/projects?profileId=${encodeURIComponent(profileId)}`, { cache: "no-store" })
    if (!response.ok) return
    const data = await response.json()
    setProjects(data.projects ?? [])
  }, [])

  useEffect(() => {
    let alive = true
    const load = async () => {
      const [healthResult, meResult, communityResult] = await Promise.allSettled([
        fetch("/api/health", { cache: "no-store" }).then(response => response.json()),
        fetch("/api/v1/me", { cache: "no-store" }).then(async response => response.ok ? response.json() : null),
        fetch("/api/community", { cache: "force-cache" }).then(async response => response.ok ? response.json() : null),
      ])
      if (!alive) return
      if (healthResult.status === "fulfilled") setHealth(healthResult.value.ok ? "online" : "offline")
      else setHealth("offline")
      if (communityResult.status === "fulfilled" && communityResult.value) {
        setCommunity(current => ({ ...current, ...communityResult.value }))
      }
      if (meResult.status === "fulfilled" && meResult.value?.authenticated && meResult.value.account) {
        setAccount(meResult.value.account)
        const profile = meResult.value.account.profiles?.[0]
        if (profile?.id) await loadProjects(profile.id)
      }
      if (alive) setLoading(false)
    }
    void load().catch(() => { if (alive) setLoading(false) })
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
      setToast("Projeto criado com sucesso.")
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

  async function copyPix() {
    try {
      await navigator.clipboard.writeText(PIX_KEY)
      setToast("Chave Pix copiada. Confira o destinatário no seu banco antes de enviar.")
    } catch {
      setToast("Não foi possível copiar automaticamente. Chave Pix: 67998803840")
    }
    window.setTimeout(() => setToast(""), 4200)
  }

  return (
    <main className="app-shell">
      {menuOpen && <button className="mobile-scrim" aria-label="Fechar menu" onClick={() => setMenuOpen(false)} />}
      <aside className={menuOpen ? "sidebar sidebar-open" : "sidebar"}>
        <a className="brand" href="#overview" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark"><span>N</span></span>
          <span className="brand-name">nextcode</span><span className="brand-cloud">CLOUD</span>
        </a>

        <div className="workspace-switcher">
          <span className="workspace-avatar">NP</span>
          <span className="workspace-copy"><b>Next Projects</b><small>Comunidade oficial</small></span>
          <span className="workspace-chevron">⌄</span>
        </div>

        <div className="sidebar-label">ESPAÇO DE TRABALHO</div>
        <nav className="side-nav" aria-label="Navegação principal">
          {navigation.map(item => (
            <a key={item.label} href={item.href}
              className={activeNav === item.label ? "nav-link nav-active" : "nav-link"}
              onClick={event => { event.preventDefault(); navigate(item.label, item.href) }}>
              <span className="nav-icon">{item.icon}</span><span>{item.label}</span>
              {item.label === "Colaborar" && <span className="nav-new">PIX</span>}
            </a>
          ))}
        </nav>

        <div className="sidebar-community">
          <div className="sidebar-community-art">
            {community.iconUrl ? <img src={community.iconUrl} alt="" /> : <span>NP</span>}
          </div>
          <div className="sidebar-community-copy"><b>Next Projects</b><small>Comunidade no Discord</small></div>
          <a href={DISCORD_INVITE} target="_blank" rel="noreferrer" aria-label="Abrir comunidade">↗</a>
        </div>

        <div className="sidebar-spacer" />
        <div className="api-state">
          <span className={health === "online" ? "state-dot state-online" : "state-dot"} />
          <span><b>NextCode API</b><small>{health === "online" ? "Todos os sistemas online" : health === "checking" ? "Verificando conexão" : "Conexão indisponível"}</small></span>
          <span className="api-state-pulse" />
        </div>
        <div className="account-row">
          <div className="account-avatar">{account?.discord_username?.slice(0, 1).toUpperCase() || "?"}</div>
          <div className="account-copy"><b>{loading ? "Carregando..." : account?.discord_username || "Visitante"}</b><small>{account ? "Discord conectado" : "Sessão desconectada"}</small></div>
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
          <div className="breadcrumb"><span className="breadcrumb-home">⌂</span> Next Projects <span>/</span> {activeNav}</div>
          <div className="topbar-right">
            <span className="topbar-status"><i className={health === "online" ? "state-dot state-online" : "state-dot"} />{health === "online" ? "Sistemas operacionais" : "Cloud em configuração"}</span>
            <a className="topbar-community" href={DISCORD_INVITE} target="_blank" rel="noreferrer">Comunidade <span>↗</span></a>
            {account ? <button className="topbar-signin topbar-logout" onClick={logout}>Sair</button> : <a className="topbar-signin" href="/api/v1/auth/discord">Entrar com Discord <span>↗</span></a>}
          </div>
        </header>

        <div className="page-content" id="overview">
          <section className="hero-panel">
            <div className="hero-grid" />
            <div className="hero-orb hero-orb-one" /><div className="hero-orb hero-orb-two" />
            <div className="hero-content">
              <div className="welcome-line"><span className="welcome-dot" /> ECOSSISTEMA NEXT PROJECTS <span className="hero-version">CLOUD WORKSPACE</span></div>
              <h1>Ideias grandes.<br /><span>Projetos em movimento.</span></h1>
              <p>Seu espaço para criar, organizar e levar projetos mais longe — em qualquer dispositivo.</p>
              <div className="hero-actions">
                <a className="button-primary" href={account ? "#projects" : "/api/v1/auth/discord"}>{account ? "Abrir meus projetos" : "Começar com Discord"} <span>↗</span></a>
                <a className="button-secondary" href={DISCORD_INVITE} target="_blank" rel="noreferrer">Conhecer a comunidade</a>
              </div>
              <div className="hero-proof"><span className="proof-avatars"><i>N</i><i>P</i><i>+</i></span><span>Construindo junto com a <b>Next Projects</b></span><span className="proof-divider" /><span className="proof-status"><i /> Cloud ativa</span></div>
            </div>
            <div className="hero-product-card" aria-label="Prévia do workspace NextCode">
              <div className="product-card-top"><span className="window-dots"><i /><i /><i /></span><span>nextcode / workspace</span><span className="product-live"><i /> LIVE</span></div>
              <div className="product-card-body">
                <div className="product-sidebar"><b>NC</b><i className="selected">⌂</i><i>▦</i><i>⌘</i><i>⚙</i></div>
                <div className="product-main">
                  <div className="product-greeting"><small>WORKSPACE / OVERVIEW</small><b>Seu próximo projeto.</b></div>
                  <div className="product-stat-row"><div><small>PROJETOS</small><b>{account ? projects.length.toString().padStart(2, "0") : "—"}</b></div><div><small>STATUS</small><b className="product-status">● Online</b></div></div>
                  <div className="product-project"><span className="project-mini-icon">⌘</span><span><b>{projects[0]?.name || "Seu próximo projeto"}</b><small>{projects[0] ? "Atualizado recentemente" : "Comece algo incrível"}</small></span><i>↗</i></div>
                  <div className="product-bars"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
                </div>
              </div>
              <div className="product-card-footer"><span><i /> Sincronização pronta</span><span>01 / 03</span></div>
            </div>
            <div className="hero-bottom-label">BUILD WHAT MATTERS <span>✳</span></div>
          </section>

          {!account && <section className="signin-banner">
            <div className="signin-icon">↗</div><div className="signin-copy"><b>Seu workspace está esperando por você</b><p>Conecte sua conta Discord para sincronizar projetos e dispositivos NextCode.</p></div>
            <a href="/api/v1/auth/discord">Conectar Discord <span>→</span></a>
          </section>}

          <section className="quick-section">
            <div className="section-title"><div><span className="eyebrow">SEU AMBIENTE</span><h2>Visão geral</h2><p>Tudo o que importa, em um só lugar.</p></div><span className="section-index">01 — 04</span></div>
            <div className="overview-grid">
              <article className="overview-card"><div className="overview-card-top"><span className="card-icon">▦</span><span className="card-label">PROJETOS</span></div><strong>{account ? projects.length.toString().padStart(2, "0") : "—"}</strong><small>{account ? "Neste workspace" : "Conecte sua conta"}</small><span className="card-corner">↗</span></article>
              <article className="overview-card"><div className="overview-card-top"><span className="card-icon">⌘</span><span className="card-label">DISPOSITIVOS</span></div><strong>—</strong><small>Desktop e CLI</small><span className="card-corner">↗</span></article>
              <article className="overview-card"><div className="overview-card-top"><span className="card-icon">◷</span><span className="card-label">TAREFAS</span></div><strong>—</strong><small>Execuções remotas</small><span className="card-corner">↗</span></article>
            </div>
          </section>

          <section className="projects-section" id="projects">
            <div className="section-title project-heading"><div><span className="eyebrow">ORGANIZE SUAS IDEIAS</span><h2>Seus projetos</h2><p>Um lugar para cada ideia ganhar forma.</p></div>
              {account && <span className="project-count">{projects.length} {projects.length === 1 ? "projeto" : "projetos"}</span>}
            </div>
            {account && <form className="new-project-form" onSubmit={createProject}>
              <span className="new-project-plus">＋</span><input aria-label="Nome do projeto" value={projectName} onChange={event => setProjectName(event.target.value)} placeholder="Dê um nome ao seu próximo projeto..." maxLength={80} />
              <button type="submit" disabled={saving || !projectName.trim()}>{saving ? "Criando..." : "Criar projeto"} <span>↗</span></button>
            </form>}
            {projectError && <p className="project-error" role="alert">{projectError}</p>}
            {projects.length > 0 ? <div className="project-list">{projects.map(project => <article className="project-item" key={project.id}>
              <div className="project-file-icon">⌘</div><div className="project-info"><b>{project.name}</b><small>{project.description || "Projeto NextCode"}</small></div><span className="project-updated">Atualizado recentemente</span><span className="project-arrow">↗</span>
            </article>)}</div> : <div className="empty-state"><div className="empty-illustration">▱</div><b>{account ? "Seu próximo projeto começa aqui" : "Seus projetos em um só lugar"}</b><p>{account ? "Crie um projeto para organizar seu trabalho com o NextCode." : "Entre com Discord para visualizar e criar seus projetos."}</p>{!account && <a href="/api/v1/auth/discord">Conectar conta <span>→</span></a>}</div>}
          </section>

          <section className="community-section" id="community">
            <div className="section-title"><div><span className="eyebrow">FAÇA PARTE</span><h2>Mais que projetos. Uma comunidade.</h2><p>Ideias, colaboração e pessoas construindo juntas.</p></div><span className="section-index">02 — 04</span></div>
            <div className="community-card">
              <div className="community-identity">
                <div className="community-avatar">{community.iconUrl ? <img src={community.iconUrl} alt="Ícone do servidor Next Projects" /> : <span>NP</span>}<i /></div>
                <div className="community-name"><span className="community-kicker">SERVIDOR OFICIAL</span><h3>{community.name || "Next Projects"}</h3><p>O ponto de encontro de quem gosta de tirar ideias do papel.</p></div>
              </div>
              <div className="community-metrics"><div><b>{formatCount(community.memberCount)}</b><small>MEMBROS</small></div><div><b>{formatCount(community.onlineCount)}</b><small>ONLINE</small></div></div>
              <a className="discord-button" href={DISCORD_INVITE} target="_blank" rel="noreferrer"><span className="discord-glyph">◉</span> Entrar no Discord <span>↗</span></a>
            </div>
          </section>

          <section className="collaborate-section" id="collaborate">
            <div className="section-title"><div><span className="eyebrow">APOIE O PROJETO</span><h2>Ajude a construir o próximo passo.</h2><p>Colaborações voluntárias ajudam a manter e evoluir o ecossistema.</p></div><span className="section-index">03 — 04</span></div>
            <div className="collaborate-card">
              <div className="collaborate-copy"><span className="collaborate-tag"><i /> CONTRIBUIÇÃO VOLUNTÁRIA</span><h3>Seu apoio faz<br /><span>a diferença.</span></h3><p>Se você acredita no que estamos construindo, pode apoiar a Next Projects com qualquer valor. Não existe valor mínimo.</p><div className="collaborate-note"><span>↗</span> A contribuição é opcional e não compra acesso ou vantagens.</div></div>
              <div className="pix-panel">
                <div className="pix-panel-top"><span className="pix-brand"><i>✳</i> PIX</span><span className="pix-secure">CHAVE PARA CONTRIBUIÇÃO</span></div>
                <span className="pix-label">CHAVE PIX (CELULAR)</span>
                <div className="pix-key">67 99880-3840</div>
                <button className="copy-pix-button" onClick={copyPix}><span>▣</span> Copiar chave Pix <span className="copy-arrow">↗</span></button>
                <p className="pix-instruction">Copie a chave, abra o aplicativo do seu banco e confira o nome do destinatário antes de confirmar o envio.</p>
                <div className="pix-foot"><span>PIX • BRASIL</span><span>OBRIGADO PELO APOIO</span></div>
              </div>
            </div>
          </section>

          <section className="getting-started" id="tasks">
            <div className="section-title"><div><span className="eyebrow">COMECE AGORA</span><h2>Três passos para começar</h2><p>Configure seu ambiente e coloque suas ideias em prática.</p></div><span className="section-index">04 — 04</span></div>
            <div className="steps-list">
              <article className="step-item"><span className="step-number">01</span><div><b>Conecte sua conta Discord</b><p>Use a mesma conta para acessar seu perfil no site, Desktop e CLI.</p></div><span className={account ? "step-status step-done" : "step-status"}>{account ? "Conectado ✓" : "Pendente"}</span></article>
              <article className="step-item"><span className="step-number">02</span><div><b>Organize seus projetos</b><p>Crie seu primeiro projeto e mantenha tudo sincronizado.</p></div><a className="step-action" href="#projects">Ver projetos ↗</a></article>
              <article className="step-item"><span className="step-number">03</span><div><b>Entre para a comunidade</b><p>Conheça a Next Projects e acompanhe as novidades.</p></div><a className="step-action" href={DISCORD_INVITE} target="_blank" rel="noreferrer">Abrir Discord ↗</a></article>
            </div>
          </section>
          <footer className="page-footer"><a className="footer-brand" href="#overview"><span className="brand-mark">N</span> nextcode <small>by Next Projects</small></a><span>Feito para transformar ideias em projetos.</span><a href={DISCORD_INVITE} target="_blank" rel="noreferrer">Next Projects Discord ↗</a></footer>
        </div>
      </section>
      {toast && <div className="toast-message" role="status" aria-live="polite"><span>✓</span>{toast}</div>}
    </main>
  )
}
