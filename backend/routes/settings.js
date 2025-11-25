const express = require('express');
const router = express.Router();
const database = require('../config/database');
const { authMiddleware, adminRequired } = require('../middleware/auth');

// Obtener todas las configuraciones
router.get('/', authMiddleware, async (req, res) => {
  try {
    const db = database.getDatabase();
    
    db.all(
      `SELECT * FROM settings ORDER BY category, key`,
      [],
      (err, settings) => {
        if (err) {
          console.error('Error obteniendo configuraciones:', err);
          return res.status(500).json({ 
            success: false, 
            message: 'Error obteniendo configuraciones' 
          });
        }
        
        // Organizar configuraciones por categoría
        const settingsByCategory = {};
        settings.forEach(setting => {
          if (!settingsByCategory[setting.category]) {
            settingsByCategory[setting.category] = {};
          }
          settingsByCategory[setting.category][setting.key] = {
            value: setting.value,
            type: setting.type,
            description: setting.description
          };
        });
        
        res.json({
          success: true,
          data: {
            raw: settings,
            byCategory: settingsByCategory
          }
        });
      }
    );
  } catch (error) {
    console.error('Error obteniendo configuraciones:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error interno del servidor' 
    });
  }
});

// Obtener una configuración específica
router.get('/:key', authMiddleware, async (req, res) => {
  try {
    const { key } = req.params;
    const db = database.getDatabase();
    
    db.get(
      `SELECT * FROM settings WHERE key = ?`,
      [key],
      (err, setting) => {
        if (err) {
          console.error('Error obteniendo configuración:', err);
          return res.status(500).json({ 
            success: false, 
            message: 'Error obteniendo configuración' 
          });
        }
        
        if (!setting) {
          return res.status(404).json({ 
            success: false, 
            message: 'Configuración no encontrada' 
          });
        }
        
        res.json({
          success: true,
          data: setting
        });
      }
    );
  } catch (error) {
    console.error('Error obteniendo configuración:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error interno del servidor' 
    });
  }
});

// Actualizar configuraciones (solo admin)
router.put('/', authMiddleware, adminRequired, async (req, res) => {
  try {
    const { settings } = req.body;
    
    if (!settings || !Array.isArray(settings)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Formato de configuraciones inválido' 
      });
    }
    
    const db = database.getDatabase();
    
    // Usar transacción para actualizar múltiples configuraciones
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      
      let completed = 0;
      let errors = [];
      
      settings.forEach((setting) => {
        const { key, value } = setting;
        
        if (!key || value === undefined) {
          errors.push(`Configuración inválida: ${key}`);
          completed++;
          return;
        }
        
        // Primero intentar actualizar, si no existe, crear
        db.run(
          `UPDATE settings SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = ?`,
          [value, key],
          function(err) {
            if (err) {
              errors.push(`Error actualizando ${key}: ${err.message}`);
              completed++;
              checkCompletion();
              return;
            }
            
            // Si no se actualizó ninguna fila, la configuración no existe, crearla
            if (this.changes === 0) {
              // Determinar categoría basada en la clave
              let category = 'general';
              if (key.includes('stock') || key.includes('inventory')) {
                category = 'inventory';
              } else if (key.includes('business')) {
                category = 'general';
              } else if (key.includes('tax') || key.includes('currency')) {
                category = 'financial';
              }

              db.run(
                `INSERT INTO settings (key, value, type, category, description) VALUES (?, ?, ?, ?, ?)`,
                [key, value, 'string', category, `Configuración de ${key}`],
                function(insertErr) {
                  if (insertErr) {
                    errors.push(`Error creando ${key}: ${insertErr.message}`);
                  }
                  completed++;
                  checkCompletion();
                }
              );
            } else {
              completed++;
              checkCompletion();
            }
          }
        );
      });
      
      function checkCompletion() {
        if (completed === settings.length) {
          if (errors.length > 0) {
            db.run('ROLLBACK');
            return res.status(400).json({ 
              success: false, 
              message: 'Errores actualizando configuraciones',
              errors: errors
            });
          } else {
            db.run('COMMIT');
            res.json({
              success: true,
              message: 'Configuraciones actualizadas correctamente'
            });
          }
        }
      }
    });
    
  } catch (error) {
    console.error('Error actualizando configuraciones:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error interno del servidor' 
    });
  }
});

// Actualizar una configuración específica (solo admin)
router.put('/:key', authMiddleware, adminRequired, async (req, res) => {
  try {
    const { key } = req.params;
    const { value } = req.body;
    
    if (value === undefined) {
      return res.status(400).json({ 
        success: false, 
        message: 'Valor requerido' 
      });
    }
    
    const db = database.getDatabase();
    
    db.run(
      `UPDATE settings SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = ?`,
      [value, key],
      function(err) {
        if (err) {
          console.error('Error actualizando configuración:', err);
          return res.status(500).json({ 
            success: false, 
            message: 'Error actualizando configuración' 
          });
        }
        
        if (this.changes === 0) {
          return res.status(404).json({ 
            success: false, 
            message: 'Configuración no encontrada' 
          });
        }
        
        res.json({
          success: true,
          message: 'Configuración actualizada correctamente'
        });
      }
    );
  } catch (error) {
    console.error('Error actualizando configuración:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error interno del servidor' 
    });
  }
});

// Crear nueva configuración (solo admin)
router.post('/', authMiddleware, adminRequired, async (req, res) => {
  try {
    const { key, value, type = 'string', category = 'general', description = '' } = req.body;
    
    if (!key || value === undefined) {
      return res.status(400).json({ 
        success: false, 
        message: 'Clave y valor son requeridos' 
      });
    }
    
    const db = database.getDatabase();
    
    db.run(
      `INSERT INTO settings (key, value, type, category, description) VALUES (?, ?, ?, ?, ?)`,
      [key, value, type, category, description],
      function(err) {
        if (err) {
          console.error('Error creando configuración:', err);
          if (err.message.includes('UNIQUE constraint failed')) {
            return res.status(400).json({ 
              success: false, 
              message: 'La configuración ya existe' 
            });
          }
          return res.status(500).json({ 
            success: false, 
            message: 'Error creando configuración' 
          });
        }
        
        res.status(201).json({
          success: true,
          message: 'Configuración creada correctamente',
          data: { id: this.lastID }
        });
      }
    );
  } catch (error) {
    console.error('Error creando configuración:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error interno del servidor' 
    });
  }
});

// Eliminar configuración (solo admin)
router.delete('/:key', authMiddleware, adminRequired, async (req, res) => {
  try {
    const { key } = req.params;
    const db = database.getDatabase();
    
    db.run(
      `DELETE FROM settings WHERE key = ?`,
      [key],
      function(err) {
        if (err) {
          console.error('Error eliminando configuración:', err);
          return res.status(500).json({ 
            success: false, 
            message: 'Error eliminando configuración' 
          });
        }
        
        if (this.changes === 0) {
          return res.status(404).json({ 
            success: false, 
            message: 'Configuración no encontrada' 
          });
        }
        
        res.json({
          success: true,
          message: 'Configuración eliminada correctamente'
        });
      }
    );
  } catch (error) {
    console.error('Error eliminando configuración:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error interno del servidor' 
    });
  }
});

// Restablecer configuraciones por defecto (solo admin)
router.post('/reset', authMiddleware, adminRequired, async (req, res) => {
  try {
    const db = database.getDatabase();
    
    const defaultSettings = [
      {
        key: 'business_name',
        value: 'Mi Kiosco',
        type: 'string',
        category: 'general',
        description: 'Nombre del emprendimiento'
      },
      {
        key: 'business_address',
        value: 'Dirección no configurada',
        type: 'string',
        category: 'general',
        description: 'Dirección del negocio'
      },
      {
        key: 'business_phone',
        value: '',
        type: 'string',
        category: 'general',
        description: 'Teléfono del negocio'
      },
      {
        key: 'business_email',
        value: '',
        type: 'string',
        category: 'general',
        description: 'Email del negocio'
      },
      {
        key: 'tax_rate',
        value: '0',
        type: 'number',
        category: 'financial',
        description: 'Tasa de impuesto (%)'
      },
      {
        key: 'currency',
        value: 'USD',
        type: 'string',
        category: 'financial',
        description: 'Moneda del negocio'
      },
      {
        key: 'receipt_footer',
        value: '¡Gracias por su compra!',
        type: 'text',
        category: 'receipt',
        description: 'Mensaje al pie del recibo'
      },
      {
        key: 'low_stock_alert',
        value: '5',
        type: 'number',
        category: 'inventory',
        description: 'Cantidad mínima para alerta de stock bajo'
      },
      {
        key: 'auto_backup',
        value: 'true',
        type: 'boolean',
        category: 'system',
        description: 'Respaldo automático de datos'
      },
      {
        key: 'theme_color',
        value: '#007bff',
        type: 'color',
        category: 'appearance',
        description: 'Color principal del tema'
      }
    ];
    
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      
      let completed = 0;
      let errors = [];
      
      defaultSettings.forEach((setting) => {
        db.run(
          `INSERT OR REPLACE INTO settings (key, value, type, category, description, updated_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
          [setting.key, setting.value, setting.type, setting.category, setting.description],
          function(err) {
            if (err) {
              errors.push(`Error restableciendo ${setting.key}: ${err.message}`);
            }
            
            completed++;
            
            if (completed === defaultSettings.length) {
              if (errors.length > 0) {
                db.run('ROLLBACK');
                return res.status(400).json({ 
                  success: false, 
                  message: 'Errores restableciendo configuraciones',
                  errors: errors
                });
              } else {
                db.run('COMMIT');
                res.json({
                  success: true,
                  message: 'Configuraciones restablecidas a valores por defecto'
                });
              }
            }
          }
        );
      });
    });
    
  } catch (error) {
    console.error('Error restableciendo configuraciones:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error interno del servidor' 
    });
  }
});

module.exports = router;