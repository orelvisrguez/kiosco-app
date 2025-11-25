const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const database = require('../config/database');
const { 
  authMiddleware, 
  logActivity, 
  createSession, 
  revokeSession, 
  JWT_SECRET 
} = require('../middleware/auth');

const router = express.Router();

// Login
router.post('/login', [
  body('email').isEmail().withMessage('Email válido requerido'),
  body('password').isLength({ min: 6 }).withMessage('Contraseña debe tener al menos 6 caracteres')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;
    const db = database.getDatabase();
    const ipAddress = req.ip || req.connection.remoteAddress || req.headers['x-forwarded-for'];
    const userAgent = req.headers['user-agent'];

    db.get(
      'SELECT * FROM users WHERE email = ? AND active = 1',
      [email],
      async (err, user) => {
        if (err) {
          return res.status(500).json({ error: 'Error del servidor' });
        }

        if (!user) {
          // Registrar intento de login fallido
          await logActivity(null, 'LOGIN_FAILED', 'AUTH', `Intento de login fallido para email: ${email}`, {
            status: 'failed',
            ipAddress,
            userAgent
          });
          return res.status(401).json({ error: 'Credenciales inválidas' });
        }

        const isValidPassword = await bcrypt.compare(password, user.password);
        if (!isValidPassword) {
          // Registrar intento de login fallido
          await logActivity(user.id, 'LOGIN_FAILED', 'AUTH', `Contraseña incorrecta para usuario: ${user.name}`, {
            status: 'failed',
            ipAddress,
            userAgent
          });
          return res.status(401).json({ error: 'Credenciales inválidas' });
        }

        try {
          // Crear token JWT
          const token = jwt.sign(
            { 
              id: user.id, 
              email: user.email, 
              role: user.role,
              sessionId: null // Se actualizará después de crear la sesión
            },
            JWT_SECRET,
            { expiresIn: '24h' }
          );

          // Crear sesión en la base de datos
          const sessionId = await createSession(user.id, token, ipAddress, userAgent);

          // Crear token final con sessionId
          const finalToken = jwt.sign(
            { 
              id: user.id, 
              email: user.email, 
              role: user.role,
              sessionId: sessionId
            },
            JWT_SECRET,
            { expiresIn: '24h' }
          );

          // Registrar login exitoso
          await logActivity(user.id, 'LOGIN', 'AUTH', `Usuario ${user.name} inició sesión exitosamente`, {
            ipAddress,
            userAgent,
            resourceDetails: { sessionId }
          });

          res.json({
            token: finalToken,
            user: {
              id: user.id,
              name: user.name,
              email: user.email,
              role: user.role
            }
          });
        } catch (sessionError) {
          console.error('Error creando sesión:', sessionError);
          return res.status(500).json({ error: 'Error creando sesión' });
        }
      }
    );
  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

// Logout
router.post('/logout', authMiddleware, async (req, res) => {
  try {
    const ipAddress = req.ip || req.connection.remoteAddress || req.headers['x-forwarded-for'];
    const userAgent = req.headers['user-agent'];

    // Revocar sesión si existe sessionId
    if (req.user.sessionId) {
      await revokeSession(req.user.sessionId);
    }

    // Registrar logout
    await logActivity(req.user.id, 'LOGOUT', 'AUTH', `Usuario cerró sesión`, {
      ipAddress,
      userAgent,
      resourceDetails: { sessionId: req.user.sessionId }
    });

    res.json({ message: 'Sesión cerrada correctamente' });
  } catch (error) {
    console.error('Error en logout:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

// Verificar token
router.get('/verify', authMiddleware, (req, res) => {
  const db = database.getDatabase();
  
  db.get(
    'SELECT id, name, email, role FROM users WHERE id = ? AND active = 1',
    [req.user.id],
    (err, user) => {
      if (err || !user) {
        return res.status(401).json({ error: 'Usuario no encontrado' });
      }
      
      res.json({ user });
    }
  );
});

// Cambiar contraseña
router.post('/change-password', [
  authMiddleware,
  body('currentPassword').notEmpty().withMessage('Contraseña actual requerida'),
  body('newPassword').isLength({ min: 6 }).withMessage('Nueva contraseña debe tener al menos 6 caracteres')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { currentPassword, newPassword } = req.body;
    const db = database.getDatabase();
    const ipAddress = req.ip || req.connection.remoteAddress || req.headers['x-forwarded-for'];
    const userAgent = req.headers['user-agent'];

    db.get(
      'SELECT password, name FROM users WHERE id = ?',
      [req.user.id],
      async (err, user) => {
        if (err || !user) {
          return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        const isValidPassword = await bcrypt.compare(currentPassword, user.password);
        if (!isValidPassword) {
          // Registrar intento fallido de cambio de contraseña
          await logActivity(req.user.id, 'CHANGE_PASSWORD_FAILED', 'AUTH', 
            `Intento fallido de cambio de contraseña`, {
            status: 'failed',
            ipAddress,
            userAgent
          });
          return res.status(401).json({ error: 'Contraseña actual incorrecta' });
        }

        const hashedNewPassword = await bcrypt.hash(newPassword, 10);
        
        db.run(
          'UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [hashedNewPassword, req.user.id],
          async function(err) {
            if (err) {
              return res.status(500).json({ error: 'Error actualizando contraseña' });
            }

            // Registrar cambio exitoso de contraseña
            await logActivity(req.user.id, 'CHANGE_PASSWORD', 'AUTH', 
              `Usuario ${user.name} cambió su contraseña`, {
              ipAddress,
              userAgent
            });

            res.json({ message: 'Contraseña actualizada correctamente' });
          }
        );
      }
    );
  } catch (error) {
    console.error('Error cambiando contraseña:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

// Obtener sesiones activas del usuario
router.get('/sessions', authMiddleware, (req, res) => {
  const db = database.getDatabase();
  
  db.all(
    `SELECT id, ip_address, user_agent, created_at, last_activity, 
            CASE WHEN id = ? THEN 1 ELSE 0 END as is_current
     FROM user_sessions 
     WHERE user_id = ? AND revoked = 0 AND expires_at > CURRENT_TIMESTAMP
     ORDER BY last_activity DESC`,
    [req.user.sessionId, req.user.id],
    (err, sessions) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo sesiones' });
      }
      res.json(sessions);
    }
  );
});

// Revocar una sesión específica
router.delete('/sessions/:sessionId', authMiddleware, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const db = database.getDatabase();

    // Verificar que la sesión pertenece al usuario
    db.get(
      'SELECT user_id FROM user_sessions WHERE id = ?',
      [sessionId],
      async (err, session) => {
        if (err) {
          return res.status(500).json({ error: 'Error verificando sesión' });
        }

        if (!session || session.user_id !== req.user.id) {
          return res.status(404).json({ error: 'Sesión no encontrada' });
        }

        const success = await revokeSession(sessionId);
        if (success) {
          // Registrar revocación de sesión
          await logActivity(req.user.id, 'REVOKE_SESSION', 'AUTH', 
            `Usuario revocó una sesión`, {
            resourceId: sessionId,
            ipAddress: req.ip || req.connection.remoteAddress,
            userAgent: req.headers['user-agent']
          });

          res.json({ message: 'Sesión revocada correctamente' });
        } else {
          res.status(404).json({ error: 'Sesión no encontrada' });
        }
      }
    );
  } catch (error) {
    console.error('Error revocando sesión:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

module.exports = router;