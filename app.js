
require('dotenv').config();

const express = require('express');
const db = require('./db');

const mahasiswaRoutes = require('./routes/mahasiswa');
const mataKuliahRoutes = require('./routes/matakuliah');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// Main API routes
app.use('/api/mahasiswa', mahasiswaRoutes);
app.use('/api/matakuliah', mataKuliahRoutes);

// Database connection test
app.get('/api/test-db', async (req, res) => {
    try {
        const [rows] = await db.execute(
            'SELECT 1 AS result'
        );

        res.json({
            message: 'Database connected successfully!',
            result: rows[0].result
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: 'Database connection failed!'
        });
    }
});

// Handle requests to nonexistent endpoints
app.use((req, res) => {
    res.status(404).json({
        message: 'Endpoint not found.'
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});