const app = {
    user: null,
    isMock: false, // Flag to track if we are in mock mode
    
    // Letter types that require admin approval (full chain)
    ADMIN_REQUIRED_LETTERS: ['Fees Permission', 'Hostel Vacating'],
    
    // Letter types that require COE approval (exam related)
    COE_REQUIRED_LETTERS: ['Exam', 'Hall Ticket', 'Revaluation', 'Supplementary', 'Arrear'],
    
    // Letter types that require Warden approval (hostel outpass)
    WARDEN_REQUIRED_LETTERS: ['Hostel Outpass', 'Outpass'],
    
    // Check if letter type requires admin approval
    requiresAdminApproval: (letterType) => {
        return app.ADMIN_REQUIRED_LETTERS.some(type => 
            letterType && letterType.toLowerCase().includes(type.toLowerCase())
        );
    },
    
    // Check if letter type requires COE approval (exam related)
    requiresCOEApproval: (letterType) => {
        return app.COE_REQUIRED_LETTERS.some(type => 
            letterType && letterType.toLowerCase().includes(type.toLowerCase())
        );
    },
    
    // Check if letter type requires Warden approval (hostel outpass)
    requiresWardenApproval: (letterType) => {
        return app.WARDEN_REQUIRED_LETTERS.some(type => 
            letterType && letterType.toLowerCase().includes(type.toLowerCase())
        );
    },
    
    // Check if request is fully approved (considers letter type)
    isFullyApproved: (req) => {
        if (app.requiresCOEApproval(req.letter_type)) {
            return req.coe_status === 'Approved';
        } else if (app.requiresWardenApproval(req.letter_type)) {
            return req.warden_status === 'Approved';
        } else if (app.requiresAdminApproval(req.letter_type)) {
            return req.admin_status === 'Approved';
        } else {
            return req.principal_status === 'Approved';
        }
    },

    // Mock Data for Fallback
    mockData: {
        user: { id: 1, name: "Student Name", role: "student", register_number: "REG001" },
        requests: []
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
            app.initScrollReveal();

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
                if (role === 'principal' || role === 'admin' || role === 'coe' || role === 'warden') {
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

        // Date Restrictions for Request Form
        const reqFrom = document.getElementById('req-from');
        const reqTo = document.getElementById('req-to');
        const reqType = document.getElementById('req-type');
        const dateToContainer = document.getElementById('date-to-container');
        const dateFromLabel = document.getElementById('date-from-label');

        if (reqFrom && reqTo && reqType && dateToContainer && dateFromLabel) {
            const today = new Date().toISOString().split('T')[0];
            reqFrom.setAttribute('min', today);
            reqTo.setAttribute('min', today);

            const odFields = document.getElementById('od-fields');

            const updateDateFields = () => {
                const type = reqType.value;
                const needsRange = [
                    'Leave Letter',
                    'On Duty (OD) Letter',
                    'Hostel Outpass Letter'
                ].includes(type);

                if (needsRange) {
                    dateToContainer.classList.remove('hidden');
                    dateFromLabel.innerText = "From Date";
                    reqTo.setAttribute('required', 'true');
                } else {
                    dateToContainer.classList.add('hidden');
                    dateFromLabel.innerText = "Date";
                    reqTo.removeAttribute('required');
                }

                // Show/hide OD/Bonafide-specific fields (team members & proof)
                if (odFields) {
                    if (type === 'On Duty (OD) Letter' || type === 'Bonafide Certificate Letter') {
                        odFields.classList.remove('hidden');
                        // Update section header based on type
                        const odHeader = odFields.querySelector('h4');
                        if (odHeader) {
                            if (type === 'Bonafide Certificate Letter') {
                                odHeader.innerHTML = '<i class="fas fa-users"></i> Additional Details (Team Members & Proof)';
                            } else {
                                odHeader.innerHTML = '<i class="fas fa-users"></i> On Duty Details';
                            }
                        }
                    } else {
                        odFields.classList.add('hidden');
                    }
                }
            };

            reqType.addEventListener('change', updateDateFields);
            updateDateFields(); // Run on init

            reqFrom.addEventListener('change', () => {
                reqTo.setAttribute('min', reqFrom.value);
                if (reqTo.value && reqTo.value < reqFrom.value) {
                    reqTo.value = reqFrom.value;
                }
            });

            // Add team member button
            const addMemberBtn = document.getElementById('add-team-member');
            if (addMemberBtn) {
                addMemberBtn.addEventListener('click', () => {
                    const list = document.getElementById('team-members-list');
                    const newRow = document.createElement('div');
                    newRow.className = 'team-member-row';
                    newRow.style.cssText = 'display: flex; gap: 0.5rem; flex-wrap: wrap;';
                    newRow.innerHTML = `
                        <input type="text" class="team-member-name" placeholder="Member name" style="flex: 1; min-width: 120px;">
                        <input type="text" class="team-member-reg" placeholder="Reg. No." style="width: 100px;">
                        <input type="text" class="team-member-dept" placeholder="Department" style="width: 120px;">
                        <input type="text" class="team-member-year" placeholder="Year" style="width: 80px;">
                        <button type="button" class="remove-member-btn" style="background: rgba(239, 68, 68, 0.1); color: #ef4444; border: none; padding: 0.4rem 0.6rem; border-radius: 6px; cursor: pointer;">
                            <i class="fas fa-times"></i>
                        </button>
                    `;
                    list.appendChild(newRow);
                    newRow.querySelector('.remove-member-btn').addEventListener('click', () => newRow.remove());
                });
            }

            // File upload button
            const uploadBtn = document.getElementById('upload-proof-btn');
            const fileInput = document.getElementById('od-proof');
            const filenameSpan = document.getElementById('proof-filename');
            if (uploadBtn && fileInput) {
                uploadBtn.addEventListener('click', () => fileInput.click());
                fileInput.addEventListener('change', () => {
                    if (fileInput.files.length > 0) {
                        filenameSpan.textContent = fileInput.files[0].name;
                        filenameSpan.style.color = '#10b981';
                    } else {
                        filenameSpan.textContent = 'No file selected';
                        filenameSpan.style.color = 'var(--text-muted)';
                    }
                });
            }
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
            name: roleSelect === 'student' ? "Student Name" : "Demo " + roleSelect,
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

            // Sidebar Logic
            const sidebar = document.getElementById('sidebar');
            if (sidebar) {
                sidebar.classList.remove('hidden');
                document.body.classList.add('with-sidebar');

                // Sync Sidebar Profile
                const sbName = document.getElementById('sidebar-user-name');
                const sbRole = document.getElementById('sidebar-user-role');
                if (sbName) sbName.textContent = app.user.name;
                if (sbRole) sbRole.textContent = (app.user.role || 'User').toUpperCase();

                // Sidebar Logout
                const sbLogout = document.getElementById('logout-btn-sidebar');
                if (sbLogout) sbLogout.onclick = app.handleLogout;
            }

            // Mobile toggle logic (attach only once or check existence)
            const mobileBtn = document.getElementById('mobile-menu-btn');
            if (mobileBtn) {
                mobileBtn.onclick = () => {
                    sidebar.classList.toggle('mobile-open');
                };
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
                document.querySelectorAll('.student-year-display').forEach(el => el.textContent = app.user.year || '3rd Year / 6th Semester');
                document.querySelectorAll('.student-dept-display').forEach(el => el.textContent = app.user.department || 'General');
                app.fetchStudentRequests();

                // Default to Dashboard view
                app.showStdDashboard();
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
                    console.log(`[DEBUG] Staff role detected: ${role}. Adding body-staff class.`);
                    document.body.classList.add('body-staff');
                } else {
                    document.body.classList.add('body-executive');
                }

                // Sync Staff Profile Cards
                if (role === 'tutor') {
                    document.querySelectorAll('#staff-name-tutor').forEach(el => el.textContent = app.user.name);
                    const tutDept = document.getElementById('tutor-dept-display');
                    if (tutDept) tutDept.textContent = app.user.department || 'Staff';
                    const tutId = document.getElementById('tutor-id-display');
                    if (tutId) tutId.textContent = app.user.regNumber || app.user.staffId || '--';
                }
                if (role === 'hod') {
                    document.querySelectorAll('#staff-name-hod').forEach(el => el.textContent = app.user.name);
                    const hodDept = document.getElementById('hod-dept-display');
                    if (hodDept) hodDept.textContent = app.user.department || 'Head';
                    const hodId = document.getElementById('hod-id-display');
                    if (hodId) hodId.textContent = app.user.regNumber || app.user.staffId || '--';
                }
                if (role === 'principal') {
                    document.querySelectorAll('#staff-name-principal').forEach(el => el.textContent = app.user.name);
                    const priId = document.getElementById('principal-id-display');
                    if (priId) priId.textContent = app.user.regNumber || app.user.staffId || '--';
                }
                if (role === 'admin') {
                    document.querySelectorAll('#staff-name-admin').forEach(el => el.textContent = app.user.name);
                    const admId = document.getElementById('admin-id-display');
                    if (admId) admId.textContent = app.user.regNumber || app.user.staffId || '--';
                }
                if (role === 'coe') {
                    document.querySelectorAll('#staff-name-coe').forEach(el => el.textContent = app.user.name);
                    const coeId = document.getElementById('coe-id-display');
                    if (coeId) coeId.textContent = app.user.regNumber || app.user.staffId || '--';
                }
                if (role === 'warden') {
                    document.querySelectorAll('#staff-name-warden').forEach(el => el.textContent = app.user.name);
                    const wardenId = document.getElementById('warden-id-display');
                    if (wardenId) wardenId.textContent = app.user.regNumber || app.user.staffId || '--';
                }

                document.body.classList.remove('login-mode'); // CRITICAL: Reveal content
                document.body.classList.add('with-sidebar'); // Layout fix
                app.showView(dashboardId);
                app.showStaffDashboard(); // Activate sidebar logic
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
        document.body.classList.remove('body-student', 'body-staff', 'body-executive', 'with-sidebar');
        document.getElementById('sidebar').classList.add('hidden');
        app.showView('auth-section');
        app.showToast('Logged out successfully', 'info');
    },


    // --- Sidebar Navigation Routing ---
    navDashboard: (e) => {
        if (e) e.preventDefault();
        const role = (app.user.role || '').toLowerCase();
        if (role === 'student') app.showStdDashboard();
        else app.showStaffDashboard();
    },

    navRequests: (e) => {
        if (e) e.preventDefault();
        const role = (app.user.role || '').toLowerCase();
        if (role === 'student') app.showStdRequests();
        else app.showStaffRequests();
    },

    navHistory: (e) => {
        if (e) e.preventDefault();
        const role = (app.user.role || '').toLowerCase();
        if (role === 'student') app.showStdHistory();
        else app.showStaffHistory();
    },

    navProfile: (e) => {
        if (e) e.preventDefault();
        const role = (app.user.role || '').toLowerCase();
        if (role === 'student') app.showStdProfile();
        else app.showStaffProfile();
    },

    // --- Staff Sidebar Navigation ---
    getRolePrefix: () => {
        const role = (app.user.role || '').toLowerCase();
        if (role === 'tutor') return 'tutor';
        if (role === 'hod') return 'hod';
        if (role === 'principal') return 'principal';
        if (role === 'admin') return 'admin';
        if (role === 'coe') return 'coe';
        if (role === 'warden') return 'warden';
        return '';
    },

    hideAllStaffSections: () => {
        const prefix = app.getRolePrefix();
        if (!prefix) return;
        ['section-header', 'section-stats', 'section-pending', 'section-history'].forEach(suffix => {
            const el = document.getElementById(`${prefix}-${suffix}`);
            if (el) el.classList.add('hidden');
        });
        
        // Hide inline letter preview when navigating
        const role = (app.user.role || '').toLowerCase();
        const previewIds = {
            'tutor': 'tutor-letter-preview',
            'hod': 'hod-letter-preview',
            'principal': 'principal-letter-preview',
            'admin': 'admin-letter-preview',
            'coe': 'coe-letter-preview',
            'warden': 'warden-letter-preview'
        };
        const previewId = previewIds[role];
        if (previewId) {
            const preview = document.getElementById(previewId);
            if (preview) preview.classList.add('hidden');
        }
        
        document.querySelectorAll('.sidebar-nav .nav-item').forEach(el => el.classList.remove('active'));
    },

    // Update stats display for staff dashboards
    updateStaffStats: (role, stats) => {
        let prefix = '';
        if (role === 'tutor') prefix = 'tut';
        else if (role === 'hod') prefix = 'hod';
        else if (role === 'principal') prefix = 'pri';
        else if (role === 'admin') prefix = 'adm';
        else if (role === 'coe') prefix = 'coe';
        else if (role === 'warden') prefix = 'warden';

        const statsMap = {
            total: stats.total || 0,
            pending: stats.pending || 0,
            approved: stats.approved || 0,
            rejected: stats.rejected || 0
        };

        Object.entries(statsMap).forEach(([key, value]) => {
            const el = document.getElementById(`${prefix}-stat-${key}`);
            if (el) el.textContent = value;
        });
    },

    showStaffDashboard: (e) => {
        console.log("[DEBUG] showStaffDashboard called");
        if (e) e.preventDefault();
        app.hideAllStaffSections();
        const prefix = app.getRolePrefix();
        console.log(`[DEBUG] Role prefix: ${prefix}`);
        // Dashboard: Header + Stats + Pending + History (Full View)
        ['section-header', 'section-stats', 'section-pending', 'section-history'].forEach(suffix => {
            const el = document.getElementById(`${prefix}-${suffix}`);
            if (el) el.classList.remove('hidden');
        });
        document.getElementById('nav-dashboard').classList.add('active');
    },

    showStaffRequests: (e) => {
        if (e) e.preventDefault();
        app.hideAllStaffSections();
        const prefix = app.getRolePrefix();
        // Requests: Header + Stats + Pending
        ['section-header', 'section-stats', 'section-pending'].forEach(suffix => {
            const el = document.getElementById(`${prefix}-${suffix}`);
            if (el) el.classList.remove('hidden');
        });
        document.getElementById('nav-requests').classList.add('active');
    },

    showStaffHistory: (e) => {
        if (e) e.preventDefault();
        app.hideAllStaffSections();
        const prefix = app.getRolePrefix();
        // History: Header + Stats + History
        ['section-header', 'section-stats', 'section-history'].forEach(suffix => {
            const el = document.getElementById(`${prefix}-${suffix}`);
            if (el) el.classList.remove('hidden');
        });
        document.getElementById('nav-history').classList.add('active');
    },

    showStaffProfile: (e) => {
        if (e) e.preventDefault();
        app.hideAllStaffSections();
        const prefix = app.getRolePrefix();
        // Profile: Header + Stats
        ['section-header', 'section-stats'].forEach(suffix => {
            const el = document.getElementById(`${prefix}-${suffix}`);
            if (el) el.classList.remove('hidden');
        });
        document.getElementById('nav-profile').classList.add('active');
    },

    // --- Student Sidebar Navigation ---
    hideAllStdSections: () => {
        // Only hide the main content sections
        ['std-section-apply', 'std-section-history', 'std-section-profile', 'std-section-active'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.classList.add('hidden');
        });

        // Hide inline letter preview when navigating
        const letterPreview = document.getElementById('inline-letter-preview');
        if (letterPreview) letterPreview.classList.add('hidden');

        // Ensure Header and Stats are ALWAYS visible for all 4 views
        ['std-section-header', 'std-section-stats'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.classList.remove('hidden');
        });

        // Reset sidebar active states
        document.querySelectorAll('.sidebar-nav .nav-item').forEach(el => el.classList.remove('active'));
    },

    showStdDashboard: (e) => {
        if (e) e.preventDefault();
        app.hideAllStdSections();

        // Dashboard: Show Active Requests only
        document.getElementById('std-section-active').classList.remove('hidden');
        document.getElementById('nav-dashboard').classList.add('active');
    },

    showStdRequests: (e) => {
        if (e) e.preventDefault();
        app.hideAllStdSections();

        // Requests: Show Apply Form + Active Requests
        document.getElementById('std-section-apply').classList.remove('hidden');
        document.getElementById('nav-requests').classList.add('active');
    },

    showStdHistory: (e) => {
        if (e) e.preventDefault();
        app.hideAllStdSections();

        // History: Show History Table
        document.getElementById('std-section-history').classList.remove('hidden');
        document.getElementById('nav-history').classList.add('active');
    },

    showStdProfile: (e) => {
        if (e) e.preventDefault();
        app.hideAllStdSections();

        // Profile: Hide header and stats, show only profile details
        document.getElementById('std-section-header').classList.add('hidden');
        document.getElementById('std-section-stats').classList.add('hidden');
        document.getElementById('std-section-profile').classList.remove('hidden');
        document.getElementById('nav-profile').classList.add('active');

        // Populate profile with student data
        const user = app.user || {};
        document.getElementById('profile-name').textContent = user.name || '--';
        document.getElementById('profile-reg-number').textContent = user.register_number || user.userId || '--';
        document.getElementById('profile-department').textContent = user.department || '--';
        document.getElementById('profile-email').textContent = user.email || '--';
        document.getElementById('profile-year').textContent = user.year || '3rd Year / 6th Semester';
        document.getElementById('profile-phone').textContent = user.phone || '--';
        document.getElementById('profile-roll-number').textContent = user.roll_number || '--';
        document.getElementById('profile-address').textContent = user.address || '--';
    },
    // ----------------------------------
    fetchStats: async () => {
        try {
            const res = await app.safeFetch('/api/requests/stats');
            const stats = await res.json();
            const role = (app.user.role || '').toLowerCase();

            let prefix = '';
            if (role === 'student') prefix = 'id'; // Re-standardized to 'id' in previous turns
            else if (role === 'tutor') prefix = 'tut';
            else if (role === 'hod') prefix = 'hod';
            else if (role === 'principal') prefix = 'pri';
            else if (role === 'admin') prefix = 'adm';

            if (prefix) {
                const statsMap = {
                    total: stats.total || 0,
                    pending: stats.pending || 0,
                    approved: stats.approved || 0,
                    rejected: stats.rejected || 0
                };

                Object.entries(statsMap).forEach(([key, value]) => {
                    const elId = `${prefix}-stat-${key}`;
                    const el = document.getElementById(elId);
                    if (el) {
                        const currentVal = parseInt(el.textContent) || 0;
                        if (currentVal !== value) {
                            app.animateValue(elId, currentVal, value, 1000);
                        } else {
                            el.textContent = value;
                        }
                    }
                });
            }

        } catch (err) {
            console.error("Error fetching stats:", err);
        }
    },

    animateValue: (id, start, end, duration) => {
        const obj = document.getElementById(id);
        if (!obj) return;
        let startTimestamp = null;
        const step = (timestamp) => {
            if (!startTimestamp) startTimestamp = timestamp;
            const progress = Math.min((timestamp - startTimestamp) / duration, 1);
            obj.innerHTML = Math.floor(progress * (end - start) + start);
            if (progress < 1) {
                window.requestAnimationFrame(step);
            }
        };
        window.requestAnimationFrame(step);
    },

    initScrollReveal: () => {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                }
            });
        }, { threshold: 0.1 });

        // Observe elements with .scroll-reveal class
        document.querySelectorAll('.scroll-reveal').forEach(el => observer.observe(el));
    },

    handleSubmitRequest: async (e) => {
        e.preventDefault();
        
        // Collect team members for OD Letter and Bonafide Certificate Letter
        let teamMembers = [];
        const letterType = document.getElementById('req-type').value;
        if (letterType === 'On Duty (OD) Letter' || letterType === 'Bonafide Certificate Letter') {
            const memberRows = document.querySelectorAll('.team-member-row');
            memberRows.forEach(row => {
                const name = row.querySelector('.team-member-name')?.value?.trim();
                const reg = row.querySelector('.team-member-reg')?.value?.trim();
                const dept = row.querySelector('.team-member-dept')?.value?.trim();
                const year = row.querySelector('.team-member-year')?.value?.trim();
                if (name || reg) {
                    teamMembers.push({ name: name || '', register_number: reg || '', department: dept || '', year: year || '' });
                }
            });
        }

        const body = {
            letter_type: letterType,
            subject: document.getElementById('req-subject').value,
            reason: document.getElementById('req-reason').value,
            from_date: document.getElementById('req-from').value,
            to_date: document.getElementById('req-to').value,
            team_members: teamMembers.length > 0 ? JSON.stringify(teamMembers) : null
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
                // Reset team members to single row
                const teamList = document.getElementById('team-members-list');
                if (teamList) {
                    teamList.innerHTML = `
                        <div class="team-member-row" style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                            <input type="text" class="team-member-name" placeholder="Member name" style="flex: 1; min-width: 120px;">
                            <input type="text" class="team-member-reg" placeholder="Reg. No." style="width: 100px;">
                            <input type="text" class="team-member-dept" placeholder="Department" style="width: 120px;">
                            <input type="text" class="team-member-year" placeholder="Year" style="width: 80px;">
                        </div>
                    `;
                }
                // Reset file input
                const fileInput = document.getElementById('od-proof');
                const filenameSpan = document.getElementById('proof-filename');
                if (fileInput) fileInput.value = '';
                if (filenameSpan) {
                    filenameSpan.textContent = 'No file selected';
                    filenameSpan.style.color = 'var(--text-muted)';
                }
                
                app.fetchStudentRequests();
            } else {
                const data = await res.json();
                app.showToast(data.error || 'Submission failed', 'error');
            }
        } catch (err) {
            app.showToast('Submission failed', 'error');
        }
    },

    // --- Staff Sidebar Navigation ---
    getRolePrefix: () => {
        const role = (app.user.role || '').toLowerCase();
        if (role === 'head of department') return 'hod';
        return role;
    },

    hideAllStaffSections: () => {
        ['tutor', 'hod', 'principal', 'admin'].forEach(role => {
            ['section-profile', 'section-stats', 'section-pending', 'section-history'].forEach(suffix => {
                const el = document.getElementById(`${role}-${suffix}`);
                if (el) el.classList.add('hidden');
            });
        });
        // Deactivate all sidebar items
        document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    },

    showStaffDashboard: (e) => {
        console.log("[DEBUG] showStaffDashboard called");
        if (e) e.preventDefault();
        app.hideAllStaffSections();
        const prefix = app.getRolePrefix();
        console.log(`[DEBUG] Role prefix: ${prefix}`);

        // Show Profile, Stats, Pending (if exists logic handles it), History
        // Actually, we usually show Profile + Stats + Pending + History in "Dashboard" view
        // But for sidebar, we might want to split them? 
        // Based on HTML structure: Dashboard = Profile + Stats + Pending + History

        ['section-profile', 'section-stats', 'section-pending', 'section-history'].forEach(suffix => {
            const el = document.getElementById(`${prefix}-${suffix}`);
            if (el) el.classList.remove('hidden');
        });

        const nav = document.getElementById('nav-dashboard');
        if (nav) nav.classList.add('active');
    },

    showStaffRequests: (e) => {
        if (e) e.preventDefault();
        app.hideAllStaffSections();
        const prefix = app.getRolePrefix();

        // Show Pending List Only
        const el = document.getElementById(`${prefix}-${app.user.role === 'admin' ? 'section-pending' : 'section-pending'}`);
        // Note: Admin logic matches others now
        if (el) el.classList.remove('hidden');

        const nav = document.getElementById('nav-requests');
        if (nav) nav.classList.add('active');
    },

    showStaffHistory: (e) => {
        if (e) e.preventDefault();
        app.hideAllStaffSections();
        const prefix = app.getRolePrefix();

        const el = document.getElementById(`${prefix}-section-history`);
        if (el) el.classList.remove('hidden');

        const nav = document.getElementById('nav-history');
        if (nav) nav.classList.add('active');
    },

    showStaffProfile: (e) => {
        if (e) e.preventDefault();
        app.hideAllStaffSections();
        const prefix = app.getRolePrefix();

        const el = document.getElementById(`${prefix}-section-profile`);
        if (el) el.classList.remove('hidden');

        const nav = document.getElementById('nav-profile');
        if (nav) nav.classList.add('active');
    },

    fetchStudentRequests: async () => {
        const activeContainer = document.getElementById('student-active-list');
        const historyContainer = document.getElementById('student-history-list');

        if (!activeContainer || !historyContainer) return;

        activeContainer.innerHTML = '<p class="loading">Loading requests...</p>';
        historyContainer.innerHTML = '<tr><td colspan="6" style="text-align:center;">Loading history...</td></tr>';

        try {
            const res = await app.safeFetch('/api/requests');
            const requests = await res.json();

            // Clear containers
            activeContainer.innerHTML = '';
            historyContainer.innerHTML = '';

            const activeRequests = requests.filter(req => !app.isFullyApproved(req) && req.tutor_status !== 'Rejected' && req.hod_status !== 'Rejected' && req.principal_status !== 'Rejected' && req.admin_status !== 'Rejected');
            const historyRequests = requests.filter(req => app.isFullyApproved(req) || req.tutor_status === 'Rejected' || req.hod_status === 'Rejected' || req.principal_status === 'Rejected' || req.admin_status === 'Rejected');

            // Render Active Requests (Cards)
            if (activeRequests.length === 0) {
                activeContainer.innerHTML = '<p class="subtitle">No active requests.</p>';
            } else {
                activeRequests.forEach((req, index) => {
                    const card = document.createElement('div');
                    card.className = 'request-card layout-vertical scroll-reveal visible'; // Add animation class
                    card.style.animation = `fadeInUp 0.5s ease backwards`;
                    card.style.animationDelay = `${index * 0.1}s`;
                    card.innerHTML = `
                    <div class="req-card-content">
                        <div class="req-details-grid">
                            <p><strong>Request:</strong> ${req.letter_type}</p>
                            <p><strong>From:</strong> ${req.from_date}</p>
                            <p><strong>To:</strong> ${req.to_date}</p>
                            <p><strong>Date:</strong> ${new Date(req.created_at).toLocaleDateString()}</p>
                            <p><strong>Reason:</strong> ${req.reason}</p>
                            <p><strong>Name:</strong> ${app.user.name}</p>
                            ${req.tutor_comment ? `<p class="req-remarks"><strong>Tutor Remarks:</strong> ${req.tutor_comment}</p>` : ''}
                            ${req.hod_comment ? `<p class="req-remarks"><strong>HOD Remarks:</strong> ${req.hod_comment}</p>` : ''}
                            ${req.principal_comment ? `<p class="req-remarks"><strong>Principal Remarks:</strong> ${req.principal_comment}</p>` : ''}
                            ${req.coe_comment ? `<p class="req-remarks"><strong>COE Remarks:</strong> ${req.coe_comment}</p>` : ''}
                            ${req.warden_comment ? `<p class="req-remarks"><strong>Warden Remarks:</strong> ${req.warden_comment}</p>` : ''}
                        </div>
                        <div class="status-indicators">
                            ${app.getStatusBadge('Tutor', req.tutor_status)}
                            ${app.getStatusBadge('HOD', req.hod_status)}
                            ${app.requiresCOEApproval(req.letter_type) ? app.getStatusBadge('COE', req.coe_status || 'Pending') : app.getStatusBadge('Principal', req.principal_status || 'Pending')} 
                            ${app.requiresWardenApproval(req.letter_type) ? app.getStatusBadge('Warden', req.warden_status || 'Pending') : ''}
                            ${app.requiresAdminApproval(req.letter_type) ? app.getStatusBadge('Admin', req.admin_status || 'Pending') : ''} 
                        </div>
                        <div style="margin-top: 1rem;">
                            <button class="btn btn-sm btn-glass btn-view-letter-active" data-req='${JSON.stringify(req).replace(/'/g, "&#39;")}'>View Letter</button>
                        </div>
                    </div>
                `;
                    // Add event listener for View Letter button
                    card.querySelector('.btn-view-letter-active').addEventListener('click', function() {
                        const reqData = JSON.parse(this.dataset.req.replace(/&#39;/g, "'"));
                        app.viewLetter(reqData);
                    });
                    activeContainer.appendChild(card);
                });
            }

            // Render History Requests (Table)
            if (historyRequests.length === 0) {
                historyContainer.innerHTML = '<tr><td colspan="6" style="text-align:center; padding: 20px;">No history records found.</td></tr>';
            } else {
                historyRequests.forEach((req, index) => {
                    const tr = document.createElement('tr');
                    tr.style.animation = `fadeInUp 0.5s ease backwards`;
                    tr.style.animationDelay = `${index * 0.05}s`;

                    // Determine Overall Status
                    let finalStatus = '<span class="badge status-pending">Processing</span>';
                    if (app.isFullyApproved(req)) finalStatus = '<span class="badge status-approved">Approved</span>';
                    else if (req.tutor_status === 'Rejected' || req.hod_status === 'Rejected' || req.principal_status === 'Rejected' || req.admin_status === 'Rejected') {
                        finalStatus = '<span class="badge status-rejected">Rejected</span>';
                    }

                    tr.innerHTML = `
                        <td>${index + 1}</td>
                        <td>${req.letter_type}</td>
                        <td>${new Date(req.created_at).toLocaleDateString()}</td>
                        <td>${req.reason || '-'}</td>
                        <td>${finalStatus}</td>
                        <td>
                             <button class="btn btn-sm btn-glass" onclick='app.viewLetter(${JSON.stringify(req).replace(/'/g, "&#39;")})'>View Letter</button>
                        </td>
                    `;
                    historyContainer.appendChild(tr);
                });
            }

        } catch (e) {
            console.error(e);
            activeContainer.innerHTML = `<p class="error">Error loading requests.</p>`;
            historyContainer.innerHTML = `<tr><td colspan="6" class="error">Error loading history.</td></tr>`;
        }
    },
    fetchStaffRequests: async () => {
        const role = (app.user.role || '').toLowerCase();
        const containerId = `${role}-request-list`;
        const container = document.getElementById(containerId);

        if (!container) {
            console.error(`[DEBUG] Container ${containerId} not found!`);
            return;
        }

        container.innerHTML = '<tr><td colspan="7" style="text-align:center;">Fetching requests...</td></tr>';

        try {
            const res = await app.safeFetch('/api/requests');
            let requests = await res.json();

            // Filter requests based on role (show pending for that approver)
            if (role === 'tutor') {
                requests = requests.filter(r => r.tutor_status === 'Pending');
            } else if (role === 'hod') {
                requests = requests.filter(r => r.tutor_status === 'Approved' && r.hod_status === 'Pending');
            } else if (role === 'principal') {
                requests = requests.filter(r => r.hod_status === 'Approved' && r.principal_status === 'Pending');
            } else if (role === 'admin') {
                requests = requests.filter(r => r.principal_status === 'Approved' && r.admin_status === 'Pending');
            }

            // Update stats for staff dashboard
            app.updateStaffStats(role, requests.length);

            container.innerHTML = requests.length ? '' : '<tr><td colspan="7" style="text-align:center; padding: 20px;">No requests pending.</td></tr>';

            requests.forEach((req, index) => {
                const tr = document.createElement('tr');
                tr.style.animation = `fadeInUp 0.5s ease backwards`;
                tr.style.animationDelay = `${index * 0.05}s`;
                tr.innerHTML = `
                    <td>${index + 1}</td>
                    <td>${req.name || 'Student'}</td>
                    <td>${req.register_number || '-'}</td>
                    <td>${req.subject || 'N/A'}</td>
                    <td>${req.reason || 'N/A'}</td>
                    <td>
                        <div style="display: flex; gap: 8px;">
                            <button class="btn btn-sm btn-primary btn-approve" data-req-id="${req.id}">Approve</button>
                            <button class="btn btn-sm btn-secondary btn-reject" data-req='${JSON.stringify(req).replace(/'/g, "&#39;")}' style="border-color: var(--accent); color: var(--accent);">Reject</button>
                        </div>
                    </td>
                    <td>
                        <button class="btn btn-sm btn-glass btn-view-letter" data-req='${JSON.stringify(req).replace(/'/g, "&#39;")}'>View Letter</button>
                    </td>
                `;

                // Add event listeners
                const approveBtn = tr.querySelector('.btn-approve');
                const rejectBtn = tr.querySelector('.btn-reject');
                const viewBtn = tr.querySelector('.btn-view-letter');

                approveBtn.addEventListener('click', () => {
                    app.updateStatus(req.id, 'approve', 'Approved via Dashboard');
                });

                rejectBtn.addEventListener('click', () => {
                    app.openStaffActionModal(req);
                });

                viewBtn.addEventListener('click', () => {
                    app.viewLetter(req);
                });

                container.appendChild(tr);
            });

            // Fetch History as well
            if (role) app.fetchStaffHistory(role);

        } catch (e) {
            container.innerHTML = `<p class="error">Error loading requests.</p>`;
        }
    },

    fetchStaffHistory: async (role) => {
        const containerId = `${role}-history-list`;
        const container = document.getElementById(containerId);
        if (!container) return;

        container.innerHTML = '<tr><td colspan="7" style="text-align:center;">Loading history...</td></tr>';

        try {
            // Use type=history to get processed requests
            const res = await app.safeFetch('/api/requests?type=history');
            let requests = await res.json();

            container.innerHTML = requests.length ? '' : '<tr><td colspan="7" style="text-align:center; padding: 20px;">No history records found.</td></tr>';

            requests.forEach((req, index) => {
                const tr = document.createElement('tr');

                // Determine Status Badge based on role
                let statusBadge = '';
                if (role === 'tutor') statusBadge = app.getStatusBadge('Tutor', req.tutor_status);
                else if (role === 'hod') statusBadge = app.getStatusBadge('HOD', req.hod_status);
                else if (role === 'principal') statusBadge = app.getStatusBadge('Principal', req.principal_status);
                else if (role === 'admin') statusBadge = app.getStatusBadge('Admin', req.admin_status);
                else if (role === 'coe') statusBadge = app.getStatusBadge('COE', req.coe_status);
                else if (role === 'warden') statusBadge = app.getStatusBadge('Warden', req.warden_status);

                tr.innerHTML = `
                    <td>${index + 1}</td>
                    <td>${req.name || 'Student'}</td>
                    <td>${req.register_number || '-'}</td>
                    <td>${req.subject || 'N/A'}</td>
                    <td>${req.reason || 'N/A'}</td>
                    <td>${statusBadge}</td>
                    <td>
                        <button class="btn btn-sm btn-glass" onclick='app.viewLetter(${JSON.stringify(req).replace(/'/g, "&#39;")})'>View Letter</button>
                    </td>
                `;
                container.appendChild(tr);
            });
        } catch (e) {
            container.innerHTML = `<tr><td colspan="7" class="error">Error loading history.</td></tr>`;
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
            const comment = document.getElementById('staff-comment-box').value.trim();
            if (!comment) {
                alert("Please provide remarks for rejection.");
                document.getElementById('staff-comment-box').focus();
                return;
            }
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
            Register No: ${user.register_number}<br>
            ${user.department}<br>
            PAAVAI ENGINEERING COLLEGE (AUTONOMOUS)
        `;

        // Default to standard from, override if needed (e.g. Hostel)
        fromAddress = standardFrom;

        switch (req.letter_type) {
            case 'Hostel Vacating Letter': // 1. Hostel Vacating
                toAddress = `
                    ${bold('To')}<br>
                    The Hostel Warden<br>
                    PAAVAI ENGINEERING COLLEGE (AUTONOMOUS)
                `;
                subject = req.subject || `Request for Hostel Vacating`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I hereby request permission to vacate the hostel on ${bold(req.from_date)} due to ${bold(req.reason)}.
                    <br><br>
                    I have cleared all hostel dues and returned the hostel properties issued to me. Kindly grant permission for the same.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours sincerely,<br>
                    ${user.name}
                `;
                break;

            case 'ID Card Request Letter': // 2. ID Card Request
                toAddress = `
                    ${bold('To')}<br>
                    The Head of the Department<br>
                    PAAVAI ENGINEERING COLLEGE (AUTONOMOUS)
                `;
                subject = req.subject || `Request for Issue of ID Card`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I kindly request you to issue me a new ID card due to ${bold(req.reason)}.
                    <br><br>
                    I assure that I will take proper care of the ID card hereafter.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours sincerely,<br>
                    ${user.name}
                `;
                break;

            case 'Fees Permission Letter': // 3. Fees Permission
                toAddress = `
                    ${bold('To')}<br>
                    The Principal<br>
                    PAAVAI ENGINEERING COLLEGE (AUTONOMOUS)
                `;
                subject = req.subject || `Request for Permission to Pay Fees Later`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I request permission to pay my college fees due to ${bold(req.reason)}. I kindly request you to grant approval for the same.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours sincerely,<br>
                    ${user.name}
                `;
                break;

            case 'Certificate Request Letter': // 4. Certificate Request
                toAddress = `
                    ${bold('To')}<br>
                    The Office Superintendent<br>
                    PAAVAI ENGINEERING COLLEGE (AUTONOMOUS)
                `;
                subject = req.subject || `Request for Certificate`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I kindly request you to issue the ${bold(req.reason)} due to ${bold(req.reason)}.
                    <br><br>
                    I have completed all required formalities.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours sincerely,<br>
                    ${user.name}
                `;
                break;

            case 'Exam Related Letter': // 5. Exam Related
                toAddress = `
                    ${bold('To')}<br>
                    The Controller of Examinations<br>
                    PAAVAI ENGINEERING COLLEGE (AUTONOMOUS)
                `;
                subject = req.subject || `Request Regarding Examination`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I request you to kindly consider my request regarding examination matters due to ${bold(req.reason)}.
                    <br><br>
                    Kindly do the needful.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours sincerely,<br>
                    ${user.name}
                `;
                break;

            case 'Scholarship Letter': // 6. Scholarship
                toAddress = `
                    ${bold('To')}<br>
                    The Scholarship In-Charge<br>
                    PAAVAI ENGINEERING COLLEGE (AUTONOMOUS)
                `;
                subject = req.subject || `Request for Scholarship`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I request you to kindly process my scholarship application due to ${bold(req.reason)}.
                    <br><br>
                    All necessary documents have been submitted.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours sincerely,<br>
                    ${user.name}
                `;
                break;

            case 'Leave Letter': // 8. Leave Letter
                toAddress = `
                    ${bold('To')}<br>
                    The Class Tutor<br>
                    PAAVAI ENGINEERING COLLEGE (AUTONOMOUS)
                `;
                subject = req.subject || `Request for leave on ${dateRange}`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I request permission to take leave from ${bold(req.from_date)} to ${bold(req.to_date)} due to ${bold(req.reason)}.
                    <br><br>
                    Kindly grant permission.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours sincerely,<br>
                    ${user.name}
                `;
                break;

            case 'On Duty (OD) Letter': // 9. OD Letter
                toAddress = `
                    ${bold('To')}<br>
                    The Head of the Department<br>
                    PAAVAI ENGINEERING COLLEGE (AUTONOMOUS)
                `;
                subject = req.subject || `Request for OD on ${dateRange}`;
                
                // Parse team members if available
                let teamMembersHtml = '';
                if (req.team_members) {
                    try {
                        const members = typeof req.team_members === 'string' ? JSON.parse(req.team_members) : req.team_members;
                        if (members && members.length > 0) {
                            teamMembersHtml = `
                                <br><br>
                                ${bold('Team Members:')}
                                <table style="margin-top: 8px; border-collapse: collapse; width: 100%;">
                                    <tr style="background: #f3f4f6;">
                                        <th style="border: 1px solid #ddd; padding: 6px 10px; text-align: left;">S.No</th>
                                        <th style="border: 1px solid #ddd; padding: 6px 10px; text-align: left;">Name</th>
                                        <th style="border: 1px solid #ddd; padding: 6px 10px; text-align: left;">Register Number</th>
                                        <th style="border: 1px solid #ddd; padding: 6px 10px; text-align: left;">Department</th>
                                        <th style="border: 1px solid #ddd; padding: 6px 10px; text-align: left;">Year</th>
                                    </tr>
                                    ${members.map((m, i) => `
                                        <tr>
                                            <td style="border: 1px solid #ddd; padding: 6px 10px;">${i + 1}</td>
                                            <td style="border: 1px solid #ddd; padding: 6px 10px;">${m.name || '--'}</td>
                                            <td style="border: 1px solid #ddd; padding: 6px 10px;">${m.register_number || '--'}</td>
                                            <td style="border: 1px solid #ddd; padding: 6px 10px;">${m.department || '--'}</td>
                                            <td style="border: 1px solid #ddd; padding: 6px 10px;">${m.year || '--'}</td>
                                        </tr>
                                    `).join('')}
                                </table>
                            `;
                        }
                    } catch (e) { console.error('Error parsing team members:', e); }
                }

                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I request On Duty permission from ${bold(req.from_date)} to ${bold(req.to_date)} due to ${bold(req.reason)}.
                    ${teamMembersHtml}
                    <br><br>
                    Kindly grant permission.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours sincerely,<br>
                    ${user.name}
                `;
                break;

            case 'Bonafide Certificate Letter': // 10. Bonafide
                toAddress = `
                    ${bold('To')}<br>
                    The Principal<br>
                    PAAVAI ENGINEERING COLLEGE (AUTONOMOUS)
                `;
                subject = req.subject || `Request for Bonafide Certificate`;
                
                // Parse team members if available for Bonafide
                let bonafideTeamMembersHtml = '';
                if (req.team_members) {
                    try {
                        const members = typeof req.team_members === 'string' ? JSON.parse(req.team_members) : req.team_members;
                        if (members && members.length > 0) {
                            bonafideTeamMembersHtml = `
                                <br><br>
                                ${bold('Team Members:')}
                                <table style="margin-top: 8px; border-collapse: collapse; width: 100%;">
                                    <tr style="background: #f3f4f6;">
                                        <th style="border: 1px solid #ddd; padding: 6px 10px; text-align: left;">S.No</th>
                                        <th style="border: 1px solid #ddd; padding: 6px 10px; text-align: left;">Name</th>
                                        <th style="border: 1px solid #ddd; padding: 6px 10px; text-align: left;">Register Number</th>
                                        <th style="border: 1px solid #ddd; padding: 6px 10px; text-align: left;">Department</th>
                                        <th style="border: 1px solid #ddd; padding: 6px 10px; text-align: left;">Year</th>
                                    </tr>
                                    ${members.map((m, i) => `
                                        <tr>
                                            <td style="border: 1px solid #ddd; padding: 6px 10px;">${i + 1}</td>
                                            <td style="border: 1px solid #ddd; padding: 6px 10px;">${m.name || '--'}</td>
                                            <td style="border: 1px solid #ddd; padding: 6px 10px;">${m.register_number || '--'}</td>
                                            <td style="border: 1px solid #ddd; padding: 6px 10px;">${m.department || '--'}</td>
                                            <td style="border: 1px solid #ddd; padding: 6px 10px;">${m.year || '--'}</td>
                                        </tr>
                                    `).join('')}
                                </table>
                            `;
                        }
                    } catch (e) { console.error('Error parsing team members:', e); }
                }
                
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I kindly request you to issue a Bonafide Certificate due to ${bold(req.reason)}.
                    ${bonafideTeamMembersHtml}
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours sincerely,<br>
                    ${user.name}
                `;
                break;

            case 'Hostel Outpass Letter': // 11. Hostel Outpass
                toAddress = `
                    ${bold('To')}<br>
                    The Hostel Warden<br>
                    PAAVAI ENGINEERING COLLEGE (AUTONOMOUS)
                `;
                subject = req.subject || `Request for Hostel Outpass`;
                bodyContent = `
                    Respected Sir/Madam,
                    <br><br>
                    I request permission to go out of the hostel from ${bold(req.from_date)} to ${bold(req.to_date)} due to ${bold(req.reason)}.
                    <br><br>
                    I assure that I will return within the permitted time.
                    <br><br>
                    Thanking you.
                    <br><br>
                    Yours sincerely,<br>
                    ${user.name}
                `;
                break;

            default:
                toAddress = `${bold('To')}<br>The Principal<br>PAAVAI ENGINEERING COLLEGE (AUTONOMOUS)`;
                subject = `${req.letter_type} Request`;
                bodyContent = `Respected Sir/Madam,<br><br>Requesting permission for ${req.letter_type}.<br>Reason: ${bold(req.reason)}`;
        }

        const needsAdmin = app.requiresAdminApproval(req.letter_type);
        const needsCOE = app.requiresCOEApproval(req.letter_type);
        const needsWarden = app.requiresWardenApproval(req.letter_type);
        const isApproved = app.isFullyApproved(req);
        
        // Determine grid columns based on letter type
        let gridCols = 'repeat(3, 1fr)'; // Default: Tutor, HOD, Principal
        if (needsAdmin) gridCols = 'repeat(4, 1fr)'; // Tutor, HOD, Principal, Admin
        if (needsWarden) gridCols = 'repeat(4, 1fr)'; // Tutor, HOD, Principal, Warden
        // COE letters use 3 columns: Tutor, HOD, COE

        const fullLetter = `
            <div style="${containerStyle} position: relative;">
                ${isApproved ? `
                <div style="position: absolute; top: 20px; right: 20px; text-align: center;">
                    <div id="qrcode-container" style="display: inline-block;"></div>
                    <p style="font-size: 0.6rem; margin-top: 2px; font-family: sans-serif; color: #555;">Scan to Verify</p>
                </div>
                ` : ''}

                <div style="margin-bottom: 2rem;">${fromAddress}</div>
                <div style="margin-bottom: 2rem;">${toAddress}</div>
                <div style="margin-bottom: 1rem;">${bold('Date:')} ${today}</div>
                <div style="margin-bottom: 2rem;">${bold('Subject:')} ${subject}</div>
                ${bodyContent}
                
                <div style="margin-top: 4rem; display: grid; grid-template-columns: ${gridCols}; gap: 1rem;">
                    <!-- Tutor -->
                    <div style="text-align: center;">
                        <div style="font-weight: bold; color: ${req.tutor_status === 'Approved' ? '#16a34a' : '#9ca3af'};">
                            ${req.tutor_status === 'Approved' ? '✓ Approved' : 'Pending'}
                        </div>
                        <small style="display:block; margin-top:5px;">Class Tutor</small>
                    </div>

                    <!-- HOD -->
                    <div style="text-align: center;">
                        <div style="font-weight: bold; color: ${req.hod_status === 'Approved' ? '#16a34a' : '#9ca3af'};">
                            ${req.hod_status === 'Approved' ? '✓ Approved' : 'Pending'}
                        </div>
                        <small style="display:block; margin-top:5px;">HOD</small>
                    </div>

                    ${needsCOE ? `
                    <!-- COE (for exam-related letters) -->
                    <div style="text-align: center;">
                        <div style="font-weight: bold; color: ${req.coe_status === 'Approved' ? '#16a34a' : '#9ca3af'};">
                            ${req.coe_status === 'Approved' ? '✓ Approved' : 'Pending'}
                        </div>
                        <small style="display:block; margin-top:5px;">COE</small>
                    </div>
                    ` : `
                    <!-- Principal -->
                    <div style="text-align: center;">
                        <div style="font-weight: bold; color: ${req.principal_status === 'Approved' ? '#16a34a' : '#9ca3af'};">
                            ${req.principal_status === 'Approved' ? '✓ Approved' : 'Pending'}
                        </div>
                        <small style="display:block; margin-top:5px;">Principal</small>
                    </div>
                    `}

                    ${needsAdmin ? `
                    <!-- Admin (only for Fees Permission / Hostel Vacating) -->
                    <div style="text-align: center;">
                        <div style="font-weight: bold; color: ${req.admin_status === 'Approved' ? '#16a34a' : '#9ca3af'};">
                            ${req.admin_status === 'Approved' ? '✓ Approved' : 'Pending'}
                        </div>
                        <small style="display:block; margin-top:5px;">Admin</small>
                    </div>
                    ` : ''}

                    ${needsWarden ? `
                    <!-- Warden (for Hostel Outpass letters) -->
                    <div style="text-align: center;">
                        <div style="font-weight: bold; color: ${req.warden_status === 'Approved' ? '#16a34a' : '#9ca3af'};">
                            ${req.warden_status === 'Approved' ? '✓ Approved' : 'Pending'}
                        </div>
                        <small style="display:block; margin-top:5px;">Warden</small>
                    </div>
                    ` : ''}
                </div>
            </div>
        `;

        // Determine which dashboard is active and use the corresponding inline preview
        const dashboards = [
            { id: 'dashboard-student', contentId: 'inline-letter-content', previewId: 'inline-letter-preview' },
            { id: 'dashboard-tutor', contentId: 'tutor-letter-content', previewId: 'tutor-letter-preview' },
            { id: 'dashboard-hod', contentId: 'hod-letter-content', previewId: 'hod-letter-preview' },
            { id: 'dashboard-principal', contentId: 'principal-letter-content', previewId: 'principal-letter-preview' },
            { id: 'dashboard-admin', contentId: 'admin-letter-content', previewId: 'admin-letter-preview' },
            { id: 'dashboard-coe', contentId: 'coe-letter-content', previewId: 'coe-letter-preview' },
            { id: 'dashboard-warden', contentId: 'warden-letter-content', previewId: 'warden-letter-preview' }
        ];

        let previewShown = false;
        for (const dash of dashboards) {
            const dashboard = document.getElementById(dash.id);
            if (dashboard && !dashboard.classList.contains('hidden')) {
                const content = document.getElementById(dash.contentId);
                const preview = document.getElementById(dash.previewId);
                if (content && preview) {
                    // Hide all other letter previews first
                    dashboards.forEach(d => {
                        const p = document.getElementById(d.previewId);
                        if (p && d.previewId !== dash.previewId) p.classList.add('hidden');
                    });
                    content.innerHTML = fullLetter;
                    preview.classList.remove('hidden');
                    preview.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    previewShown = true;
                    break;
                }
            }
        }

        // Fallback to modal if no inline preview found
        if (!previewShown) {
            const modalContent = document.getElementById('letter-text');
            const modal = document.getElementById('letter-modal');
            if (modalContent && modal) {
                modalContent.innerHTML = fullLetter;
                modal.classList.remove('hidden');
            }
        }

        // Generate QR Code if Fully Approved
        if (app.isFullyApproved(req)) {
            // Use network IP for QR code so phones can scan it
            let baseUrl = window.location.origin;
            // Replace localhost with network IP for phone scanning
            if (baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1')) {
                baseUrl = 'http://192.168.0.195:3000';
            }
            const verifyUrl = `${baseUrl}/verify.html?id=${req.id}`;

            setTimeout(() => {
                const qrContainer = document.getElementById('qrcode-container');
                if (qrContainer) {
                    qrContainer.innerHTML = ''; // Clear previous
                    new QRCode(qrContainer, {
                        text: verifyUrl,
                        width: 90,
                        height: 90,
                        colorDark: "#000000",
                        colorLight: "#ffffff",
                        correctLevel: QRCode.CorrectLevel.H
                    });

                    // Add visible link for convenience
                    const linkPara = document.createElement('p');
                    linkPara.style.fontSize = '0.5rem';
                    linkPara.style.marginTop = '4px';
                    linkPara.style.color = '#888';
                    linkPara.style.wordBreak = 'break-all';
                    linkPara.innerHTML = `<a href="${verifyUrl}" target="_blank" style="color: inherit; text-decoration: none;">${verifyUrl}</a>`;
                    qrContainer.parentElement.appendChild(linkPara);
                }
            }, 150);
        }
    },

    getStatusBadge: (role, status) => {
        let cls = 'status-pending';
        if (status === 'Approved') cls = 'status-approved';
        if (status === 'Rejected') cls = 'status-rejected';
        return `<span class="req-status-badge ${cls}">${role}: ${status}</span>`;
    },

    showView: (viewId) => {
        // Force hide all
        document.querySelectorAll('.view-section').forEach(el => {
            el.classList.add('hidden');
            el.style.display = 'none'; // Double assurance
        });

        const targetView = document.getElementById(viewId);
        if (targetView) {
            targetView.classList.remove('hidden');
            targetView.style.display = 'block'; // Force display
            console.log(`[DEBUG] Showing view: ${viewId}`);
        } else {
            console.error(`[DEBUG] View not found: ${viewId}`);
            //  alert(`Error: View ${viewId} not found in HTML`);
        }

        // Toggle background for login/register
        if (viewId === 'auth-section') {
            document.body.classList.add('login-mode');
        } else {
            document.body.classList.remove('login-mode');
        }
        console.log(`[DEBUG] showView finished for ${viewId}`);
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
