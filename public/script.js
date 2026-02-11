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
        window.studentRequests = requests;
        tbody.innerHTML = requests.map((req, index) => `
            <tr>
                <td>${req.request_type}</td>
                <td><span class="status-${req.status}">${req.status}</span></td>
                <td>${new Date(req.submission_date).toLocaleDateString()}</td>
                <td>
                    ${(req.request_type === 'OD' || req.request_type === 'Bonafide') ? 
                        `<button class="btn-view-details" onclick="toggleDetails(${index})">View Details</button>` : ''}
                    ${req.status === 'Approved' ? `<a href="/uploads/${req.file_name}" target="_blank" class="btn-download">Download Signed PDF</a>` : ''}
                    ${req.status === 'Rejected' ? `<span title="${req.rejection_reason}">Reason: ${req.rejection_reason}</span>` : ''}
                    ${req.status === 'Pending' && req.request_type !== 'OD' && req.request_type !== 'Bonafide' ? '-' : ''}
                </td>
            </tr>
            <tr id="details-row-${index}" class="details-row" style="display: none;">
                <td colspan="4">
                    <div class="details-content">
                        <div class="details-grid">
                            <div class="team-section">
                                <h4>Authorized Team Members</h4>
                                <div class="team-member">
                                    <div class="name">Dr. Rajesh Kumar</div>
                                    <div class="role">Head of Department</div>
                                    <div class="department">Computer Science & Engineering</div>
                                    <div class="contact">rajesh.kumar@college.edu | +91-9876543210</div>
                                </div>
                                <div class="team-member">
                                    <div class="name">Prof. Priya Sharma</div>
                                    <div class="role">Faculty Advisor</div>
                                    <div class="department">Computer Science & Engineering</div>
                                    <div class="contact">priya.sharma@college.edu | +91-9876543211</div>
                                </div>
                                <div class="team-member">
                                    <div class="name">Mr. Arun Verma</div>
                                    <div class="role">Administrative Officer</div>
                                    <div class="department">Student Affairs</div>
                                    <div class="contact">arun.verma@college.edu | +91-9876543212</div>
                                </div>
                            </div>
                            <div class="attachments-section">
                                <h4>Attachments</h4>
                                <div class="attachment-item">
                                    <div class="attachment-icon">PDF</div>
                                    <div class="attachment-info">
                                        <div class="attachment-name">${req.file_name || 'Request Document.pdf'}</div>
                                        <div class="attachment-meta">Submitted on ${new Date(req.submission_date).toLocaleDateString()}</div>
                                    </div>
                                    <a href="/uploads/${req.file_name}" target="_blank" class="attachment-link">View</a>
                                </div>
                                ${req.status === 'Approved' ? `
                                <div class="attachment-item">
                                    <div class="attachment-icon" style="background: linear-gradient(45deg, #27ae60, #2ecc71);">PDF</div>
                                    <div class="attachment-info">
                                        <div class="attachment-name">Signed Document.pdf</div>
                                        <div class="attachment-meta">Approved & Signed</div>
                                    </div>
                                    <a href="/uploads/${req.file_name}" target="_blank" class="attachment-link">Download</a>
                                </div>` : ''}
                            </div>
                        </div>
                    </div>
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
        window.staffRequests = requests;

        const tbody = document.querySelector('#staff-requests-table tbody');
        if (requests.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5">No pending requests</td></tr>';
            return;
        }
        tbody.innerHTML = requests.map((req, index) => `
            <tr>
                <td>${req.student_name} (${req.student_email})</td>
                <td>${req.request_type}</td>
                <td>
                    <button class="btn-view-letter" onclick="toggleStaffDetails(${index})">View Letter</button>
                </td>
                <td>${new Date(req.submission_date).toLocaleDateString()}</td>
                <td>
                    <button onclick="approveRequest('${req._id}')" class="action-btn btn-approve">Approve</button>
                    <button onclick="rejectRequest('${req._id}')" class="action-btn btn-reject">Reject</button>
                </td>
            </tr>
            <tr id="staff-details-row-${index}" class="details-row staff-details-row" style="display: none;">
                <td colspan="5">
                    <div class="letter-preview-container">
                        <div class="letter-preview">
                            <div class="letter-header">
                                <img src="img/pce_logo_v4.png" alt="College Logo" class="letter-logo">
                                <div class="letter-title">
                                    <h2>PAAVAI ENGINEERING COLLEGE</h2>
                                    <p>(Autonomous)</p>
                                    <p>Namakkal - 637 018, Tamil Nadu</p>
                                </div>
                            </div>
                            <div class="letter-body">
                                <h3 style="text-align: center; margin-bottom: 1rem; text-decoration: underline;">
                                    ${req.request_type === 'OD' ? 'ON DUTY CERTIFICATE' : 
                                      req.request_type === 'Bonafide' ? 'BONAFIDE CERTIFICATE' : 
                                      req.request_type.toUpperCase() + ' LETTER'}
                                </h3>
                                <p><strong>Date:</strong> ${new Date(req.submission_date).toLocaleDateString()}</p>
                                <p><strong>Student Name:</strong> ${req.student_name}</p>
                                <p><strong>Register No:</strong> ${req.student_reg || 'N/A'}</p>
                                <p><strong>Department:</strong> ${req.department || 'N/A'}</p>
                                ${req.request_type === 'OD' ? `
                                    <p><strong>From Date:</strong> ${req.from_date ? new Date(req.from_date).toLocaleDateString() : 'N/A'}</p>
                                    <p><strong>To Date:</strong> ${req.to_date ? new Date(req.to_date).toLocaleDateString() : 'N/A'}</p>
                                ` : ''}
                                <p style="margin-top: 1rem;"><strong>Reason:</strong> ${req.reason || req.purpose || 'N/A'}</p>
                                ${req.team_members && req.team_members.length > 0 ? `
                                    <div style="margin-top: 1rem;">
                                        <strong>Team Members:</strong>
                                        <ul style="margin-left: 1.5rem; margin-top: 0.5rem;">
                                            ${req.team_members.map(member => `<li>${member}</li>`).join('')}
                                        </ul>
                                    </div>
                                ` : ''}
                            </div>
                            <div class="letter-footer">
                                <div class="signature-area">
                                    <p>_______________________</p>
                                    <p>Authorized Signatory</p>
                                </div>
                            </div>
                        </div>
                        <div class="letter-actions">
                            <a href="/uploads/${req.file_name}" target="_blank" class="btn btn-primary">
                                <i class="fas fa-file-pdf"></i> View Original PDF
                            </a>
                        </div>
                    </div>
                </td>
            </tr>
        `).join('');
    } catch (err) {
        console.error(err);
    }
}

// Toggle details view for staff dashboard
function toggleStaffDetails(index) {
    const detailsRow = document.getElementById(`staff-details-row-${index}`);
    if (detailsRow.style.display === 'none') {
        // Close all other details first
        document.querySelectorAll('.staff-details-row').forEach(row => {
            row.style.display = 'none';
        });
        detailsRow.style.display = 'table-row';
    } else {
        detailsRow.style.display = 'none';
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

// Toggle details view for OD and Bonafide requests
function toggleDetails(index) {
    const detailsRow = document.getElementById(`details-row-${index}`);
    if (detailsRow.style.display === 'none') {
        // Close all other details first
        document.querySelectorAll('.details-row').forEach(row => {
            row.style.display = 'none';
        });
        detailsRow.style.display = 'table-row';
    } else {
        detailsRow.style.display = 'none';
    }
}
