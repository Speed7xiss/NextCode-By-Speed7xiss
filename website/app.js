const menuButton = document.querySelector(".mobile-menu-button");
const mobileMenu = document.querySelector("#mobile-menu");

if (menuButton && mobileMenu) {
  menuButton.addEventListener("click", () => {
    const isOpen = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!isOpen));
    menuButton.setAttribute("aria-label", isOpen ? "Abrir menu" : "Fechar menu");
    mobileMenu.hidden = isOpen;
  });

  mobileMenu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.setAttribute("aria-label", "Abrir menu");
      mobileMenu.hidden = true;
    });
  });
}

const platformContent = {
  desktop: {
    title: "Uma área de trabalho dedicada.",
    description: "Acompanhe o projeto em uma interface desktop e mantenha o contexto do trabalho organizado.",
    tag: "APLICATIVO DESKTOP",
    label: "DESKTOP",
    tab: "tab-desktop"
  },
  cli: {
    title: "Seu fluxo, direto no terminal.",
    description: "Use a linha de comando para iniciar e continuar o trabalho no ambiente em que você já desenvolve.",
    tag: "LINHA DE COMANDO",
    label: "CLI",
    tab: "tab-cli"
  }
};

document.querySelectorAll("[data-platform]").forEach((button) => {
  button.addEventListener("click", () => {
    const selected = platformContent[button.dataset.platform];
    if (!selected) return;

    document.querySelectorAll("[data-platform]").forEach((tab) => {
      const active = tab === button;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });

    document.querySelector("#platform-title").textContent = selected.title;
    document.querySelector("#platform-description").textContent = selected.description;
    document.querySelector("#platform-tag").textContent = selected.tag;
    document.querySelector("#preview-label").textContent = selected.label;
    document.querySelector("#platform-panel").setAttribute("aria-labelledby", selected.tab);
  });
});

const year = document.querySelector("#year");
if (year) year.textContent = String(new Date().getFullYear());
