const STORAGE_KEY = "perfume-catalog-demo-v1";

const initialProducts = [
  { id: "1", name: "Essência Floral", brand: "Marca exemplo", price: "R$ 159,90", category: "Feminino", description: "Fragrância floral suave para o dia a dia.", available: true, image: "" },
  { id: "2", name: "Madeira Intensa", brand: "Marca exemplo", price: "R$ 189,90", category: "Masculino", description: "Notas amadeiradas e marcantes.", available: true, image: "" },
  { id: "3", name: "Cítrico Leve", brand: "Marca exemplo", price: "R$ 139,90", category: "Unissex", description: "Perfume fresco com notas cítricas.", available: false, image: "" }
];

let products = loadProducts();
let pendingImage = "";

const catalogView = document.querySelector("#catalog-view");
const adminLogin = document.querySelector("#admin-login");
const adminView = document.querySelector("#admin-view");
const form = document.querySelector("#product-form");

document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
document.querySelector("#search").addEventListener("input", renderCatalog);
document.querySelector("#login-form").addEventListener("submit", login);
document.querySelector("#logout").addEventListener("click", () => { sessionStorage.removeItem("demo-admin"); showView("catalog"); });
document.querySelector("#photo").addEventListener("change", handleImage);
document.querySelector("#cancel-edit").addEventListener("click", resetForm);
form.addEventListener("submit", saveProduct);

function loadProducts() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || initialProducts; }
  catch { return initialProducts; }
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
}

function showView(view) {
  catalogView.hidden = true;
  adminLogin.hidden = true;
  adminView.hidden = true;
  if (view === "admin") {
    if (sessionStorage.getItem("demo-admin")) {
      adminView.hidden = false;
      renderAdmin();
    } else adminLogin.hidden = false;
  } else {
    catalogView.hidden = false;
    renderCatalog();
  }
}

function login(event) {
  event.preventDefault();
  if (document.querySelector("#password").value !== "demo") return alert("Nesta prévia, use a senha: demo");
  sessionStorage.setItem("demo-admin", "1");
  document.querySelector("#password").value = "";
  showView("admin");
}

function renderCatalog() {
  const term = document.querySelector("#search").value.toLowerCase();
  const list = products.filter(p => [p.name, p.brand, p.category, p.description].join(" ").toLowerCase().includes(term));
  document.querySelector("#catalog").innerHTML = list.map(p => `
    <article class="card ${p.available ? "" : "unavailable"}">
      ${p.image ? `<img src="${p.image}" alt="${escapeHtml(p.name)}">` : `<div class="placeholder"><span aria-hidden="true">📷</span><br>Foto do perfume</div>`}
      <h2>${escapeHtml(p.name)}</h2>
      <p>${escapeHtml(p.brand)} · ${escapeHtml(p.category)}</p>
      <p>${escapeHtml(p.description)}</p>
      <strong>${escapeHtml(p.price)}</strong><br>
      ${p.available ? `<p class="status"><span aria-hidden="true">🟢</span> Disponível</p><a class="whatsapp" href="https://wa.me/5500000000000?text=${encodeURIComponent(`Olá! Tenho interesse no perfume ${p.name}.`)}" target="_blank" rel="noreferrer"><span aria-hidden="true">💬</span> Consultar no WhatsApp</a>` : `<p class="status"><span aria-hidden="true">🔴</span> Indisponível</p>`}
    </article>`).join("");
  document.querySelector("#empty-catalog").hidden = list.length > 0;
}

function renderAdmin() {
  document.querySelector("#admin-list").innerHTML = products.map(p => `
    <div class="admin-item">
      <div><strong>${escapeHtml(p.name)}</strong><br><small>${escapeHtml(p.price)} · ${p.available ? "🟢 Disponível" : "🔴 Indisponível"}</small></div>
      <div><button type="button" onclick="editProduct('${p.id}')"><span aria-hidden="true">✏️</span> Editar</button><button type="button" onclick="removeProduct('${p.id}')"><span aria-hidden="true">🗑️</span> Excluir</button></div>
    </div>`).join("") || "<p>Nenhum perfume cadastrado.</p>";
}

async function handleImage(event) {
  const file = event.target.files[0];
  if (!file) return;
  if (file.size > 15 * 1024 * 1024) return alert("Escolha uma imagem menor que 15 MB.");
  try {
    const result = await optimizeImage(file, 900, .82);
    pendingImage = result.dataUrl;
    const status = document.querySelector("#image-status");
    status.hidden = false;
    status.textContent = `Imagem preparada automaticamente: ${formatBytes(file.size)} → ${formatBytes(result.size)} · WebP · ${result.width} × ${result.height}px`;
    const preview = document.querySelector("#image-preview");
    preview.src = pendingImage;
    preview.hidden = false;
  } catch {
    alert("Não foi possível ler esta imagem. Tente JPG, PNG ou WebP.");
  }
}

async function optimizeImage(file, maxSide, quality) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  canvas.getContext("2d").drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", quality));
  const dataUrl = await new Promise(resolve => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsDataURL(blob); });
  return { dataUrl, size: blob.size, width, height };
}

function saveProduct(event) {
  event.preventDefault();
  const id = document.querySelector("#product-id").value || crypto.randomUUID();
  const previous = products.find(p => p.id === id);
  const product = {
    id,
    name: document.querySelector("#name").value.trim(),
    brand: document.querySelector("#brand").value.trim(),
    price: document.querySelector("#price").value.trim(),
    category: document.querySelector("#category").value,
    description: document.querySelector("#description").value.trim(),
    available: document.querySelector("#available").checked,
    image: pendingImage || previous?.image || ""
  };
  products = previous ? products.map(p => p.id === id ? product : p) : [product, ...products];
  try { persist(); } catch { return alert("A imagem ficou grande demais para esta demonstração. Tente outra foto."); }
  resetForm();
  renderAdmin();
  alert("Perfume salvo. Na versão final, o site seria publicado automaticamente.");
}

window.editProduct = id => {
  const p = products.find(item => item.id === id);
  document.querySelector("#product-id").value = p.id;
  document.querySelector("#name").value = p.name;
  document.querySelector("#brand").value = p.brand;
  document.querySelector("#price").value = p.price;
  document.querySelector("#category").value = p.category;
  document.querySelector("#description").value = p.description;
  document.querySelector("#available").checked = p.available;
  pendingImage = p.image;
  const preview = document.querySelector("#image-preview");
  preview.src = p.image; preview.hidden = !p.image;
  document.querySelector("#form-title").innerHTML = '<span aria-hidden="true">✏️</span> Editar perfume';
  document.querySelector("#cancel-edit").hidden = false;
  form.scrollIntoView({ behavior: "smooth" });
};

window.removeProduct = id => {
  if (!confirm("Excluir este perfume?")) return;
  products = products.filter(p => p.id !== id);
  persist(); renderAdmin();
};

function resetForm() {
  form.reset();
  document.querySelector("#product-id").value = "";
  document.querySelector("#available").checked = true;
  document.querySelector("#form-title").innerHTML = '<span aria-hidden="true">➕</span> Adicionar perfume';
  document.querySelector("#cancel-edit").hidden = true;
  document.querySelector("#image-preview").hidden = true;
  document.querySelector("#image-status").hidden = true;
  pendingImage = "";
}

function formatBytes(bytes) { return bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`; }
function escapeHtml(value = "") { return value.replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char])); }

renderCatalog();
