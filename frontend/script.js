/**
 * POETAS RENACIDXS — App Logic
 * Modular structure, Web Audio API, form helpers, and API integration.
 */

// 1. GLOBAL STATE & CONFIGURATION
const AppState = {
  cart: [],
  whatsappNumber: "573019035576",
  audioCtx: null
};

const API_URL = window.location.origin.startsWith('http') ? `${window.location.origin}/api` : "http://127.0.0.1:8000/api";

function getCookie(name) {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return decodeURIComponent(parts.pop().split(';').shift());
  return '';
}

function apiFetch(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = { ...(options.headers || {}) };
  if (method !== 'GET' && method !== 'HEAD') {
    const csrfToken = getCookie('csrftoken');
    if (csrfToken) headers['X-CSRFToken'] = csrfToken;
  }
  return fetch(url, {
    ...options,
    headers,
    credentials: 'same-origin'
  });
}

// 2. DOM SELECTOR CACHE
const DOM = {
  // Navigation & Layout
  scrollContainer: document.getElementById('scroll-container'),
  navLinks: document.querySelectorAll('.nav-link'),
  allNavLinks: document.querySelectorAll('.nav-link, .navbar-logo'),
  panels: document.querySelectorAll('.panel'),
  menuToggleBtn: document.getElementById('menu-toggle'),
  navLinksEl: document.getElementById('nav-links'),

  // Cart Drawer
  cartDrawer: document.getElementById('cart-drawer'),
  cartToggleBtn: document.getElementById('cart-toggle'),
  closeCartBtn: document.getElementById('close-cart'),
  cartItemsEl: document.getElementById('cart-items'),
  totalPriceEl: document.getElementById('total-price'),
  checkoutBtn: document.getElementById('checkout-btn'),
  addToCartBtns: document.querySelectorAll('.add-to-cart'),

  // Enrollment Modal
  enrollmentModal: document.getElementById('enrollment-modal'),
  inscribirseBtn: document.getElementById('inscribirse-btn'),
  closeEnrollmentBtn: document.getElementById('close-enrollment'),
  enrollmentForm: document.getElementById('enrollment-form'),
  courseSelect: document.getElementById('course-select'),

  // Sign Up Modal
  navSignupBtn: document.getElementById('nav-signup'),
  signupModal: document.getElementById('signup-modal'),
  closeSignupBtn: document.getElementById('close-signup'),
  btnTabUser: document.getElementById('btn-tab-user'),
  btnTabTallerista: document.getElementById('btn-tab-tallerista'),
  signupUserForm: document.getElementById('signup-user-form'),
  signupTalleristaForm: document.getElementById('signup-tallerista-form'),

  // Authentication & Profile
  loginBubbleContainer: document.getElementById('login-bubble-container'),
  closeLoginBubbleBtn: document.getElementById('close-login-bubble'),
  loginBubbleBtn: document.getElementById('login-bubble-btn'),
  loginModal: document.getElementById('login-modal'),
  closeLoginBtn: document.getElementById('close-login'),
  loginForm: document.getElementById('login-form'),

  profileModal: document.getElementById('profile-modal'),
  closeProfileBtn: document.getElementById('close-profile'),
  profileForm: document.getElementById('profile-form'),
  profileTitle: document.getElementById('profile-title'),
  profileName: document.getElementById('profile-name'),
  profilePhone: document.getElementById('profile-phone'),
  profileBio: document.getElementById('profile-bio'),
  profileArtesGroup: document.getElementById('profile-artes-group'),
  profileArtes: document.getElementById('profile-artes'),
  profileTalleristaGroup: document.getElementById('profile-tallerista-group'),
  profileArea: document.getElementById('profile-area'),
  profileExp: document.getElementById('profile-exp'),
  profilePassword: document.getElementById('profile-password'),
  profilePicPreview: document.getElementById('profile-pic-preview'),
  profilePicFile: document.getElementById('profile-pic-file'),
  profileTalleresList: document.getElementById('profile-talleres-list'),
  profileLogoutBtn: document.getElementById('profile-logout-btn'),
};

// 3. UI & MODAL HELPERS
const ModalHelper = {
  open(modal) {
    if (modal) modal.classList.add('open');
  },
  close(modal) {
    if (modal) modal.classList.remove('open');
  },
  bindBackdrop(modal) {
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) ModalHelper.close(modal);
      });
    }
  }
};

const FormHelper = {
  setLoading(button, isLoading, text, originalText) {
    if (!button) return;
    button.disabled = isLoading;
    button.innerHTML = isLoading ? text : originalText;
  }
};

// 4. HORIZONTAL SCROLL & NAVIGATION
const isMobile = () => window.innerWidth <= 768;

function syncScroll() {
  if (isMobile()) {
    document.body.style.height = '';
    DOM.scrollContainer.style.transform = '';
    return;
  }
  const totalWidth = DOM.scrollContainer.scrollWidth;
  document.body.style.height = `${totalWidth - window.innerWidth + window.innerHeight}px`;
}

window.addEventListener('resize', syncScroll);
window.addEventListener('load', syncScroll);
setTimeout(syncScroll, 500);

window.addEventListener('scroll', () => {
  if (isMobile()) return;
  DOM.scrollContainer.style.transform = `translateX(-${window.scrollY}px)`;
});

DOM.menuToggleBtn.addEventListener('click', () => {
  DOM.menuToggleBtn.classList.toggle('open');
  DOM.navLinksEl.classList.toggle('open');
  // Bloquear scroll del cuerpo cuando el menú está abierto
  document.body.style.overflow = DOM.navLinksEl.classList.contains('open') ? 'hidden' : '';
});

DOM.allNavLinks.forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    if (isMobile()) {
      DOM.menuToggleBtn.classList.remove('open');
      DOM.navLinksEl.classList.remove('open');
    }

    const targetId = link.getAttribute('href');
    if (!targetId || targetId === '#' || !targetId.startsWith('#')) return;

    const target = document.querySelector(targetId);
    if (target) {
      const targetScroll = isMobile() ? target.offsetTop - 52 : target.offsetLeft;
      window.scrollTo({ top: targetScroll, behavior: 'smooth' });
    }
  });
});

const activeLinkObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const activeId = entry.target.id;
      DOM.navLinks.forEach(link => {
        link.classList.toggle('active', link.getAttribute('href') === `#${activeId}`);
      });
    }
  });
}, { root: null, threshold: 0.5 });

DOM.panels.forEach(panel => activeLinkObserver.observe(panel));

// 5. AUDIO CHIME SYNTHESIS
function getAudioContext() {
  if (!AppState.audioCtx) {
    AppState.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (AppState.audioCtx.state === 'suspended') {
    AppState.audioCtx.resume();
  }
  return AppState.audioCtx;
}

function playCartSound() {
  try {
    const ctx = getAudioContext();
    const notes = [523.25, 659.25, 783.99];
    const startTime = ctx.currentTime;

    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime + index * 0.08);

      gainNode.gain.setValueAtTime(0.12, startTime + index * 0.08);
      gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + index * 0.08 + 0.3);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(startTime + index * 0.08);
      osc.stop(startTime + index * 0.08 + 0.35);
    });
  } catch (error) {
    console.log("AudioContext exception:", error);
  }
}

// 6. SHOPPING CART LOGIC
DOM.cartToggleBtn.addEventListener('click', () => ModalHelper.open(DOM.cartDrawer));
DOM.closeCartBtn.addEventListener('click', () => ModalHelper.close(DOM.cartDrawer));

document.addEventListener('click', (e) => {
  if (!document.body.contains(e.target)) return;
  if (DOM.cartDrawer.classList.contains('open') &&
      !DOM.cartDrawer.contains(e.target) &&
      e.target !== DOM.cartToggleBtn) {
    ModalHelper.close(DOM.cartDrawer);
  }
});

DOM.cartItemsEl.addEventListener('click', (e) => {
  if (e.target.classList.contains('cart-item-remove')) {
    const index = parseInt(e.target.dataset.index, 10);
    if (!isNaN(index)) {
      AppState.cart.splice(index, 1);
      renderCart();
    }
  }
});

DOM.addToCartBtns.forEach(btn => {
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    const product = btn.dataset.product;
    const price = parseInt(btn.dataset.price, 10);

    AppState.cart.push({ product, price });
    renderCart();
    playCartSound();

    const originalText = btn.innerHTML;
    btn.innerHTML = '[ ✓ Añadido ]';
    btn.style.background = 'var(--white)';
    btn.style.color = 'var(--black)';

    setTimeout(() => {
      btn.innerHTML = originalText;
      btn.style.background = '';
      btn.style.color = '';
    }, 1200);

    ModalHelper.open(DOM.cartDrawer);
  });
});

function renderCart() {
  const cartLength = AppState.cart.length;
  DOM.cartToggleBtn.textContent = `CARRITO (${cartLength})`;

  if (cartLength === 0) {
    DOM.cartItemsEl.innerHTML = '<p class="cart-empty">Tu pedido está vacío.</p>';
    DOM.totalPriceEl.textContent = '0';
    return;
  }

  const total = AppState.cart.reduce((sum, item) => sum + item.price, 0);
  DOM.cartItemsEl.innerHTML = '';
  AppState.cart.forEach((item, i) => {
    const row = document.createElement('div');
    row.className = 'cart-item';

    const info = document.createElement('div');
    info.className = 'cart-item-info';

    const nameEl = document.createElement('div');
    nameEl.className = 'cart-item-name';
    nameEl.textContent = item.product;

    const priceEl = document.createElement('div');
    priceEl.className = 'cart-item-price';
    priceEl.textContent = `$${item.price}`;

    info.appendChild(nameEl);
    info.appendChild(priceEl);

    const removeBtn = document.createElement('button');
    removeBtn.className = 'cart-item-remove';
    removeBtn.dataset.index = String(i);
    removeBtn.textContent = 'Quitar';

    row.appendChild(info);
    row.appendChild(removeBtn);
    DOM.cartItemsEl.appendChild(row);
  });

  DOM.totalPriceEl.textContent = total;
}

DOM.checkoutBtn.addEventListener('click', () => {
  if (AppState.cart.length === 0) return;
  const lines = AppState.cart.map(item => `• ${item.product} — $${item.price}`).join('\n');
  const total = AppState.cart.reduce((sum, item) => sum + item.price, 0);
  const msg = encodeURIComponent(
    `Hola Poetas Renacidxs 👋\n\nQuiero hacer el siguiente pedido:\n\n${lines}\n\n*TOTAL: $${total}*\n\n¿Cómo procedo con el pago?`
  );
  window.open(`https://wa.me/${AppState.whatsappNumber}?text=${msg}`, '_blank');
});

// 7. ENROLLMENT & WORKSHOPS LOGIC
DOM.inscribirseBtn.addEventListener('click', (e) => {
  e.preventDefault();
  ModalHelper.open(DOM.enrollmentModal);
});
DOM.closeEnrollmentBtn.addEventListener('click', () => ModalHelper.close(DOM.enrollmentModal));
ModalHelper.bindBackdrop(DOM.enrollmentModal);

async function loadWorkshops() {
  try {
    const response = await fetch(`${API_URL}/talleres`);
    if (response.ok) {
      const data = await response.json();
      DOM.courseSelect.innerHTML = '<option value="" disabled selected>Selecciona un taller</option>';
      data.forEach(taller => {
        const option = document.createElement('option');
        option.value = taller.id;
        option.textContent = `${taller.titulo} (Dictado por: ${taller.tallerista_nombre}) - $${taller.precio}`;
        DOM.courseSelect.appendChild(option);
      });
    } else {
      DOM.courseSelect.innerHTML = '<option value="" disabled selected>Error al cargar talleres</option>';
    }
  } catch (error) {
    console.error("No se pudo conectar a la API:", error);
    DOM.courseSelect.innerHTML = '<option value="" disabled selected>Servidor inactivo</option>';
  }
}

loadWorkshops();

DOM.enrollmentForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!DOM.enrollmentForm.checkValidity()) {
    DOM.enrollmentForm.reportValidity();
    return;
  }

  const submitBtn = DOM.enrollmentForm.querySelector('.brutalist-submit-btn');
  const originalBtnText = submitBtn.innerHTML;
  FormHelper.setLoading(submitBtn, true, '[ ENVIANDO... ]', originalBtnText);

  const payload = {
    nombre: document.getElementById('student-name').value.trim(),
    email: document.getElementById('student-email').value.trim(),
    telefono: document.getElementById('student-phone').value.trim(),
    taller_id: parseInt(DOM.courseSelect.value),
    _honey: document.getElementById('honey') ? document.getElementById('honey').value : ''
  };

  apiFetch(`${API_URL}/inscripcion`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  })
  .then(res => res.json().then(data => ({ status: res.status, body: data })))
  .then(({ status, body }) => {
    if (status === 200) {
      submitBtn.innerHTML = '[ ¡INSCRITO CON ÉXITO! ]';
      setTimeout(() => {
        DOM.enrollmentForm.reset();
        ModalHelper.close(DOM.enrollmentModal);
        FormHelper.setLoading(submitBtn, false, '', originalBtnText);
      }, 1500);
    } else {
      throw new Error(body.error || "Error al inscribir");
    }
  })
  .catch(() => {
    submitBtn.innerHTML = '[ ERROR. REINTENTAR ]';
    setTimeout(() => FormHelper.setLoading(submitBtn, false, '', originalBtnText), 2000);
  });
});

// 8. SIGN UP MODAL LOGIC
DOM.navSignupBtn.addEventListener('click', (e) => {
  e.preventDefault();
  ModalHelper.open(DOM.signupModal);
});
DOM.closeSignupBtn.addEventListener('click', () => ModalHelper.close(DOM.signupModal));
ModalHelper.bindBackdrop(DOM.signupModal);

DOM.btnTabUser.addEventListener('click', () => {
  DOM.btnTabUser.classList.add('btn--solid');
  DOM.btnTabTallerista.classList.remove('btn--solid');
  DOM.signupUserForm.style.display = 'flex';
  DOM.signupTalleristaForm.style.display = 'none';
});

DOM.btnTabTallerista.addEventListener('click', () => {
  DOM.btnTabTallerista.classList.add('btn--solid');
  DOM.btnTabUser.classList.remove('btn--solid');
  DOM.signupTalleristaForm.style.display = 'flex';
  DOM.signupUserForm.style.display = 'none';
});

DOM.signupUserForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const submitBtn = DOM.signupUserForm.querySelector('.brutalist-submit-btn');
  const originalBtnText = submitBtn.innerHTML;
  FormHelper.setLoading(submitBtn, true, '[ CREANDO... ]', originalBtnText);

  const payload = {
    nombre: document.getElementById('user-name').value.trim(),
    email: document.getElementById('user-email').value.trim(),
    telefono: document.getElementById('user-phone').value.trim(),
    fecha_nacimiento: document.getElementById('user-dob').value,
    biografia: document.getElementById('user-bio').value.trim(),
    artes_favoritas: document.getElementById('user-artes').value.trim(),
    password: document.getElementById('user-password').value
  };

  apiFetch(`${API_URL}/usuario`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  })
  .then(res => res.json().then(data => ({ status: res.status, body: data })))
  .then(({ status, body }) => {
    if (status === 200) {
      submitBtn.innerHTML = '[ REGISTRADO CON ÉXITO ]';
      setTimeout(() => {
        DOM.signupUserForm.reset();
        ModalHelper.close(DOM.signupModal);
        FormHelper.setLoading(submitBtn, false, '', originalBtnText);
      }, 1500);
    } else {
      alert(body.error || "Error al registrar");
      FormHelper.setLoading(submitBtn, false, '', originalBtnText);
    }
  }).catch(() => FormHelper.setLoading(submitBtn, false, '', originalBtnText));
});

DOM.signupTalleristaForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const submitBtn = DOM.signupTalleristaForm.querySelector('.brutalist-submit-btn');
  const originalBtnText = submitBtn.innerHTML;
  FormHelper.setLoading(submitBtn, true, '[ ENVIANDO SOLICITUD... ]', originalBtnText);

  const payload = {
    nombre: document.getElementById('tall-name').value.trim(),
    email: document.getElementById('tall-email').value.trim(),
    telefono: document.getElementById('tall-phone').value.trim(),
    area_formacion: document.getElementById('tall-area').value,
    biografia: document.getElementById('tall-bio').value.trim(),
    anos_experiencia: parseInt(document.getElementById('tall-exp').value),
    password: document.getElementById('tall-password').value
  };

  apiFetch(`${API_URL}/tallerista`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  })
  .then(res => res.json().then(data => ({ status: res.status, body: data })))
  .then(({ status, body }) => {
    if (status === 200) {
      const { password, ...safePayload } = payload;
      fetch("https://formsubmit.co/ajax/poetasrenacidos@gmail.com", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          _subject: `Nueva Solicitud de Tallerista: ${safePayload.nombre}`,
          ...safePayload
        })
      });

      submitBtn.innerHTML = '[ APLICACIÓN ENVIADA ]';
      setTimeout(() => {
        DOM.signupTalleristaForm.reset();
        ModalHelper.close(DOM.signupModal);
        FormHelper.setLoading(submitBtn, false, '', originalBtnText);
      }, 1500);
    } else {
      alert(body.error || "Error al aplicar");
      FormHelper.setLoading(submitBtn, false, '', originalBtnText);
    }
  }).catch(() => FormHelper.setLoading(submitBtn, false, '', originalBtnText));
});

// 9. AUTHENTICATION & PROFILE LOGIC
let tempProfilePicBase64 = "";

DOM.closeLoginBubbleBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  DOM.loginBubbleContainer.style.display = 'none';
});

DOM.loginBubbleBtn.addEventListener('click', () => {
  const session = JSON.parse(localStorage.getItem('poetas_session'));
  if (session) {
    abrirPanelPerfil(session);
  } else {
    ModalHelper.open(DOM.loginModal);
  }
});

DOM.closeLoginBtn.addEventListener('click', () => ModalHelper.close(DOM.loginModal));
ModalHelper.bindBackdrop(DOM.loginModal);

DOM.closeProfileBtn.addEventListener('click', () => ModalHelper.close(DOM.profileModal));
ModalHelper.bindBackdrop(DOM.profileModal);

DOM.loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const submitBtn = DOM.loginForm.querySelector('.brutalist-submit-btn');
  const originalText = submitBtn.innerHTML;
  FormHelper.setLoading(submitBtn, true, '[ VALIDANDO... ]', originalText);

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const rol = DOM.loginForm.querySelector('input[name="login-role"]:checked').value;

  apiFetch(`${API_URL}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, rol })
  })
  .then(res => {
    if (!res.ok) return res.json().then(data => { throw new Error(data.error || "Error"); });
    return res.json();
  })
  .then(userData => {
    localStorage.setItem('poetas_session', JSON.stringify(userData));
    actualizarBurbujaLogin(userData);
    DOM.loginForm.reset();
    ModalHelper.close(DOM.loginModal);
    abrirPanelPerfil(userData);
  })
  .catch(err => {
    alert(err.message || "Error al iniciar sesión");
  })
  .finally(() => FormHelper.setLoading(submitBtn, false, '', originalText));
});

function actualizarBurbujaLogin(userData) {
  if (userData && userData.nombre) {
    const iniciales = userData.nombre.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    DOM.loginBubbleBtn.textContent = iniciales;
    DOM.loginBubbleBtn.style.fontSize = '0.9rem';
    DOM.loginBubbleBtn.title = `Perfil: ${userData.nombre}`;
  } else {
    DOM.loginBubbleBtn.textContent = '👤';
    DOM.loginBubbleBtn.style.fontSize = '1.2rem';
    DOM.loginBubbleBtn.title = "Ingresar a mi cuenta";
  }
}

DOM.profilePicFile.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      alert("Solo se permiten imágenes PNG, JPEG, WEBP o GIF.");
      e.target.value = "";
      return;
    }
    if (file.size > 1_500_000) {
      alert("La imagen supera el tamaño máximo permitido (1.5 MB).");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = function(event) {
      tempProfilePicBase64 = event.target.result;
      DOM.profilePicPreview.src = tempProfilePicBase64;
    };
    reader.readAsDataURL(file);
  }
});

function abrirPanelPerfil(userData) {
  DOM.profileTitle.textContent = userData.rol === 'tallerista' ? 'Perfil Tallerista' : 'Mi Perfil';
  DOM.profileName.value = userData.nombre;
  DOM.profilePhone.value = userData.telefono;
  DOM.profileBio.value = userData.biografia || "";
  DOM.profilePicPreview.src = userData.foto_perfil || "https://via.placeholder.com/80";
  tempProfilePicBase64 = userData.foto_perfil || "";

  if (userData.rol === 'tallerista') {
    DOM.profileArtesGroup.style.display = 'none';
    DOM.profileTalleristaGroup.style.display = 'block';
    DOM.profileArea.value = userData.area_formacion || "";
    DOM.profileExp.value = userData.años_experiencia || 0;
    document.getElementById('profile-talleres-title').textContent = "Talleres que Dictas";
  } else {
    DOM.profileArtesGroup.style.display = 'block';
    DOM.profileTalleristaGroup.style.display = 'none';
    DOM.profileArtes.value = userData.artes_favoritas || "";
    document.getElementById('profile-talleres-title').textContent = "Mis Talleres Inscritos";
  }

  DOM.profileTalleresList.innerHTML = "";
  if (userData.talleres && userData.talleres.length > 0) {
    userData.talleres.forEach(t => {
      const div = document.createElement('div');
      div.className = 'profile-taller-card';

      const titleEl = document.createElement('strong');
      titleEl.className = 'profile-taller-title';
      titleEl.textContent = t.titulo;

      const metaEl = document.createElement('span');
      metaEl.className = 'profile-taller-meta';
      metaEl.textContent = `Lugar: ${t.lugar} | Horario: ${t.horario}`;

      div.appendChild(titleEl);
      div.appendChild(metaEl);
      DOM.profileTalleresList.appendChild(div);
    });
  } else {
    DOM.profileTalleresList.innerHTML = `<p style="font-size:0.8rem; color:#aaa; font-style:italic;">No hay talleres registrados en este momento.</p>`;
  }

  ModalHelper.open(DOM.profileModal);
}

DOM.profileForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const session = JSON.parse(localStorage.getItem('poetas_session'));
  if (!session) return;

  const submitBtn = DOM.profileForm.querySelector('.brutalist-submit-btn');
  const originalText = submitBtn.innerHTML;
  FormHelper.setLoading(submitBtn, true, '[ GUARDANDO... ]', originalText);

  let payload = {};
  let url = "";

  if (session.rol === 'tallerista') {
    url = `${API_URL}/perfil/tallerista/${session.id}`;
    payload = {
      nombre_completo: DOM.profileName.value.trim(),
      telefono: DOM.profilePhone.value.trim(),
      area_formacion: DOM.profileArea.value.trim(),
      biografia: DOM.profileBio.value.trim(),
      años_experiencia: parseInt(DOM.profileExp.value) || 0,
      foto_perfil: tempProfilePicBase64
    };
  } else {
    url = `${API_URL}/perfil/usuario/${session.id}`;
    payload = {
      nombre: DOM.profileName.value.trim(),
      telefono: DOM.profilePhone.value.trim(),
      biografia: DOM.profileBio.value.trim(),
      artes_favoritas: DOM.profileArtes.value.trim(),
      foto_perfil: tempProfilePicBase64
    };
  }

  const newPass = DOM.profilePassword.value;
  if (newPass) payload.password = newPass;

  apiFetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  })
  .then(res => {
    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem('poetas_session');
      actualizarBurbujaLogin(null);
      ModalHelper.close(DOM.profileModal);
      ModalHelper.open(DOM.loginModal);
      throw new Error("Tu sesión expiró o no es válida. Por favor inicia sesión de nuevo.");
    }
    if (!res.ok) return res.json().then(data => { throw new Error(data.error || "Error"); });
    return res.json();
  })
  .then(updatedUserData => {
    localStorage.setItem('poetas_session', JSON.stringify(updatedUserData));
    actualizarBurbujaLogin(updatedUserData);
    alert("¡Perfil actualizado con éxito!");
    DOM.profilePassword.value = "";
    ModalHelper.close(DOM.profileModal);
  })
  .catch(err => alert(err.message || "Error al actualizar perfil"))
  .finally(() => FormHelper.setLoading(submitBtn, false, '', originalText));
});

DOM.profileLogoutBtn.addEventListener('click', () => {
  apiFetch(`${API_URL}/logout`, { method: "POST" }).catch(() => {});
  localStorage.removeItem('poetas_session');
  actualizarBurbujaLogin(null);
  ModalHelper.close(DOM.profileModal);
});

async function syncServerSession() {
  const localSession = JSON.parse(localStorage.getItem('poetas_session'));
  if (localSession) {
    actualizarBurbujaLogin(localSession);
  }
  try {
    const res = await apiFetch(`${API_URL}/me`);
    if (res.ok) {
      const serverUser = await res.json();
      localStorage.setItem('poetas_session', JSON.stringify(serverUser));
      actualizarBurbujaLogin(serverUser);
    } else if (res.status === 401 && localSession) {
      localStorage.removeItem('poetas_session');
      actualizarBurbujaLogin(null);
    }
  } catch (err) {
    // Keep local UI state if server is unreachable
  }
}

syncServerSession();

