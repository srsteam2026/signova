const API_URL = '/api'; // Use relative path for consistency with app.js

// Helper to get token
const getToken = () => localStorage.getItem('token');
const getUser = () => JSON.parse(localStorage.getItem('user'));

// UI Helpers
function togglePasswordVisibility(inputId) {
    const input = document.getElementById(inputId);
    if (input.type === 'password') {
        input.type = 'text';
    } else {
        input.type = 'password';
    }
}

// Login Logic
async function handleLogin(event) {
    event.preventDefault();
    const identifier = event.target.identifier.value;
    const password = event.target.password.value;

    try {
        const res = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identifier, password })
        });
        const data = await res.json();

        if (res.ok) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            window.location.href = 'dashboard.html';
        } else {
            alert(data.message || 'Login failed with status: ' + res.status);
        }
    } catch (err) {
        console.error(err);
        alert('Login failed: ' + err.message + '. Please ensure the server is running.');
    }
}

// Register Logic
async function handleRegister(event) {
    event.preventDefault();
    const formData = new FormData(event.target);
    const data = Object.fromEntries(formData.entries());

    try {
        const res = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        const result = await res.json();

        if (res.ok) {
            alert('Registration successful! Please login.');
            window.location.href = 'index.html';
        } else {
            alert(result.message);
        }
    } catch (err) {
        console.error(err);
        alert('Registration failed');
    }
}

// Dashboard Logic
async function initDashboard() {
    const user = getUser();
    if (!user) {
        window.location.href = 'index.html';
        return;
    }

    document.getElementById('user-name').textContent = user.name;
    document.getElementById('user-role').textContent = user.role;

    const studentSection = document.getElementById('student-section');
    const staffSection = document.getElementById('staff-section');

    if (user.role === 'Student') {
        studentSection.style.display = 'block';
        staffSection.style.display = 'none';
        loadStudentRequests();
    } else {
        studentSection.style.display = 'none';
        staffSection.style.display = 'block';
        loadStaffRequests();
    }
}

async function submitRequest(event) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);

    try {
        const res = await fetch(`${API_URL}/requests/submit`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${getToken()}` },
            body: formData
        });
        const data = await res.json();

        if (res.ok) {
            alert('Request submitted!');
            form.reset();
            loadStudentRequests();
        } else {
            alert(data.message);
        }
    } catch (err) {
        console.error(err);
        alert('Submission failed');
    }
}

async function loadStudentRequests() {
    try {
        const res = await fetch(`${API_URL}/requests`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        const requests = await res.json();

        const tbody = document.querySelector('#student-requests-table tbody');
        tbody.innerHTML = requests.map(req => `
            <tr>
                <td>${req.request_type}</td>
                <td><span class="status-${req.status}">${req.status}</span></td>
                <td>${new Date(req.submission_date).toLocaleDateString()}</td>
                <td>
                    ${req.status === 'Approved' ? `<a href="/uploads/${req.file_name}" target="_blank" class="btn-download">Download Signed PDF</a>` : '-'}
                    ${req.status === 'Rejected' ? `<span title="${req.rejection_reason}">Reason: ${req.rejection_reason}</span>` : ''}
                </td>
            </tr>
        `).join('');
    } catch (err) {
        console.error(err);
    }
}

async function loadStaffRequests() {
    try {
        const res = await fetch(`${API_URL}/requests`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        const requests = await res.json();

        const tbody = document.querySelector('#staff-requests-table tbody');
        if (requests.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5">No pending requests</td></tr>';
            return;
        }
        tbody.innerHTML = requests.map(req => `
            <tr>
                <td>${req.student_name} (${req.student_email})</td>
                <td>${req.request_type}</td>
                <td><a href="/uploads/${req.file_name}" target="_blank">View PDF</a></td>
                <td>${new Date(req.submission_date).toLocaleDateString()}</td>
                <td>
                    <button onclick="approveRequest('${req._id}')" class="action-btn btn-approve">Approve</button>
                    <button onclick="rejectRequest('${req._id}')" class="action-btn btn-reject">Reject</button>
                </td>
            </tr>
        `).join('');
    } catch (err) {
        console.error(err);
    }
}

async function approveRequest(id) {
    if (!confirm('Are you sure you want to approve and sign this request?')) return;
    try {
        const res = await fetch(`${API_URL}/requests/${id}/approve`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        const data = await res.json();
        if (res.ok) {
            alert('Request approved and signed!');
            loadStaffRequests();
        } else {
            alert(data.message);
        }
    } catch (err) {
        console.error(err);
    }
}

async function rejectRequest(id) {
    const reason = prompt('Enter rejection reason:');
    if (!reason) return;

    try {
        const res = await fetch(`${API_URL}/requests/${id}/reject`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${getToken()}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ reason })
        });
        const data = await res.json();
        if (res.ok) {
            alert('Request rejected.');
            loadStaffRequests();
        } else {
            alert(data.message);
        }
    } catch (err) {
        console.error(err);
    }
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = 'index.html';
}
