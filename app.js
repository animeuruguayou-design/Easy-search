const STORAGE_KEY = "easy_search_posts_v1";
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

const btnToggleForm = document.getElementById("btnToggleForm");
const btnCancelForm = document.getElementById("btnCancelForm");
const publishPanel = document.getElementById("publishPanel");
const postForm = document.getElementById("postForm");
const feedContainer = document.getElementById("feedContainer");
const rankingList = document.getElementById("rankingList");
const filterCategory = document.getElementById("filterCategory");
const searchInput = document.getElementById("searchInput");

function getInitialDemoPosts() {
  const now = Date.now();
  const demo = [];

  // 10 fotos en el mes -> prioridad máxima
  for (let i = 1; i <= 10; i++) {
    demo.push({
      id: `es-a-${i}`,
      shopName: "Panadería La Espiga",
      category: "Gastronomía",
      text: `Horneada #${i}: bizcochos, facturas y pan artesanal recién salido.`,
      image: "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&q=80",
      whatsapp: "59899000111",
      likes: 4 + i,
      createdAt: now - i * 3600 * 1000 * 12
    });
  }

  // 5 fotos en el mes -> segunda prioridad
  for (let i = 1; i <= 5; i++) {
    demo.push({
      id: `es-b-${i}`,
      shopName: "Tienda Urbana Sur",
      category: "Indumentaria",
      text: `Novedad #${i}: prendas y calzado con precio especial en Easy Search.`,
      image: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=600&q=80",
      whatsapp: "59899000222",
      likes: 2 + i,
      createdAt: now - i * 3600 * 1000 * 6
    });
  }

  // 2 fotos en el mes -> tercera prioridad
  for (let i = 1; i <= 2; i++) {
    demo.push({
      id: `es-c-${i}`,
      shopName: "Taller Express",
      category: "Servicios",
      text: `Turno #${i}: service rápido, revisión y puesta a punto en el día.`,
      image: "https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?w=600&q=80",
      whatsapp: "59899000333",
      likes: 1,
      createdAt: now - i * 3600 * 1000 * 2
    });
  }

  return demo;
}

function loadPosts() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const initial = getInitialDemoPosts();
    savePosts(initial);
    return initial;
  }
  return JSON.parse(raw);
}

function savePosts(posts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
}

function getMonthlyActivityMap(posts) {
  const cutoff = Date.now() - THIRTY_DAYS_MS;
  const counts = {};

  posts.forEach((post) => {
    if (post.createdAt >= cutoff) {
      const key = post.shopName.trim().toLowerCase();
      if (!counts[key]) {
        counts[key] = { shopName: post.shopName.trim(), count: 0 };
      }
      counts[key].count += 1;
    }
  });

  return counts;
}

function renderApp() {
  const allPosts = loadPosts();
  const selectedCategory = filterCategory.value;
  const query = searchInput.value.trim().toLowerCase();
  const activityMap = getMonthlyActivityMap(allPosts);

  const sortedShops = Object.values(activityMap).sort((a, b) => b.count - a.count);
  rankingList.innerHTML = sortedShops
    .slice(0, 5)
    .map(
      (shop, index) =>
        `<li>#${index + 1} ${escapeHtml(shop.shopName)} (${shop.count} fotos/mes)</li>`
    )
    .join("");

  const filteredPosts = allPosts.filter((post) => {
    const matchesCategory =
      selectedCategory === "TODOS" || post.category === selectedCategory;
    const matchesSearch =
      !query ||
      post.shopName.toLowerCase().includes(query) ||
      post.text.toLowerCase().includes(query) ||
      post.category.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  const rankedPosts = [...filteredPosts].sort((a, b) => {
    const countA = activityMap[a.shopName.trim().toLowerCase()]?.count || 0;
    const countB = activityMap[b.shopName.trim().toLowerCase()]?.count || 0;
    if (countB !== countA) {
      return countB - countA;
    }
    return b.createdAt - a.createdAt;
  });

  if (rankedPosts.length === 0) {
    feedContainer.innerHTML = `<div class="card"><p>No se encontraron resultados para esa búsqueda.</p></div>`;
    return;
  }

  feedContainer.innerHTML = rankedPosts
    .map((post) => {
      const monthlyCount = activityMap[post.shopName.trim().toLowerCase()]?.count || 0;
      const dateLabel = new Date(post.createdAt).toLocaleDateString("es-UY", {
        day: "2-digit",
        month: "short"
      });
      const waMsg = encodeURIComponent(
        `Hola ${post.shopName}, vi tu publicación en Easy Search: "${post.text}"`
      );

      return `
        <article class="card">
          <div class="post-header">
            <div class="shop-info">
              <h4>${escapeHtml(post.shopName)}</h4>
              <span class="shop-meta">${escapeHtml(post.category)} · ${dateLabel}</span>
            </div>
            <span class="activity-badge" title="Fotos publicadas en los últimos 30 días">
              ${monthlyCount} fotos/mes
            </span>
          </div>

          <img class="post-image" src="${post.image}" alt="Producto de ${escapeHtml(post.shopName)}" loading="lazy" />

          <p class="post-text">${escapeHtml(post.text)}</p>

          <div class="post-footer">
            <button class="btn-like" onclick="likePost('${post.id}')">
              Recomendar (${post.likes || 0})
            </button>
            <a class="btn-whatsapp" href="https://wa.me/${post.whatsapp}?text=${waMsg}" target="_blank" rel="noopener">
              WhatsApp
            </a>
          </div>
        </article>
      `;
    })
    .join("");
}

window.likePost = function (postId) {
  const posts = loadPosts();
  const target = posts.find((p) => p.id === postId);
  if (target) {
    target.likes = (target.likes || 0) + 1;
    savePosts(posts);
    renderApp();
  }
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

btnToggleForm.addEventListener("click", () => {
  publishPanel.classList.remove("hidden");
});

btnCancelForm.addEventListener("click", () => {
  publishPanel.classList.add("hidden");
  postForm.reset();
});

filterCategory.addEventListener("change", renderApp);
searchInput.addEventListener("input", renderApp);

postForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const shopName = document.getElementById("shopName").value.trim();
  const shopCategory = document.getElementById("shopCategory").value;
  const postText = document.getElementById("postText").value.trim();
  const shopWhatsapp = document.getElementById("shopWhatsapp").value.replace(/\D/g, "");
  const fileInput = document.getElementById("postImage");

  if (!fileInput.files || !fileInput.files[0]) return;

  const imageData = await readImageAsDataURL(fileInput.files[0]);
  const posts = loadPosts();

  posts.push({
    id: `post-${Date.now()}`,
    shopName,
    category: shopCategory,
    text: postText,
    image: imageData,
    whatsapp: shopWhatsapp,
    likes: 0,
    createdAt: Date.now()
  });

  savePosts(posts);
  postForm.reset();
  publishPanel.classList.add("hidden");
  renderApp();
});

renderApp();
