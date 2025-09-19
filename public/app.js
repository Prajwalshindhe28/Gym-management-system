const API_BASE_URL = 'http://localhost:5000/api';

class GymMateApp {
    constructor() {
        console.log('GymMateApp initializing...');
        this.currentUser = null;
        this.userToken = null;
        this.trainerToken = null;
        this.currentFileType = null;

        // Bind methods to ensure 'this' context
        this.showInterface = this.showInterface.bind(this);
        this.showUserForm = this.showUserForm.bind(this);
        this.hideUserForms = this.hideUserForms.bind(this);
        this.registerUser = this.registerUser.bind(this);
        this.loginUser = this.loginUser.bind(this);
        this.logoutUser = this.logoutUser.bind(this);
        this.accessFiles = this.accessFiles.bind(this);
        this.writeToFile = this.writeToFile.bind(this);
        this.readFile = this.readFile.bind(this);
        this.saveContent = this.saveContent.bind(this);
        this.authenticateTrainer = this.authenticateTrainer.bind(this);
        this.logoutTrainer = this.logoutTrainer.bind(this);
        this.showTrainerOption = this.showTrainerOption.bind(this);
        this.loadStudents = this.loadStudents.bind(this);
        this.loadPayments = this.loadPayments.bind(this);
        this.readManagement = this.readManagement.bind(this);
        this.writeManagement = this.writeManagement.bind(this);
        this.saveManagement = this.saveManagement.bind(this);
    }

    showLoading(btnId, originalText = '') {
        console.log(`Showing loading for button: ${btnId}`);
        const btn = document.getElementById(btnId);
        btn.disabled = true;
        btn.innerHTML = '<div class="loading" style="display: inline-block; width: 16px; height: 16px; margin-right: 5px;"></div>Loading...';
        return originalText;
    }

    hideLoading(btnId, originalText) {
        console.log(`Hiding loading for button: ${btnId}`);
        const btn = document.getElementById(btnId);
        btn.disabled = false;
        btn.innerHTML = originalText;
    }

    showMessage(elementId, message, type = 'info') {
        console.log(`Showing ${type} message in ${elementId}: ${message}`);
        const element = document.getElementById(elementId);
        element.innerHTML = `<div class="${type === 'error' ? 'error-message' : 'success-message'}">${message}</div>`;
        element.style.display = 'block';
    }

    async makeAPICall(endpoint, method = 'GET', data = null, headers = {}) {
        console.log(`Making API call to ${endpoint} with method ${method}`);
        try {
            const options = {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    ...headers
                }
            };

            if (data) {
                options.body = JSON.stringify(data);
            }

            const response = await fetch(`${API_BASE_URL}${endpoint}`, options);
            const result = await response.json();

            if (!response.ok) {
                console.warn(`API call failed with status ${response.status}: ${result.message || 'Unknown error'}`);
                return { success: false, data: result, status: response.status };
            }

            console.log(`API call successful: ${endpoint}`);
            return { success: true, data: result, status: response.status };
        } catch (error) {
            console.error(`API call to ${endpoint} failed:`, error);
            return { success: false, error: error.message, status: 0 };
        }
    }

    showInterface(type) {
        console.log(`Switching to ${type} interface`);
        document.querySelectorAll('.interface-card').forEach(card => {
            card.classList.remove('active');
        });
        event.target.closest('.interface-card').classList.add('active');

        document.querySelectorAll('.interface-content').forEach(content => {
            content.classList.remove('active');
        });
        document.getElementById(`${type}-interface`).classList.add('active');

        this.hideUserForms();
        this.logoutTrainer();
    }

    showUserForm(type) {
        console.log(`Showing ${type} form`);
        this.hideUserForms();
        document.getElementById(`${type}-form`).style.display = 'block';
    }

    hideUserForms() {
        console.log('Hiding all user forms');
        document.getElementById('signup-form').style.display = 'none';
        document.getElementById('login-form').style.display = 'none';
        document.getElementById('user-dashboard').style.display = 'none';
        document.getElementById('file-content').style.display = 'none';
        document.getElementById('signup-output').style.display = 'none';
        document.getElementById('login-output').style.display = 'none';
    }

    async registerUser() {
        console.log('Attempting user registration');
        const username = document.getElementById('username').value.trim();
        const phone = document.getElementById('phone').value.trim();

        if (!username || !phone) {
            this.showMessage('signup-output', 'Please fill in all fields.', 'error');
            return;
        }

        // Relaxed phone validation for testing
        if (!/\+?[1-9]\d{1,14}/.test(phone)) {
            this.showMessage('signup-output', 'Invalid phone number format (e.g., +1234567890).', 'error');
            return;
        }

        const originalText = this.showLoading('signup-btn');

        const result = await this.makeAPICall('/user/register', 'POST', { username, phone });

        this.hideLoading('signup-btn', originalText);

        if (result.success) {
            this.showMessage('signup-output', result.data.message, 'success');
            document.getElementById('username').value = '';
            document.getElementById('phone').value = '';
            setTimeout(() => this.hideUserForms(), 2000);
        } else {
            this.showMessage('signup-output', result.data?.message || 'Registration failed', 'error');
        }
    }

    async loginUser() {
        console.log('Attempting user login');
        const username = document.getElementById('login-username').value.trim();

        if (!username) {
            this.showMessage('login-output', 'Please enter your username.', 'error');
            return;
        }

        const originalText = this.showLoading('login-btn');

        const result = await this.makeAPICall('/user/login', 'POST', { username });

        this.hideLoading('login-btn', originalText);

        if (result.success) {
            this.currentUser = username;
            this.userToken = result.data.token;

            document.getElementById('current-user').textContent = username;
            document.getElementById('user-reg-id').textContent = result.data.user.registrationId;
            document.getElementById('user-status').innerHTML =
                `<span class="status-indicator status-${result.data.user.paymentStatus.toLowerCase()}">${result.data.user.paymentStatus}</span>`;

            this.showMessage('login-output', result.data.message, 'success');
            setTimeout(() => {
                document.getElementById('login-form').style.display = 'none';
                document.getElementById('user-dashboard').style.display = 'block';
            }, 1500);
        } else {
            this.showMessage('login-output', result.data?.message || 'Login failed', 'error');
        }
    }

    logoutUser() {
        console.log('Logging out user');
        this.currentUser = null;
        this.userToken = null;
        this.currentFileType = null;
        document.getElementById('login-username').value = '';
        this.hideUserForms();
    }

    accessFiles(type) {
        console.log(`Accessing ${type} files`);
        this.currentFileType = type;
        document.getElementById('file-title').textContent = type === 'exercise' ? 'Exercise Details' : 'Diet Plans';
        document.getElementById('file-content').style.display = 'block';
        document.getElementById('write-section').style.display = 'none';
        document.getElementById('file-output').style.display = 'none';
    }

    writeToFile() {
        console.log('Showing write section');
        document.getElementById('write-section').style.display = 'block';
        document.getElementById('file-content-input').value = '';
    }

    async readFile() {
        console.log(`Reading ${this.currentFileType} file`);
        if (!this.currentUser || !this.currentFileType || !this.userToken) {
            this.showMessage('file-output', 'Please login and select a file type.', 'error');
            return;
        }

        const result = await this.makeAPICall(`/user/data/${this.currentFileType}`, 'GET', null, {
            'Authorization': `Bearer ${this.userToken}`
        });

        if (result.success) {
            const data = result.data.data;
            const content = data.length > 0
                ? data.map(item => `${item.content} (Added: ${new Date(item.date_added).toLocaleDateString()})`).join('\n')
                : 'No content available.';
            document.getElementById('file-display').textContent = content;
            document.getElementById('file-output').style.display = 'block';
        } else {
            this.showMessage('file-output', `Error loading data: ${result.data?.message || 'Unknown error'}`, 'error');
        }
    }

    async saveContent() {
        console.log(`Saving content for ${this.currentFileType}`);
        const content = document.getElementById('file-content-input').value.trim();
        if (!content || !this.currentUser || !this.currentFileType || !this.userToken) {
            this.showMessage('file-output', 'Please provide content and ensure you are logged in.', 'error');
            return;
        }

        const originalText = this.showLoading('save-content-btn');

        const result = await this.makeAPICall(`/user/data/${this.currentFileType}`, 'POST', { content }, {
            'Authorization': `Bearer ${this.userToken}`
        });

        this.hideLoading('save-content-btn', originalText);

        if (result.success) {
            this.showMessage('file-output', 'Content saved successfully.', 'success');
            document.getElementById('file-content-input').value = '';
            this.readFile();
        } else {
            this.showMessage('file-output', `Error saving content: ${result.data?.message || 'Unknown error'}`, 'error');
        }
    }

    async authenticateTrainer() {
        console.log('Attempting trainer authentication');
        const password = document.getElementById('trainer-password').value;

        if (!password) {
            this.showMessage('auth-output', 'Please enter a password.', 'error');
            return;
        }

        const originalText = this.showLoading('trainer-auth-btn');

        const result = await this.makeAPICall('/trainer/auth', 'POST', { password });

        this.hideLoading('trainer-auth-btn', originalText);

        if (result.success) {
            this.trainerToken = result.data.token;
            this.showMessage('auth-output', result.data.message, 'success');
            setTimeout(() => {
                document.getElementById('trainer-dashboard').style.display = 'block';
                document.getElementById('trainer-password').value = '';
            }, 1500);
        } else {
            this.showMessage('auth-output', result.data?.message || 'Authentication failed', 'error');
        }
    }

    logoutTrainer() {
        console.log('Logging out trainer');
        this.trainerToken = null;
        document.getElementById('trainer-dashboard').style.display = 'none';
        document.getElementById('trainer-password').value = '';
        document.getElementById('auth-output').style.display = 'none';
        document.querySelectorAll('#trainer-content > div').forEach(section => {
            section.style.display = 'none';
        });
    }

    showTrainerOption(option) {
        console.log(`Showing trainer option: ${option}`);
        document.querySelectorAll('#trainer-content > div').forEach(section => {
            section.style.display = 'none';
        });

        document.getElementById(`${option}-section`).style.display = 'block';

        if (option === 'students') {
            this.loadStudents();
        } else if (option === 'payments') {
            this.loadPayments();
        }
    }

    async loadStudents() {
        console.log('Loading students');
        if (!this.trainerToken) {
            this.showMessage('students-list', 'Please authenticate as a trainer.', 'error');
            return;
        }

        const studentsElement = document.getElementById('students-list');
        studentsElement.innerHTML = '<div class="loading" style="margin: 20px auto;"></div><p>Loading students...</p>';

        const result = await this.makeAPICall('/trainer/students', 'GET', null, {
            'Authorization': `Bearer ${this.trainerToken}`
        });

        if (result.success) {
            const students = result.data.students;
            let html = '<div style="margin-bottom: 10px;"><strong>Student List:</strong></div>';
            if (students.length > 0) {
                students.forEach(student => {
                    html += `<div>• ${student.username} (ID: ${student.registration_id}) <span class="status-indicator status-${student.payment_status.toLowerCase()}">${student.payment_status}</span></div>`;
                });
            } else {
                html += '<div>No students found.</div>';
            }
            studentsElement.innerHTML = html;
        } else {
            this.showMessage('students-list', `Error loading students: ${result.data?.message || 'Unknown error'}`, 'error');
        }
    }

    async loadPayments() {
        console.log('Loading payments');
        if (!this.trainerToken) {
            this.showMessage('payments-list', 'Please authenticate as a trainer.', 'error');
            return;
        }

        const paymentsElement = document.getElementById('payments-list');
        paymentsElement.innerHTML = '<div class="loading" style="margin: 20px auto;"></div><p>Loading payment information...</p>';

        const result = await this.makeAPICall('/trainer/payments', 'GET', null, {
            'Authorization': `Bearer ${this.trainerToken}`
        });

        if (result.success) {
            const paidStudents = result.data.paidStudents;
            let html = '<div style="margin-bottom: 10px;"><strong>Paid Members:</strong></div>';
            if (paidStudents.length > 0) {
                paidStudents.forEach(student => {
                    html += `<div>• ${student.username} - Registration: ${student.registration_id}</div>`;
                });
            } else {
                html += '<div>No paid members found.</div>';
            }
            paymentsElement.innerHTML = html;
        } else {
            this.showMessage('payments-list', `Error loading payment data: ${result.data?.message || 'Unknown error'}`, 'error');
        }
    }

    async readManagement() {
        console.log('Reading management records');
        if (!this.trainerToken) {
            this.showMessage('trainer-output', 'Please authenticate as a trainer.', 'error');
            return;
        }

        const result = await this.makeAPICall('/trainer/management', 'GET', null, {
            'Authorization': `Bearer ${this.trainerToken}`
        });

        if (result.success) {
            const records = result.data.records;
            let message = 'Gym maintenance records:\n';
            if (records.length > 0) {
                records.forEach(record => {
                    message += `• ${record.details} (${new Date(record.date_added).toLocaleDateString()})\n`;
                });
            } else {
                message += '• No records found';
            }
            this.showMessage('trainer-output', message, 'success');
        } else {
            this.showMessage('trainer-output', `Error loading management records: ${result.data?.message || 'Unknown error'}`, 'error');
        }
    }

    writeManagement() {
        console.log('Showing management write section');
        document.getElementById('management-write').style.display = 'block';
        document.getElementById('management-input').value = '';
    }

    async saveManagement() {
        console.log('Saving management details');
        const details = document.getElementById('management-input').value.trim();
        if (!details) {
            this.showMessage('trainer-output', 'Please provide management details.', 'error');
            return;
        }

        if (!this.trainerToken) {
            this.showMessage('trainer-output', 'Please authenticate as a trainer.', 'error');
            return;
        }

        const originalText = this.showLoading('save-mgmt-btn');

        const result = await this.makeAPICall('/trainer/management', 'POST', { details }, {
            'Authorization': `Bearer ${this.trainerToken}`
        });

        this.hideLoading('save-mgmt-btn', originalText);

        if (result.success) {
            this.showMessage('trainer-output', result.data.message, 'success');
            document.getElementById('management-input').value = '';
            document.getElementById('management-write').style.display = 'none';
        } else {
            this.showMessage('trainer-output', `Error saving management details: ${result.data?.message || 'Unknown error'}`, 'error');
        }
    }
}

// Initialize the app
console.log('Starting GymMateApp');
const app = new GymMateApp();

// Add keyboard accessibility
document.querySelectorAll('[role="button"]').forEach(element => {
    element.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            element.click();
        }
    });
});