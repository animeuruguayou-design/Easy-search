// ============================================================
// 1. PEGÁ ACÁ TU CONFIGURACIÓN DE FIREBASE (Console > Project Settings)
// ============================================================
const firebaseConfig = {
  apiKey: "TU_API_KEY",
  authDomain: "TU_PROYECTO.firebaseapp.com",
  projectId: "TU_PROYECTO",
  storageBucket: "TU_PROYECTO.appspot.com",
  messagingSenderId: "TU_SENDER_ID",
  appId: "TU_APP_ID"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// Guardamos en el celular solo el ID del perfil propio para mantener la sesión
const LOCAL_PROFILE_ID_KEY = "easy_search_my_profile_id";
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// Estado en memoria sincronizado en tiempo real con la nube
let allProfiles = {};
let allPosts = [];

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

function getMyProfileId() {
  return localStorage.getItem(LOCAL_PROFILE_ID_KEY) || "";
}

function slugify(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function buildGoogleMapsUrl(profile) {
  if (profile.mapsUrl && profile.mapsUrl.startsWith("http")) {
    return profile.mapsUrl;
  }
  const query = encodeURIComponent(`${profile.name} ${profile.address || "Paysandú Uruguay"}`);
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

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

// ============================================================
// 2. ESCUCHA EN TIEMPO REAL DEL BACKEND REAL (FIRESTORE)
// ============================================================
db.collection("profiles").onSnapshot((snapshot) => {
  const loaded = {};
  snapshot.forEach((doc) => {
    loaded[doc.id] = { id: doc.id, ...doc.data() };
  });
  allProfiles = loaded;
  updateSessionUI();
  renderCurrentView();
});

db.collection("posts")
  .orderBy("createdAt", "desc")
  .onSnapshot((snapshot) => {
    const loaded = [];
    snapshot.forEach((doc) => {
      loaded.push({ id: doc.id, ...doc.data() });
    });
    allPosts = loaded;
    renderCurrentView();
  });

function renderCurrentView() {
  const openProfileId = shopProfileView.dataset.currentProfile;
  if (!shopProfileView.classList.contains("hidden") && openProfileId) {
    openShopProfile(openProfileId, false);
  } else {
    renderFeed();
  }
}

function updateSessionUI() {
  const myId = getMyProfileId();
  const me = allProfiles[myId];

  if (me) {
    sessionBar.classList.remove("hidden");
    sessionBar.innerHTML = `
      <span>Perfil activo: <strong>${escapeHtml(me.name)}</strong></span>
      <button class="btn-secondary" style="padding:4px 8px;font-size:0.75rem;" onclick="openShopProfile('${me.id}')">Ver mi perfil</button>
    `;
    btnAccount.textContent = "Editar Perfil";
  } else {
    sessionBar.classList.add("hidden");
    btnAccount.textContent = "Crear Perfil";
  }
}

function renderPostCard(post, profile, monthlyCount) {
  const dateLabel = new Date(post.createdAt).toLocaleDateString("es-UY", {
    day: "2-digit",
    month: "short"
  });
  const mapsUrl = buildGoogleMapsUrl(profile);
  const waMsg = encodeURIComponent(
    `Hola ${profile.name}, vi tu publicación en Easy Search Paysandú: "${post.text}"`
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
          <button class="shop-link-btn" onclick="openShopProfile('${profile.id}')">
            ${escapeHtml(profile.name)}
          </button>
          <span class="shop-meta">${escapeHtml(profile.category)} · ${escapeHtml(profile.address)} · ${dateLabel}</span>
        </div>
        <span class="activity-badge">${monthlyCount} pub/mes</span>
      </div>

      <img class="post-image" src="${post.image}" alt="${escapeHtml(profile.name)}" loading="lazy" />
      <p class="post-text">${escapeHtml(post.text)}</p>

      <div class="post-actions">
        <button class="btn-comment-toggle" onclick="toggleComments('${post.id}')">
          Comentar (${comments.length})
        </button>
        <a class="btn-link btn-maps" href="${mapsUrl}" target="_blank" rel="noopener">
          ★ Estrellas Maps
        </a>
        <a class="btn-link btn-whatsapp" href="https://wa.me/${profile.whatsapp}?text=${waMsg}" target="_blank" rel="noopener">
          WhatsApp
        </a>
      </div>

      <div id="comments-${post.id}" class="comments-box hidden">
        <ul class="comment-list">${commentsHtml}</ul>
        <form class="comment-form" onsubmit="submitComment(event, '${post.id}')">
          <input type="text" id="input-comment-${post.id}" placeholder="Escribí una consulta o comentario..." required />
          <button type="submit" class="btn-primary">Enviar</button>
        </form>
      </div>
    </article>
  `;
}

function renderFeed() {
  shopProfileView.classList.add("hidden");
  shopProfileView.dataset.currentProfile = "";
  mainFeedView.classList.remove("hidden");

  const counts = getMonthlyCounts(allPosts);
  const selectedCategory = filterCategory.value;
  const query = searchInput.value.trim().toLowerCase();

  // Ranking real de perfiles más activos en Paysandú
  const sortedProfileIds = Object.keys(allProfiles).sort(
    (a, b) => (counts[b] || 0) - (counts[a] || 0)
  );

  if (sortedProfileIds.length === 0) {
    rankingList.innerHTML = `<li>Sé el primero en crear tu perfil en Paysandú</li>`;
  } else {
    rankingList.innerHTML = sortedProfileIds
      .slice(0, 8)
      .map((id, idx) => {
        const p = allProfiles[id];
        const c = counts[id] || 0;
        return `<li><button onclick="openShopProfile('${id}')">#${idx + 1} ${escapeHtml(p.name)} (${c}/mes)</button></li>`;
      })
      .join("");
  }

  const filtered = allPosts.filter((post) => {
    const profile = allProfiles[post.shopId];
    if (!profile) return false;
    const matchCat = selectedCategory === "TODOS" || profile.category === selectedCategory;
    const matchSearch =
      !query ||
      profile.name.toLowerCase().includes(query) ||
      profile.address.toLowerCase().includes(query) ||
      profile.category.toLowerCase().includes(query) ||
      (profile.bio || "").toLowerCase().includes(query) ||
      post.text.toLowerCase().includes(query);
    return matchCat && matchSearch;
  });

  // Prioridad por cantidad de publicaciones en los últimos 30 días
  filtered.sort((a, b) => {
    const diff = (counts[b.shopId] || 0) - (counts[a.shopId] || 0);
    return diff !== 0 ? diff : b.createdAt - a.createdAt;
  });

  if (filtered.length === 0) {
    feedContainer.innerHTML = `
      <div class="card">
        <p>Todavía no hay publicaciones en esta categoría. ¡Creá tu perfil y publicá gratis para aparecer primero en Paysandú!</p>
      </div>`;
    return;
  }

  feedContainer.innerHTML = filtered
    .map((post) => {
      const profile = allProfiles[post.shopId];
      return renderPostCard(post, profile, counts[post.shopId] || 0);
    })
    .join("");
}

window.openShopProfile = function (profileId, scrollToTop = true) {
  const profile = allProfiles[profileId];
  if (!profile) return;

  const counts = getMonthlyCounts(allPosts);
  const profilePosts = allPosts
    .filter((p) => p.shopId === profileId)
    .sort((a, b) => b.createdAt - a.createdAt);

  const mapsUrl = buildGoogleMapsUrl(profile);
  const waMsg = encodeURIComponent(`Hola ${profile.name}, te contacto desde Easy Search Paysandú.`);

  mainFeedView.classList.add("hidden");
  publishPanel.classList.add("hidden");
  profileFormPanel.classList.add("hidden");
  shopProfileView.classList.remove("hidden");
  shopProfileView.dataset.currentProfile = profileId;

  shopProfileView.innerHTML = `
    <div style="margin-bottom:10px;">
      <button class="btn-secondary" onclick="renderFeed()">← Volver al muro de Paysandú</button>
    </div>

    <section class="card profile-header-card">
      <div class="profile-title-row">
        <h2>${escapeHtml(profile.name)}</h2>
        <span class="activity-badge">${counts[profile.id] || 0} pub/mes</span>
      </div>
      <span class="shop-meta">${escapeHtml(profile.category)} · ${escapeHtml(profile.address)}</span>
      <p class="profile-bio">${escapeHtml(profile.bio || "Perfil activo en Easy Search Paysandú.")}</p>

      <div class="maps-cta-banner">
        <strong>Visibilidad y recomendaciones en Google Maps Paysandú</strong>
        Tocá el botón amarillo para buscar o dejar estrellas en Google Maps y ayudar a que más vecinos lo encuentren.
      </div>

      <div class="post-actions">
        <a class="btn-link btn-maps" href="${mapsUrl}" target="_blank" rel="noopener">
          ★ Poner estrellas en Google Maps
        </a>
        <a class="btn-link btn-whatsapp" href="https://wa.me/${profile.whatsapp}?text=${waMsg}" target="_blank" rel="noopener">
          Contactar WhatsApp
        </a>
      </div>
    </section>

    <h3 style="margin:12px 0 8px;font-size:0.95rem;">Publicaciones reales de ${escapeHtml(profile.name)} (${profilePosts.length})</h3>
    ${
      profilePosts.length
        ? profilePosts.map((p) => renderPostCard(p, profile, counts[profile.id] || 0)).join("")
        : `<div class="card"><p>Este perfil aún no subió publicaciones.</p></div>`
    }
  `;

  if (scrollToTop) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
};

window.toggleComments = function (postId) {
  const box = document.getElementById(`comments-${postId}`);
  if (box) box.classList.toggle("hidden");
};

window.submitComment = async function (event, postId) {
  event.preventDefault();
  const input = document.getElementById(`input-comment-${postId}`);
  const text = input.value.trim();
  if (!text) return;

  const me = allProfiles[getMyProfileId()];
  const authorName = me ? me.name : "Vecino de Paysandú";

  await db
    .collection("posts")
    .doc(postId)
    .update({
      comments: firebase.firestore.FieldValue.arrayUnion({
        author: authorName,
        text,
        createdAt: Date.now()
      })
    });

  input.value = "";
};

// ============================================================
// 3. COMPRESIÓN AUTOMÁTICA DE IMAGEN PARA BASE DE DATOS GRATUITA
// ============================================================
function compressImageFile(file, maxWidth = 720, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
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

// Eventos
btnHome.addEventListener("click", renderFeed);

btnAccount.addEventListener("click", () => {
  publishPanel.classList.add("hidden");
  profileFormPanel.classList.toggle("hidden");

  const current = allProfiles[getMyProfileId()];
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

profileForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("btnSaveProfile");
  btn.disabled = true;
  btn.textContent = "Guardando...";

  try {
    const name = document.getElementById("profName").value.trim();
    const id = getMyProfileId() || `${slugify(name)}-${Date.now().toString().slice(-4)}`;

    const profileData = {
      name,
      category: document.getElementById("profCategory").value,
      address: document.getElementById("profAddress").value.trim(),
      whatsapp: document.getElementById("profWhatsapp").value.replace(/\D/g, ""),
      mapsUrl: document.getElementById("profMapsUrl").value.trim(),
      bio: document.getElementById("profBio").value.trim(),
      updatedAt: Date.now()
    };

    await db.collection("profiles").doc(id).set(profileData, { merge: true });
    localStorage.setItem(LOCAL_PROFILE_ID_KEY, id);

    profileFormPanel.classList.add("hidden");
    updateSessionUI();
    renderFeed();
  } catch (err) {
    alert("Error al guardar el perfil. Revisá la configuración de Firebase.");
    console.error(err);
  } finally {
    btn.disabled = false;
    btn.textContent = "Guardar Perfil Real";
  }
});

btnToggleForm.addEventListener("click", () => {
  if (!getMyProfileId()) {
    alert("Primero creá tu perfil para que la gente de Paysandú sepa quién sos y pueda contactarte.");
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
  const shopId = getMyProfileId();
  if (!shopId) return;

  const fileInput = document.getElementById("postImage");
  if (!fileInput.files || !fileInput.files[0]) return;

  const btn = document.getElementById("btnSubmitPost");
  btn.disabled = true;
  btn.textContent = "Publicando...";

  try {
    const compressedImage = await compressImageFile(fileInput.files[0]);

    await db.collection("posts").add({
      shopId,
      text: document.getElementById("postText").value.trim(),
      image: compressedImage,
      comments: [],
      createdAt: Date.now()
    });

    postForm.reset();
    publishPanel.classList.add("hidden");
  } catch (err) {
    alert("No se pudo publicar. Verificá tu conexión y Firebase.");
    console.error(err);
  } finally {
    btn.disabled = false;
    btn.textContent = "Publicar ahora";
  }
});

filterCategory.addEventListener("change", renderFeed);
searchInput.addEventListener("input", renderFeed);
