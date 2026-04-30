const BRAND = "ROM SAS";
const CONTACT = {
  whatsapp: "573001234567",
  email: "contacto@romsas.com",
};

let typingIndex = 0;
let activeProjectId = null;
let projects = [];
let activeTypology = "Todos";
let searchTerm = "";
let sortMode = "year-desc";
let lastTriggerElement = null;
let lastFocusedBeforeViewer = null;
const preloadedImages = new Set();

function type() {
  const node = document.getElementById("typewriter");
  if (!node || typingIndex >= BRAND.length) return;

  node.textContent += BRAND[typingIndex++];
  setTimeout(type, 80);
}

globalThis.addEventListener("DOMContentLoaded", async () => {
  const typewriter = document.getElementById("typewriter");
  if (typewriter) typewriter.textContent = "";

  type();
  initThemeToggle();
  initScroll();
  initViewer();
  initToolbar();
  initHamburger();

  renderGridSkeleton();

  await loadProjects();
  renderFilters();
  renderGrid();

  setTimeout(() => {
    const intro = document.getElementById("intro");
    if (intro) intro.classList.add("hide");
  }, 1400);
});

async function loadProjects() {
  try {
    const response = await fetch("projects.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`No se pudo cargar projects.json (${response.status})`);
    }

    const data = await response.json();
    projects = Array.isArray(data) ? data : [];
    preloadProjectImage(projects[0]?.img);
  } catch (error) {
    console.error("Error cargando proyectos:", error);
    projects = [];
  }
}

function renderGridSkeleton(count = 6) {
  const grid = document.getElementById("grid");
  if (!grid) return;

  grid.innerHTML = Array.from(
    { length: count },
    () => `
      <article class="item item-skeleton" aria-hidden="true">
        <div class="skeleton-media"></div>
        <div class="item-info">
          <strong class="skeleton-line skeleton-title"></strong>
          <span class="skeleton-line skeleton-subtitle"></span>
        </div>
      </article>
    `
  ).join("");
}

function renderFilters() {
  const wrap = document.getElementById("filters");
  if (!wrap) return;

  const typologies = ["Todos", ...new Set(projects.map((p) => p.typology))];

  wrap.innerHTML = typologies
    .map(
      (item) => `
      <button
        class="filter-btn ${item === activeTypology ? "active" : ""}"
        type="button"
        data-typology="${item}"
      >
        ${item}
      </button>
    `
    )
    .join("");
}

function renderGrid() {
  const grid = document.getElementById("grid");
  if (!grid) return;

  const filteredByTypology =
    activeTypology === "Todos"
      ? projects
      : projects.filter((p) => p.typology === activeTypology);

  const normalizedQuery = normalizeText(searchTerm);
  const filtered = filteredByTypology
    .filter((project) => {
      if (!normalizedQuery) return true;

      const searchBase = [project.title, project.location, project.client, project.typology]
        .filter(Boolean)
        .join(" ");

      return normalizeText(searchBase).includes(normalizedQuery);
    })
    .sort(sortProjects);

  grid.innerHTML = "";

  if (!filtered.length) {
    grid.innerHTML = '<p class="empty">No hay proyectos en esta categoría.</p>';
    return;
  }

  filtered.forEach((p) => {
    const card = document.createElement("article");
    card.className = "item fade";
    card.dataset.id = String(p.id);
    card.dataset.title = p.title;
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    card.setAttribute("aria-label", `Abrir proyecto ${p.title}`);

    card.innerHTML = `
      <img src="${p.img}" alt="${p.title}" loading="lazy" decoding="async" />
      <div class="item-info">
        <strong>${p.title}</strong>
        <span>${p.location}</span>
      </div>
      <span class="item-tag">${p.typology}</span>
    `;

    card.addEventListener("mouseenter", () => preloadProjectImage(p.img));
    card.addEventListener("focus", () => preloadProjectImage(p.img));

    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openViewer(p.id, card);
      }
    });

    grid.appendChild(card);
  });

  revealFades();
}

function initScroll() {
  const bg = document.querySelector(".hero-bg");
  if (bg) {
    globalThis.addEventListener("scroll", () => {
      bg.style.transform = `translateY(${globalThis.scrollY * 0.18}px) scale(1.05)`;
    });
  }
}

function revealFades() {
  const fades = document.querySelectorAll(".fade:not(.show)");

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("show");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.18 }
  );

  fades.forEach((el) => observer.observe(el));
}

function initThemeToggle() {
  const toggle = document.getElementById("theme-toggle");
  if (!toggle) return;

  const savedTheme = localStorage.getItem("theme");
  const isDark = savedTheme === "dark";

  document.body.classList.toggle("dark-theme", isDark);
  toggle.checked = isDark;
  toggle.setAttribute("aria-checked", String(isDark));

  toggle.addEventListener("change", () => {
    document.body.classList.toggle("dark-theme", toggle.checked);
    localStorage.setItem("theme", toggle.checked ? "dark" : "light");
    toggle.setAttribute("aria-checked", String(toggle.checked));
  });
}

function initToolbar() {
  const searchInput = document.getElementById("search-projects");
  const sortSelect = document.getElementById("sort-projects");

  if (searchInput) {
    searchInput.addEventListener("input", (event) => {
      searchTerm = event.target.value.trim();
      renderGrid();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener("change", (event) => {
      sortMode = event.target.value;
      renderGrid();
    });
  }
}

function initViewer() {
  const viewer = document.getElementById("viewer");
  const viewerContent = document.querySelector(".viewer-content");
  const closeBtn = document.querySelector(".close-btn");
  const filtersWrap = document.getElementById("filters");
  if (!viewer || !closeBtn || !viewerContent) return;

  document.addEventListener("click", (e) => {
    const item = e.target.closest(".item");
    if (item) {
      openViewer(item.dataset.id, item);
      return;
    }

    const button = e.target.closest(".filter-btn");
    if (!button) return;

    activeTypology = button.dataset.typology;
    updateActiveFilterButton(filtersWrap);
    renderGrid();
  });

  closeBtn.addEventListener("click", closeViewer);
  viewer.addEventListener("click", (e) => e.target === viewer && closeViewer());
  viewer.addEventListener("cancel", (e) => {
    e.preventDefault();
    closeViewer();
  });

  document.addEventListener("keydown", (e) => {
    if (!viewer.classList.contains("active")) return;

    if (e.key === "Tab") {
      trapFocusInViewer(viewer, e);
      return;
    }

    if (e.key === "Escape") closeViewer();
    if (e.key === "ArrowRight") {
      e.preventDefault();
      goToSiblingProject(1);
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goToSiblingProject(-1);
    }
  });

  setupViewerTouchGestures(viewer, viewerContent, closeViewer);

  function closeViewer() {
    viewer.classList.remove("active");
    viewer.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "auto";
    activeProjectId = null;

    if (viewer.open && typeof viewer.close === "function") {
      viewer.close();
    }

    if (lastTriggerElement && typeof lastTriggerElement.focus === "function") {
      lastTriggerElement.focus();
    } else if (
      lastFocusedBeforeViewer &&
      typeof lastFocusedBeforeViewer.focus === "function"
    ) {
      lastFocusedBeforeViewer.focus();
    }
  }
}

function updateActiveFilterButton(filtersWrap) {
  if (!filtersWrap) return;

  const buttons = filtersWrap.querySelectorAll(".filter-btn");
  buttons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.typology === activeTypology);
  });
}

function openViewer(id, triggerElement = null) {
  const viewer = document.getElementById("viewer");
  const viewerContent = document.querySelector(".viewer-content");
  const p = projects.find((item) => String(item.id) === String(id));
  if (!viewer || !viewerContent || !p) return;

  activeProjectId = String(id);
  lastTriggerElement = triggerElement;
  const activeElement = document.activeElement;
  lastFocusedBeforeViewer = activeElement instanceof HTMLElement ? activeElement : null;

  setText("v-title", p.title);
  setText("v-location", p.location);
  setText("v-desc", p.desc);
  setText("v-concept", p.concept);
  setText("v-caption-title", p.title);
  setText("v-caption-meta", `${p.location} · ${p.year}`);
  setText("v-typology-pill", p.typology);
  setText("v-status-pill", p.status);

  const image = document.getElementById("v-img");
  if (image) {
    image.src = p.img;
    image.alt = p.title;
    image.decoding = "async";
    image.loading = "eager";
  }

  preloadNeighborImages(id);

  const vMeta = document.getElementById("v-meta");
  if (vMeta) {
    vMeta.innerHTML = `
      <p><i class="bi bi-calendar3"></i> <strong>Año</strong> <span class="meta-value">${p.year}</span></p>
      <p><i class="bi bi-person"></i> <strong>Cliente</strong> <span class="meta-value">${p.client}</span></p>
      <p><i class="bi bi-grid-1x2"></i> <strong>Tipología</strong> <span class="meta-value">${p.typology}</span></p>
      <p><i class="bi bi-bounding-box"></i> <strong>Área</strong> <span class="meta-value">${p.area}</span></p>
      <p><i class="bi bi-patch-check"></i> <strong>Estado</strong> <span class="meta-value">${p.status}</span></p>
    `;
  }

  setList("v-materials", p.materials);
  setList("v-services", p.services);
  setList("v-sustainability", p.sustainability || []);
  setList("v-extra", [
    `Duración estimada: ${p.duration || "N/A"}`,
    `Presupuesto referencial: ${p.budget || "N/A"}`,
    `Equipo asignado: ${p.team || "N/A"}`,
  ]);

  setContactLinks(p);

  if (!viewer.open) {
    if (typeof viewer.showModal === "function") {
      viewer.showModal();
    } else {
      viewer.setAttribute("open", "");
    }
  }

  viewer.classList.add("active");
  viewer.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";

  animateViewerEntrance(viewerContent, triggerElement);
  globalThis.requestAnimationFrame(() => {
    viewerContent.focus();
  });
}

function goToSiblingProject(step) {
  const visibleIds = getVisibleProjects().map((p) => String(p.id));

  if (!activeProjectId || !visibleIds.length) return;

  const currentIndex = visibleIds.indexOf(activeProjectId);
  if (currentIndex < 0) return;

  const nextIndex = (currentIndex + step + visibleIds.length) % visibleIds.length;
  openViewer(visibleIds[nextIndex]);
}

function setContactLinks(project) {
  const msg = encodeURIComponent(
    `Hola, me interesa el proyecto "${project.title}" y quisiera más información.`
  );

  const wpp = document.getElementById("v-wpp");
  const mail = document.getElementById("v-mail");
  if (!wpp || !mail) return;

  wpp.href = `https://wa.me/${CONTACT.whatsapp}?text=${msg}`;
  wpp.rel = "noopener noreferrer";

  const subject = `Consulta - ${project.title}`;
  mail.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}`;
}

function getVisibleProjects() {
  const filteredByTypology =
    activeTypology === "Todos"
      ? projects
      : projects.filter((project) => project.typology === activeTypology);

  const normalizedQuery = normalizeText(searchTerm);

  return filteredByTypology
    .filter((project) => {
      if (!normalizedQuery) return true;

      const searchBase = [project.title, project.location, project.client, project.typology]
        .filter(Boolean)
        .join(" ");

      return normalizeText(searchBase).includes(normalizedQuery);
    })
    .sort(sortProjects);
}

function sortProjects(left, right) {
  switch (sortMode) {
    case "year-asc":
      return Number(left.year) - Number(right.year);
    case "title-asc":
      return left.title.localeCompare(right.title, "es", { sensitivity: "base" });
    case "area-desc":
      return parseArea(right.area) - parseArea(left.area);
    case "year-desc":
    default:
      return Number(right.year) - Number(left.year);
  }
}

function parseArea(area) {
  const cleanedArea = String(area)
    .replaceAll(/[^\d,.-]/g, "")
    .replaceAll(".", "")
    .replaceAll(",", ".");

  return Number(cleanedArea) || 0;
}

function normalizeText(value) {
  return String(value)
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function animateViewerEntrance(viewerContent, triggerElement) {
  if (!triggerElement || prefersReducedMotion()) return;

  const originRect = triggerElement.getBoundingClientRect();
  const targetRect = viewerContent.getBoundingClientRect();

  if (!originRect.width || !originRect.height || !targetRect.width || !targetRect.height) {
    return;
  }

  const translateX =
    originRect.left + originRect.width / 2 - (targetRect.left + targetRect.width / 2);
  const translateY =
    originRect.top + originRect.height / 2 - (targetRect.top + targetRect.height / 2);
  const scaleX = originRect.width / targetRect.width;
  const scaleY = originRect.height / targetRect.height;

  triggerElement.classList.add("item-origin");

  viewerContent.style.transform = `translate(${translateX}px, ${translateY}px) scale(${scaleX}, ${scaleY})`;
  viewerContent.style.opacity = "0.72";
  viewerContent.style.filter = "blur(10px)";

  viewerContent.getBoundingClientRect();

  globalThis.requestAnimationFrame(() => {
    viewerContent.style.transform = "";
    viewerContent.style.opacity = "";
    viewerContent.style.filter = "";
  });

  globalThis.setTimeout(() => {
    triggerElement.classList.remove("item-origin");
  }, 420);
}

function prefersReducedMotion() {
  return globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function preloadProjectImage(src) {
  if (!src || preloadedImages.has(src)) return;

  const img = new Image();
  img.decoding = "async";
  img.src = src;
  preloadedImages.add(src);
}

function preloadNeighborImages(id) {
  const visible = getVisibleProjects();
  if (!visible.length) return;

  const ids = visible.map((item) => String(item.id));
  const index = ids.indexOf(String(id));
  if (index < 0) return;

  const prev = visible[(index - 1 + visible.length) % visible.length];
  const next = visible[(index + 1) % visible.length];

  preloadProjectImage(prev?.img);
  preloadProjectImage(next?.img);
}

function trapFocusInViewer(viewer, event) {
  const focusable = viewer.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  );

  if (!focusable.length) {
    event.preventDefault();
    return;
  }

  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement;

  if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
    return;
  }

  if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

function setupViewerTouchGestures(viewer, viewerContent, closeViewer) {
  let startX = 0;
  let startY = 0;
  let endX = 0;
  let endY = 0;

  viewerContent.addEventListener(
    "touchstart",
    (event) => {
      if (!viewer.classList.contains("active")) return;
      const touch = event.changedTouches[0];
      startX = touch.clientX;
      startY = touch.clientY;
      endX = startX;
      endY = startY;
    },
    { passive: true }
  );

  viewerContent.addEventListener(
    "touchmove",
    (event) => {
      if (!viewer.classList.contains("active")) return;
      const touch = event.changedTouches[0];
      endX = touch.clientX;
      endY = touch.clientY;
    },
    { passive: true }
  );

  viewerContent.addEventListener(
    "touchend",
    () => {
      if (!viewer.classList.contains("active")) return;

      const deltaX = endX - startX;
      const deltaY = endY - startY;
      const absX = Math.abs(deltaX);
      const absY = Math.abs(deltaY);

      if (absY > 90 && deltaY > 0 && absY > absX * 1.2) {
        closeViewer();
        return;
      }

      if (absX > 80 && absX > absY * 1.2) {
        goToSiblingProject(deltaX < 0 ? 1 : -1);
      }
    },
    { passive: true }
  );
}

const setText = (id, val) => {
  const node = document.getElementById(id);
  if (node) node.textContent = val;
};

const setList = (id, arr) => {
  const list = document.getElementById(id);
  if (!list) return;

  list.innerHTML = "";

  if (!arr.length) {
    const li = document.createElement("li");
    li.textContent = "Sin información por ahora";
    list.appendChild(li);
    return;
  }

  arr.forEach((value) => {
    const li = document.createElement("li");
    li.textContent = value;
    list.appendChild(li);
  });
};
/* ── Hamburger nav ── */
function initHamburger() {
  const btn = document.querySelector(".nav-hamburger");
  const nav = document.getElementById("nav-links");
  if (!btn || !nav) return;

  btn.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("open");
    btn.setAttribute("aria-expanded", String(isOpen));
  });

  // Cerrar al hacer clic en un enlace
  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("open");
      btn.setAttribute("aria-expanded", "false");
    });
  });

  // Cerrar al hacer clic fuera
  document.addEventListener("click", (e) => {
    if (!btn.contains(e.target) && !nav.contains(e.target)) {
      nav.classList.remove("open");
      btn.setAttribute("aria-expanded", "false");
    }
  });
}