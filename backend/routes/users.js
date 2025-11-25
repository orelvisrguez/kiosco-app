const express = require('express');
const bcrypt = require('bcryptjs');
const { body, validationResult } = require('express-validator');
const database = require('../config/database');
const { 
  authMiddleware, 
  adminRequired, 
  hasPermission,
  auditMiddleware 
} = require('../middleware/auth');

const router = express.Router();

// Obtener todos los usuarios (solo admin)
router.get('/', 
  authMiddleware, 
  hasPermission('users', 'read'),
  auditMiddleware('READ', 'USERS', { description: 'Consulta lista de usuarios' }),
  (req, res) => {
    const db = database.getDatabase();
    
    db.all(
      'SELECT id, name, email, role, active, created_at FROM users ORDER BY created_at DESC',
      [],
      (err, users) => {
        if (err) {
          return res.status(500).json({ error: 'Error obteniendo usuarios' });
        }
        res.json(users);
      }
    );
  }
);

// Obtener usuario específico
router.get('/:id', 
  authMiddleware, 
  hasPermission('users', 'read'),
  auditMiddleware('READ', 'USERS', { 
    description: 'Consulta detalles de usuario específico',
    resourceType: 'user'
  }),
  (req, res) => {
    const { id } = req.params;
    const db = database.getDatabase();
    
    db.get(
      'SELECT id, name, email, role, active, created_at FROM users WHERE id = ?',
      [id],
      (err, user) => {
        if (err) {
          return res.status(500).json({ error: 'Error obteniendo usuario' });
        }
        
        if (!user) {
          return res.status(404).json({ error: 'Usuario no encontrado' });
        }
        
        res.json(user);
      }
    );
  }
);

// Crear usuario (solo admin)
router.post('/', [
  authMiddleware,
  hasPermission('users', 'create'),
  auditMiddleware('CREATE', 'USERS', { 
    description: 'Creación de nuevo usuario',
    resourceType: 'user',
    trackChanges: true
  }),
  body('name').notEmpty().withMessage('Nombre requerido'),
  body('email').isEmail().withMessage('Email válido requerido'),
  body('password').isLength({ min: 6 }).withMessage('Contraseña debe tener al menos 6 caracteres'),
  body('role').isIn(['admin', 'employee']).withMessage('Rol debe ser admin o employee')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, password, role } = req.body;
    const db = database.getDatabase();

    // Verificar si el email ya existe
    db.get(
      'SELECT id FROM users WHERE email = ?',
      [email],
      async (err, existingUser) => {
        if (err) {
          return res.status(500).json({ error: 'Error verificando usuario' });
        }

        if (existingUser) {
          return res.status(409).json({ error: 'El email ya está registrado' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        
        db.run(
          'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
          [name, email, hashedPassword, role],
          function(err) {
            if (err) {
              return res.status(500).json({ error: 'Error creando usuario' });
            }
            
            res.status(201).json({
              id: this.lastID,
              name,
              email,
              role,
              message: 'Usuario creado correctamente'
            });
          }
        );
      }
    );
  } catch (error) {
    console.error('Error creando usuario:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

// Actualizar usuario (solo admin)
router.put('/:id', [
  authMiddleware,
  hasPermission('users', 'update'),
  auditMiddleware('UPDATE', 'USERS', { 
    description: 'Actualización de usuario',
    resourceType: 'user',
    trackChanges: true,
    getBeforeData: (req) => {
      return new Promise((resolve) => {
        const db = database.getDatabase();
        db.get('SELECT name, email, role, active FROM users WHERE id = ?', [req.params.id], (err, user) => {
          resolve(user);
        });
      });
    }
  }),
  body('name').notEmpty().withMessage('Nombre requerido'),
  body('email').isEmail().withMessage('Email válido requerido'),
  body('role').isIn(['admin', 'employee']).withMessage('Rol debe ser admin o employee')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const { name, email, role, active } = req.body;
  const db = database.getDatabase();

  // Verificar si el email ya existe (excepto para el usuario actual)
  db.get(
    'SELECT id FROM users WHERE email = ? AND id != ?',
    [email, id],
    (err, existingUser) => {
      if (err) {
        return res.status(500).json({ error: 'Error verificando usuario' });
      }

      if (existingUser) {
        return res.status(409).json({ error: 'El email ya está registrado' });
      }

      db.run(
        'UPDATE users SET name = ?, email = ?, role = ?, active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [name, email, role, active, id],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Error actualizando usuario' });
          }
          
          if (this.changes === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
          }
          
          res.json({ 
            id,
            name,
            email,
            role,
            active,
            message: 'Usuario actualizado correctamente' 
          });
        }
      );
    }
  );
});

// Eliminar usuario (solo admin)
router.delete('/:id', 
  authMiddleware, 
  hasPermission('users', 'delete'),
  auditMiddleware('DELETE', 'USERS', { 
    description: 'Eliminación (desactivación) de usuario',
    resourceType: 'user',
    trackChanges: true,
    getBeforeData: (req) => {
      return new Promise((resolve) => {
        const db = database.getDatabase();
        db.get('SELECT name, email, role, active FROM users WHERE id = ?', [req.params.id], (err, user) => {
          resolve(user);
        });
      });
    }
  }),
  (req, res) => {
    const { id } = req.params;
    const db = database.getDatabase();

    if (parseInt(id) === req.user.id) {
      return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta' });
    }

    db.run(
      'UPDATE users SET active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [id],
      function(err) {
        if (err) {
          return res.status(500).json({ error: 'Error eliminando usuario' });
        }
        
        if (this.changes === 0) {
          return res.status(404).json({ error: 'Usuario no encontrado' });
        }
        
        res.json({ message: 'Usuario eliminado correctamente' });
      }
    );
  }
);

// Resetear contraseña de usuario (solo admin)
router.post('/:id/reset-password', [
  authMiddleware,
  hasPermission('users', 'update'),
  auditMiddleware('RESET_PASSWORD', 'USERS', { 
    description: 'Reseteo de contraseña de usuario',
    resourceType: 'user'
  }),
  body('newPassword').isLength({ min: 6 }).withMessage('Contraseña debe tener al menos 6 caracteres')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { newPassword } = req.body;
    const db = database.getDatabase();

    // Verificar que el usuario existe
    db.get(
      'SELECT name FROM users WHERE id = ? AND active = 1',
      [id],
      async (err, user) => {
        if (err) {
          return res.status(500).json({ error: 'Error verificando usuario' });
        }

        if (!user) {
          return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        
        db.run(
          'UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [hashedPassword, id],
          function(err) {
            if (err) {
              return res.status(500).json({ error: 'Error reseteando contraseña' });
            }
            
            res.json({ message: 'Contraseña reseteada correctamente' });
          }
        );
      }
    );
  } catch (error) {
    console.error('Error reseteando contraseña:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

module.exports = router;