const STORAGE_POSTS = "easy_search_posts_v2";
const STORAGE_SHOPS = "easy_search_shops_v2";
const STORAGE_CURRENT_SHOP = "easy_search_active_shop_v2";
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// Referencias DOM
const btnHome = document.getElementById("btnHome");
const btnAccount = document.getElementById("btnAccount");
const btnToggleForm = document.getElementById("btnToggleForm");
const sessionBar = document.getElementById("sessionBar");

const profileFormPanel = document.getElementById("profileFormPanel");
const profileForm = document.getElementById("profileForm");
const btnCancelProfile = document.getElementById("btnCancelProfile");

const publishPanel = document.getElementById("publishPanel");
const postForm = document.getElementById("postForm");
const btnCancelForm = document.getElementById("btnCancelForm");

const shopProfileView = document.getElementById("shopProfileView");
const mainFeedView = document.getElementById("mainFeedView");
const feedContainer = document.getElementById("feedContainer");
const rankingList = document.getElementById("rankingList");
const filterCategory = document.getElementById("filterCategory");
const searchInput = document.getElementById("searchInput");

// Inicializar datos de ejemplo en Paysandú
function initDemoData() {
  if (!localStorage.getItem(STORAGE_SHOPS)) {
    const shops = {
      "panaderia-la-espiga": {
        id: "panaderia-la-espiga",
        name: "Panadería La Espiga",
        category: "Gastronomía",
        address: "18 de Julio y Setembrino Pereda, Paysandú",
        whatsapp: "59899000111",
        mapsUrl: "",
        bio: "Panadería artesanal y bizcochos calientes todos los días desde las 6:30."
      },
      "tienda-urbana-sur": {
        id: "tienda-urbana-sur",
        name: "Tienda Urbana Sur",
        category: "Indumentaria",
        address: "Leandro Gómez 1120, Paysandú",
        whatsapp: "59899000222",
        mapsUrl: "",
        bio: "Indumentaria urbana, calzado y accesorios con envíos en todo Paysandú."
      },
      "taller-express": {
        id: "taller-express",
        name: "Taller Express",
        category: "Servicios",
        address: "Av. España y Felippone, Paysandú",
        whatsapp: "59899000333",
        mapsUrl: "",
        bio: "Mecánica ligera, cambio de aceite y diagnóstico rápido en el día."
      }
    };
    localStorage.setItem(STORAGE_SHOPS, JSON.stringify(shops));
  }

  if (!localStorage.getItem(STORAGE_POSTS)) {
    const now = Date.now();
    const posts = [];

    for (let i = 1; i <= 10; i++) {
      posts.push({
        id: `p-a-${i}`,
        shopId: "panaderia-la-espiga",
        text: `Horneada #${i}: bizcochos recién salidos y pan casero en el centro de Paysandú.`,
        image: "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&q=80",
        comments: i === 1 ? [{ author: "Vecino Sanducero", text: "¡Excelentes los bizcochos de queso!" }] : [],
        createdAt: now - i * 3600 * 1000 * 10
      });
    }

    for (let i = 1; i <= 5; i++) {
      posts.push({
        id: `p-b-${i}`,
        shopId: "tienda-urbana-sur",
        text: `Ingreso #${i}: camperas y championes con descuento contado.`,
        image: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=600&q=80",
        comments: [],
        createdAt: now - i * 3600 * 1000 * 5
      });
    }

    for (let i = 1; i <= 2; i++) {
      posts.push({
        id: `p-c-${i}`,
        shopId: "taller-express",
        text: `Turno #${i}: service rápido y control de frenos antes de salir a ruta.`,
        image: "https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?w=600&q=80",
        comments: [],
        createdAt: now - i * 3600 * 1000 * 2
      });
    }

    localStorage.setItem(STORAGE_POSTS, JSON.stringify(posts));
  }
}

function getShops() {
  return JSON.parse(localStorage.getItem(STORAGE_SHOPS) || "{}");
}

function saveShops(shops) {
  localStorage.setItem(STORAGE_SHOPS, JSON.stringify(shops));
}

function getPosts() {
  return JSON.parse(localStorage.getItem(STORAGE_POSTS) || "[]");
}

function savePosts(posts) {
  localStorage.setItem(STORAGE_POSTS, JSON.stringify(posts));
}

function getCurrentShopId() {
  return localStorage.getItem(STORAGE_CURRENT_SHOP) || "";
}

function slugify(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// Genera URL para calificar/buscar el comercio en Google Maps Paysandú
function buildGoogleMapsUrl(shop) {
  if (shop.mapsUrl && shop.mapsUrl.startsWith("http")) {
    return shop.mapsUrl;
  }
  const query = encodeURIComponent(`${shop.name} ${shop.address || "Paysandú Uruguay"}`);
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

// Conteo de publicaciones en últimos 30 días por comercio
function getMonthlyCounts(posts) {
  const cutoff = Date.now() - THIRTY_DAYS_MS;
  const counts = {};
  posts.forEach((p) => {
    if (p.createdAt >= cutoff) {
      counts[p.shopId] = (counts[p.shopId] || 0) + 1;
    }
  });
  return counts;
}

function updateSessionUI() {
  const shops = getShops();
  const currentId = getCurrentShopId();
  const activeShop = shops[currentId];

  if (activeShop) {
    sessionBar.classList.remove("hidden");
    sessionBar.innerHTML = `
      <span>Conectado como: <strong>${escapeHtml(activeShop.name)}</strong></span>
      <button class="btn-secondary" style="padding:4px 8px;font-size:0.75rem;" onclick="openShopProfile('${activeShop.id}')">Ver mi perfil</button>
    `;
    btnAccount.textContent = "Editar Perfil";
  } else {
    sessionBar.classList.add("hidden");
    btnAccount.textContent = "Crear Perfil";
  }
}

// Renderizar tarjeta individual (reutilizada en Muro y en Perfil de Comercio)
function renderPostCard(post, shop, monthlyCount) {
  const dateLabel = new Date(post.createdAt).toLocaleDateString("es-UY", {
    day: "2-digit",
    month: "short"
  });
  const mapsUrl = buildGoogleMapsUrl(shop);
  const waMsg = encodeURIComponent(
    `Hola ${shop.name}, vi tu publicación en Easy Search: "${post.text}"`
  );
  const comments = post.comments || [];

  const commentsHtml = comments
    .map(
      (c) => `
      <li class="comment-item">
        <strong>${escapeHtml(c.author)}:</strong> ${escapeHtml(c.text)}
      </li>`
    )
    .join("");

  return `
    <article class="card">
      <div class="post-header">
        <div>
          <button class="shop-link-btn" onclick="openShopProfile('${shop.id}')">
            ${escapeHtml(shop.name)}
          </button>
          <span class="shop-meta">${escapeHtml(shop.category)} · ${escapeHtml(shop.address)} · ${dateLabel}</span>
        </div>
        <span class="activity-badge">${monthlyCount} fotos/mes</span>
      </div>

      <img class="post-image" src="${post.image}" alt="${escapeHtml(shop.name)}" loading="lazy" />
      <p class="post-text">${escapeHtml(post.text)}</p>

      <div class="post-actions">
        <button class="btn-comment-toggle" onclick="toggleComments('${post.id}')">
          Comentar (${comments.length})
        </button>
        <a class="btn-link btn-maps" href="${mapsUrl}" target="_blank" rel="noopener">
          ★ Estrellas Maps
        </a>
        <a class="btn-link btn-whatsapp" href="https://wa.me/${shop.whatsapp}?text=${waMsg}" target="_blank" rel="noopener">
          WhatsApp
        </a>
      </div>

      <div id="comments-${post.id}" class="comments-box hidden">
        <ul class="comment-list">${commentsHtml}</ul>
        <form class="comment-form" onsubmit="submitComment(event, '${post.id}')">
          <input type="text" id="input-comment-${post.id}" placeholder="Escribí un comentario o consulta..." required />
          <button type="submit" class="btn-primary">Enviar</button>
        </form>
      </div>
    </article>
  `;
}

// Renderizar Muro Principal
function renderFeed() {
  shopProfileView.classList.add("hidden");
  mainFeedView.classList.remove("hidden");

  const shops = getShops();
  const posts = getPosts();
  const counts = getMonthlyCounts(posts);
  const selectedCategory = filterCategory.value;
  const query = searchInput.value.trim().toLowerCase();

  // Top activos tocables para ir al perfil
  const sortedShopIds = Object.keys(shops).sort(
    (a, b) => (counts[b] || 0) - (counts[a] || 0)
  );

  rankingList.innerHTML = sortedShopIds
    .slice(0, 6)
    .map((id, idx) => {
      const s = shops[id];
      const c = counts[id] || 0;
      return `<li><button onclick="openShopProfile('${id}')">#${idx + 1} ${escapeHtml(s.name)} (${c}/mes)</button></li>`;
    })
    .join("");

  const filtered = posts.filter((post) => {
    const shop = shops[post.shopId];
    if (!shop) return false;
    const matchCat = selectedCategory === "TODOS" || shop.category === selectedCategory;
    const matchSearch =
      !query ||
      shop.name.toLowerCase().includes(query) ||
      shop.address.toLowerCase().includes(query) ||
      shop.category.toLowerCase().includes(query) ||
      post.text.toLowerCase().includes(query);
    return matchCat && matchSearch;
  });

  // Ordenar: más fotos en el mes primero
  filtered.sort((a, b) => {
    const diff = (counts[b.shopId] || 0) - (counts[a.shopId] || 0);
    return diff !== 0 ? diff : b.createdAt - a.createdAt;
  });

  if (filtered.length === 0) {
    feedContainer.innerHTML = `<div class="card"><p>No hay comercios o publicaciones para esa búsqueda.</p></div>`;
    return;
  }

  feedContainer.innerHTML = filtered
    .map((post) => {
      const shop = shops[post.shopId];
      return renderPostCard(post, shop, counts[post.shopId] || 0);
    })
    .join("");
}

// Abrir vista de Perfil de Comercio
window.openShopProfile = function (shopId) {
  const shops = getShops();
  const shop = shops[shopId];
  if (!shop) return;

  const posts = getPosts();
  const counts = getMonthlyCounts(posts);
  const shopPosts = posts
    .filter((p) => p.shopId === shopId)
    .sort((a, b) => b.createdAt - a.createdAt);

  const mapsUrl = buildGoogleMapsUrl(shop);
  const waMsg = encodeURIComponent(`Hola ${shop.name}, los encontré en Easy Search Paysandú.`);

  mainFeedView.classList.add("hidden");
  publishPanel.classList.add("hidden");
  profileFormPanel.classList.add("hidden");
  shopProfileView.classList.remove("hidden");

  shopProfileView.innerHTML = `
    <div style="margin-bottom:10px;">
      <button class="btn-secondary" onclick="renderFeed()">← Volver al muro principal</button>
    </div>

    <section class="card profile-header-card">
      <div class="profile-title-row">
        <h2>${escapeHtml(shop.name)}</h2>
        <span class="activity-badge">${counts[shop.id] || 0} fotos/mes</span>
      </div>
      <span class="shop-meta">${escapeHtml(shop.category)} · ${escapeHtml(shop.address)}</span>
      <p class="profile-bio">${escapeHtml(shop.bio || "Comercio local de Paysandú en Easy Search.")}</p>

      <div class="maps-cta-banner">
        <strong>Impulsá este comercio en Google Maps Paysandú</strong>
        Tocá el botón amarillo para buscarlo o dejarle estrellas en Google Maps y ayudar a que más vecinos lo encuentren.
      </div>

      <div class="post-actions">
        <a class="btn-link btn-maps" href="${mapsUrl}" target="_blank" rel="noopener">
          ★ Poner estrellas en Google Maps
        </a>
        <a class="btn-link btn-whatsapp" href="https://wa.me/${shop.whatsapp}?text=${waMsg}" target="_blank" rel="noopener">
          Contactar WhatsApp
        </a>
      </div>
    </section>

    <h3 style="margin:12px 0 8px;font-size:0.95rem;">Publicaciones de ${escapeHtml(shop.name)} (${shopPosts.length})</h3>
    ${shopPosts.map((p) => renderPostCard(p, shop, counts[shop.id] || 0)).join("")}
  `;

  window.scrollTo({ top: 0, behavior: "smooth" });
};

window.toggleComments = function (postId) {
  const box = document.getElementById(`comments-${postId}`);
  if (box) box.classList.toggle("hidden");
};

window.submitComment = function (event, postId) {
  event.preventDefault();
  const input = document.getElementById(`input-comment-${postId}`);
  const text = input.value.trim();
  if (!text) return;

  const shops = getShops();
  const currentShop = shops[getCurrentShopId()];
  const authorName = currentShop ? currentShop.name : "Usuario Paysandú";

  const posts = getPosts();
  const target = posts.find((p) => p.id === postId);
  if (target) {
    target.comments = target.comments || [];
    target.comments.push({ author: authorName, text });
    savePosts(posts);
  }

  // Re-renderizar vista actual manteniendo abierto el hilo
  if (!shopProfileView.classList.contains("hidden") && target) {
    openShopProfile(target.shopId);
  } else {
    renderFeed();
  }
  const box = document.getElementById(`comments-${postId}`);
  if (box) box.classList.remove("hidden");
};

function readImageAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Eventos de navegación y formularios
btnHome.addEventListener("click", renderFeed);

btnAccount.addEventListener("click", () => {
  publishPanel.classList.add("hidden");
  profileFormPanel.classList.toggle("hidden");

  const shops = getShops();
  const current = shops[getCurrentShopId()];
  if (current) {
    document.getElementById("profName").value = current.name;
    document.getElementById("profCategory").value = current.category;
    document.getElementById("profAddress").value = current.address;
    document.getElementById("profWhatsapp").value = current.whatsapp;
    document.getElementById("profMapsUrl").value = current.mapsUrl || "";
    document.getElementById("profBio").value = current.bio || "";
  }
});

btnCancelProfile.addEventListener("click", () => {
  profileFormPanel.classList.add("hidden");
});

profileForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("profName").value.trim();
  const id = getCurrentShopId() || `${slugify(name)}-${Date.now().toString().slice(-4)}`;

  const shops = getShops();
  shops[id] = {
    id,
    name,
    category: document.getElementById("profCategory").value,
    address: document.getElementById("profAddress").value.trim(),
    whatsapp: document.getElementById("profWhatsapp").value.replace(/\D/g, ""),
    mapsUrl: document.getElementById("profMapsUrl").value.trim(),
    bio: document.getElementById("profBio").value.trim()
  };

  saveShops(shops);
  localStorage.setItem(STORAGE_CURRENT_SHOP, id);

  profileFormPanel.classList.add("hidden");
  updateSessionUI();
  renderFeed();
});

btnToggleForm.addEventListener("click", () => {
  if (!getCurrentShopId()) {
    alert("Primero creá tu perfil de comercio para poder publicar fotos.");
    profileFormPanel.classList.remove("hidden");
    return;
  }
  profileFormPanel.classList.add("hidden");
  publishPanel.classList.toggle("hidden");
});

btnCancelForm.addEventListener("click", () => {
  publishPanel.classList.add("hidden");
  postForm.reset();
});

postForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const shopId = getCurrentShopId();
  if (!shopId) return;

  const fileInput = document.getElementById("postImage");
  if (!fileInput.files || !fileInput.files[0]) return;

  const imageData = await readImageAsDataURL(fileInput.files[0]);
  const posts = getPosts();

  posts.push({
    id: `post-${Date.now()}`,
    shopId,
    text: document.getElementById("postText").value.trim(),
    image: imageData,
    comments: [],
    createdAt: Date.now()
  });

  savePosts(posts);
  postForm.reset();
  publishPanel.classList.add("hidden");
  renderFeed();
});

filterCategory.addEventListener("change", renderFeed);
searchInput.addEventListener("input", renderFeed);

// Arranque
initDemoData();
updateSessionUI();
renderFeed();
    
