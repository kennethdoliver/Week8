
const express = require('express');
const db = require('../db');

const router = express.Router();

// CREATE MAHASISWA
router.post('/', async (req, res) => {
    const { nama, nim } = req.body;

    if (
        typeof nama !== 'string' ||
        !nama.trim() ||
        typeof nim !== 'string' ||
        !nim.trim()
    ) {
        return res.status(400).json({
            message: 'Nama and NIM are required.'
        });
    }

    try {
        const [result] = await db.execute(
            'INSERT INTO Mahasiswa (nama, nim) VALUES (?, ?)',
            [nama.trim(), nim.trim()]
        );

        res.status(201).json({
            message: 'Mahasiswa created successfully.',
            data: {
                id: result.insertId,
                nama: nama.trim(),
                nim: nim.trim()
            }
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'NIM already exists.'
            });
        }

        console.error(error);
        res.status(500).json({
            message: 'Failed to create mahasiswa.'
        });
    }
});

// GET ALL MAHASISWA
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.execute(
            'SELECT id, nama, nim FROM Mahasiswa ORDER BY id'
        );

        res.json(rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Failed to retrieve mahasiswa.'
        });
    }
});

// UPDATE MAHASISWA BY ID
router.put('/:id', async (req, res) => {
    const id = Number(req.params.id);
    const { nama, nim } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            message: 'Invalid mahasiswa ID.'
        });
    }

    if (
        typeof nama !== 'string' ||
        !nama.trim() ||
        typeof nim !== 'string' ||
        !nim.trim()
    ) {
        return res.status(400).json({
            message: 'Nama and NIM are required.'
        });
    }

    try {
        const [existing] = await db.execute(
            'SELECT id FROM Mahasiswa WHERE id = ?',
            [id]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                message: 'Mahasiswa not found.'
            });
        }

        await db.execute(
            'UPDATE Mahasiswa SET nama = ?, nim = ? WHERE id = ?',
            [nama.trim(), nim.trim(), id]
        );

        res.json({
            message: 'Mahasiswa updated successfully.',
            data: {
                id,
                nama: nama.trim(),
                nim: nim.trim()
            }
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'NIM already exists.'
            });
        }

        console.error(error);
        res.status(500).json({
            message: 'Failed to update mahasiswa.'
        });
    }
});

// DELETE MAHASISWA BY ID
router.delete('/:id', async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            message: 'Invalid mahasiswa ID.'
        });
    }

    try {
        const [result] = await db.execute(
            'DELETE FROM Mahasiswa WHERE id = ?',
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Mahasiswa not found.'
            });
        }

        res.json({
            message: 'Mahasiswa deleted successfully.'
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Failed to delete mahasiswa.'
        });
    }
});

module.exports = router;