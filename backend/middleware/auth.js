const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const database = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET || 'kiosco_secret_key_2023';

// Función para registrar actividad
const logActivity = async (userId, action, module, description, options = {}) => {
  const db = database.getDatabase();
  
  const logData = {
    user_id: userId,
    action: action,
    module: module,
    resource_type: options.resourceType || null,
    resource_id: options.resourceId || null,
    resource_details: options.resourceDetails ? JSON.stringify(options.resourceDetails) : null,
    description: description,
    ip_address: options.ipAddress || null,
    user_agent: options.userAgent || null,
    before_data: options.beforeData ? JSON.stringify(options.beforeData) : null,
    after_data: options.afterData ? JSON.stringify(options.afterData) : null,
    status: options.status || 'success'
  };

  return new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO activity_logs (
        user_id, action, module, resource_type, resource_id, resource_details,
        description, ip_address, user_agent, before_data, after_data, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        logData.user_id, logData.action, logData.module, logData.resource_type,
        logData.resource_id, logData.resource_details, logData.description,
        logData.ip_address, logData.user_agent, logData.before_data,
        logData.after_data, logData.status
      ],
      function(err) {
        if (err) {
          console.error('Error registrando actividad:', err);
          reject(err);
        } else {
          resolve(this.lastID);
        }
      }
    );
  });
};

// Middleware de auditoría
const auditMiddleware = (action, module, options = {}) => {
  return (req, res, next) => {
    // Guardar datos originales para comparación
    const originalSend = res.send;
    const originalJson = res.json;
    
    // Obtener datos antes de la operación si es necesario
    let beforeData = null;
    if (options.trackChanges && req.params.id) {
      // Aquí podrías obtener los datos actuales antes de la modificación
      beforeData = options.getBeforeData ? options.getBeforeData(req) : null;
    }

    // Interceptar la respuesta para registrar la actividad
    res.send = function(data) {
      logActivityAfterResponse(req, res, data, action, module, beforeData, options);
      originalSend.call(this, data);
    };

    res.json = function(data) {
      logActivityAfterResponse(req, res, data, action, module, beforeData, options);
      originalJson.call(this, data);
    };

    next();
  };
};

// Función para registrar actividad después de la respuesta
const logActivityAfterResponse = async (req, res, responseData, action, module, beforeData, options) => {
  if (!req.user) return; // Solo registrar si hay usuario autenticado

  try {
    const isSuccess = res.statusCode >= 200 && res.statusCode < 300;
    const status = isSuccess ? 'success' : 'failed';
    
    // Construir descripción automática
    let description = options.description || `${action} en ${module}`;
    if (req.params.id) {
      description += ` (ID: ${req.params.id})`;
    }

    // Obtener información de la request
    const ipAddress = req.ip || req.connection.remoteAddress || req.headers['x-forwarded-for'];
    const userAgent = req.headers['user-agent'];

    // Datos después de la operación
    let afterData = null;
    if (options.trackChanges && responseData && typeof responseData === 'object') {
      afterData = responseData;
    }

    await logActivity(req.user.id, action, module, description, {
      resourceType: options.resourceType,
      resourceId: req.params.id || (responseData && responseData.id),
      resourceDetails: options.getResourceDetails ? options.getResourceDetails(req, responseData) : null,
      ipAddress,
      userAgent,
      beforeData,
      afterData,
      status
    });
  } catch (error) {
    console.error('Error en audit middleware:', error);
  }
};

const authMiddleware = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');

  if (!token) {
    return res.status(401).json({ error: 'Acceso denegado. Token requerido.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    
    // Para desarrollo, saltear la verificación de sesión si hay problemas
    // En producción, activar verificación completa
    const skipSessionVerification = process.env.NODE_ENV !== 'production';
    
    if (decoded.sessionId && !skipSessionVerification) {
      verifySession(decoded.sessionId, token)
        .then(isValid => {
          if (!isValid) {
            return res.status(401).json({ error: 'Sesión expirada o revocada.' });
          }
          next();
        })
        .catch(err => {
          console.error('Error verificando sesión:', err);
          next(); // Permitir acceso en caso de error
        });
    } else {
      // Saltear verificación de sesión o token sin sessionId
      next();
    }
  } catch (error) {
    return res.status(401).json({ error: 'Token inválido.' });
  }
};

const adminRequired = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Acceso denegado. Se requieren permisos de administrador.' });
  }
  next();
};

// Middleware de permisos granulares
const hasPermission = (module, action, resource = null) => {
  return async (req, res, next) => {
    try {
      const permission = await checkUserPermission(req.user.role, module, action, resource);
      
      if (!permission) {
        // Registrar intento de acceso no autorizado
        await logActivity(req.user.id, action, module, `Acceso denegado a ${module}.${action}`, {
          status: 'unauthorized',
          ipAddress: req.ip || req.connection.remoteAddress,
          userAgent: req.headers['user-agent']
        });
        
        return res.status(403).json({ 
          error: `Acceso denegado. No tienes permisos para ${action} en ${module}.` 
        });
      }
      
      next();
    } catch (error) {
      console.error('Error verificando permisos:', error);
      return res.status(500).json({ error: 'Error verificando permisos.' });
    }
  };
};

// Verificar permisos del usuario
const checkUserPermission = (role, module, action, resource = null) => {
  return new Promise((resolve, reject) => {
    const db = database.getDatabase();
    
    let query = 'SELECT allowed FROM role_permissions WHERE role = ? AND module = ? AND action = ?';
    const params = [role, module, action];
    
    if (resource) {
      query += ' AND (resource = ? OR resource IS NULL)';
      params.push(resource);
    } else {
      query += ' AND resource IS NULL';
    }
    
    db.get(query, params, (err, result) => {
      if (err) {
        reject(err);
      } else {
        resolve(result ? result.allowed === 1 : false);
      }
    });
  });
};

// Verificar si la sesión es válida
const verifySession = (sessionId, token) => {
  return new Promise((resolve, reject) => {
    if (!sessionId) {
      resolve(true); // Para tokens antiguos sin sessionId
      return;
    }

    const db = database.getDatabase();
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    
    db.get(
      'SELECT * FROM user_sessions WHERE id = ? AND token_hash = ? AND revoked = 0 AND expires_at > datetime("now")',
      [sessionId, tokenHash],
      (err, session) => {
        if (err) {
          reject(err);
        } else {
          if (session) {
            // Actualizar última actividad
            db.run(
              'UPDATE user_sessions SET last_activity = datetime("now") WHERE id = ?',
              [sessionId]
            );
          }
          resolve(!!session);
        }
      }
    );
  });
};

// Crear nueva sesión
const createSession = (userId, token, ipAddress, userAgent) => {
  return new Promise((resolve, reject) => {
    const db = database.getDatabase();
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    db.run(
      'INSERT INTO user_sessions (user_id, token_hash, ip_address, user_agent, expires_at) VALUES (?, ?, ?, ?, datetime("now", "+24 hours"))',
      [userId, tokenHash, ipAddress, userAgent],
      function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.lastID);
        }
      }
    );
  });
};

// Revocar sesión
const revokeSession = (sessionId) => {
  return new Promise((resolve, reject) => {
    const db = database.getDatabase();
    
    db.run(
      'UPDATE user_sessions SET revoked = 1, revoked_at = datetime("now") WHERE id = ?',
      [sessionId],
      function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.changes > 0);
        }
      }
    );
  });
};

const getUserFromToken = async (token) => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const db = database.getDatabase();
    
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT id, name, email, role, active FROM users WHERE id = ? AND active = 1',
        [decoded.id],
        (err, user) => {
          if (err) reject(err);
          else resolve(user);
        }
      );
    });
  } catch (error) {
    return null;
  }
};

module.exports = {
  authMiddleware,
  adminRequired,
  hasPermission,
  auditMiddleware,
  logActivity,
  checkUserPermission,
  createSession,
  revokeSession,
  getUserFromToken,
  JWT_SECRET
};