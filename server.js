
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const dotenv = require('dotenv');
const { check, validationResult } = require('express-validator');
const rateLimit = require('express-rate-limit');

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Database connection pool
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectionLimit: process.env.DB_CONNECTION_LIMIT
});

// Middleware to verify JWT
const authenticateUser = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'No token provided' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        res.status(401).json({ message: 'Invalid token' });
    }
};

const authenticateTrainer = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'No trainer token provided' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (!decoded.isTrainer) return res.status(403).json({ message: 'Not authorized as trainer' });
        req.trainer = decoded;
        next();
    } catch (error) {
        res.status(401).json({ message: 'Invalid trainer token' });
    }
};

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100 // Limit each IP to 100 requests
});
app.use(limiter);

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ message: 'Gym Management API is running', timestamp: new Date().toISOString() });
});

// User registration
app.post('/api/user/register', [
    check('username').notEmpty().withMessage('Username is required'),
    check('phone').notEmpty().withMessage('Phone number is required')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { username, phone } = req.body;

    try {
        const [existingUsers] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
        if (existingUsers.length > 0) return res.status(400).json({ message: 'Username already exists' });

        const registrationId = `GM${Date.now()}${Math.floor(Math.random() * 1000)}`;
        const paymentStatus = Math.random() > 0.5 ? 'Paid' : 'Pending';

        await pool.query(
            'INSERT INTO users (username, phone, registration_id, payment_status) VALUES (?, ?, ?, ?)',
            [username, phone, registrationId, paymentStatus]
        );

        res.status(201).json({ message: `User registered successfully! Registration ID: ${registrationId}`, registrationId });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ message: 'Server error during registration' });
    }
});

// User login
app.post('/api/user/login', [
    check('username').notEmpty().withMessage('Username is required')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { username } = req.body;

    try {
        const [users] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
        if (users.length === 0) return res.status(401).json({ message: 'User not found' });

        const user = users[0];
        const token = jwt.sign({ username: user.username, registrationId: user.registration_id }, process.env.JWT_SECRET, { expiresIn: '1h' });

        res.json({
            message: 'Login successful',
            token,
            user: {
                username: user.username,
                registrationId: user.registration_id,
                paymentStatus: user.payment_status
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Server error during login' });
    }
});

// User data management
app.get('/api/user/data/:type', authenticateUser, async (req, res) => {
    const { type } = req.params;
    const { username } = req.user;

    if (!['exercise', 'diet'].includes(type)) return res.status(400).json({ message: 'Invalid data type' });

    try {
        const [data] = await pool.query(
            'SELECT content, date_added FROM user_data WHERE username = ? AND data_type = ? ORDER BY date_added DESC',
            [username, type]
        );
        res.json({ data });
    } catch (error) {
        console.error('Data fetch error:', error);
        res.status(500).json({ message: 'Server error fetching data' });
    }
});

app.post('/api/user/data/:type', authenticateUser, [
    check('content').notEmpty().withMessage('Content is required')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { type } = req.params;
    const { content } = req.body;
    const { username } = req.user;

    if (!['exercise', 'diet'].includes(type)) return res.status(400).json({ message: 'Invalid data type' });

    try {
        await pool.query(
            'INSERT INTO user_data (username, data_type, content) VALUES (?, ?, ?)',
            [username, type, content]
        );
        res.json({ message: 'Content saved successfully' });
    } catch (error) {
        console.error('Data save error:', error);
        res.status(500).json({ message: 'Server error saving data' });
    }
});

// Trainer authentication
app.post('/api/trainer/auth', [
    check('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { password } = req.body;

    try {
        const [trainers] = await pool.query('SELECT * FROM trainers WHERE id = 1');
        if (trainers.length === 0) return res.status(401).json({ message: 'Trainer not found' });

        const trainer = trainers[0];
        const isMatch = await bcrypt.compare(password, trainer.password_hash);
        if (!isMatch) return res.status(401).json({ message: 'Invalid password' });

        const token = jwt.sign({ isTrainer: true }, process.env.JWT_SECRET, { expiresIn: '1h' });
        res.json({ message: 'Trainer authenticated successfully', token });
    } catch (error) {
        console.error('Trainer auth error:', error);
        res.status(500).json({ message: 'Server error during authentication' });
    }
});

// Trainer endpoints
app.get('/api/trainer/students', authenticateTrainer, async (req, res) => {
    try {
        const [students] = await pool.query('SELECT username, registration_id, payment_status FROM users');
        res.json({ students });
    } catch (error) {
        console.error('Students fetch error:', error);
        res.status(500).json({ message: 'Server error fetching students' });
    }
});

app.get('/api/trainer/payments', authenticateTrainer, async (req, res) => {
    try {
        const [paidStudents] = await pool.query('SELECT username, registration_id FROM users WHERE payment_status = "Paid"');
        res.json({ paidStudents });
    } catch (error) {
        console.error('Payments fetch error:', error);
        res.status(500).json({ message: 'Server error fetching payments' });
    }
});

app.get('/api/trainer/management', authenticateTrainer, async (req, res) => {
    try {
        const [records] = await pool.query('SELECT details, date_added FROM management_records ORDER BY date_added DESC');
        res.json({ records });
    } catch (error) {
        console.error('Management fetch error:', error);
        res.status(500).json({ message: 'Server error fetching management records' });
    }
});

app.post('/api/trainer/management', authenticateTrainer, [
    check('details').notEmpty().withMessage('Details are required')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { details } = req.body;

    try {
        await pool.query('INSERT INTO management_records (details) VALUES (?)', [details]);
        res.json({ message: 'Management record added successfully' });
    } catch (error) {
        console.error('Management save error:', error);
        res.status(500).json({ message: 'Server error saving management record' });
    }
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
