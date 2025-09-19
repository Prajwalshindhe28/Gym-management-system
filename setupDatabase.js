
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config();

async function setupDatabase() {
    let connection;

    try {
        // Create connection to MySQL server (without specifying a database)
        connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD
        });

        // Create database if it doesn't exist
        await connection.query(`CREATE DATABASE IF NOT EXISTS ${process.env.DB_NAME}`);
        console.log(`Database ${process.env.DB_NAME} created or already exists`);

        // Switch to the database
        await connection.query(`USE ${process.env.DB_NAME}`);

        // Create users table
        await connection.query(`
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(255) UNIQUE NOT NULL,
                phone VARCHAR(20) NOT NULL,
                registration_id VARCHAR(50) UNIQUE NOT NULL,
                payment_status ENUM('Paid', 'Pending') NOT NULL
            )
        `);
        console.log('Users table created or already exists');

        // Create trainers table
        await connection.query(`
            CREATE TABLE IF NOT EXISTS trainers (
                id INT AUTO_INCREMENT PRIMARY KEY,
                password_hash VARCHAR(255) NOT NULL
            )
        `);
        console.log('Trainers table created or already exists');

        // Create user_data table
        await connection.query(`
            CREATE TABLE IF NOT EXISTS user_data (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(255) NOT NULL,
                data_type ENUM('exercise', 'diet') NOT NULL,
                content TEXT NOT NULL,
                date_added TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (username) REFERENCES users(username)
            )
        `);
        console.log('User_data table created or already exists');

        // Create management_records table
        await connection.query(`
            CREATE TABLE IF NOT EXISTS management_records (
                id INT AUTO_INCREMENT PRIMARY KEY,
                details TEXT NOT NULL,
                date_added TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('Management_records table created or already exists');

        // Insert default trainer with password '3930'
        const passwordHash = await bcrypt.hash('3930', 10);
        const [trainers] = await connection.query('SELECT * FROM trainers WHERE id = 1');
        if (trainers.length === 0) {
            await connection.query('INSERT INTO trainers (password_hash) VALUES (?)', [passwordHash]);
            console.log('Default trainer created with password "3930"');
        }

        // Insert sample users
        const sampleUsers = [
            { username: 'john_doe', phone: '+1234567890', registration_id: 'GM1001', payment_status: 'Paid' },
            { username: 'jane_smith', phone: '+1987654321', registration_id: 'GM1002', payment_status: 'Pending' },
            { username: 'mike_wilson', phone: '+1122334455', registration_id: 'GM1003', payment_status: 'Paid' }
        ];

        for (const user of sampleUsers) {
            const [existing] = await connection.query('SELECT * FROM users WHERE username = ?', [user.username]);
            if (existing.length === 0) {
                await connection.query(
                    'INSERT INTO users (username, phone, registration_id, payment_status) VALUES (?, ?, ?, ?)',
                    [user.username, user.phone, user.registration_id, user.payment_status]
                );
                console.log(`Sample user ${user.username} inserted`);
            }
        }

        // Insert sample user data
        const sampleData = [
            { username: 'john_doe', data_type: 'exercise', content: 'Bench Press - 3 sets of 10 reps' },
            { username: 'john_doe', data_type: 'diet', content: 'High protein meal plan' },
            { username: 'jane_smith', data_type: 'exercise', content: 'Yoga - 30 minutes daily' }
        ];

        for (const data of sampleData) {
            const [existing] = await connection.query(
                'SELECT * FROM user_data WHERE username = ? AND data_type = ? AND content = ?',
                [data.username, data.data_type, data.content]
            );
            if (existing.length === 0) {
                await connection.query(
                    'INSERT INTO user_data (username, data_type, content) VALUES (?, ?, ?)',
                    [data.username, data.data_type, data.content]
                );
                console.log(`Sample data for ${data.username} (${data.data_type}) inserted`);
            }
        }

        // Insert sample management records
        const sampleRecords = [
            { details: 'Gym equipment maintenance scheduled for next week' },
            { details: 'New cardio machines installed' }
        ];

        for (const record of sampleRecords) {
            const [existing] = await connection.query(
                'SELECT * FROM management_records WHERE details = ?',
                [record.details]
            );
            if (existing.length === 0) {
                await connection.query(
                    'INSERT INTO management_records (details) VALUES (?)',
                    [record.details]
                );
                console.log('Sample management record inserted');
            }
        }

        console.log('Database setup completed successfully');
    } catch (error) {
        console.error('Database setup error:', error);
    } finally {
        if (connection) await connection.end();
    }
}

setupDatabase();