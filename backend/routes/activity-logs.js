const express = require('express');
const { body, validationResult } = require('express-validator');
const database = require('../config/database');
const { 
  authMiddleware, 
  hasPermission,
  auditMiddleware 
} = require('../middleware/auth');

const router = express.Router();

// Obtener logs de actividad con filtros
router.get('/', 
  authMiddleware, 
  hasPermission('activity_logs', 'read'),
  auditMiddleware('READ', 'ACTIVITY_LOGS', { description: 'Consulta de logs de actividad' }),
  (req, res) => {
    const db = database.getDatabase();
    
    // Parámetros de consulta
    const {
      user_id,
      action,
      module,
      status,
      date_from,
      date_to,
      page = 1,
      limit = 50
    } = req.query;

    // Construir consulta dinámica
    let query = `
      SELECT 
        al.*,
        u.name as user_name,
        u.email as user_email
      FROM activity_logs al
      LEFT JOIN users u ON al.user_id = u.id
      WHERE 1=1
    `;
    
    const params = [];

    if (user_id) {
      query += ' AND al.user_id = ?';
      params.push(user_id);
    }

    if (action) {
      query += ' AND al.action LIKE ?';
      params.push(`%${action}%`);
    }

    if (module) {
      query += ' AND al.module = ?';
      params.push(module);
    }

    if (status) {
      query += ' AND al.status = ?';
      params.push(status);
    }

    if (date_from) {
      query += ' AND DATE(al.created_at) >= ?';
      params.push(date_from);
    }

    if (date_to) {
      query += ' AND DATE(al.created_at) <= ?';
      params.push(date_to);
    }

    // Agregar ordenamiento y paginación
    query += ' ORDER BY al.created_at DESC';
    
    const offset = (page - 1) * limit;
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    // Ejecutar consulta principal
    db.all(query, params, (err, logs) => {
      if (err) {
        console.error('Error obteniendo logs:', err);
        return res.status(500).json({ error: 'Error obteniendo logs de actividad' });
      }

      // Obtener total de registros para paginación
      let countQuery = `
        SELECT COUNT(*) as total
        FROM activity_logs al
        WHERE 1=1
      `;
      
      const countParams = params.slice(0, -2); // Remover LIMIT y OFFSET

      // Agregar mismas condiciones para el conteo
      if (user_id) {
        countQuery += ' AND al.user_id = ?';
      }
      if (action) {
        countQuery += ' AND al.action LIKE ?';
      }
      if (module) {
        countQuery += ' AND al.module = ?';
      }
      if (status) {
        countQuery += ' AND al.status = ?';
      }
      if (date_from) {
        countQuery += ' AND DATE(al.created_at) >= ?';
      }
      if (date_to) {
        countQuery += ' AND DATE(al.created_at) <= ?';
      }

      db.get(countQuery, countParams, (countErr, countResult) => {
        if (countErr) {
          console.error('Error contando logs:', countErr);
          return res.status(500).json({ error: 'Error contando logs' });
        }

        const totalPages = Math.ceil(countResult.total / limit);

        res.json({
          logs: logs.map(log => ({
            ...log,
            resource_details: log.resource_details ? JSON.parse(log.resource_details) : null,
            before_data: log.before_data ? JSON.parse(log.before_data) : null,
            after_data: log.after_data ? JSON.parse(log.after_data) : null
          })),
          pagination: {
            current_page: parseInt(page),
            total_pages: totalPages,
            total_records: countResult.total,
            records_per_page: parseInt(limit)
          }
        });
      });
    });
  }
);

// Obtener estadísticas de actividad
router.get('/stats', 
  authMiddleware, 
  hasPermission('activity_logs', 'read'),
  auditMiddleware('READ', 'ACTIVITY_LOGS', { description: 'Consulta de estadísticas de actividad' }),
  (req, res) => {
    const db = database.getDatabase();
    
    const { days = 30 } = req.query;

    // Estadísticas por módulo
    const statsQuery = `
      SELECT 
        module,
        COUNT(*) as total_actions,
        COUNT(DISTINCT user_id) as unique_users,
        COUNT(CASE WHEN status = 'success' THEN 1 END) as successful_actions,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_actions,
        COUNT(CASE WHEN status = 'unauthorized' THEN 1 END) as unauthorized_actions
      FROM activity_logs 
      WHERE created_at >= datetime('now', '-${days} days')
      GROUP BY module
      ORDER BY total_actions DESC
    `;

    db.all(statsQuery, [], (err, moduleStats) => {
      if (err) {
        console.error('Error obteniendo estadísticas por módulo:', err);
        return res.status(500).json({ error: 'Error obteniendo estadísticas' });
      }

      // Estadísticas por usuario (top 10)
      const userStatsQuery = `
        SELECT 
          u.name,
          u.email,
          COUNT(*) as total_actions,
          COUNT(CASE WHEN al.status = 'success' THEN 1 END) as successful_actions,
          MAX(al.created_at) as last_activity
        FROM activity_logs al
        LEFT JOIN users u ON al.user_id = u.id
        WHERE al.created_at >= datetime('now', '-${days} days')
        GROUP BY al.user_id, u.name, u.email
        ORDER BY total_actions DESC
        LIMIT 10
      `;

      db.all(userStatsQuery, [], (userErr, userStats) => {
        if (userErr) {
          console.error('Error obteniendo estadísticas por usuario:', userErr);
          return res.status(500).json({ error: 'Error obteniendo estadísticas de usuarios' });
        }

        // Actividad por día (últimos días)
        const dailyStatsQuery = `
          SELECT 
            DATE(created_at) as date,
            COUNT(*) as total_actions,
            COUNT(CASE WHEN status = 'success' THEN 1 END) as successful_actions,
            COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_actions
          FROM activity_logs 
          WHERE created_at >= datetime('now', '-${days} days')
          GROUP BY DATE(created_at)
          ORDER BY date DESC
        `;

        db.all(dailyStatsQuery, [], (dailyErr, dailyStats) => {
          if (dailyErr) {
            console.error('Error obteniendo estadísticas diarias:', dailyErr);
            return res.status(500).json({ error: 'Error obteniendo estadísticas diarias' });
          }

          res.json({
            period_days: parseInt(days),
            module_stats: moduleStats,
            user_stats: userStats,
            daily_stats: dailyStats
          });
        });
      });
    });
  }
);

// Obtener actividad de un usuario específico
router.get('/user/:userId', 
  authMiddleware, 
  hasPermission('activity_logs', 'read'),
  auditMiddleware('READ', 'ACTIVITY_LOGS', { 
    description: 'Consulta de actividad de usuario específico',
    resourceType: 'user_activity'
  }),
  (req, res) => {
    const { userId } = req.params;
    const { limit = 100 } = req.query;
    const db = database.getDatabase();

    // Verificar si el usuario actual puede ver la actividad de otros usuarios
    // Los empleados solo pueden ver su propia actividad
    if (req.user.role !== 'admin' && req.user.id !== parseInt(userId)) {
      return res.status(403).json({ 
        error: 'No tienes permisos para ver la actividad de otros usuarios' 
      });
    }

    db.all(
      `SELECT 
         al.*,
         u.name as user_name,
         u.email as user_email
       FROM activity_logs al
       LEFT JOIN users u ON al.user_id = u.id
       WHERE al.user_id = ?
       ORDER BY al.created_at DESC
       LIMIT ?`,
      [userId, parseInt(limit)],
      (err, logs) => {
        if (err) {
          console.error('Error obteniendo actividad del usuario:', err);
          return res.status(500).json({ error: 'Error obteniendo actividad del usuario' });
        }

        res.json({
          user_id: parseInt(userId),
          logs: logs.map(log => ({
            ...log,
            resource_details: log.resource_details ? JSON.parse(log.resource_details) : null,
            before_data: log.before_data ? JSON.parse(log.before_data) : null,
            after_data: log.after_data ? JSON.parse(log.after_data) : null
          }))
        });
      }
    );
  }
);

// Exportar logs de actividad (solo admin)
router.get('/export', 
  authMiddleware, 
  hasPermission('activity_logs', 'export'),
  auditMiddleware('EXPORT', 'ACTIVITY_LOGS', { description: 'Exportación de logs de actividad' }),
  (req, res) => {
    const db = database.getDatabase();
    
    const {
      user_id,
      action,
      module,
      status,
      date_from,
      date_to,
      format = 'csv'
    } = req.query;

    // Construir consulta para exportación
    let query = `
      SELECT 
        al.id,
        al.user_id,
        u.name as user_name,
        u.email as user_email,
        al.action,
        al.module,
        al.resource_type,
        al.resource_id,
        al.description,
        al.ip_address,
        al.status,
        al.created_at
      FROM activity_logs al
      LEFT JOIN users u ON al.user_id = u.id
      WHERE 1=1
    `;
    
    const params = [];

    // Aplicar filtros
    if (user_id) {
      query += ' AND al.user_id = ?';
      params.push(user_id);
    }
    if (action) {
      query += ' AND al.action LIKE ?';
      params.push(`%${action}%`);
    }
    if (module) {
      query += ' AND al.module = ?';
      params.push(module);
    }
    if (status) {
      query += ' AND al.status = ?';
      params.push(status);
    }
    if (date_from) {
      query += ' AND DATE(al.created_at) >= ?';
      params.push(date_from);
    }
    if (date_to) {
      query += ' AND DATE(al.created_at) <= ?';
      params.push(date_to);
    }

    query += ' ORDER BY al.created_at DESC LIMIT 10000'; // Límite de seguridad

    db.all(query, params, (err, logs) => {
      if (err) {
        console.error('Error exportando logs:', err);
        return res.status(500).json({ error: 'Error exportando logs' });
      }

      if (format === 'csv') {
        // Generar CSV
        const csvHeaders = [
          'ID', 'Usuario ID', 'Usuario', 'Email', 'Acción', 'Módulo', 
          'Tipo Recurso', 'ID Recurso', 'Descripción', 'IP', 'Estado', 'Fecha'
        ];
        
        let csvContent = csvHeaders.join(',') + '\n';
        
        logs.forEach(log => {
          const row = [
            log.id,
            log.user_id || '',
            `"${log.user_name || ''}"`,
            `"${log.user_email || ''}"`,
            `"${log.action}"`,
            `"${log.module}"`,
            `"${log.resource_type || ''}"`,
            log.resource_id || '',
            `"${log.description.replace(/"/g, '""')}"`,
            `"${log.ip_address || ''}"`,
            `"${log.status}"`,
            `"${log.created_at}"`
          ];
          csvContent += row.join(',') + '\n';
        });

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="activity_logs_${new Date().toISOString().split('T')[0]}.csv"`);
        res.send(csvContent);
      } else {
        // Formato JSON
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename="activity_logs_${new Date().toISOString().split('T')[0]}.json"`);
        res.json(logs);
      }
    });
  }
);

module.exports = router;