/* =========================================
   VARIABLES GLOBALES
   ========================================= */
let MENU_DATA = [];
let carrito = JSON.parse(localStorage.getItem('carrito')) || {};
let itemEnPersonalizacion = null;
let clienteData = null;
let costoEnvioActual = 0;

const captchas = { login: 0, register: 0, pedido: 0 };

/* =========================================
   HELPERS
   ========================================= */
function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

function validarPassword(pass) {
    return /^(?=(?:.*[A-Za-z]){4})(?=(?:.*\d){2})[A-Za-z0-9]{6}$/.test(pass);
}

/* =========================================
   SISTEMA DE ALERTAS PREMIUM
   ========================================= */
function appAlert(mensaje, titulo = 'Aviso', tipo = 'info') {
    return new Promise((resolve) => {
        const cfg = {
            success:  { icon: 'fa-circle-check',         color: 'var(--verde)' },
            error:    { icon: 'fa-circle-xmark',         color: '#d9534f' },
            warning:  { icon: 'fa-triangle-exclamation', color: 'var(--dorado)' },
            info:     { icon: 'fa-circle-info',          color: 'var(--dorado)' },
            question: { icon: 'fa-circle-question',      color: 'var(--dorado)' }
        }[tipo] || { icon: 'fa-circle-info', color: 'var(--dorado)' };

        const overlay = document.createElement('div');
        overlay.className = 'app-modal-overlay';
        overlay.innerHTML = `
            <div class="app-modal-card">
                <div class="app-modal-icon" style="background:${cfg.color}18; color:${cfg.color};">
                    <i class="fa-solid ${cfg.icon}"></i>
                </div>
                <h3 class="app-modal-title">${esc(titulo)}</h3>
                <p class="app-modal-message">${esc(mensaje)}</p>
                <div class="app-modal-actions">
                    <button class="btn btn-primary full-width" id="am-ok">Aceptar</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
        setTimeout(() => overlay.classList.add('visible'), 10);

        const cerrar = () => {
            overlay.classList.remove('visible');
            setTimeout(() => { overlay.remove(); resolve(true); }, 250);
        };
        overlay.querySelector('#am-ok').onclick = cerrar;
        overlay.onclick = (e) => { if (e.target === overlay) cerrar(); };
    });
}

function appConfirm(mensaje, titulo = '¿Estás seguro?', tipo = 'question') {
    return new Promise((resolve) => {
        const cfg = {
            warning: { icon: 'fa-triangle-exclamation', color: 'var(--dorado)' },
            question:{ icon: 'fa-circle-question',      color: 'var(--dorado)' },
            danger:  { icon: 'fa-trash-can',            color: '#d9534f' }
        }[tipo] || { icon: 'fa-circle-question', color: 'var(--dorado)' };

        const overlay = document.createElement('div');
        overlay.className = 'app-modal-overlay';
        overlay.innerHTML = `
            <div class="app-modal-card">
                <div class="app-modal-icon" style="background:${cfg.color}18; color:${cfg.color};">
                    <i class="fa-solid ${cfg.icon}"></i>
                </div>
                <h3 class="app-modal-title">${esc(titulo)}</h3>
                <p class="app-modal-message">${esc(mensaje)}</p>
                <div class="app-modal-actions">
                    <button class="btn btn-secondary" id="am-cancel">Cancelar</button>
                    <button class="btn btn-primary" id="am-ok">Aceptar</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
        setTimeout(() => overlay.classList.add('visible'), 10);

        const cerrar = (res) => {
            overlay.classList.remove('visible');
            setTimeout(() => { overlay.remove(); resolve(res); }, 250);
        };
        overlay.querySelector('#am-ok').onclick = () => cerrar(true);
        overlay.querySelector('#am-cancel').onclick = () => cerrar(false);
        overlay.onclick = (e) => { if (e.target === overlay) cerrar(false); };
    });
}

function appToast(mensaje, tipo = 'success') {
    const cfg = {
        success: { icon: 'fa-circle-check',         color: 'var(--verde)' },
        error:   { icon: 'fa-circle-xmark',         color: '#d9534f' },
        warning: { icon: 'fa-triangle-exclamation', color: 'var(--dorado)' },
        info:    { icon: 'fa-circle-info',          color: 'var(--dorado)' }
    }[tipo] || { icon: 'fa-circle-check', color: 'var(--verde)' };

    const toast = document.createElement('div');
    toast.className = 'app-toast ' + (tipo !== 'success' ? tipo : '');
    toast.innerHTML = `<i class="fa-solid ${cfg.icon}"></i><span>${esc(mensaje)}</span>`;
    document.body.appendChild(toast);
    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 500);
    }, 2800);
}

/* =========================================
   INICIALIZACIÓN
   ========================================= */
window.onload = function() {
    if (localStorage.getItem('darkMode') === 'true') {
        document.body.classList.add('dark-mode');
        if (document.getElementById('theme-btn')) {
            document.getElementById('theme-btn').innerHTML = '<i class="fa-solid fa-sun"></i>';
        }
    }

    // Fecha mínima de reservación = hoy
    const fechaInput = document.getElementById('res-fecha');
    if (fechaInput) {
        const hoy = new Date();
        const yyyy = hoy.getFullYear();
        const mm = String(hoy.getMonth() + 1).padStart(2, '0');
        const dd = String(hoy.getDate()).padStart(2, '0');
        fechaInput.min = `${yyyy}-${mm}-${dd}`;
    }

    checkSession();
    if (document.getElementById('contenedor-menu')) fetchMenu();
    if (document.getElementById('cart-count')) actualizarBotonCarrito();
};

/* ============ HAMBURGUESA ============ */
function toggleHamburger(abrir) {
    const drawer = document.getElementById('drawer-menu');
    const overlay = document.getElementById('drawer-overlay');
    if (!drawer || !overlay) return;
    if (abrir) {
        drawer.classList.add('open');
        overlay.classList.add('open');
        document.body.style.overflow = 'hidden';
    } else {
        drawer.classList.remove('open');
        overlay.classList.remove('open');
        document.body.style.overflow = '';
    }
}

/* ============ CAPTCHA ============ */
function generarCaptcha(tipo) {
    const a = Math.floor(Math.random() * 9) + 1;
    const b = Math.floor(Math.random() * 9) + 1;
    captchas[tipo] = a + b;
    const p = document.getElementById(`captcha-${tipo}-pregunta`);
    const r = document.getElementById(`captcha-${tipo}-respuesta`);
    if (p) p.innerText = `${a} + ${b} = ?`;
    if (r) r.value = '';
}

function validarCaptcha(tipo) {
    const input = document.getElementById(`captcha-${tipo}-respuesta`);
    if (!input) return true;
    const valor = parseInt(input.value, 10);
    if (isNaN(valor) || valor !== captchas[tipo]) {
        appAlert("La respuesta de verificación no es correcta.\n\nVuelve a intentarlo.", "Verificación incorrecta", "error");
        generarCaptcha(tipo);
        return false;
    }
    return true;
}

/* ============ TEMA Y CONTRASEÑA ============ */
function toggleTheme() {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    const btn = document.getElementById('theme-btn');
    if (btn) btn.innerHTML = isDark ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
    localStorage.setItem('darkMode', isDark);
}

function togglePassword(inputId, icon) {
    const input = document.getElementById(inputId);
    if (!input) return;
    if (input.type === 'password') {
        input.type = 'text';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    } else {
        input.type = 'password';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    }
}

function mostrarOtraColonia() {
    const select = document.getElementById('reg-colonia');
    const grupoOtra = document.getElementById('grupo-otra-colonia');
    const inputOtra = document.getElementById('reg-otra-colonia');
    if (!select || !grupoOtra || !inputOtra) return;
    if (select.value === 'Otra') {
        grupoOtra.classList.remove('hidden');
        inputOtra.required = true;
    } else {
        grupoOtra.classList.add('hidden');
        inputOtra.required = false;
        inputOtra.value = '';
    }
}

/* ============ SESIÓN ============ */
async function checkSession() {
    try {
        const res = await fetch('api/clientes.php?action=check_session', { credentials: 'include' });
        const text = await res.text();
        let data;
        try { data = JSON.parse(text); } catch (err) {
            console.error("PHP Error en check_session:", text);
            return;
        }

        if (data.logged_in) {
            clienteData = data;
            if (document.getElementById('auth-guest')) {
                document.getElementById('auth-guest').classList.add('hidden');
                document.getElementById('auth-user').classList.remove('hidden');
                if (document.getElementById('user-name-display')) {
                    document.getElementById('user-name-display').innerText = data.nombre;
                }
                if (document.getElementById('lealtad-container')) cargarLealtad();
            }
        } else {
            clienteData = null;
            if (document.getElementById('auth-guest')) {
                document.getElementById('auth-guest').classList.remove('hidden');
                document.getElementById('auth-user').classList.add('hidden');
                const init = document.getElementById('auth-initial-view');
                const formLogin = document.getElementById('form-login');
                const formReg = document.getElementById('form-register');
                if (init) init.classList.remove('hidden');
                if (formLogin) formLogin.classList.add('hidden');
                if (formReg) formReg.classList.add('hidden');
            }
        }
    } catch (e) {
        console.error("Error de sesión:", e);
    }
}

async function loginCliente() {
    if (!validarCaptcha('login')) return;

    const tel = document.getElementById('log-tel').value;
    const pass = document.getElementById('log-pass').value;
    if (!tel || !pass) return appAlert("Por favor ingresa tu teléfono y contraseña.", "Campos vacíos", "warning");

    if (!validarPassword(pass)) {
        return appAlert(
            "La contraseña debe tener exactamente 4 letras y 2 números.\n\nEjemplos válidos:\n• Abcd12\n• 12Abcd\n• a1b2c3",
            "Formato de contraseña inválido",
            "warning"
        );
    }

    try {
        const res = await fetch('api/clientes.php?action=login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ telefono: tel, password: pass }),
            credentials: 'include'
        });
        const text = await res.text();
        let data;
        try { data = JSON.parse(text); } catch (err) {
            return appAlert("Hubo un problema en el servidor. Intenta más tarde.", "Error del servidor", "error");
        }

        if (data.success) {
            const destino = localStorage.getItem('redir_after_login');
            localStorage.removeItem('redir_after_login');
            window.location.href = destino || 'login.html';
        } else {
            appAlert(data.error || "No pudimos iniciar sesión.", "Error", "error");
            generarCaptcha('login');
        }
    } catch (e) {
        appAlert("No pudimos conectar con el servidor.\n\nVerifica tu conexión.", "Sin conexión", "error");
    }
}

async function registerCliente() {
    if (!validarCaptcha('register')) return;

    let coloniaFinal = document.getElementById('reg-colonia').value;
    if (coloniaFinal === 'Otra') {
        coloniaFinal = document.getElementById('reg-otra-colonia').value.trim();
        if (!coloniaFinal) return appAlert("Por favor escribe el nombre de tu colonia.", "Falta información", "warning");
    }

    const passValue = document.getElementById('reg-pass').value;
    if (!validarPassword(passValue)) {
        return appAlert(
            "La contraseña debe tener exactamente 4 letras y 2 números.\n\nEjemplos válidos:\n• Abcd12\n• 12Abcd\n• a1b2c3",
            "Formato de contraseña inválido",
            "warning"
        );
    }

    const payload = {
        nombre: document.getElementById('reg-nombre').value,
        telefono: document.getElementById('reg-tel').value,
        password: passValue,
        colonia: coloniaFinal,
        calle: document.getElementById('reg-calle').value,
        numero: document.getElementById('reg-num').value,
        interior: document.getElementById('reg-int').value,
        referencias: document.getElementById('reg-ref').value
    };

    try {
        const res = await fetch('api/clientes.php?action=register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            credentials: 'include'
        });
        const text = await res.text();
        let data;
        try { data = JSON.parse(text); } catch (err) {
            return appAlert("Hubo un problema en el servidor.", "Error del servidor", "error");
        }

        if (data.success) {
            window.location.reload();
        } else {
            appAlert(data.error || "No pudimos crear tu cuenta.", "Error", "error");
            generarCaptcha('register');
        }
    } catch (e) {
        appAlert("No pudimos conectar con el servidor.", "Sin conexión", "error");
    }
}

async function cerrarSesionCliente() {
    const ok = await appConfirm("¿Seguro que quieres cerrar sesión?", "Cerrar sesión", "warning");
    if (!ok) return;
    await fetch('api/clientes.php?action=logout', { credentials: 'include' });
    carrito = {};
    localStorage.removeItem('carrito');
    window.location.reload();
}

function mostrarForm(tipo) {
    const init = document.getElementById('auth-initial-view');
    const formLogin = document.getElementById('form-login');
    const formReg = document.getElementById('form-register');
    if (init) init.classList.add('hidden');
    if (formLogin) formLogin.classList.add('hidden');
    if (formReg) formReg.classList.add('hidden');
    const form = document.getElementById(`form-${tipo}`);
    if (form) form.classList.remove('hidden');
    const appContent = document.querySelector('.app-content');
    if (appContent) appContent.scrollTop = 0;
    generarCaptcha(tipo);
}

function volverAlInicioAuth() {
    const init = document.getElementById('auth-initial-view');
    const formLogin = document.getElementById('form-login');
    const formReg = document.getElementById('form-register');
    if (init) init.classList.remove('hidden');
    if (formLogin) formLogin.classList.add('hidden');
    if (formReg) formReg.classList.add('hidden');
}

/* ============ MIS COMPRAS (SIN BADGE DE ESTADO) ============ */
async function cargarMisCompras() {
    let contenedor = document.getElementById('historial-inline');

    if (!contenedor) {
        const lealtad = document.getElementById('lealtad-container');
        if (!lealtad) {
            appAlert("Primero espera a que cargue tu perfil.", "Espera un momento", "info");
            return;
        }
        contenedor = document.createElement('div');
        contenedor.id = 'historial-inline';
        lealtad.parentNode.insertBefore(contenedor, lealtad.nextSibling);
    }

    if (contenedor.dataset.abierto === '1') {
        contenedor.innerHTML = '';
        contenedor.dataset.abierto = '0';
        return;
    }

    contenedor.dataset.abierto = '1';
    contenedor.innerHTML = '<p style="text-align:center; color:var(--texto-muted); padding:20px;">Cargando historial...</p>';

    setTimeout(() => contenedor.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);

    try {
        const res = await fetch('api/mis_pedidos.php', { credentials: 'include' });
        const text = await res.text();
        let pedidos;
        try { pedidos = JSON.parse(text); } catch (err) {
            contenedor.innerHTML = '<p style="color:#d9534f; text-align:center; padding:20px;">No se pudo cargar el historial.</p>';
            return;
        }

        if (pedidos.error) {
            if (pedidos.error === 'No autorizado' || pedidos.error === 'Debes iniciar sesión.') {
                contenedor.innerHTML = '<p style="text-align:center; color:var(--texto-muted); padding:20px;">Inicia sesión para ver tu historial.</p>';
            } else {
                contenedor.innerHTML = `<p style="color:#d9534f; text-align:center; padding:20px;">${esc(pedidos.error)}</p>`;
            }
            return;
        }

        if (pedidos.length === 0) {
            contenedor.innerHTML = '<h4><i class="fa-solid fa-clock-rotate-left" style="color:var(--dorado);"></i> Mis Compras</h4><p style="text-align:center; color:var(--texto-muted); padding:20px;">Aún no tienes compras registradas.</p>';
            return;
        }

        let html = '<h4><i class="fa-solid fa-clock-rotate-left" style="color:var(--dorado);"></i> Mis Compras</h4>';

        pedidos.forEach(p => {
            let itemsLimpios = (p.items && p.items !== 'null') ? p.items : 'Sin detalles';
            itemsLimpios = itemsLimpios.replace(/null/gi, 'Platillo');
            const folio = (p.id && p.id !== 'null') ? p.id : 'S/N';
            const fecha = (p.fecha && p.fecha !== 'null') ? p.fecha : 'Fecha no disponible';
            const total = (p.total && p.total !== 'null') ? parseFloat(p.total).toFixed(2) : '0.00';
            const direccion = (p.direccion_entrega && p.direccion_entrega !== 'null') ? p.direccion_entrega : '';

            html += `
            <div class="info-card" style="margin-bottom: 15px; padding: 15px; border-left: 4px solid var(--dorado);">
                <div style="margin-bottom:10px; border-bottom:1px dashed var(--border-color); padding-bottom:8px;">
                    <strong style="color:var(--texto-main); font-size: 1.1rem;">Folio #${esc(folio)}</strong>
                </div>
                <small style="color:var(--texto-muted);">${esc(fecha)}</small>
                <div style="font-size: 0.95rem; color: var(--texto-main); margin: 12px 0; line-height: 1.6;">
                    <strong style="font-size: 0.85rem; color: var(--texto-muted); text-transform: uppercase;">Lo que pediste:</strong><br>${itemsLimpios}
                </div>
                ${direccion ? `<div style="font-size: 0.85rem; color: var(--texto-muted); margin-bottom: 12px;"><i class="fa-solid fa-location-dot"></i> Entrega: ${esc(direccion)}</div>` : ''}
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top: 15px; padding-top: 10px; border-top: 1px dashed var(--border-color); gap: 10px; flex-wrap: wrap;">
                    <strong style="color:var(--verde); font-size:1.2rem;">Total: $${total}</strong>
                    <button class="btn btn-primary" style="padding: 8px 14px; font-size: 0.85rem;" onclick="verTicketPedido(${parseInt(p.id) || 0})">
                        <i class="fa-solid fa-receipt"></i> Ver Ticket
                    </button>
                </div>
            </div>`;
        });
        contenedor.innerHTML = html;
    } catch (e) {
        contenedor.innerHTML = '<p style="color:#d9534f; text-align:center; padding:20px;">Error de conexión.</p>';
    }
}

/* ============ MENÚ ============ */
async function fetchMenu() {
    try {
        const res = await fetch('api/menu.php');
        MENU_DATA = await res.json();
        cargarMenu();
    } catch (e) {
        const cont = document.getElementById('contenedor-menu');
        if (cont) cont.innerHTML = "<p style='text-align:center; width:100%; color:#d9534f;'>Error al cargar el menú.</p>";
    }
}

function cargarMenu() {
    const contenedor = document.getElementById('contenedor-menu');
    if (!contenedor) return;
    if (!MENU_DATA || MENU_DATA.length === 0) {
        contenedor.innerHTML = "<p style='text-align:center; width:100%;'>No hay platillos disponibles.</p>";
        return;
    }

    contenedor.innerHTML = MENU_DATA.map(platillo => {
        const enCarrito = Object.values(carrito)
            .filter(item => item.id == platillo.id && !item.es_recompensa)
            .reduce((sum, item) => sum + item.cantidad, 0);
        const textoBoton = enCarrito > 0 ? `Agregar (${enCarrito})` : `Agregar`;
        const claseBoton = enCarrito > 0 ? 'add-btn btn-added' : 'add-btn';
        const nombreFinal = platillo.nombre || '';
        const descFinal = platillo.descripcion || '';
        const imgFinal = platillo.imagen_url || 'https://images.unsplash.com/photo-1544025162-811114215b2b';

        return `
        <div class="card-food" data-cat="${esc(platillo.categoria || '')}">
            <img src="${esc(imgFinal)}" alt="${esc(nombreFinal)}" onerror="this.src='https://images.unsplash.com/photo-1544025162-811114215b2b'">
            <div class="card-food-body">
                <h3>${esc(nombreFinal)}</h3>
                <p>${esc(descFinal)}</p>
                <span class="card-food-price">$${parseFloat(platillo.precio).toFixed(2)}</span>
                <button class="${claseBoton}" onclick="agregarAlCarrito(${parseInt(platillo.id)})">${textoBoton}</button>
            </div>
        </div>`;
    }).join('');
}

function filtrarMenu(categoria, btn) {
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    const cat = categoria.toLowerCase();
    document.querySelectorAll('.card-food').forEach(card => {
        const coincide = (cat === 'todas' || (card.dataset.cat || '').toLowerCase() === cat);
        card.style.display = coincide ? 'flex' : 'none';
    });
}

/* ============ CARRITO ============ */
function agregarAlCarrito(id) {
    const platillo = MENU_DATA.find(p => p.id == id);
    if (!platillo) return;
    if (platillo.opciones && platillo.opciones.length > 0) {
        itemEnPersonalizacion = platillo;
        document.getElementById('custom-title').innerText = platillo.nombre;
        document.getElementById('custom-options').innerHTML = platillo.opciones.map((op, index) => {
            const tipo = op.tipo || 'radio';
            if (tipo === 'checkbox') {
                return `
                    <div class="custom-group">
                        <p><strong>${esc(op.nombre)}</strong></p>
                        ${op.valores.map(val => `
                            <label class="checkbox-label">
                                <input type="checkbox" name="opcion_${index}" value="${esc(val)}">
                                <span>${esc(val)}</span>
                            </label>
                        `).join('')}
                    </div>`;
            } else {
                return `
                    <div class="custom-group">
                        <p><strong>${esc(op.nombre)}</strong></p>
                        ${op.valores.map((val, i) => `
                            <label class="radio-label">
                                <input type="radio" name="opcion_${index}" value="${esc(val)}" ${i === 0 ? 'checked' : ''}>
                                <span>${esc(val)}</span>
                            </label>
                        `).join('')}
                    </div>`;
            }
        }).join('');
        document.getElementById('custom-modal').classList.remove('hidden');
    } else {
        agregarDirecto(platillo, []);
    }
}

function confirmarCustomizacion() {
    if (!itemEnPersonalizacion) return;
    const selecciones = [];
    itemEnPersonalizacion.opciones.forEach((op, index) => {
        const tipo = op.tipo || 'radio';
        if (tipo === 'checkbox') {
            const checks = document.querySelectorAll(`input[name="opcion_${index}"]:checked`);
            checks.forEach(ch => selecciones.push(ch.value));
        } else {
            const selected = document.querySelector(`input[name="opcion_${index}"]:checked`);
            if (selected) selecciones.push(selected.value);
        }
    });
    agregarDirecto(itemEnPersonalizacion, selecciones);
    document.getElementById('custom-modal').classList.add('hidden');
    itemEnPersonalizacion = null;
}

function agregarDirecto(platillo, selecciones) {
    const nombreBase = platillo.nombre || 'Platillo';
    const nombreCompleto = nombreBase + (selecciones.length > 0 ? ` (${selecciones.join(', ')})` : '');
    const key = platillo.id + (selecciones.length > 0 ? '_' + selecciones.join('_') : '');
    if (carrito[key]) {
        carrito[key].cantidad++;
    } else {
        carrito[key] = { ...platillo, nombreMostrar: nombreCompleto, cantidad: 1 };
    }
    localStorage.setItem('carrito', JSON.stringify(carrito));
    actualizarBotonCarrito();
    if (document.getElementById('contenedor-menu')) cargarMenu();
    const cartModal = document.getElementById('cart-modal');
    if (cartModal && !cartModal.classList.contains('hidden')) abrirCarrito();
}

function actualizarBotonCarrito() {
    const el = document.getElementById('cart-count');
    if (!el) return;
    const count = Object.values(carrito).reduce((sum, item) => sum + item.cantidad, 0);
    el.innerText = count;
}

function calcularEnvio() {
    const coloniaSelect = document.getElementById('del-colonia');
    if (!coloniaSelect) return;
    const colonia = coloniaSelect.value;
    let tiempoEstimado = '';

    if (colonia === 'Centro' || colonia === 'Barrio del Zapote' || colonia === 'Barrio de la Cruz') {
        costoEnvioActual = 10;
        tiempoEstimado = '30 min';
    } else if (colonia === 'Benito Juárez' || colonia === 'Emiliano Zapata') {
        costoEnvioActual = 15;
        tiempoEstimado = '45 min';
    } else if (colonia === 'Lázaro Cárdenas' || colonia === 'Otra') {
        costoEnvioActual = 20;
        tiempoEstimado = '60 min';
    } else {
        costoEnvioActual = 0;
        tiempoEstimado = '';
    }

    const divTiempo = document.getElementById('tiempo-entrega');
    if (divTiempo) {
        if (tiempoEstimado) {
            divTiempo.innerHTML = `
                <i class="fa-solid fa-motorcycle"></i>
                <div>
                    <strong>Tu pedido llega en aprox. ${esc(tiempoEstimado)}</strong>
                    <small>Preparación + envío</small>
                </div>
            `;
            divTiempo.style.display = 'flex';
        } else {
            divTiempo.style.display = 'none';
        }
    }

    actualizarTotalCarrito();
}

function actualizarTotalCarrito() {
    const el = document.getElementById('cart-total');
    if (!el) return;
    const totalPlatillos = Object.values(carrito).reduce((sum, item) => sum + (item.precio * item.cantidad), 0);
    const granTotal = totalPlatillos + costoEnvioActual;
    el.innerText = `Total: $${granTotal.toFixed(2)} (Envío: $${costoEnvioActual})`;
}

/* ============ BOTÓN DINÁMICO SEGÚN MÉTODO DE PAGO ============ */
function actualizarBotonPago() {
    const metodo = document.getElementById('payment-method');
    const btn = document.getElementById('btn-continuar-pago');
    if (!metodo || !btn) return;

    const valor = metodo.value;
    if (!valor) {
        btn.disabled = true;
        btn.innerHTML = 'Selecciona método de pago';
        return;
    }

    btn.disabled = false;
    if (valor === 'Efectivo') {
        btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Enviar';
    } else {
        btn.innerHTML = '<i class="fa-solid fa-credit-card"></i> Continuar al Pago';
    }
}

function abrirCarrito() {
    if (Object.keys(carrito).length === 0) {
        return appAlert("Tu carrito está vacío.\n\nAgrega algún platillo del menú primero.", "Carrito vacío", "info");
    }
    if (!clienteData) { mostrarAvisoLogin(); return; }

    // Resetear método de pago y botón
    const metodoSel = document.getElementById('payment-method');
    if (metodoSel) metodoSel.value = '';
    actualizarBotonPago();

    const btnPagar = document.querySelector('#payment-step-card .btn-primary');
    if (btnPagar) {
        btnPagar.disabled = false;
        btnPagar.innerHTML = 'Pagar Ahora';
    }

    document.getElementById('payment-step-1').classList.remove('hidden');
    document.getElementById('payment-step-card').classList.add('hidden');

    const list = document.getElementById('cart-items');
    list.innerHTML = '';

    Object.keys(carrito).forEach(key => {
        const item = carrito[key];
        const sub = item.precio * item.cantidad;
        const esGratis = item.es_recompensa;
        const precioTexto = esGratis ? '<span style="color:var(--verde); font-weight:bold;">GRATIS</span>' : `$${sub.toFixed(2)}`;

        list.innerHTML += `
            <div class="cart-item" style="${esGratis ? 'border-left: 4px solid var(--verde); background: rgba(122,139,82,0.08);' : ''}">
                <div class="cart-item-info">
                    <span>${esGratis ? '🎁 ' : ''}${esc(item.nombreMostrar)}</span>
                    <strong>${precioTexto}</strong>
                </div>
                <div class="cart-item-controls">
                    ${!esGratis ? `<button class="qty-btn" onclick="disminuirCantidad('${key}')"><i class="fa-solid fa-minus"></i></button>` : ''}
                    <span class="qty-number">${item.cantidad}</span>
                    ${!esGratis ? `<button class="qty-btn" onclick="aumentarCantidad('${key}')"><i class="fa-solid fa-plus"></i></button>` : ''}
                    <button class="delete-btn" onclick="eliminarDelCarrito('${key}')"><i class="fa-solid fa-trash-can"></i></button>
                </div>
            </div>`;
    });

    if (clienteData) {
        document.getElementById('del-tel').value = clienteData.telefono || '';
        document.getElementById('del-calle').value = clienteData.calle_colonia || '';
        document.getElementById('del-num').value = clienteData.numero || '';
        document.getElementById('del-notas').value = clienteData.referencias || '';

        const delColonia = document.getElementById('del-colonia');
        if (delColonia && clienteData.colonia) {
            for (let i = 0; i < delColonia.options.length; i++) {
                if (delColonia.options[i].value === clienteData.colonia) {
                    delColonia.selectedIndex = i;
                    break;
                }
            }
        }
    }

    calcularEnvio();
    generarCaptcha('pedido');
    document.getElementById('cart-modal').classList.remove('hidden');
}

async function eliminarDelCarrito(key) {
    const ok = await appConfirm("Este platillo se quitará de tu pedido.\n\n¿Deseas continuar?", "Eliminar del carrito", "danger");
    if (!ok) return;
    delete carrito[key];
    guardarCarritoYRecargar();
}

function aumentarCantidad(key) {
    if (!carrito[key]) return;
    carrito[key].cantidad++;
    guardarCarritoYRecargar();
}

function disminuirCantidad(key) {
    if (!carrito[key]) return;
    carrito[key].cantidad--;
    if (carrito[key].cantidad <= 0) delete carrito[key];
    guardarCarritoYRecargar();
}

function cerrarCarrito() {
    document.getElementById('cart-modal').classList.add('hidden');
}

function guardarCarritoYRecargar() {
    localStorage.setItem('carrito', JSON.stringify(carrito));
    actualizarBotonCarrito();
    if (Object.keys(carrito).length === 0) {
        cerrarCarrito();
    } else {
        abrirCarrito();
    }
    if (document.getElementById('contenedor-menu')) cargarMenu();
}

/* ============ PAGO ============ */
function irAPago() {
    if (!clienteData) { mostrarAvisoLogin(); return; }
    if (!validarCaptcha('pedido')) return;

    const metodo = document.getElementById('payment-method').value;
    if (!metodo) {
        return appAlert("Por favor selecciona un método de pago.", "Falta método de pago", "warning");
    }

    if (metodo === 'Tarjeta de Crédito' || metodo === 'Tarjeta de Débito') {
        document.getElementById('payment-step-1').classList.add('hidden');
        document.getElementById('payment-step-card').classList.remove('hidden');
        document.getElementById('card-form-title').innerHTML = `<i class="fa-solid fa-credit-card"></i> Datos de ${esc(metodo)}`;
    } else {
        procesarPago(null);
    }
}

function volverAPaso1() {
    document.getElementById('payment-step-card').classList.add('hidden');
    document.getElementById('payment-step-1').classList.remove('hidden');
    generarCaptcha('pedido');
}

async function procesarPago(event) {
    const metodo = document.getElementById('payment-method').value;
    const carritoGuardado = JSON.parse(JSON.stringify(carrito));

    const telEntrega = document.getElementById('del-tel').value.trim();
    const calleEntrega = document.getElementById('del-calle').value.trim();
    const numEntrega = document.getElementById('del-num').value.trim();
    const notasEntrega = document.getElementById('del-notas').value.trim();
    const coloniaSelect = document.getElementById('del-colonia');
    const coloniaEntrega = coloniaSelect ? coloniaSelect.value.trim() : '';

    if (!telEntrega || !calleEntrega || !numEntrega || !coloniaEntrega) {
        return appAlert("Necesitamos tu teléfono, calle, número y colonia para poder entregar tu pedido.", "Faltan datos de entrega", "warning");
    }
    if (!/^\d{10}$/.test(telEntrega)) {
        return appAlert("El teléfono debe tener exactamente 10 dígitos.", "Teléfono inválido", "warning");
    }

    const direccionCompleta = `${calleEntrega} #${numEntrega}`;
    const itemsParaEnviar = Object.values(carritoGuardado).map(item => ({
        id: item.id,
        cantidad: item.cantidad,
        nombreMostrar: item.nombreMostrar,
        precio: item.precio,
        codigo_recompensa: item.codigo_recompensa || null
    }));

    const payload = {
        metodo_pago:       metodo,
        carrito:           itemsParaEnviar,
        telefono_entrega:  telEntrega,
        direccion_entrega: direccionCompleta,
        colonia_entrega:   coloniaEntrega,
        notas_entrega:     notasEntrega
    };

    let btn = (event && event.target) ? event.target : document.querySelector('#payment-step-1 .btn-primary');
    const textoOriginal = btn ? btn.innerHTML : 'Pagar';
    if (btn) {
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Procesando...';
        btn.disabled = true;
    }

    try {
        const res = await fetch('api/pedidos.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            credentials: 'include'
        });
        const text = await res.text();
        let data;
        try { data = JSON.parse(text); } catch (err) {
            appAlert("Hubo un problema al procesar tu pago.\n\nIntenta de nuevo.", "Error del servidor", "error");
            if (btn) { btn.innerHTML = textoOriginal; btn.disabled = false; }
            return;
        }

        if (data.success) {
            const subtotal   = parseFloat(data.subtotal);
            const costoEnvio = parseFloat(data.costo_envio);
            const granTotal  = parseFloat(data.total);
            const puntos     = data.puntos_ganados || 0;

            carrito = {};
            localStorage.removeItem('carrito');
            actualizarBotonCarrito();

            if (btn) { btn.innerHTML = textoOriginal; btn.disabled = false; }
            cerrarCarrito();

            const subtotalSinIVA = subtotal / 1.16;
            const iva = subtotal - subtotalSinIVA;

            const numFolio = String(data.pedido_id).padStart(6, '0');
            const ahora = new Date();
            const fechaActual = ahora.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' });
            const horaActual = ahora.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });

            document.getElementById('ticket-folio').innerText = numFolio;
            document.getElementById('ticket-fecha').innerText = `${fechaActual} ${horaActual}`;
            document.getElementById('ticket-nombre').innerText = clienteData ? clienteData.nombre : 'Cliente';
            document.getElementById('ticket-gracias-nombre').innerText = clienteData ? clienteData.nombre : 'Cliente';
            document.getElementById('ticket-tel').innerText = telEntrega;
            document.getElementById('ticket-dir').innerText = `${direccionCompleta}, ${coloniaEntrega}`;
            document.getElementById('ticket-metodo').innerText = metodo;

            let tiempo = '30 min';
            if (coloniaEntrega === 'Benito Juárez' || coloniaEntrega === 'Emiliano Zapata') tiempo = '45 min';
            else if (coloniaEntrega === 'Lázaro Cárdenas' || coloniaEntrega === 'Otra') tiempo = '60 min';
            const ticketTiempoEl = document.getElementById('ticket-tiempo');
            if (ticketTiempoEl) ticketTiempoEl.innerText = tiempo;

            document.getElementById('ticket-subtotal').innerText = `$${subtotalSinIVA.toFixed(2)}`;
            document.getElementById('ticket-iva').innerText = `$${iva.toFixed(2)}`;
            document.getElementById('ticket-envio').innerText = `$${costoEnvio.toFixed(2)}`;

            const descRow = document.getElementById('ticket-descuento-row');
            if (descRow) descRow.style.display = 'none';

            document.getElementById('ticket-total').innerText = `$${granTotal.toFixed(2)}`;
            document.getElementById('ticket-puntos').innerText = puntos;

            let itemsHtml = `<div class="ticket-item-row header"><span>Cant</span><span>Producto</span><span>P.U.</span><span>Importe</span></div>`;
            Object.values(carritoGuardado).forEach(item => {
                const precioMostrar = item.es_recompensa ? 'GRATIS' : '$' + parseFloat(item.precio).toFixed(2);
                const importeMostrar = item.es_recompensa ? '$0.00' : '$' + (item.precio * item.cantidad).toFixed(2);
                itemsHtml += `
                    <div class="ticket-item-row">
                        <span>${item.cantidad}</span>
                        <span>${item.es_recompensa ? '🎁 ' : ''}${esc(item.nombreMostrar)}</span>
                        <span>${precioMostrar}</span>
                        <span>${importeMostrar}</span>
                    </div>`;
            });
            document.getElementById('ticket-items').innerHTML = itemsHtml;

            if (notasEntrega) {
                document.getElementById('ticket-items').innerHTML +=
                    `<div class="ticket-sep"></div><p style="font-size:9px;"><strong>Notas:</strong> ${esc(notasEntrega)}</p>`;
            }

            document.getElementById('ticket-modal').classList.remove('hidden');
        } else {
            appAlert(data.error || "No pudimos procesar tu pago.", "Error al pagar", "error");
            if (btn) { btn.innerHTML = textoOriginal; btn.disabled = false; }
            generarCaptcha('pedido');
        }
    } catch (e) {
        appAlert("No pudimos conectar con el servidor.\n\nVerifica tu conexión.", "Sin conexión", "error");
        if (btn) { btn.innerHTML = textoOriginal; btn.disabled = false; }
    }
}

/* =========================================
   VER TICKET DE PEDIDO HISTÓRICO
   ========================================= */
async function verTicketPedido(pedidoId) {
    const overlay = document.createElement('div');
    overlay.className = 'app-modal-overlay';
    overlay.id = 'ticket-hist-overlay';
    overlay.innerHTML = `
        <div class="app-modal-card" style="max-width: 380px;">
            <div class="app-modal-icon" style="background: var(--dorado)18; color: var(--dorado);">
                <i class="fa-solid fa-spinner fa-spin"></i>
            </div>
            <h3 class="app-modal-title">Cargando ticket...</h3>
        </div>
    `;
    document.body.appendChild(overlay);
    setTimeout(() => overlay.classList.add('visible'), 10);

    try {
        const res = await fetch(`api/mis_pedidos.php?id=${pedidoId}`, { credentials: 'include' });
        const pedido = await res.json();

        if (pedido.error) {
            overlay.remove();
            return appAlert(pedido.error, "Error", "error");
        }

        const ticketHTML = generarTicketHTML(pedido);

        overlay.innerHTML = `
            <div class="app-modal-card" style="max-width: 400px; max-height: 92vh; overflow-y: auto; padding: 15px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                    <h3 class="app-modal-title" style="margin: 0; font-size: 1.1rem;">
                        <i class="fa-solid fa-receipt" style="color: var(--dorado);"></i> Ticket #${String(pedido.id).padStart(6, '0')}
                    </h3>
                    <button class="drawer-close" onclick="cerrarTicketHistorial()" style="width: 36px; height: 36px;">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
                <div id="ticket-hist-area" style="background: white; border-radius: 8px; overflow: hidden;">
                    ${ticketHTML}
                </div>
                <div style="margin-top: 15px; display: flex; flex-direction: column; gap: 8px;">
                    <button class="btn btn-primary full-width" onclick="descargarTicketHistorial(${pedido.id})">
                        <i class="fa-solid fa-download"></i> Descargar PDF
                    </button>
                    <button class="btn btn-secondary full-width" onclick="imprimirTicketHistorial()">
                        <i class="fa-solid fa-print"></i> Imprimir / Guardar como PDF
                    </button>
                </div>
                <p style="font-size: 0.75rem; color: var(--texto-muted); text-align: center; margin-top: 10px;">
                    <i class="fa-solid fa-info-circle"></i> Si la descarga no funciona en tu celular, usa "Imprimir / Guardar como PDF"
                </p>
            </div>
        `;
    } catch (e) {
        overlay.remove();
        appAlert("No pudimos cargar el ticket.\n\nVerifica tu conexión.", "Error", "error");
    }
}

function cerrarTicketHistorial() {
    const overlay = document.getElementById('ticket-hist-overlay');
    if (overlay) {
        overlay.classList.remove('visible');
        setTimeout(() => overlay.remove(), 250);
    }
}

function generarTicketHTML(pedido) {
    const folio = String(pedido.id).padStart(6, '0');
    const fecha = new Date(pedido.fecha).toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const hora = new Date(pedido.fecha).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });

    const total = parseFloat(pedido.total);
    const costoEnvio = parseFloat(pedido.costo_envio || 0);
    const descuento = parseFloat(pedido.descuento || 0);
    const subtotalConEnvio = total + descuento;
    const subtotal = subtotalConEnvio - costoEnvio;
    const subtotalSinIVA = subtotal / 1.16;
    const iva = subtotal - subtotalSinIVA;

    let itemsHTML = '';
    if (pedido.detalles && pedido.detalles.length > 0) {
        itemsHTML = '<div class="ticket-item-row header"><span>Cant</span><span>Producto</span><span>P.U.</span><span>Importe</span></div>';
        pedido.detalles.forEach(d => {
            const precioU = parseFloat(d.precio_unitario);
            const importe = parseFloat(d.subtotal);
            const esGratis = precioU === 0;
            itemsHTML += `
                <div class="ticket-item-row">
                    <span>${esc(d.cantidad)}</span>
                    <span>${esGratis ? '🎁 ' : ''}${esc(d.platillo_nombre)}</span>
                    <span>${esGratis ? 'GRATIS' : '$' + precioU.toFixed(2)}</span>
                    <span>${esGratis ? '$0.00' : '$' + importe.toFixed(2)}</span>
                </div>`;
        });
    } else {
        itemsHTML = '<p style="text-align:center; font-size:10px; color:#666;">Sin detalles disponibles</p>';
    }

    let tiempo = '30 min';
    if (pedido.colonia_entrega === 'Benito Juárez' || pedido.colonia_entrega === 'Emiliano Zapata') tiempo = '45 min';
    else if (pedido.colonia_entrega === 'Lázaro Cárdenas' || pedido.colonia_entrega === 'Otra') tiempo = '60 min';

    const nombre = esc(pedido.cliente_nombre || 'Cliente');
    const tel = esc(pedido.telefono_entrega || '-');
    const dir = esc(pedido.direccion_entrega || '-');
    const colonia = esc(pedido.colonia_entrega || '');
    const metodo = esc(pedido.metodo_pago || '-');

    return `
        <div class="ticket-header">
            <img src="logo.png" alt="Logo" onerror="this.src='https://via.placeholder.com/70/C58B45/FFFFFF?text=S'">
            <h2>SABERES ANCESTRALES</h2>
            <div class="slogan-tk">de la Vainilla</div>
            <div class="info-tk">
                Calle Principal #123, Centro<br>
                Papantla de Olarte, Ver. C.P. 93400<br>
                Tel: 784 115 0077 · RFC: SAB260115ABC<br>
                www.saberesdelavainilla.mx
            </div>
        </div>
        <div class="ticket-body">
            <div class="row-info"><span><strong>Folio:</strong></span><span>${folio}</span></div>
            <div class="row-info"><span><strong>Fecha:</strong></span><span>${fecha} ${hora}</span></div>
            <div class="row-info"><span><strong>Cliente:</strong></span><span>${nombre}</span></div>
            <div class="row-info"><span><strong>Teléfono:</strong></span><span>${tel}</span></div>
            <div class="row-info"><span><strong>Entrega:</strong></span><span style="text-align:right; max-width:60%; font-size:9px;">${dir}, ${colonia}</span></div>
            <div class="row-info"><span><strong>Pago:</strong></span><span>${metodo}</span></div>
            <div class="row-info"><span><strong>Tiempo estimado:</strong></span><span>${tiempo}</span></div>
            <div class="ticket-sep"></div>
            <div class="ticket-items">${itemsHTML}</div>
            <div class="ticket-sep"></div>
            <div class="ticket-totales">
                <div class="row-info"><span>Subtotal (sin IVA)</span><span>$${subtotalSinIVA.toFixed(2)}</span></div>
                <div class="row-info"><span>IVA (16%)</span><span>$${iva.toFixed(2)}</span></div>
                <div class="row-info"><span>Costo de Envío</span><span>$${costoEnvio.toFixed(2)}</span></div>
                ${descuento > 0 ? `<div class="row-info ticket-descuento"><span>Descuento</span><span>-$${descuento.toFixed(2)}</span></div>` : ''}
            </div>
            <div class="ticket-total-final">
                <span>TOTAL PAGADO</span>
                <span>$${total.toFixed(2)}</span>
            </div>
        </div>
        <div class="ticket-footer">
            <div class="gracias">¡Gracias por tu preferencia, ${nombre}!</div>
            <div class="frase">"El aroma de nuestra historia, el sabor de nuestra tradición."</div>
            <div style="font-size:8px; color:#4A3025; font-weight:bold;">¡VUELVE PRONTO!</div>
            <div class="legal">Este ticket NO es un comprobante fiscal.<br>Conserva tu ticket para cualquier aclaración.<br>© 2026 Saberes Ancestrales de la Vainilla</div>
        </div>
    `;
}

/* =========================================
   DESCARGAR TICKET HISTÓRICO
   ========================================= */
async function descargarTicketHistorial(pedidoId) {
    const area = document.getElementById('ticket-hist-area');
    if (!area) return appAlert("No se encontró el ticket.", "Error", "error");

    const folio = String(pedidoId).padStart(6, '0');
    const esMovil = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

    if (typeof html2pdf === 'undefined') {
        if (esMovil) {
            appAlert(
                "En tu dispositivo se abrirá el ticket en una nueva ventana.\n\nDesde ahí puedes guardarlo como PDF.",
                "Descarga manual",
                "info"
            );
        }
        return imprimirTicketHistorial();
    }

    const opt = {
        margin: 0,
        filename: `Ticket_${folio}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: {
            scale: 2,
            useCORS: true,
            letterRendering: true,
            logging: false,
            backgroundColor: '#ffffff'
        },
        jsPDF: { unit: 'mm', format: [90, 200], orientation: 'portrait' }
    };

    try {
        appToast("Generando PDF...", "info");
        await html2pdf().set(opt).from(area).save();
        setTimeout(() => {
            appToast("✅ Ticket descargado. Busca el PDF en tus descargas.", "success");
        }, 800);
    } catch (err) {
        console.error("Error html2pdf:", err);
        if (esMovil) {
            appAlert(
                "No se pudo descargar automáticamente.\n\nSe abrirá el ticket en una nueva ventana para guardarlo como PDF.",
                "Descarga manual",
                "info"
            );
        }
        setTimeout(() => imprimirTicketHistorial(), 500);
    }
}

/* =========================================
   IMPRIMIR TICKET HISTÓRICO (fallback)
   ========================================= */
function imprimirTicketHistorial() {
    const area = document.getElementById('ticket-hist-area');
    if (!area) return;

    const contenido = area.innerHTML;
    const ventana = window.open('', '_blank');

    ventana.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Ticket Saberes</title>
            <style>
                body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #f0f0f0; display: flex; justify-content: center; }
                #ticket { background: white; width: 340px; box-shadow: 0 4px 20px rgba(0,0,0,0.15); }
                .ticket-header { background: #4A3025; color: white; padding: 15px; text-align: center; }
                .ticket-header img { width: 70px; border-radius: 50%; background: white; padding: 3px; margin-bottom: 6px; }
                .ticket-header h2 { font-family: Georgia, serif; font-size: 16px; margin: 3px 0; letter-spacing: 0.5px; }
                .ticket-header .slogan-tk { font-size: 9px; letter-spacing: 2px; color: #C58B45; text-transform: uppercase; }
                .ticket-header .info-tk { font-size: 8px; color: rgba(255,255,255,0.7); margin-top: 5px; line-height: 1.4; }
                .ticket-body { padding: 12px 15px; font-size: 11px; line-height: 1.5; }
                .ticket-body .row-info { display: flex; justify-content: space-between; padding: 2px 0; color: #333; }
                .ticket-body .row-info strong { color: #000; }
                .ticket-sep { border-top: 1px dashed #333; margin: 8px 0; }
                .ticket-items { font-size: 10px; }
                .ticket-item-row { display: grid; grid-template-columns: 30px 1fr 50px 55px; gap: 4px; padding: 3px 0; color: #333; }
                .ticket-item-row.header { font-weight: bold; color: #000; border-bottom: 1px solid #999; padding-bottom: 4px; margin-bottom: 4px; }
                .ticket-total-final { background: #4A3025; color: white; padding: 8px 12px; margin: 8px -15px 0; display: flex; justify-content: space-between; font-size: 14px; font-weight: bold; letter-spacing: 0.5px; }
                .ticket-footer { background: #F5EBD7; padding: 12px 15px; text-align: center; font-size: 9px; color: #4A3025; line-height: 1.5; border-top: 2px dashed #4A3025; }
                .ticket-footer .gracias { font-family: Georgia, serif; font-size: 12px; font-weight: bold; color: #4A3025; margin-bottom: 4px; }
                .ticket-footer .frase { font-style: italic; margin-bottom: 8px; }
                .ticket-footer .legal { font-size: 7px; color: #666; margin-top: 6px; }
                .ticket-descuento { color: #7A8B52; font-weight: bold; }
                @media print { body { background: white; padding: 0; } #ticket { box-shadow: none; } }
            </style>
        </head>
        <body>
            <div id="ticket">${contenido}</div>
            <script>window.onload = function() { setTimeout(function() { window.print(); }, 500); };</script>
        </body>
        </html>
    `);
    ventana.document.close();
}

async function descargarTicketPDF() {
    const element = document.getElementById('ticket-pdf-area');
    if (!element) return;
    const numFolio = document.getElementById('ticket-folio').innerText;

    const esMovil = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

    if (typeof html2pdf === 'undefined') {
        if (esMovil) {
            appAlert("En tu dispositivo se abrirá el ticket para guardarlo como PDF.", "Descarga manual", "info");
        }
        return generarVentanaImpresionTicket(element.innerHTML);
    }

    const opt = {
        margin: 0,
        filename: `Ticket_${numFolio}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, letterRendering: true, logging: false, backgroundColor: '#ffffff' },
        jsPDF: { unit: 'mm', format: [90, 200], orientation: 'portrait' }
    };

    try {
        appToast("Generando PDF...", "info");
        await html2pdf().set(opt).from(element).save();
        setTimeout(() => appToast("✅ Ticket descargado. Revísalo en tus descargas.", "success"), 800);
    } catch (err) {
        console.error("Error:", err);
        if (esMovil) {
            appAlert("En tu dispositivo no se pudo descargar automáticamente.\n\nSe abrirá el ticket para guardarlo como PDF.", "Descarga manual", "info");
        }
        setTimeout(() => generarVentanaImpresionTicket(element.innerHTML), 500);
    }
}

function generarVentanaImpresionTicket(contenido) {
    const ventana = window.open('', '_blank');
    ventana.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Ticket Saberes</title>
            <style>
                body { font-family: Arial; margin: 0; padding: 20px; background: #f0f0f0; display: flex; justify-content: center; }
                #ticket { background: white; width: 340px; box-shadow: 0 4px 20px rgba(0,0,0,0.15); }
                .ticket-header { background: #4A3025; color: white; padding: 15px; text-align: center; }
                .ticket-header img { width: 70px; border-radius: 50%; background: white; padding: 3px; margin-bottom: 6px; }
                .ticket-header h2 { font-family: Georgia, serif; font-size: 16px; margin: 3px 0; }
                .ticket-header .slogan-tk { font-size: 9px; letter-spacing: 2px; color: #C58B45; text-transform: uppercase; }
                .ticket-header .info-tk { font-size: 8px; color: rgba(255,255,255,0.7); margin-top: 5px; line-height: 1.4; }
                .ticket-body { padding: 12px 15px; font-size: 11px; line-height: 1.5; }
                .ticket-body .row-info { display: flex; justify-content: space-between; padding: 2px 0; color: #333; }
                .ticket-sep { border-top: 1px dashed #333; margin: 8px 0; }
                .ticket-items { font-size: 10px; }
                .ticket-item-row { display: grid; grid-template-columns: 30px 1fr 50px 55px; gap: 4px; padding: 3px 0; }
                .ticket-item-row.header { font-weight: bold; border-bottom: 1px solid #999; padding-bottom: 4px; margin-bottom: 4px; }
                .ticket-total-final { background: #4A3025; color: white; padding: 8px 12px; margin: 8px -15px 0; display: flex; justify-content: space-between; font-size: 14px; font-weight: bold; }
                .ticket-footer { background: #F5EBD7; padding: 12px 15px; text-align: center; font-size: 9px; color: #4A3025; line-height: 1.5; border-top: 2px dashed #4A3025; }
                .ticket-footer .gracias { font-family: Georgia, serif; font-size: 12px; font-weight: bold; margin-bottom: 4px; }
                .ticket-footer .frase { font-style: italic; margin-bottom: 8px; }
                .ticket-footer .legal { font-size: 7px; color: #666; margin-top: 6px; }
                .ticket-puntos { background: #7A8B52; color: white; padding: 6px; font-size: 10px; font-weight: bold; text-align: center; }
                .ticket-descuento { color: #7A8B52; font-weight: bold; }
                @media print { body { background: white; padding: 0; } #ticket { box-shadow: none; } }
            </style>
        </head>
        <body>
            <div id="ticket">${contenido}</div>
            <script>setTimeout(function() { window.print(); }, 500);</script>
        </body>
        </html>
    `);
    ventana.document.close();
}

/* ============ NARRADOR ============ */
let reproduciendoNarracion = false;

function controlarNarrador() {
    const btn = document.getElementById('btn-narrador');
    const audio = document.getElementById('audio-historia');
    if (!audio) {
        appAlert("No encontramos el archivo de audio.", "Audio no disponible", "error");
        return;
    }
    if (reproduciendoNarracion) {
        audio.pause();
        audio.currentTime = 0;
        reproduciendoNarracion = false;
        btn.innerHTML = '<i class="fa-solid fa-volume-high"></i> Escuchar Historia';
        btn.classList.remove('playing');
        return;
    }
    audio.play().then(() => {
        reproduciendoNarracion = true;
        btn.innerHTML = '<i class="fa-solid fa-stop"></i> Detener Audio';
        btn.classList.add('playing');
    }).catch((err) => {
        console.error(err);
        appAlert("Verifica que el archivo 'historia.mp4' esté en la misma carpeta.", "No se pudo reproducir", "error");
    });
}

window.addEventListener('load', () => {
    const audio = document.getElementById('audio-historia');
    if (audio) {
        audio.addEventListener('ended', () => {
            reproduciendoNarracion = false;
            const btn = document.getElementById('btn-narrador');
            if (btn) {
                btn.innerHTML = '<i class="fa-solid fa-volume-high"></i> Escuchar Historia';
                btn.classList.remove('playing');
            }
        });
    }
});

/* ============ LEALTAD Y RECOMPENSAS ============ */
async function cargarLealtad() {
    const contenedor = document.getElementById('lealtad-container');
    if (!contenedor) return;

    try {
        const res = await fetch('api/lealtad.php', { credentials: 'include' });
        const d = await res.json();
        if (d.error) {
            if (d.error === 'No autorizado' || d.error === 'Inicia sesión') {
                contenedor.innerHTML = '<p style="text-align:center; color:var(--texto-muted); padding:20px;">Inicia sesión para ver tu perfil.</p>';
            } else {
                contenedor.innerHTML = `<p style="color:#d9534f; text-align:center; padding:20px;">${esc(d.error)}</p>`;
            }
            return;
        }

        const inicial = (d.nombre || '?').charAt(0).toUpperCase();
        const progreso = d.nivel === 'Diamante' ? 100 : Math.min(100, (d.puntos / d.siguiente_nivel) * 100);
        const fecha = new Date(d.fecha_registro).toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });

        let html = `
            <div class="profile-hero">
                <div class="profile-avatar">${esc(inicial)}</div>
                <h3>${esc(d.nombre)}</h3>
                <p>Cliente desde ${esc(fecha)}</p>
            </div>

            <div id="historial-inline"></div>

            <div class="loyalty-card">
                <span class="loyalty-level"><i class="fa-solid fa-crown"></i> Nivel ${esc(d.nivel)}</span>
                <div class="loyalty-points-big">${d.puntos} pts</div>
                <div class="loyalty-points-label">Ganas 10 puntos por cada platillo</div>
                <div class="loyalty-bar"><div class="loyalty-bar-fill" style="width:${progreso}%"></div></div>
                <div class="loyalty-next">${d.nivel === 'Diamante' ? '¡Eres nivel máximo!' : `Faltan ${d.siguiente_nivel - d.puntos} pts para ${d.nivel === 'Bronce' ? 'Plata' : d.nivel === 'Plata' ? 'Oro' : 'Diamante'}`}</div>
            </div>

            <div class="loyalty-stats">
                <div class="loyalty-stat"><strong>${d.total_pedidos}</strong><span>Pedidos</span></div>
                <div class="loyalty-stat"><strong>$${d.total_gastado.toFixed(2)}</strong><span>Total gastado</span></div>
                <div class="loyalty-stat"><strong>${d.pedidos_por_mes}</strong><span>Pedidos/mes</span></div>
                <div class="loyalty-stat"><strong>${d.dias_registrado}</strong><span>Días como cliente</span></div>
            </div>
        `;

        if (d.mis_recompensas && d.mis_recompensas.length > 0) {
            html += `
                <h3 style="text-align:center; margin: 25px 0 15px; font-family: Georgia, serif; color: var(--texto-main);">
                    <i class="fa-solid fa-trophy" style="color: var(--dorado);"></i> Mis Recompensas Sin Usar
                </h3>
                <p style="text-align:center; color:var(--texto-muted); font-size:0.85rem; margin-bottom:15px;">Agrégalas a tu próximo pedido</p>
                <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:20px;">
            `;
            d.mis_recompensas.forEach(r => {
                const fechaRec = new Date(r.fecha_reclamo).toLocaleDateString('es-MX');
                const nombreEsc = esc(r.nombre).replace(/'/g, "\\'");
                html += `
                    <div style="background: linear-gradient(135deg, var(--dorado), #e3a85d); color: #2D1F18; border-radius: 12px; padding: 14px; display: flex; align-items: center; gap: 12px; box-shadow: 0 6px 15px rgba(197,139,69,0.3);">
                        <span style="font-size: 2rem;">${esc(r.emoji || '🎁')}</span>
                        <div style="flex: 1;">
                            <strong style="display:block; font-size:1rem;">${esc(r.nombre)}</strong>
                            <small style="font-size:0.75rem; opacity:0.8;">Reclamado ${esc(fechaRec)}</small>
                        </div>
                        <button onclick="usarRecompensa('${esc(r.codigo)}', ${parseInt(r.platillo_id) || 0}, '${nombreEsc}')"
                            style="background:#2D1F18; color:#fff; border:none; padding:10px 14px; border-radius:8px; font-weight:bold; cursor:pointer; font-size:0.85rem; white-space:nowrap;">
                            <i class="fa-solid fa-cart-plus"></i> Usar
                        </button>
                    </div>
                `;
            });
            html += `</div>`;
        }

        html += `
            <h3 style="text-align:center; margin: 25px 0 15px; font-family: Georgia, serif; color: var(--texto-main);">
                <i class="fa-solid fa-gift" style="color: var(--dorado);"></i> Catálogo de Recompensas
            </h3>
            <p style="text-align:center; color:var(--texto-muted); font-size:0.85rem; margin-bottom:15px;">Reclama platillos completos con tus puntos</p>
            <div class="rewards-grid">
        `;

        if (d.recompensas && d.recompensas.length > 0) {
            d.recompensas.forEach(r => {
                const puede = d.puntos >= r.puntos_requeridos;
                const pct = Math.min(100, (d.puntos / r.puntos_requeridos) * 100);
                const falta = r.puntos_requeridos - d.puntos;
                const img = r.imagen_url || 'https://via.placeholder.com/300/C58B45/FFFFFF?text=Recompensa';
                const nombreEsc = esc(r.nombre).replace(/'/g, "\\'");
                html += `
                    <div class="reward-card ${puede ? 'unlocked' : 'locked'}" id="reward-${r.id}">
                        <div class="reward-img" style="background-image: url('${esc(img)}')">
                            <span class="reward-emoji">${esc(r.emoji || '🎁')}</span>
                        </div>
                        <div class="reward-body">
                            <h4>${esc(r.nombre)}</h4>
                            <p>${esc(r.descripcion || '')}</p>
                            <div class="reward-cost"><i class="fa-solid fa-star"></i> ${r.puntos_requeridos} pts</div>
                            <div class="reward-bar"><div class="reward-bar-fill" style="width:${pct}%"></div></div>
                            ${puede
                                ? `<button class="reward-btn can-claim" onclick="reclamarRecompensa(${r.id}, '${nombreEsc}')">🎉 ¡Reclamar!</button>`
                                : `<button class="reward-btn locked-btn" disabled>Faltan ${falta} pts</button>`
                            }
                        </div>
                    </div>
                `;
            });
        }
        html += `</div>`;

        contenedor.innerHTML = html;
    } catch (e) {
        console.error(e);
        contenedor.innerHTML = '<p style="color:#d9534f; text-align:center; padding:20px;">Error al cargar perfil.</p>';
    }
}

async function reclamarRecompensa(id, nombre) {
    const ok = await appConfirm(
        `Se descontarán los puntos de tu cuenta y podrás usar "${nombre}" en tu próximo pedido.\n\n¿Deseas reclamarlo?`,
        `Reclamar "${nombre}"`,
        "question"
    );
    if (!ok) return;

    try {
        const res = await fetch(`api/lealtad.php?action=reclamar&id=${id}`, { credentials: 'include' });
        const d = await res.json();
        if (d.success) {
            appAlert(d.mensaje + "\n\nBúscalo en 'Mis Recompensas Sin Usar'.", "🎉 ¡Felicidades!", "success");
            cargarLealtad();
        } else {
            appAlert(d.error || "No pudimos reclamar la recompensa.", "Error", "error");
        }
    } catch (e) {
        appAlert("No pudimos conectar con el servidor.", "Sin conexión", "error");
    }
}

function usarRecompensa(codigo, platilloId, nombre) {
    const key = 'rec_' + codigo;
    if (carrito[key]) {
        return appAlert("Esta recompensa ya está en tu carrito.", "Ya está agregada", "info");
    }

    carrito[key] = {
        id: platilloId || 0,
        nombre: nombre,
        precio: 0,
        nombreMostrar: nombre + ' 🎁',
        cantidad: 1,
        codigo_recompensa: codigo,
        es_recompensa: true
    };

    localStorage.setItem('carrito', JSON.stringify(carrito));
    actualizarBotonCarrito();

    if (document.getElementById('contenedor-menu')) {
        cargarMenu();
        appToast("¡Recompensa agregada al carrito! 🎁", "success");
    } else {
        appToast("Recompensa agregada. Te llevamos al menú...", "success");
        setTimeout(() => { window.location.href = 'menu.html'; }, 1200);
    }
}

/* ============ RESERVACIONES ============ */
async function cargarReservaciones() {
    const cont = document.getElementById('lista-reservaciones');
    if (!cont) return;
    cont.innerHTML = '<p style="text-align:center; color:var(--texto-muted);">Cargando...</p>';
    try {
        const res = await fetch('api/reservaciones.php', { credentials: 'include' });
        const lista = await res.json();

        if (lista.error) {
            if (lista.error === 'No autorizado' || lista.error === 'Inicia sesión') {
                cont.innerHTML = '<p style="text-align:center; color:var(--texto-muted); padding:20px;"><i class="fa-solid fa-lock"></i> Inicia sesión para ver tus reservaciones.</p>';
            } else {
                cont.innerHTML = `<p style="color:#d9534f; text-align:center; padding:20px;">${esc(lista.error)}</p>`;
            }
            return;
        }

        if (!Array.isArray(lista) || lista.length === 0) {
            cont.innerHTML = '<p style="text-align:center; color:var(--texto-muted);">Aún no tienes reservaciones.</p>';
            return;
        }

        cont.innerHTML = lista.map(r => `
            <div class="reserva-item">
                <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                    <strong style="color:var(--texto-main);">${esc(r.fecha)} - ${esc(r.hora)}</strong>
                    <span class="estado estado-${esc(r.estado)}">${esc(r.estado)}</span>
                </div>
                <p style="font-size:0.9rem; color:var(--texto-muted);">
                    <i class="fa-solid fa-users"></i> ${esc(r.personas)} personas ·
                    <i class="fa-solid fa-phone"></i> ${esc(r.telefono)}
                </p>
                ${r.notas ? `<p style="font-size:0.85rem; color:var(--texto-muted); margin-top:6px;"><i class="fa-solid fa-comment"></i> ${esc(r.notas)}</p>` : ''}
                ${r.estado === 'Pendiente' ? `<button class="btn btn-secondary mt-10" style="padding:8px; font-size:0.85rem;" onclick="cancelarReservacion(${parseInt(r.id)})">Cancelar</button>` : ''}
            </div>
        `).join('');
    } catch (e) {
        cont.innerHTML = '<p style="color:#d9534f; text-align:center; padding:20px;">Error de conexión.</p>';
    }
}

function validarHorarioReservacion(fecha, hora) {
    const date = new Date(fecha + 'T' + (hora || '00:00'));
    if (isNaN(date.getTime())) return true;

    const [h, m] = (hora || '00:00').split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return true;
    const minutos = h * 60 + m;
    const dia = date.getDay();

    if (dia >= 1 && dia <= 5) {
        if (minutos < 540 || minutos > 1320) return true;
    } else {
        if (minutos < 540 || minutos > 1380) return true;
    }
    return false;
}

async function crearReservacion(event) {
    event.preventDefault();

    const payload = {
        nombre: document.getElementById('res-nombre').value.trim(),
        telefono: document.getElementById('res-tel').value.trim(),
        fecha: document.getElementById('res-fecha').value,
        hora: document.getElementById('res-hora').value,
        personas: document.getElementById('res-personas').value,
        notas: document.getElementById('res-notas').value.trim()
    };

    if (!payload.nombre || !payload.telefono || !payload.fecha || !payload.hora) {
        return appAlert("Por favor completa todos los campos obligatorios.", "Faltan datos", "warning");
    }

    if (!/^\d{10}$/.test(payload.telefono)) {
        return appAlert("El teléfono debe tener exactamente 10 dígitos.", "Teléfono inválido", "warning");
    }

    const hoyStr = new Date().toISOString().split('T')[0];
    if (payload.fecha < hoyStr) {
        return appAlert("No puedes reservar en una fecha pasada.\n\nElige hoy o una fecha futura.", "Fecha inválida", "warning");
    }

    if (validarHorarioReservacion(payload.fecha, payload.hora)) {
        return appAlert(
            "La hora que elegiste está fuera de nuestro horario.\n\nLun-Vie: 9:00 AM - 10:00 PM\nSáb-Dom: 9:00 AM - 11:00 PM",
            "Horario no disponible",
            "warning"
        );
    }

    try {
        const res = await fetch('api/reservaciones.php?action=crear', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            credentials: 'include'
        });
        const d = await res.json();

        if (d.success) {
            appToast("¡Reservación creada con éxito! 📅", "success");
            event.target.reset();
            const fechaInput = document.getElementById('res-fecha');
            if (fechaInput) fechaInput.min = hoyStr;
            cargarReservaciones();
        } else {
            appAlert(d.error || "No pudimos crear la reservación.", "Error", "error");
        }
    } catch (e) {
        appAlert("No pudimos conectar con el servidor.", "Sin conexión", "error");
    }
}

async function cancelarReservacion(id) {
    const ok = await appConfirm("Esta reservación será cancelada permanentemente.\n\n¿Deseas continuar?", "Cancelar reservación", "warning");
    if (!ok) return;
    try {
        await fetch(`api/reservaciones.php?action=cancelar&id=${id}`, { credentials: 'include' });
        appToast("Reservación cancelada", "warning");
        cargarReservaciones();
    } catch (e) {
        appAlert("No pudimos conectar con el servidor.", "Sin conexión", "error");
    }
}

/* ============ GALERÍA ============ */
async function cargarGaleria() {
    const cont = document.getElementById('galeria-grid');
    if (!cont) return;
    try {
        const res = await fetch('api/galeria.php');
        const imgs = await res.json();

        if (imgs && imgs.error) {
            cont.innerHTML = `<p style="color:#d9534f; text-align:center; padding:20px; grid-column: 1/-1;">${esc(imgs.error)}</p>`;
            return;
        }
        if (!Array.isArray(imgs) || imgs.length === 0) {
            cont.innerHTML = '<p style="text-align:center; color:var(--texto-muted); padding:20px; grid-column: 1/-1;">Aún no hay fotos en la galería.</p>';
            return;
        }

        cont.innerHTML = imgs.map(i => `
            <div class="gallery-item">
                <img src="${esc(i.imagen_url)}" alt="${esc(i.titulo)}" onerror="this.src='https://via.placeholder.com/400/C58B45/FFFFFF?text=Saberes'">
                <div class="gallery-item-info">${esc(i.titulo)}</div>
            </div>
        `).join('');
    } catch (e) {
        cont.innerHTML = '<p style="text-align:center; color:var(--texto-muted); padding:20px; grid-column: 1/-1;">No se pudo cargar la galería.</p>';
    }
}

/* ============ RESEÑAS ============ */
async function cargarResenas() {
    const cont = document.getElementById('lista-resenas');
    if (!cont) return;
    try {
        const res = await fetch('api/resenas.php');
        const lista = await res.json();

        if (lista && lista.error) {
            cont.innerHTML = `<p style="color:#d9534f; text-align:center; padding:20px;">${esc(lista.error)}</p>`;
            return;
        }
        if (!Array.isArray(lista) || lista.length === 0) {
            cont.innerHTML = '<p style="text-align:center; color:var(--texto-muted);">Sé el primero en dejar una reseña.</p>';
            return;
        }

        cont.innerHTML = lista.map(r => {
            const calif = parseInt(r.calificacion) || 0;
            const stars = '★'.repeat(calif) + '☆'.repeat(5 - calif);
            const fecha = new Date(r.fecha_creacion).toLocaleDateString('es-MX');
            return `
                <div class="resena-item">
                    <div class="resena-header">
                        <strong>${esc(r.nombre_cliente)}</strong>
                        <span class="resena-fecha">${esc(fecha)}</span>
                    </div>
                    <div class="resena-stars">${stars}</div>
                    <p class="resena-texto">${esc(r.comentario)}</p>
                </div>`;
        }).join('');
    } catch (e) {
        cont.innerHTML = '<p style="text-align:center; color:var(--texto-muted); padding:20px;">No se pudieron cargar las reseñas.</p>';
    }
}

async function enviarResena(event) {
    event.preventDefault();

    if (!clienteData) {
        return mostrarAvisoLogin();
    }

    const calif = document.querySelector('input[name="rating"]:checked');
    const payload = {
        nombre: clienteData.nombre,
        calificacion: calif ? parseInt(calif.value) : 5,
        comentario: document.getElementById('res-comentario').value.trim()
    };

    if (!payload.comentario) {
        return appAlert("Por favor escribe tu comentario.", "Falta comentario", "warning");
    }

    try {
        const res = await fetch('api/resenas.php?action=crear', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            credentials: 'include'
        });
        const d = await res.json();

        if (d.success) {
            appToast("¡Gracias por tu reseña! ⭐", "success");
            event.target.reset();
            cargarResenas();
        } else {
            if (d.error === 'Inicia sesión') {
                mostrarAvisoLogin();
            } else {
                appAlert(d.error || "No pudimos guardar tu reseña.", "Error", "error");
            }
        }
    } catch (e) {
        appAlert("No pudimos conectar con el servidor.", "Sin conexión", "error");
    }
}

/* ============ AUTO-CARGA AL TERMINAR ============ */
window.addEventListener('load', () => {
    if (document.getElementById('galeria-grid')) cargarGaleria();
    if (document.getElementById('lista-resenas')) cargarResenas();
    if (document.getElementById('lista-reservaciones')) cargarReservaciones();
});

/* ============ AVISO LOGIN ============ */
function mostrarAvisoLogin() {
    if (document.getElementById('login-warning-modal')) return;

    try {
        localStorage.setItem('redir_after_login', window.location.pathname + window.location.search);
    } catch (e) { /* ignore */ }

    const modalHTML = `
        <div id="login-warning-modal" class="modal-overlay">
            <div class="modal-content" style="text-align: center; border-radius: 20px; max-width: 400px; margin: auto;">
                <i class="fa-solid fa-lock" style="font-size: 3.5rem; color: var(--dorado); margin-bottom: 15px;"></i>
                <h3 style="color: var(--texto-main); margin-bottom: 10px; font-family: Georgia, serif;">Inicia Sesión</h3>
                <p style="color: var(--texto-muted); margin-bottom: 25px; font-size: 1rem; line-height: 1.5;">Para continuar, primero necesitas iniciar sesión.</p>
                <button class="btn btn-primary full-width" onclick="window.location.href='login.html'"><i class="fa-solid fa-arrow-right-to-bracket"></i> Ir a Iniciar Sesión</button>
                <button class="btn btn-secondary full-width mt-10" onclick="cerrarModalAviso()">Seguir explorando</button>
            </div>
        </div>`;
    document.querySelector('.app-container').insertAdjacentHTML('beforeend', modalHTML);
}

function cerrarModalAviso() {
    const modal = document.getElementById('login-warning-modal');
    if (modal) modal.remove();
}
