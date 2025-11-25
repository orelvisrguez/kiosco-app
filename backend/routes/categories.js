const express = require('express');
const { body, validationResult } = require('express-validator');
const database = require('../config/database');
const { authMiddleware, adminRequired } = require('../middleware/auth');

const router = express.Router();

// Obtener todas las categorías
router.get('/', authMiddleware, (req, res) => {
  const db = database.getDatabase();
  
  db.all(
    'SELECT * FROM categories WHERE active = 1 ORDER BY name',
    [],
    (err, categories) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo categorías' });
      }
      res.json(categories);
    }
  );
});

// Crear categoría
router.post('/', [
  authMiddleware,
  adminRequired,
  body('name').notEmpty().withMessage('Nombre requerido'),
  body('description').optional()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { name, description } = req.body;
  const db = database.getDatabase();

  db.run(
    'INSERT INTO categories (name, description) VALUES (?, ?)',
    [name, description || null],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Error creando categoría' });
      }
      
      res.status(201).json({
        id: this.lastID,
        name,
        description,
        message: 'Categoría creada correctamente'
      });
    }
  );
});

// Actualizar categoría
router.put('/:id', [
  authMiddleware,
  adminRequired,
  body('name').notEmpty().withMessage('Nombre requerido')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const { name, description, active } = req.body;
  const db = database.getDatabase();

  db.run(
    'UPDATE categories SET name = ?, description = ?, active = ? WHERE id = ?',
    [name, description || null, active !== undefined ? active : 1, id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Error actualizando categoría' });
      }
      
      if (this.changes === 0) {
        return res.status(404).json({ error: 'Categoría no encontrada' });
      }
      
      res.json({ message: 'Categoría actualizada correctamente' });
    }
  );
});

// Eliminar categoría
router.delete('/:id', authMiddleware, adminRequired, (req, res) => {
  const { id } = req.params;
  const db = database.getDatabase();

  // Verificar si tiene productos asociados
  db.get(
    'SELECT COUNT(*) as count FROM products WHERE category_id = ? AND active = 1',
    [id],
    (err, result) => {
      if (err) {
        return res.status(500).json({ error: 'Error verificando productos' });
      }

      if (result.count > 0) {
        return res.status(400).json({ 
          error: 'No se puede eliminar la categoría porque tiene productos asociados' 
        });
      }

      db.run(
        'UPDATE categories SET active = 0 WHERE id = ?',
        [id],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Error eliminando categoría' });
          }
          
          if (this.changes === 0) {
            return res.status(404).json({ error: 'Categoría no encontrada' });
          }
          
          res.json({ message: 'Categoría eliminada correctamente' });
        }
      );
    }
  );
});

module.exports = router;