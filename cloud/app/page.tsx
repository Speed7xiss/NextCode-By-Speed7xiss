"use client"

import { useCallback, useEffect, useMemo, useState } from "react"

type Account = {
  id: string
  discord_username: string
  avatar_url?: string | null
  profiles: Array<{ id: string; name: string }>
}
type Project = { id: string; name: string; description?: string | null; updated_at: string }
type Device = { id: string; name: string; last_seen_at: string | null; created_at: string }
type Job = { id: string; project_id: string; prompt: string; output_kind: string; language: string | null; status: string; progress?: number; created_at: string; updated_at: string }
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
  { label: "Dispositivos", icon: "⌘", href: "#remote-control" },
  { label: "Execuções", icon: "◷", href: "#remote-control" },
  { label: "Comunidade", icon: "◉", href: "#community" },
  { label: "Colaborar", icon: "↗", href: "#collaborate" },
]

const DISCORD_INVITE = "https://discord.gg/zjfGphePaf"


function formatCount(value: number | null) {
  return value === null ? "—" : new Intl.NumberFormat("pt-BR").format(value)
}

export default function Home() {
  const [account, setAccount] = useState<Account | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [devices, setDevices] = useState<Device[]>([])
  const [jobs, setJobs] = useState<Job[]>([])
  const [remoteLoading, setRemoteLoading] = useState(false)
  const [revokingDevice, setRevokingDevice] = useState("")
  const [loading, setLoading] = useState(true)
  const [health, setHealth] = useState<"online" | "offline" | "checking">("checking")
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeNav, setActiveNav] = useState("Visão geral")
  const [projectName, setProjectName] = useState("")
  const [saving, setSaving] = useState(false)
  const [projectError, setProjectError] = useState("")
  const [jobPrompt, setJobPrompt] = useState("")
  const [jobProjectId, setJobProjectId] = useState("")
  const [jobLanguage, setJobLanguage] = useState("typescript")
  const [jobOutput, setJobOutput] = useState<"project-zip" | "single-file">("project-zip")
  const [creatingJob, setCreatingJob] = useState(false)
  const [jobError, setJobError] = useState("")
  const [community, setCommunity] = useState<Community>({
    name: "Next Projects",
    iconUrl: null,
    memberCount: null,
    onlineCount: null,
    inviteUrl: DISCORD_INVITE,
  })
  const [toast, setToast] = useState("")

  const loadRemoteData = useCallback(async (profileId: string) => {
    setRemoteLoading(true)
    try {
      const [deviceResponse, jobResponse] = await Promise.all([
        fetch(`/api/v1/devices?profileId=${encodeURIComponent(profileId)}`, { cache: "no-store" }),
        fetch(`/api/v1/jobs?profileId=${encodeURIComponent(profileId)}`, { cache: "no-store" }),
      ])
      if (deviceResponse.ok) {
        const data = await deviceResponse.json()
        setDevices(data.devices ?? [])
      }
      if (jobResponse.ok) {
        const data = await jobResponse.json()
        setJobs(data.jobs ?? [])
      }
    } finally {
      setRemoteLoading(false)
    }
  }, [])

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
        if (profile?.id) {
          await Promise.all([loadProjects(profile.id), loadRemoteData(profile.id)])
        }
      }
      if (alive) setLoading(false)
    }
    void load().catch(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [loadProjects, loadRemoteData])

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

  async function createRemoteJob(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const profileId = account?.profiles?.[0]?.id
    const projectId = jobProjectId || projects[0]?.id
    const prompt = jobPrompt.trim()
    if (!profileId || !projectId || !prompt || creatingJob) return
    setCreatingJob(true)
    setJobError("")
    try {
      const response = await fetch("/api/v1/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId, projectId, prompt, outputKind: jobOutput,
          language: jobOutput === "single-file" ? jobLanguage : null,
          idempotencyKey: crypto.randomUUID(),
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || "Não foi possível enviar a tarefa.")
      setJobPrompt("")
      await loadRemoteData(profileId)
      setToast("Tarefa adicionada à fila. Ela será iniciada quando um agente compatível estiver conectado.")
    } catch (error) {
      setJobError(error instanceof Error ? error.message : "Erro ao enviar tarefa.")
    } finally {
      setCreatingJob(false)
    }
  }

  async function cancelRemoteJob(jobId: string) {
    const profileId = account?.profiles?.[0]?.id
    if (!profileId) return
    try {
      const response = await fetch(`/api/v1/jobs/${encodeURIComponent(jobId)}/cancel`, { method: "POST" })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || "Não foi possível cancelar.")
      await loadRemoteData(profileId)
      setToast("Solicitação de cancelamento registrada.")
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Erro ao cancelar tarefa.")
    }
  }

  async function revokeDevice(deviceId: string, deviceName: string) {
    if (!window.confirm(`Revogar o acesso de "${deviceName}"? O dispositivo precisará conectar novamente.`)) return
    setRevokingDevice(deviceId)
    try {
      const response = await fetch(`/api/v1/devices/${encodeURIComponent(deviceId)}`, { method: "DELETE" })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || "Não foi possível revogar o dispositivo.")
      setDevices(current => current.filter(device => device.id !== deviceId))
      setToast("Acesso do dispositivo revogado.")
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Erro ao revogar dispositivo.")
    } finally {
      setRevokingDevice("")
    }
  }

  function formatRemoteDate(value: string | null) {
    if (!value) return "Ainda não conectado"
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? "Data indisponível" : date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })
  }

  function jobStatusLabel(status: string) {
    const labels: Record<string, string> = {
      queued: "Na fila",
      running: "Em execução",
      "needs-confirmation": "Aguardando confirmação",
      completed: "Concluída",
      failed: "Falhou",
      cancelled: "Cancelada",
    }
    return labels[status] || status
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
            <div className="hero-editorial">
              <div className="welcome-line"><span className="welcome-dot" /> NEXT PROJECTS <span className="hero-version">/ CLOUD WORKSPACE</span></div>
              <h1>O lugar onde<br /><span>suas ideias viram produto.</span></h1>
              <p>Um ambiente para organizar projetos, conectar seus dispositivos e construir em comunidade.</p>
              <div className="hero-actions">
                <a className="button-primary" href={account ? "#projects" : "/api/v1/auth/discord"}>{account ? "Ver meus projetos" : "Entrar com Discord"} <span>↗</span></a>
                <a className="button-secondary" href={DISCORD_INVITE} target="_blank" rel="noreferrer">Conhecer a comunidade</a>
              </div>
              <div className="hero-proof"><span className="proof-status"><i /> {health === "online" ? "Serviços operacionais" : health === "checking" ? "Verificando serviços" : "Serviços indisponíveis"}</span><span className="proof-divider" /><span>Um projeto da <b>Next Projects</b></span></div>
            </div>
            <aside className="hero-index">
              <span className="hero-index-kicker">NEXTCODE CLOUD / 001</span>
              <div className="hero-index-rule" />
              <div className="hero-index-row"><span>01</span><b>Projetos</b><small>{account ? String(projects.length).padStart(2, "0") : "—"}</small></div>
              <div className="hero-index-row"><span>02</span><b>Comunidade</b><small>Discord</small></div>
              <div className="hero-index-row"><span>03</span><b>Dispositivos</b><small>Desktop / CLI</small></div>
              <div className="hero-index-foot"><span>BUILD WITH INTENT</span><span>NP®</span></div>
            </aside>
            <span className="hero-bottom-label">NEXT PROJECTS <span>—</span> EST. 2026</span>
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

          <section className="remote-control-section" id="remote-control">
            <div className="section-title">
              <div><span className="eyebrow">CONTROLE REMOTO</span><h2>Dispositivos e execuções</h2><p>Gerencie acessos vinculados à sua conta e acompanhe tarefas registradas.</p></div>
              <button className="remote-refresh" onClick={() => {
                const profileId = account?.profiles?.[0]?.id
                if (profileId) void loadRemoteData(profileId)
              }} disabled={!account || remoteLoading}>{remoteLoading ? "Atualizando..." : "Atualizar ↻"}</button>
            </div>
            {!account ? <div className="remote-empty">Entre com Discord para administrar seus dispositivos e consultar execuções.</div> : <div className="remote-grid">
              <article className="remote-panel">
                <div className="remote-panel-heading"><div><span className="eyebrow">ACESSO À CONTA</span><h3>Seus dispositivos</h3></div><span className="remote-count">{devices.length}</span></div>
                {devices.length ? <div className="remote-list">{devices.map(device => <div className="remote-device" key={device.id}>
                  <span className="remote-device-icon">⌘</span>
                  <span className="remote-item-copy"><b>{device.name}</b><small>Última conexão: {formatRemoteDate(device.last_seen_at)}</small></span>
                  <button className="remote-revoke" onClick={() => void revokeDevice(device.id, device.name)} disabled={revokingDevice === device.id}>{revokingDevice === device.id ? "Revogando..." : "Revogar"}</button>
                </div>)}</div> : <div className="remote-empty compact">{remoteLoading ? "Carregando dispositivos..." : "Nenhum dispositivo conectado ainda. Faça login pelo Desktop ou CLI para vinculá-lo."}</div>}
                <p className="remote-footnote">Revogar remove a credencial do dispositivo e impede novas autenticações com ela.</p>
              </article>
              <article className="remote-panel">
                <div className="remote-panel-heading"><div><span className="eyebrow">NOVA TAREFA</span><h3>Enviar para o NextCode</h3></div><span className="remote-count">{jobs.length}</span></div>
                <form className="remote-job-form" onSubmit={createRemoteJob}>
                  <label>Projeto
                    <select value={jobProjectId || projects[0]?.id || ""} onChange={event => setJobProjectId(event.target.value)} required disabled={!projects.length}>
                      {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
                    </select>
                  </label>
                  <label>Instrução
                    <textarea value={jobPrompt} onChange={event => setJobPrompt(event.target.value)} placeholder="Descreva o que o NextCode deve fazer neste projeto..." maxLength={12000} rows={4} required />
                  </label>
                  <div className="remote-job-options">
                    <label>Entrega
                      <select value={jobOutput} onChange={event => setJobOutput(event.target.value as "project-zip" | "single-file")}>
                        <option value="project-zip">Projeto completo</option>
                        <option value="single-file">Arquivo único</option>
                      </select>
                    </label>
                    {jobOutput === "single-file" && <label>Linguagem
                      <select value={jobLanguage} onChange={event => setJobLanguage(event.target.value)}>
                        <option value="typescript">TypeScript</option><option value="javascript">JavaScript</option><option value="python">Python</option><option value="rust">Rust</option><option value="java">Java</option><option value="csharp">C#</option><option value="cpp">C++</option><option value="c">C</option><option value="h">H</option><option value="hpp">HPP</option>
                      </select>
                    </label>}
                    <button type="submit" disabled={creatingJob || !projects.length || !jobPrompt.trim()}>{creatingJob ? "Enviando..." : "Adicionar à fila ↗"}</button>
                  </div>
                  {jobError && <p className="project-error" role="alert">{jobError}</p>}
                  {!projects.length && <p className="remote-footnote">Crie um projeto antes de enviar uma tarefa.</p>}
                </form>
                <div className="remote-panel-heading remote-history-heading"><div><span className="eyebrow">FILA DA CLOUD</span><h3>Execuções recentes</h3></div><span className="remote-count">{jobs.length}</span></div>
                {jobs.length ? <div className="remote-list">{jobs.slice(0, 8).map(job => <div className="remote-job" key={job.id}>
                  <span className={`job-status-dot job-${job.status}`} />
                  <span className="remote-item-copy"><b>{job.prompt.length > 74 ? `${job.prompt.slice(0, 74)}…` : job.prompt}</b><small>{job.output_kind === "single-file" ? `Arquivo • ${job.language || "código"}` : "Projeto completo"} · {formatRemoteDate(job.created_at)}{job.status === "running" ? ` · ${job.progress ?? 0}%` : ""}</small></span>
                  <span className="job-status-label">{jobStatusLabel(job.status)}</span>
                  {(job.status === "queued" || job.status === "running") && <button className="remote-revoke" onClick={() => void cancelRemoteJob(job.id)}>Cancelar</button>}
                </div>)}</div> : <div className="remote-empty compact">{remoteLoading ? "Carregando execuções..." : "Nenhuma execução registrada."}</div>}
                <p className="remote-footnote">A tarefa só sai da fila quando um Desktop/CLI com agente remoto compatível estiver conectado ao perfil.</p>
              </article>
            </div>}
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
              <div className="pix-panel pix-unavailable">
                <div className="pix-panel-top"><span className="pix-brand"><i>✳</i> PIX</span><span className="pix-secure">CONTRIBUIÇÃO</span></div>
                <div className="pix-unavailable-mark">—</div>
                <h4>Pix temporariamente indisponível</h4>
                <p>Estamos atualizando os dados de contribuição para proteger as informações pessoais do destinatário. Nenhum telefone ou dado bancário será exibido nesta página.</p>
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
