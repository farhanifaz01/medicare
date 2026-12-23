const express = require('express');
const { z } = require('zod');
const { query, queryOne, run } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { parsePositiveIntId } = require('../utils/sanitize');

const router = express.Router();

const specialtySchema = z.object({
  name: z.string().trim().min(2, 'Specialty name must be at least 2 characters.').max(100),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  icon: z.string().trim().max(60).optional().default('Stethoscope'),
  is_featured: z.boolean().optional().default(false),
});

function toSlug(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

router.get('/', async (req, res, next) => {
  try {
    const featured = req.query.featured === 'true';
    const sql = `
      SELECT s.*, COUNT(d.id) AS doctor_count
      FROM specialties s
      LEFT JOIN doctors d ON d.specialty_id = s.id
      ${featured ? 'WHERE s.is_featured = 1' : ''}
      GROUP BY s.id
      ORDER BY s.is_featured DESC, s.name ASC
    `;
    const specialties = await query(sql);
    res.json({ specialties });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid specialty ID.' });
    const specialty = await queryOne(
      `SELECT s.*, COUNT(d.id) AS doctor_count
       FROM specialties s
       LEFT JOIN doctors d ON d.specialty_id = s.id
       WHERE s.id = ?
       GROUP BY s.id`,
      [id]
    );
    if (!specialty) return res.status(404).json({ message: 'Specialty not found.' });
    res.json({ specialty });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('admin'), validate(specialtySchema), async (req, res, next) => {
  try {
    const { name, description, icon, is_featured } = req.body;
    const slug = toSlug(name);
    if (!slug) {
      return res.status(400).json({ message: 'Specialty name must contain letters or numbers.' });
    }
    const exists = await queryOne(
      'SELECT id FROM specialties WHERE LOWER(slug) = LOWER(?) OR LOWER(name) = LOWER(?)',
      [slug, name]
    );
    if (exists) {
      return res.status(409).json({ message: 'A specialty with that name already exists.' });
    }
    const result = await run(
      'INSERT INTO specialties (name, slug, description, icon, is_featured) VALUES (?, ?, ?, ?, ?)',
      [name, slug, description || null, icon || 'Stethoscope', is_featured ? 1 : 0]
    );
    const specialty = await queryOne('SELECT * FROM specialties WHERE id = ?', [result.insertId]);
    res.status(201).json({ message: 'Specialty created successfully.', specialty });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authenticate, authorize('admin'), validate(specialtySchema), async (req, res, next) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid specialty ID.' });

    const existing = await queryOne('SELECT * FROM specialties WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ message: 'Specialty not found.' });
    }
    const { name, description, icon, is_featured } = req.body;
    const slug = toSlug(name);
    if (!slug) {
      return res.status(400).json({ message: 'Specialty name must contain letters or numbers.' });
    }

    const duplicate = await queryOne(
      'SELECT id FROM specialties WHERE (LOWER(slug) = LOWER(?) OR LOWER(name) = LOWER(?)) AND id != ?',
      [slug, name, id]
    );
    if (duplicate) {
      return res.status(409).json({ message: 'Another specialty with that name already exists.' });
    }

    await run(
      'UPDATE specialties SET name = ?, slug = ?, description = ?, icon = ?, is_featured = ? WHERE id = ?',
      [name, slug, description || null, icon || existing.icon, is_featured ? 1 : 0, id]
    );
    const specialty = await queryOne('SELECT * FROM specialties WHERE id = ?', [id]);
    res.json({ message: 'Specialty updated successfully.', specialty });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid specialty ID.' });

    const assigned = await queryOne('SELECT COUNT(*) AS cnt FROM doctors WHERE specialty_id = ?', [id]);
    if (assigned && Number(assigned.cnt) > 0) {
      return res.status(400).json({
        message: 'Cannot delete a specialty while doctors are assigned to it. Reassign those doctors first.',
      });
    }
    const result = await run('DELETE FROM specialties WHERE id = ?', [id]);
    if (!result.changes) {
      return res.status(404).json({ message: 'Specialty not found.' });
    }
    res.json({ message: 'Specialty deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
