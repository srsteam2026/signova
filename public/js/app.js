const app = {
    user: null,
    isMock: false, // Flag to track if we are in mock mode

    // Mock Data for Fallback
    mockData: {
        user: { id: 1, name: "Student Demo", role: "student", register_number: "REG001" },
        requests: [
            { id: 1, letter_type: "Leave Letter", reason: "Fever", from_date: "2023-10-01", to_date: "2023-10-02", tutor_status: "Approved", hod_status: "Approved", admin_status: "Approved", created_at: "2023-10-01" },
            { id: 2, letter_type: "Bonafide Certificate", reason: "Scholarship", from_date: "2023-10-05", to_date: "2023-10-05", tutor_status: "Pending", hod_status: "Pending", admin_status: "Pending", created_at: "2023-10-05" }
        ]
    },

    // Zero Gravity Parallax
    setupParallax: () => {
        document.addEventListener('mousemove', (e) => {
            const shapes = document.querySelectorAll('.geo-shape');
            const x = e.clientX / window.innerWidth;
            const y = e.clientY / window.innerHeight;

            shapes.forEach(shape => {
                const speed = shape.getAttribute('data-speed');
                const xOffset = (window.innerWidth - e.clientX * speed) / 100;
                const yOffset = (window.innerHeight - e.clientY * speed) / 100;

                shape.style.transform = `translate(${xOffset}px, ${yOffset}px)`;
            });
        });
    },

    scrollToAuth: () => {
        const auth = document.getElementById('auth-section');
        auth.classList.remove('hidden');
        auth.scrollIntoView({ behavior: 'smooth' });
    },

    scrollToFeatures: () => {
        // Placeholder for features section
        alert("Features section aimed here.");
    },

    // Helper to fetch or return mock
    safeFetch: async (url, options = {}) => {
        // Automatically point to port 3000 if accessed via another port (e.g. Live Server)
        const isNot3000 = window.location.port !== '3000' && window.location.port !== '';
        const isLocal = ['127.0.0.1', 'localhost'].includes(window.location.hostname);
        const API_BASE = (isNot3000 && isLocal)
            ? `${window.location.protocol}//${window.location.hostname}:3000`
            : '';

        const fullUrl = url.startsWith('http') ? url : `${API_BASE}${url}`;
        console.log(`[NETWORK] Fetching: ${fullUrl}`);

        // Timeout Logic
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000); // 8 second timeout

        try {
            const fetchOptions = {
                ...options,
                signal: controller.signal,
                credentials: 'include' // Essential for cross-origin sessions
            };
            const res = await fetch(fullUrl, fetchOptions);
            clearTimeout(timeoutId);

            // If the server responded with an error (e.g., 401, 403, 500), 
            // return it so the calling function can handle it, DO NOT fallback to mock.
            if (!res.ok) {
                return res;
            }

            return res;
        } catch (err) {
            clearTimeout(timeoutId);
            if (err.name === 'AbortError') {
                console.error("Fetch timed out");
                alert("Network Request Timed Out. Please check your connection or server status.");
            }

            // Only if fetch() itself failed (e.g., Network Error, Server Down)
            console.warn("Backend Unreachable, using Mock Data", err);
            app.isMock = true;

            let errorMsg = "Using Demo Mode (Backend not connected).";
            if (window.location.protocol === 'file:') {
                errorMsg = "Please run 'npm start' and open http://localhost:3000 to connect the backend.";
            }
            app.showToast(errorMsg, "warning");

            // Return a mock response object
            return {
                ok: true,
                status: 200,
                text: async () => JSON.stringify(url.includes('/login') ? { user: app.mockData.user, token: "mock_token", message: "Login successful (Mock)" } : {}),
                json: async () => {
                    if (url.includes('/login') || url.includes('/register')) return { user: app.mockData.user, token: "mock_token", message: "Login successful (Mock)" };
                    if (url.includes('/me')) throw new Error("Mock: Not Authenticated");
                    if (url.includes('/requests') && options.method === 'POST') return { message: "Request saved (Mock)" };
                    if (url.includes('/requests') && options.method === 'PUT') return { message: "Updated (Mock)" };
                    if (url.includes('/requests') && (url.includes('/stats'))) return app.mockData.requests.length ? { total: app.mockData.requests.length, pending: 1, approved: 1 } : { total: 0, pending: 0, approved: 0 };
                    if (url.includes('/requests')) return app.mockData.requests;
                    return {};
                }
            };
        }
    },

    init: async () => {
        try {
            console.log("[INIT] Initializing application...");

            // Port Check
            const currentPort = window.location.port;
            if (currentPort && currentPort !== '3000') {
                const msg = `Running on port ${currentPort}. Backend is on port 3000.`;
                console.warn(`[PORT] ${msg} Please use http://localhost:3000`);
                app.showToast("Note: Using port 3000 is recommended", "warning");
            }


            // Protocol Check
            if (window.location.protocol === 'file:') {
                alert("CRITICAL: You are opening the HTML file directly. \n\nPlease use http://localhost:3000 to avoid 'Empty Response' errors.");
            }

            app.setupEventListeners();
            app.setupParallax();

            const token = localStorage.getItem('auth_token');
            if (token) {
                console.log("[INIT] Token found, checking session...");
                await app.checkSession();
            } else {
                console.log("[INIT] No token, showing auth section.");
                app.showView('auth-section');
            }
        } catch (err) {
            console.error("[INIT] Critical initialization error:", err);
            // Fallback to auth if something crashes
            app.showView('auth-section');
        }
    },

    setupEventListeners: () => {
        console.log('[DEBUG] Setting up event listeners');
        try {
            // Auth Toggles
            const showReg = document.getElementById('show-register');
            if (showReg) {
                showReg.addEventListener('click', (e) => {
                    e.preventDefault();
                    document.getElementById('login-form').classList.add('hidden');
                    document.getElementById('register-form').classList.remove('hidden');
                });
            }

            const showLogin = document.getElementById('show-login');
            if (showLogin) {
                showLogin.addEventListener('click', (e) => {
                    e.preventDefault();
                    document.getElementById('register-form').classList.add('hidden');
                    document.getElementById('login-form').classList.remove('hidden');
                });
            }

            // Forms
            const loginForm = document.getElementById('login-form');
            if (loginForm) {
                console.log('[DEBUG] Login form found, attaching listener');
                loginForm.addEventListener('submit', (e) => {
                    console.log('[DEBUG] Login submit triggered');
                    app.handleLogin(e);
                });
            } else {
                console.error('[CRITICAL] Login form not found in DOM');
                alert('Detailed Error: Login Form Missing');
            }

            const regForm = document.getElementById('register-form');
            if (regForm) regForm.addEventListener('submit', app.handleRegister);

            const logoutBtn = document.getElementById('logout-btn');
            if (logoutBtn) logoutBtn.addEventListener('click', app.handleLogout);

            const reqForm = document.getElementById('request-form');
            if (reqForm) reqForm.addEventListener('submit', app.handleSubmitRequest);

        } catch (err) {
            console.error('[CRITICAL] Error setting up listeners:', err);
            alert('Error initializing app logic: ' + err.message);
        }

        // Modals
        document.getElementById('close-letter-modal').onclick = () => {
            document.getElementById('letter-modal').classList.add('hidden');
        };
        document.getElementById('close-staff-modal').onclick = () => {
            document.getElementById('staff-action-modal').classList.add('hidden');
        };

        // UI Helpers
        const toggleBtn = document.querySelector('.toggle-password');
        if (toggleBtn) {
            toggleBtn.onclick = () => app.togglePasswordVisibility('login-password');
        }

        // Role Change Listener (Hide Dept for Principal/Admin)
        const roleSelect = document.getElementById('login-role');
        const deptGroup = document.getElementById('login-dept-group');
        const deptInput = document.getElementById('login-dept');

        if (roleSelect && deptGroup && deptInput) {
            const toggleDept = () => {
                const role = roleSelect.value;
                if (role === 'principal' || role === 'admin') {
                    deptGroup.classList.add('hidden');
                    deptInput.removeAttribute('required');
                } else {
                    deptGroup.classList.remove('hidden');
                    deptInput.setAttribute('required', 'true');
                }
            };
            roleSelect.addEventListener('change', toggleDept);
            // Run on init
            toggleDept();
        }

        // Check Local Storage for Remember Me
        const savedId = localStorage.getItem('saved_identifier');
        if (savedId) {
            document.getElementById('login-identifier').value = savedId;
            document.getElementById('remember-me').checked = true;
        }
    },

    togglePasswordVisibility: (inputId) => {
        const input = document.getElementById(inputId);
        input.type = input.type === 'password' ? 'text' : 'password';
    },

    checkSession: async () => {
        try {
            const res = await app.safeFetch('/api/auth/me');
            if (res.ok) {
                const data = await res.json();
                app.user = data.user;
                // Keep 'user' key in sync for legacy script compatibility
                localStorage.setItem('user', JSON.stringify(data.user));
                app.loadDashboard();
            } else {
                localStorage.removeItem('auth_token');
                localStorage.removeItem('user');
                app.showView('auth-section');
            }
        } catch (err) {
            localStorage.removeItem('auth_token');
            localStorage.removeItem('user');
            app.showView('auth-section');
        }
    },

    handleLogin: async (e) => {
        e.preventDefault();
        console.log("[DEBUG] Handle Login Clicked");
        const roleSelect = document.getElementById('login-role').value;
        const identifier = document.getElementById('login-identifier').value.trim();
        const department = document.getElementById('login-dept').value;
        const password = document.getElementById('login-password').value.trim();
        const rememberMe = document.getElementById('remember-me').checked;

        if (rememberMe) {
            localStorage.setItem('saved_identifier', identifier);
        } else {
            localStorage.removeItem('saved_identifier');
        }

        // Mock role switching (Update to use Selector + ID logic)
        app.mockData.user = {
            id: 99,
            name: "Demo " + roleSelect,
            role: roleSelect,
            register_number: identifier || "DEMO001",
            department: department || 'CSE'
        };

        try {
            console.log(`[DEBUG] Attempting login: ${identifier} as ${roleSelect}`);
            console.log("[DEBUG] Calling Server...");
            const res = await app.safeFetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ identifier, password, department, role: roleSelect })
            });

            console.log("[DEBUG] Fetch completed, checking response...");

            if (!res) {
                app.showToast('Login failed: No response from server', 'error');
                return;
            }

            // DEBUG: Read text first to see what's wrong
            const rawText = await res.text();
            console.log("[DEBUG] Raw Response Body:", rawText);

            let data;
            try {
                data = JSON.parse(rawText);
            } catch (e) {
                console.error("JSON Parse Error on:", rawText);
                throw new Error("Server returned non-JSON: " + (rawText ? rawText.substring(0, 50) : "Empty Response"));
            }

            console.log("[DEBUG] Login Response Body:", data);

            if (res.ok) {
                app.user = data.user;
                console.log("[DEBUG] Login OK, setting storage...");

                // Secure localStorage access
                try {
                    if (data.token) localStorage.setItem('auth_token', data.token);
                    if (data.user) localStorage.setItem('user', JSON.stringify(data.user));
                } catch (e) {
                    console.warn("localStorage error:", e);
                }

                // UI Redirection
                app.showToast('Login successful', 'success');
                console.log("[DEBUG] Calling app.loadDashboard()...");
                app.loadDashboard();
            } else {
                const errorMsg = data.error || data.message || 'Invalid credentials';
                console.warn("[DEBUG] Login failed:", errorMsg);
                app.showToast(errorMsg, 'error');
            }
        } catch (err) {
            console.error("[DEBUG] Login Exception:", err);
            app.showToast('Login error: ' + err.message, 'error');
        }
    },

    handleRegister: async (e) => {
        e.preventDefault();

        const name = document.getElementById('reg-name').value;
        const register_number = document.getElementById('reg-number').value;
        const department = document.getElementById('reg-dept').value;
        const dob = document.getElementById('reg-dob').value;
        const email = document.getElementById('reg-email').value;
        const password = document.getElementById('reg-password').value;

        // Simple client-side check
        if (!name || !register_number || !department || !email || !password) {
            app.showToast('Please fill in all fields', 'error');
            return;
        }

        try {
            const res = await app.safeFetch('/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, register_number, role: 'student', department, dob, email, password })
            });

            const data = await res.json();

            if (res.ok) {
                app.showToast('Registration successful! Please login.', 'success');
                document.getElementById('register-form').reset();
                document.getElementById('show-login').click();
            } else {
                app.showToast(data.error || 'Registration failed', 'error');
            }
        } catch (err) {
            app.showToast('Registration Error', 'error');
        }
    },

    handleLogout: async () => {
        // await app.safeFetch('/api/auth/logout', { method: 'POST' }); // Optional if stateless
        localStorage.removeItem('auth_token');
        localStorage.removeItem('user');
        app.user = null;
        window.location.reload();
    },

    loadDashboard: () => {
        try {
            console.log(`[UI] Loading dashboard for role: ${app.user.role}`);

            // Check if navbar exists
            const navbar = document.getElementById('navbar');
            if (navbar) {
                navbar.classList.remove('hidden');
            } else {
                console.warn("Navbar not found in DOM");
            }

            const logoutBtn = document.getElementById('logout-btn');
            if (logoutBtn) {
                logoutBtn.classList.remove('hidden');
            }

            // Hide all dashboards
            document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));

            // Normalize role to lowercase for consistency
            const role = (app.user.role || 'student').toLowerCase();

            // Remove previous background classes
            document.body.classList.remove('body-student', 'body-staff', 'body-executive');

            if (role === 'student') {
                document.body.classList.add('body-student');
                document.body.classList.remove('login-mode'); // CRITICAL: Reveal content
                app.showView('dashboard-student');
                // Sync Profile Cards
                document.querySelectorAll('.student-name-display').forEach(el => el.textContent = app.user.name);
                document.querySelectorAll('.student-reg-display').forEach(el => el.textContent = app.user.register_number || 'REG???');
                document.querySelectorAll('.student-dept-display').forEach(el => el.textContent = app.user.department || 'General');
                app.fetchStudentRequests();
            } else {
                // Map roles to dashboard IDs
                let dashboardId = `dashboard-${role}`;

                // Special handling for Principal if role is 'admin' or vice versa
                if (role === 'admin' && !document.getElementById('dashboard-admin')) {
                    dashboardId = 'dashboard-principal'; // Fallback mapping
                }
                if (role === 'principal' && !document.getElementById('dashboard-principal')) {
                    dashboardId = 'dashboard-admin'; // Fallback mapping
                }

                // Fallback for weird roles
                if (!document.getElementById(dashboardId)) {
                    console.warn(`Dashboard ${dashboardId} not found, defaulting to Admin`);
                    dashboardId = 'dashboard-admin';
                }

                // Critical Check
                if (!document.getElementById(dashboardId)) {
                    throw new Error(`Dashboard for role '${role}' (ID: ${dashboardId}) not found in document.`);
                }

                if (role === 'tutor' || role === 'hod') {
                    document.body.classList.add('body-staff');
                } else {
                    document.body.classList.add('body-executive');
                }

                // Sync Staff Profile Cards
                if (role === 'tutor') {
                    document.querySelectorAll('#staff-name-tutor').forEach(el => el.textContent = app.user.name);
                    const tutDept = document.getElementById('tutor-dept-display');
                    if (tutDept) tutDept.textContent = app.user.department || 'Staff';
                }
                if (role === 'hod') {
                    document.querySelectorAll('#staff-name-hod').forEach(el => el.textContent = app.user.name);
                    const hodDept = document.getElementById('hod-dept-display');
                    if (hodDept) hodDept.textContent = app.user.department || 'Head';
                }
                if (role === 'principal') {
                    document.querySelectorAll('#staff-name-principal').forEach(el => el.textContent = app.user.name);
                }
                if (role === 'admin') {
                    document.querySelectorAll('#staff-name-admin').forEach(el => el.textContent = app.user.name);
                }

                document.body.classList.remove('login-mode'); // CRITICAL: Reveal content
                app.showView(dashboardId);
                app.fetchStaffRequests();
            }
            app.fetchStats();
        } catch (err) {
            console.error("[UI] Load Dashboard Error:", err);
            app.showToast("Dashboard Error: " + err.message, "error");
        }
    },

    logout: () => {
        localStorage.removeItem('auth_token');
        app.user = null;
        document.body.classList.remove('body-student', 'body-staff', 'body-executive');
        app.showView('auth-section');
        app.showToast('Logged out successfully', 'info');
    },

    fetchStats: async () => {
        try {
            const res = await app.safeFetch('/api/requests/stats');
            const stats = await res.json();
            const role = (app.user.role || '').toLowerCase(); // Normalize

            if (role === 'student') {
                document.getElementById('std-stat-total').textContent = stats.total;
                document.getElementById('std-stat-pending').textContent = stats.pending;
                document.getElementById('std-stat-approved').textContent = stats.approved;
            } else if (role === 'tutor') {
                document.getElementById('tut-stat-total').textContent = stats.total;
                document.getElementById('tut-stat-pending').textContent = stats.pending;
                document.getElementById('tut-stat-approved').textContent = stats.approved;
            } else if (role === 'hod') {
                document.getElementById('hod-stat-waiting').textContent = stats.waiting || stats.pending; // Fallback
                document.getElementById('hod-stat-approved').textContent = stats.approved;
                document.getElementById('hod-stat-rejected').textContent = stats.rejected;
            } else if (role === 'admin' || role === 'principal') {
                // Principal and Admin now share similar stats keys
                if (document.getElementById('adm-stat-waiting')) {
                    document.getElementById('adm-stat-waiting').textContent = stats.waiting || stats.pending;
                    document.getElementById('adm-stat-approved').textContent = stats.approved;
                    document.getElementById('adm-stat-rejected').textContent = stats.rejected;
                }
                if (document.getElementById('pri-stat-waiting')) {
                    document.getElementById('pri-stat-waiting').textContent = stats.waiting || stats.pending;
                    document.getElementById('pri-stat-approved').textContent = stats.approved;
                    document.getElementById('pri-stat-rejected').textContent = stats.rejected;
                }
            }
        } catch (err) {
            console.error(err);
        }
    },

    handleSubmitRequest: async (e) => {
        e.preventDefault();
        const body = {
            letter_type: document.getElementById('req-type').value,
            subject: document.getElementById('req-subject').value,
            reason: document.getElementById('req-reason').value,
            from_date: document.getElementById('req-from').value,
            to_date: document.getElementById('req-to').value
        };

        try {
            const res = await app.safeFetch('/api/requests', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            if (res.ok) {
                app.showToast('Request submitted', 'success');
                // update mock data
                if (app.isMock) {
                    app.mockData.requests.unshift({
                        id: Date.now(), ...body, tutor_status: 'Pending', hod_status: 'Pending', admin_status: 'Pending', created_at: new Date().toISOString()
                    });
                }

                const modal = document.getElementById('new-request-modal');
                if (modal) modal.classList.add('hidden');

                document.getElementById('request-form').reset();
                app.fetchStudentRequests();
            } else {
                const data = await res.json();
                app.showToast(data.error || 'Submission failed', 'error');
            }
        } catch (err) {
            app.showToast('Submission failed', 'error');
        }
    },

    fetchStudentRequests: async () => {
        const container = document.getElementById('student-request-list');
        if (!container) return;
        container.innerHTML = '<p class="loading">Loading requests...</p>';

        try {
            console.log("[UI] Fetching requests for student...");
            const res = await app.safeFetch('/api/requests');
            const requests = await res.json();

            container.innerHTML = requests.length ? '' : '<p class="subtitle">No requests found.</p>';

            requests.forEach(req => {
                const card = document.createElement('div');
                card.className = 'request-card layout-vertical';
                card.innerHTML = `
                <div class="req-card-content">
                    <div class="req-details-grid">
                        <p><strong>Request:</strong> ${req.letter_type}</p>
                        <p><strong>From:</strong> ${req.from_date}</p>
                        <p><strong>To:</strong> ${req.to_date}</p>
                        <p><strong>Date:</strong> ${new Date(req.created_at).toLocaleDateString()}</p>
                        <p><strong>Reason:</strong> ${req.reason}</p>
                        <p><strong>Name:</strong> ${app.user.name}</p>
                    </div>
                    <div class="status-indicators">
                        ${app.getStatusBadge('Tutor', req.tutor_status)}
                        ${app.getStatusBadge('HOD', req.hod_status)}
                        ${app.getStatusBadge('Principal', req.principal_status || 'Pending')} 
                        ${app.getStatusBadge('Admin', req.admin_status || 'Pending')} 
                    </div>
                </div>
                <div class="req-card-actions">
                     ${(req.admin_status === 'Approved') ?
                        `<button class="btn btn-sm btn-primary" onclick='app.viewLetter(${JSON.stringify(req).replace(/'/g, "&#39;")})'>View Letter</button>` :
                        '<span class="badge status-pending">Status: Processing</span>'}
                </div>
            `;
                container.appendChild(card);
            });
        } catch (e) {
            console.error("[UI] Error loading student requests:", e);
            container.innerHTML = `<p class="error">Failed to load requests.</p>`;
        }
    },

    fetchStaffRequests: async () => {
        const role = (app.user.role || '').toLowerCase();
        const containerId = `${role}-request-list`;
        const container = document.getElementById(containerId);
        if (!container) return;

        container.innerHTML = '<p class="loading">Fetching requests...</p>';

        try {
            const res = await app.safeFetch('/api/requests');
            const requests = await res.json();

            container.innerHTML = requests.length ? '' : '<p class="subtitle">No requests pending.</p>';

            requests.forEach(req => {
                const card = document.createElement('div');
                card.className = 'request-card layout-vertical';
                card.innerHTML = `
                    <div class="req-card-content">
                        <div class="req-details-grid">
                            <p><strong>Request:</strong> ${req.letter_type}</p>
                            <p><strong>From:</strong> ${req.from_date}</p>
                            <p><strong>To:</strong> ${req.to_date}</p>
                            <p><strong>Date:</strong> ${new Date(req.created_at).toLocaleDateString()}</p>
                            <p><strong>Reason:</strong> ${req.reason}</p>
                            <p><strong>Name:</strong> ${req.name || 'Student'}</p>
                            <p><strong>Reg No:</strong> ${req.register_number || '-'}</p>
                        </div>
                    </div>
                    <div class="req-card-actions">
                        <button class="btn btn-sm btn-primary" onclick='app.openStaffActionModal(${JSON.stringify(req).replace(/'/g, "&#39;")})'>View Details & Action</button>
                    </div>
                `;
                container.appendChild(card);
            });
        } catch (e) {
            container.innerHTML = `<p class="error">Error loading requests.</p>`;
        }
    },

    openStaffActionModal: (req) => {
        const modal = document.getElementById('staff-action-modal');
        const content = document.getElementById('staff-modal-content');
        const role = (app.user.role || '').toLowerCase();

        // Build Detail View
        let detailsHtml = `
            <div style="background: rgba(0,0,0,0.02); padding: 15px; border-radius: 12px; margin-bottom: 15px;">
                <p><strong>Student:</strong> ${req.name} (${req.register_number})</p>
                <p><strong>Type:</strong> ${req.letter_type}</p>
                <p><strong>Subject:</strong> ${req.subject || 'N/A'}</p>
                <p><strong>Reason:</strong> ${req.reason}</p>
                <p><strong>Dates:</strong> ${req.from_date} to ${req.to_date}</p>
            </div>
        `;

        // Show Previous Comments based on Role workflow
        if (role === 'hod' || role === 'admin' || role === 'principal') {
            detailsHtml += `<p><strong>Tutor Remarks:</strong> <span class="text-muted">"${req.tutor_comment || 'N/A'}"</span></p>`;
        }
        if (role === 'admin' || role === 'principal') {
            detailsHtml += `<p><strong>HOD Remarks:</strong> <span class="text-muted">"${req.hod_comment || 'N/A'}"</span></p>`;
        }
        if (role === 'admin') {
            detailsHtml += `<p><strong>Principal Remarks:</strong> <span class="text-muted">"${req.principal_comment || 'N/A'}"</span></p>`;
        }

        content.innerHTML = detailsHtml;

        // Setup Buttons
        document.getElementById('staff-comment-box').value = '';

        const approveBtn = document.getElementById('btn-modal-approve');
        const rejectBtn = document.getElementById('btn-modal-reject');

        approveBtn.textContent = (role === 'admin') ? 'Final Approve & Seal' : 'Approve & Forward';

        approveBtn.onclick = () => {
            const comment = document.getElementById('staff-comment-box').value;
            app.updateStatus(req.id, 'approve', comment);
            modal.classList.add('hidden');
        };

        rejectBtn.onclick = () => {
            const comment = document.getElementById('staff-comment-box').value;
            app.updateStatus(req.id, 'reject', comment);
            modal.classList.add('hidden');
        };

        modal.classList.remove('hidden');
    },

    updateStatus: async (id, action, comment) => {
        try {
            const res = await app.safeFetch(`/api/requests/${id}/action`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action, comment })
            });

            if (res.ok) {
                app.showToast(`Request ${action}ed`, 'success');
                app.fetchStaffRequests();
                app.fetchStats(); // Update stats immediately
            } else {
                app.showToast('Update failed', 'error');
            }
        } catch (err) {
            app.showToast('Error updating status', 'error');
        }
    },

    printLetter: () => {
        window.print();
    },

    viewLetter: (req) => {
        const user = app.user;
        const today = new Date().toLocaleDateString();

        let subject = "";
        let bodyContent = "";
        let toAddress = "";
        let fromAddress = "";

        // Common styles
        const containerStyle = "padding: 3rem; max-width: 800px; margin: 0 auto; color: #000; font-family: 'Times New Roman', serif; line-height: 1.6; text-align: left; background: white;";
        const bold = (text) => `<strong>${text}</strong>`;

        // Helper to format date range
        const dateRange = (req.from_date === req.to_date) ? req.from_date : `${req.from_date} to ${req.to_date}`;

        // Standard From Address
        const standardFrom = `
            ${bold('From')}<br>
            ${user.name}<br>
            ${user.register_number} / ${user.department}<br>
            College Name
        `;

        // Default to standard from, override if needed (e.g. Hostel)
        fromAddress = standardFrom;

        switch (req.letter_type) {
            case 'Hostel Vacating Letter': // 1. Hostel Vacating
                fromAddress = `
                    ${bold('From')}<br>
                    ${user.name}<br>
                    ${user.register_number} / ${user.department}<br>
                    Room No: [Room No], [Hostel Name]<br>
                    College Name
                `;
                toAddress = `
                    ${bold('To')}<br>
                    The Hostel Warden<br>
                    [Hostel Name]<br>
                    College Name
                `;
                subject = req.subject || `Request for Hostel Vacating`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I am ${bold(user.name)} studying in ${bold(user.department)} and staying in Room No [Room No] of [Hostel Name] Hostel. I request permission to vacate the hostel on ${bold(req.from_date)} as I have ${bold(req.reason)}.
                    <br><br>
                    I will clear all hostel dues and return the hostel property before leaving. Kindly grant me permission to vacate.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours sincerely,
                    <br><br>
                    ${user.name}<br>
                    ${user.register_number}
                `;
                break;

            case 'ID Card Request Letter': // 2. ID Card Request
                toAddress = `
                    ${bold('To')}<br>
                    The Principal<br>
                    College Name
                `;
                subject = req.subject || `Request for Issue of ID Card`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I am ${bold(user.name)} of ${bold(user.department)} bearing Register Number ${bold(user.register_number)}. I request you to issue my college ID card as I have ${bold(req.reason)}.
                    <br><br>
                    Kindly do the needful.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours sincerely,
                    <br>
                    ${user.name}<br>
                    ${user.register_number}
                `;
                break;

            case 'Fees Permission Letter': // 3. Fees Permission
                toAddress = `
                    ${bold('To')}<br>
                    The Principal<br>
                    College Name
                `;
                subject = req.subject || `Request for Permission to Pay Fees Later`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I am ${bold(user.name)} of ${bold(user.department)} bearing Register Number ${bold(user.register_number)}. I request permission to pay my semester fees after ${bold(req.to_date)} / in installments due to ${bold(req.reason)}.
                    <br><br>
                    I assure you that I will pay the fees within the permitted time. Kindly consider my request.
                    <br><br>
                    Yours sincerely,
                    <br>
                    ${user.name}<br>
                    ${user.register_number}
                `;
                break;

            case 'Certificate Request Letter': // 4. Certificate Request
                toAddress = `
                    ${bold('To')}<br>
                    The Principal<br>
                    College Name
                `;
                subject = req.subject || `Request for Certificate`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I am ${bold(user.name)} of ${bold(user.department)} bearing Register Number ${bold(user.register_number)}. I request you to issue me a ${bold(req.reason)}. My details are:
                    <br>
                    Name: ${user.name}<br>
                    Reg No: ${user.register_number}<br>
                    Department: ${user.department}
                    <br><br>
                    This certificate is required for the specified purpose. Kindly issue it.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours sincerely,
                    <br>
                    ${user.name}
                `;
                break;

            case 'Exam Related Letter': // 5. Exam Related
                toAddress = `
                    ${bold('To')}<br>
                    The Controller of Examinations<br>
                    College Name
                `;
                subject = req.subject || `Request Regarding Examination`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I am ${bold(user.name)} of ${bold(user.department)} bearing Register Number ${bold(user.register_number)}. I request permission regarding the examination issue: ${bold(req.reason)} held on ${bold(req.from_date)}.
                    <br><br>
                    Kindly consider my request and do the needful.
                    <br><br>
                    Yours sincerely,
                    <br>
                    ${user.name}
                `;
                break;

            case 'Scholarship Letter': // 6. Scholarship
                toAddress = `
                    ${bold('To')}<br>
                    The Principal<br>
                    College Name
                `;
                subject = req.subject || `Request for Scholarship`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I am ${bold(user.name)} of ${bold(user.department)} bearing Register Number ${bold(user.register_number)}. I request you to grant me scholarship as ${bold(req.reason)}. I am studying ${bold(user.department)} and my academic performance is satisfactory.
                    <br><br>
                    Kindly consider my request.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours sincerely,
                    <br>
                    ${user.name}
                `;
                break;

            case 'Attendance Condonation Letter': // 7. Attendance Condonation
                toAddress = `
                    ${bold('To')}<br>
                    The HOD<br>
                    ${user.department}<br>
                    College Name
                `;
                subject = req.subject || `Request for Attendance Condonation`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I am ${bold(user.name)} of ${bold(user.department)} bearing Register Number ${bold(user.register_number)}. My attendance percentage is low due to ${bold(req.reason)}. I kindly request you to condone my attendance shortage and permit me to appear for examinations from ${bold(req.from_date)} to ${bold(req.to_date)}.
                    <br><br>
                    I assure regular attendance hereafter.
                    <br><br>
                    Yours sincerely,
                    <br>
                    ${user.name}
                `;
                break;

            case 'Leave Letter': // 8. Leave Letter
                toAddress = `
                    ${bold('To')}<br>
                    The Class Advisor / HOD<br>
                    ${user.department}<br>
                    College Name
                `;
                subject = req.subject || `Request for leave on ${dateRange}`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I am ${bold(user.name)} of ${bold(user.department)} bearing Register Number ${bold(user.register_number)}. I respectfully request permission to grant me leave on ${bold(dateRange)} due to ${bold(req.reason)}.
                    <br><br>
                    I assure you that I will complete all the missed work after returning. Kindly grant me permission for the same.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours sincerely,
                    <br>
                    ${user.name}<br>
                    ${user.register_number}
                `;
                break;

            case 'On Duty (OD) Letter': // 9. OD Letter
                toAddress = `
                    ${bold('To')}<br>
                    The Head of the Department<br>
                    ${user.department}<br>
                    College Name
                `;
                subject = req.subject || `Request for OD on ${dateRange}`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I am ${bold(user.name)} of ${bold(user.department)} bearing Register Number ${bold(user.register_number)}. I would like to inform you that I am participating in ${bold(req.reason)} conducted on ${bold(dateRange)}.
                    <br><br>
                    Hence, I kindly request you to grant me On Duty (OD) for the above-mentioned date. I assure you that I will make up for the missed classes.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours obediently,
                    <br>
                    ${user.name}<br>
                    ${user.register_number}
                `;
                break;

            case 'Bonafide Certificate Letter': // 10. Bonafide
                toAddress = `
                    ${bold('To')}<br>
                    The Principal<br>
                    College Name
                `;
                subject = req.subject || `Request for Bonafide Certificate`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I am ${bold(user.name)} student of ${bold(user.department)} bearing Register Number ${bold(user.register_number)}. I kindly request you to issue me a Bonafide Certificate for the purpose of ${bold(req.reason)}.
                    <br><br>
                    I shall be very grateful to you for your support.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours sincerely,
                    <br>
                    ${user.name}<br>
                    ${user.register_number}
                `;
                break;

            case 'Hostel Outpass Letter': // 11. Hostel Outpass
                fromAddress = `
                    ${bold('From')}<br>
                    ${user.name}<br>
                    ${user.register_number}<br>
                    ${user.department}<br>
                    Room No: [Room No], [Hostel Name]
                `;
                toAddress = `
                    ${bold('To')}<br>
                    The Hostel Warden<br>
                    [Hostel Name]<br>
                    College Name
                `;
                subject = req.subject || `Request for Hostel Outpass`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I am ${bold(user.name)} bearing Register Number ${bold(user.register_number)}. I respectfully request permission to leave the hostel on ${bold(req.from_date)} for ${bold(req.reason)}. I will return to the hostel on ${bold(req.to_date)}.
                    <br><br>
                    I assure you that I will follow all hostel rules and regulations.
                    <br><br>
                    Kindly grant me permission.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours obediently,
                    <br>
                    ${user.name}<br>
                    ${user.register_number}
                `;
                break;

            default:
                toAddress = `${bold('To')}<br>The Principal<br>College Name`;
                subject = `${req.letter_type} Request`;
                bodyContent = `Respected Sir/Madam,<br><br>Requesting permission for ${req.letter_type}.<br>Reason: ${req.reason}`;
        }

        const fullLetter = `
            <div style="${containerStyle}">
                <div style="margin-bottom: 2rem;">${fromAddress}</div>
                <div style="margin-bottom: 2rem;">${toAddress}</div>
                <div style="margin-bottom: 1rem;">${bold('Date:')} ${today}</div>
                <div style="margin-bottom: 2rem;">${bold('Subject:')} ${subject}</div>
                ${bodyContent}
                
                <div style="margin-top: 4rem; display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem;">
                    <!-- Tutor Stamp -->
                    <div style="text-align: center;">
                        <div class="digital-stamp" style="${req.tutor_status !== 'Approved' ? 'opacity: 0.1; filter: grayscale(1);' : ''}">
                            <div class="stamp-tick">✔</div>
                            <div>Tutor</div>
                            <div style="font-size: 0.5rem;">Verified</div>
                        </div>
                        <small style="display:block; margin-top:5px;">Class Advisor</small>
                    </div>

                    <!-- HOD Stamp -->
                    <div style="text-align: center;">
                        <div class="digital-stamp" style="${req.hod_status !== 'Approved' ? 'opacity: 0.1; filter: grayscale(1);' : ''}">
                            <div class="stamp-tick">✔</div>
                            <div>HOD</div>
                            <div style="font-size: 0.5rem;">Verified</div>
                        </div>
                        <small style="display:block; margin-top:5px;">Dept Head</small>
                    </div>

                    <!-- Principal Stamp -->
                    <div style="text-align: center;">
                        <div class="digital-stamp" style="${req.principal_status !== 'Approved' ? 'opacity: 0.1; filter: grayscale(1);' : ''}">
                            <div class="stamp-tick">✔</div>
                            <div>Principal</div>
                            <div style="font-size: 0.5rem;">Verified</div>
                        </div>
                        <small style="display:block; margin-top:5px;">Authority</small>
                    </div>

                    <!-- Admin Stamp -->
                    <div style="text-align: center;">
                        <div class="digital-stamp" style="${req.admin_status !== 'Approved' ? 'opacity: 0.1; filter: grayscale(1);' : 'border-color: #b45309; color: #b45309; background: rgba(180, 83, 9, 0.05);'}">
                            <div class="stamp-tick">✔</div>
                            <div>Admin</div>
                            <div style="font-size: 0.5rem;">Final Seal</div>
                        </div>
                        <small style="display:block; margin-top:5px;">Office Seal</small>
                    </div>
                </div>
            </div>
        `;

        document.getElementById('letter-text').innerHTML = fullLetter;
        document.getElementById('letter-modal').classList.remove('hidden');
    },

    getStatusBadge: (role, status) => {
        let cls = 'status-pending';
        if (status === 'Approved') cls = 'status-approved';
        if (status === 'Rejected') cls = 'status-rejected';
        return `<span class="req-status-badge ${cls}">${role}: ${status}</span>`;
    },

    showView: (viewId) => {
        document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));
        const targetView = document.getElementById(viewId);
        if (targetView) targetView.classList.remove('hidden');

        // Toggle background for login/register
        if (viewId === 'auth-section') {
            document.body.classList.add('login-mode');
        } else {
            document.body.classList.remove('login-mode');
        }
    },

    showToast: (msg, type = 'info') => {
        const t = document.getElementById('toast');
        t.textContent = msg;
        t.className = `toast ${type}`; // Add type class if needed for color
        t.classList.remove('hidden');
        setTimeout(() => t.classList.add('hidden'), 3000);
    }
};

// Global Error Handler
window.addEventListener('error', (event) => {
    console.error('Captured Global Error:', event.error);
    if (app && app.showToast) {
        app.showToast("Critical Error: " + (event.message || "Unknown error"), "error");
    }
});

window.onload = app.init;

// Make functions globally accessible for inline onclick handlers
window.togglePasswordVisibility = app.togglePasswordVisibility;
window.app = app;
