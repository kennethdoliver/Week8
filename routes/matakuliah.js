
const express = require('express');
const db = require('../db');

const router = express.Router();

// CREATE MATAKULIAH
router.post('/', async (req, res) => {
    const { nama, kode, nama_dosen, image_url } = req.body;

    if (
        typeof nama !== 'string' || !nama.trim() ||
        typeof kode !== 'string' || !kode.trim() ||
        typeof nama_dosen !== 'string' || !nama_dosen.trim()
    ) {
        return res.status(400).json({
            message: 'Nama, kode, and nama_dosen are required.'
        });
    }

    try {
        const [result] = await db.execute(
            `INSERT INTO MataKuliah
             (nama, kode, nama_dosen, image_url)
             VALUES (?, ?, ?, ?)`,
            [
                nama.trim(),
                kode.trim(),
                nama_dosen.trim(),
                image_url || null
            ]
        );

        res.status(201).json({
            message: 'MataKuliah created successfully.',
            data: {
                id: result.insertId,
                nama,
                kode,
                nama_dosen,
                image_url: image_url || null
            }
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'MataKuliah code already exists.'
            });
        }

        console.error(error);
        res.status(500).json({
            message: 'Failed to create MataKuliah.'
        });
    }
});

// GET ALL MATAKULIAH WITH THEIR STUDENTS
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT
                mk.id AS mataKuliahId,
                mk.nama,
                mk.kode,
                mk.nama_dosen,
                mk.image_url,

                m.id AS mahasiswaId,
                m.nama AS mahasiswaNama,
                m.nim AS mahasiswaNim

            FROM MataKuliah mk

            LEFT JOIN Kelas k
                ON mk.id = k.matakuliah_id

            LEFT JOIN Mahasiswa m
                ON k.mahasiswa_id = m.id

            ORDER BY mk.id, m.id
        `);

        const mataKuliahMap = new Map();
        const seenStudents = new Map();

        for (const row of rows) {

            // Create the course object if it doesn't exist
            if (!mataKuliahMap.has(row.mataKuliahId)) {

                mataKuliahMap.set(row.mataKuliahId, {
                    id: row.mataKuliahId,
                    nama: row.nama,
                    kode: row.kode,
                    nama_dosen: row.nama_dosen,
                    image_url: row.image_url,
                    mahasiswa: []
                });

                seenStudents.set(
                    row.mataKuliahId,
                    new Set()
                );
            }

            // Add student only if they haven't been added to this course before
            if (row.mahasiswaId !== null) {

                const studentSet = seenStudents.get(
                    row.mataKuliahId
                );

                if (!studentSet.has(row.mahasiswaId)) {

                    mataKuliahMap
                        .get(row.mataKuliahId)
                        .mahasiswa
                        .push({
                            id: row.mahasiswaId,
                            nama: row.mahasiswaNama,
                            nim: row.mahasiswaNim
                        });

                    studentSet.add(row.mahasiswaId);
                }
            }
        }

        res.json(Array.from(mataKuliahMap.values()));

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Failed to retrieve MataKuliah.'
        });
    }
});

// GET ALL CLASS SCHEDULES BY MATAKULIAH ID
router.get('/:id/kelas', async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            message: 'Invalid MataKuliah ID.'
        });
    }

    try {
        const [courses] = await db.execute(
            'SELECT id, nama, kode FROM MataKuliah WHERE id = ?',
            [id]
        );

        if (courses.length === 0) {
            return res.status(404).json({
                message: 'MataKuliah not found.'
            });
        }

        const [schedules] = await db.execute(`
            SELECT
                k.id,
                k.matakuliah_id,
                k.mahasiswa_id,
                m.nama AS mahasiswa_nama,
                m.nim,
                k.tanggalKelas,
                k.jamKelas

            FROM Kelas k

            JOIN Mahasiswa m
                ON k.mahasiswa_id = m.id

            WHERE k.matakuliah_id = ?

            ORDER BY k.tanggalKelas, k.jamKelas, k.id
        `, [id]);

        res.json({
            matakuliah: courses[0],
            jadwal: schedules
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Failed to retrieve class schedules.'
        });
    }
});

// ADD MAHASISWA TO A MATAKULIAH
router.post('/:id/mahasiswa', async (req, res) => {
    const matakuliahId = Number(req.params.id);

    const {
        mahasiswa_id,
        tanggalKelas,
        jamKelas
    } = req.body;

    const mahasiswaId = Number(mahasiswa_id);

    if (!Number.isInteger(matakuliahId) || matakuliahId <= 0) {
        return res.status(400).json({
            message: 'Invalid MataKuliah ID.'
        });
    }

    if (!Number.isInteger(mahasiswaId) || mahasiswaId <= 0) {
        return res.status(400).json({
            message: 'A valid mahasiswa_id is required.'
        });
    }

    if (
        typeof tanggalKelas !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(tanggalKelas) ||
        typeof jamKelas !== 'string' ||
        !/^\d{2}:\d{2}:\d{2}$/.test(jamKelas)
    ) {
        return res.status(400).json({
            message: 'tanggalKelas must use YYYY-MM-DD and jamKelas must use HH:MM:SS.'
        });
    }

    try {
        // Check whether the course exists
        const [courses] = await db.execute(
            'SELECT id FROM MataKuliah WHERE id = ?',
            [matakuliahId]
        );

        if (courses.length === 0) {
            return res.status(404).json({
                message: 'MataKuliah not found.'
            });
        }

        // Check whether the student exists
        const [students] = await db.execute(
            'SELECT id FROM Mahasiswa WHERE id = ?',
            [mahasiswaId]
        );

        if (students.length === 0) {
            return res.status(404).json({
                message: 'Mahasiswa not found.'
            });
        }

        // Insert the relationship into the pivot table
        const [result] = await db.execute(`
            INSERT INTO Kelas
                (matakuliah_id, mahasiswa_id, tanggalKelas, jamKelas)
            VALUES (?, ?, ?, ?)
        `, [
            matakuliahId,
            mahasiswaId,
            tanggalKelas,
            jamKelas
        ]);

        res.status(201).json({
            message: 'Mahasiswa added to MataKuliah successfully.',
            data: {
                id: result.insertId,
                matakuliah_id: matakuliahId,
                mahasiswa_id: mahasiswaId,
                tanggalKelas,
                jamKelas
            }
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'This student is already registered for this course and schedule.'
            });
        }

        console.error(error);
        res.status(500).json({
            message: 'Failed to add mahasiswa to MataKuliah.'
        });
    }
});

// UPDATE MATAKULIAH BY ID
router.put('/:id', async (req, res) => {
    const id = Number(req.params.id);

    const {
        nama,
        kode,
        nama_dosen,
        image_url
    } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            message: 'Invalid MataKuliah ID.'
        });
    }

    if (
        typeof nama !== 'string' || !nama.trim() ||
        typeof kode !== 'string' || !kode.trim() ||
        typeof nama_dosen !== 'string' || !nama_dosen.trim()
    ) {
        return res.status(400).json({
            message: 'Nama, kode, and nama_dosen are required.'
        });
    }

    try {
        const [existing] = await db.execute(
            'SELECT id FROM MataKuliah WHERE id = ?',
            [id]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                message: 'MataKuliah not found.'
            });
        }

        await db.execute(`
            UPDATE MataKuliah
            SET nama = ?, kode = ?, nama_dosen = ?, image_url = ?
            WHERE id = ?
        `, [
            nama.trim(),
            kode.trim(),
            nama_dosen.trim(),
            image_url || null,
            id
        ]);

        res.json({
            message: 'MataKuliah updated successfully.',
            data: {
                id,
                nama,
                kode,
                nama_dosen,
                image_url: image_url || null
            }
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'MataKuliah code already exists.'
            });
        }

        console.error(error);
        res.status(500).json({
            message: 'Failed to update MataKuliah.'
        });
    }
});

// DELETE MATAKULIAH BY ID
router.delete('/:id', async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            message: 'Invalid MataKuliah ID.'
        });
    }

    try {
        const [result] = await db.execute(
            'DELETE FROM MataKuliah WHERE id = ?',
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'MataKuliah not found.'
            });
        }

        res.json({
            message: 'MataKuliah deleted successfully.'
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Failed to delete MataKuliah.'
        });
    }
});

module.exports = router;