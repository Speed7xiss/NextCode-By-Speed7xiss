"use client"

import { useEffect, useState } from "react"

type Health = { ok: boolean; service?: string; database?: string; timestamp?: string }
type Account = { id: string; discord_username: string; avatar_url?: string | null; profiles: Array<{ id: string; name: string }> }
type Project = { id: string; name: string; description?: string | null; updated_at: string }

const nav = [
  ["⌂", "Visão geral", true],
  ["▦", "Projetos", false],
  ["◷", "Tarefas", false],
  ["▣", "Dispositivos", false],
  ["◎", "Bots Discord", false],
  ["⚙", "Configurações", false],
] as const

export default function Home() {
  const [health, setHealth] = useState<Health | null>(null)
  useEffect(() => {
    fetch("/api/health").then(r => r.json()).then(setHealth).catch(() => setHealth({ ok: false }))
  }, [])

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">N</span><span>nextcode<span className="brand-muted"> cloud</span></span></div>
        <div className="workspace"><div className="workspace-avatar">NC</div><div><b>Meu workspace</b><small>Plano pessoal</small></div><span className="chevron">⌄</span></div>
        <div className="nav-label">WORKSPACE</div>
        <nav>{nav.map(([icon, label, active]) => <a className={active ? "nav-item active" : "nav-item"} href="#" key={label}><span>{icon}</span>{label}{label === "Bots Discord" && <i className="soon">NEW</i>}</a>)}</nav>
        <div className="sidebar-bottom"><div className="connection"><span className={health?.ok ? "dot online" : "dot"}></span><div><b>Cloud API</b><small>{health?.ok ? "Respondendo" : health ? "Indisponível" : "Verificando..."}</small></div></div><div className="user"><div className="user-avatar">{account?.discord_username.slice(0, 1).toUpperCase() ?? "?"}</div><div><b>{account?.discord_username ?? "Visitante"}</b><small>{account ? "Conta conectada" : "Entre para continuar"}</small></div></div></div>
      </aside>

      <section className="main">
        <header className="topbar"><div className="crumb">Workspace <span>/</span> Visão geral</div><div className="top-actions"><span className="status-pill"><i className={health?.ok ? "dot online" : "dot"} />{health?.ok ? "Sistema operacional" : "API em configuração"}</span>{account ? <button className="login" onClick={logout}>Sair · {account.discord_username}</button> : <a className="login" href="/api/v1/auth/discord">Entrar com Discord <span>↗</span></a>}</div></header>
        <div className="content">
          <div className="eyebrow"><span className="eyebrow-line"></span> NEXTCODE REMOTE PLATFORM</div>
          <div className="hero-row"><div><h1>Seu ambiente de<br/><em>desenvolvimento.</em></h1><p>Gerencie projetos, conecte seus dispositivos e acompanhe seus agentes NextCode de qualquer lugar.</p></div><div className="hero-orb"><div className="orb-ring ring-one"></div><div className="orb-ring ring-two"></div><div className="orb-core">N<span>+</span></div></div></div>

          <div className="notice"><div className="notice-icon">✦</div><div><b>Plataforma em implantação</b><p>Esta é a base do NextCode Cloud. A autenticação, o banco de dados e a conexão com Desktop/CLI serão ativados conforme as integrações forem configuradas.</p></div><span className="notice-tag">FOUNDATION</span></div>

          <div className="section-heading"><div><span className="section-kicker">OVERVIEW</span><h2>Central de controle</h2></div><span className="muted">Atualizado agora</span></div>
          <div className="stats">
            <article className="stat-card"><div className="stat-top"><span>Projetos</span><span className="stat-icon">▦</span></div><strong>—</strong><small>Aguardando conexão da conta</small></article>
            <article className="stat-card"><div className="stat-top"><span>Dispositivos</span><span className="stat-icon">⌘</span></div><strong>—</strong><small>Desktop e CLI</small></article>
            <article className="stat-card"><div className="stat-top"><span>Tarefas ativas</span><span className="stat-icon">◷</span></div><strong>—</strong><small>Execuções remotas</small></article>
            <article className="stat-card"><div className="stat-top"><span>Bots conectados</span><span className="stat-icon">◎</span></div><strong>—</strong><small>Integrações por perfil</small></article>
          </div>

          <div className="section-heading lower"><div><span className="section-kicker">YOUR WORKSPACE</span><h2>Seus projetos</h2></div><span className="muted">{account ? projects.length + " projeto(s)" : "Entre para acessar"}</span></div>
          <section className="projects-panel">
            {account ? <>
              <form className="project-create" onSubmit={createProject}>
                <input aria-label="Nome do projeto" value={projectName} onChange={event => setProjectName(event.target.value)} placeholder="Nome do novo projeto" maxLength={80} />
                <button type="submit" disabled={saving || !projectName.trim()}>{saving ? "Criando..." : "＋ Criar projeto"}</button>
              </form>
              {projectError && <p className="project-error">{projectError}</p>}
              {projects.length ? <div className="project-list">{projects.map(project => <article className="project-row" key={project.id}><div className="project-symbol">⌘</div><div><b>{project.name}</b><small>{project.description || "Projeto NextCode"}</small></div><span className="project-id">{project.id.slice(0, 8)}</span></article>)}</div> : <div className="empty-projects">Nenhum projeto ainda. Crie o primeiro para começar.</div>}
            </> : <div className="empty-projects">Entre com Discord para criar e gerenciar seus projetos.</div>}
          </section>
          <div className="section-heading lower"><div><span className="section-kicker">GET STARTED</span><h2>Prepare seu NextCode</h2></div></div>
          <div className="setup-grid">
            <article className="setup-card"><div className="step">01</div><div className="setup-icon">◉</div><h3>Conecte sua conta</h3><p>Use sua conta Discord para autenticar o mesmo perfil no site, Desktop e CLI.</p><span className="step-state">Aguardando OAuth</span></article>
            <article className="setup-card"><div className="step">02</div><div className="setup-icon">⌘</div><h3>Pareie um dispositivo</h3><p>Vincule o NextCode instalado no seu computador com um código temporário.</p><span className="step-state">API de pareamento pendente</span></article>
            <article className="setup-card"><div className="step">03</div><div className="setup-icon">◇</div><h3>Adicione seu bot</h3><p>Conecte seu próprio bot Discord a um perfil, servidor e canal autorizados.</p><span className="step-state">Vault de tokens pendente</span></article>
          </div>
          <footer><span>NextCode Cloud <b>·</b> Remote platform</span><span>Construído para trabalhar junto com NextCode Core.</span></footer>
        </div>
      </section>
    </main>
  )
}
