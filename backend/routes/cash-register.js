const express = require('express');
const { body, validationResult } = require('express-validator');
const database = require('../config/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Obtener estado actual de la caja (global y del usuario)
router.get('/status', authMiddleware, (req, res) => {
  const db = database.getDatabase();
  
  // Verificar si hay alguna caja abierta en el sistema
  db.get(
    'SELECT cr.*, u.name as user_name FROM cash_registers cr LEFT JOIN users u ON cr.user_id = u.id WHERE cr.status = "open" ORDER BY cr.opened_at DESC LIMIT 1',
    [],
    (err, anyCashRegister) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo estado global de caja' });
      }
      
      // Verificar si el usuario actual tiene una caja abierta
      db.get(
        'SELECT * FROM cash_registers WHERE user_id = ? AND status = "open" ORDER BY opened_at DESC LIMIT 1',
        [req.user.id],
        (err, userCashRegister) => {
          if (err) {
            return res.status(500).json({ error: 'Error obteniendo estado de caja del usuario' });
          }
          
          res.json({
            isOpen: !!userCashRegister,
            cashRegister: userCashRegister || null,
            globalStatus: {
              hasOpenCash: !!anyCashRegister,
              openCashRegister: anyCashRegister || null,
              canOpenCash: !anyCashRegister || !!userCashRegister
            }
          });
        }
      );
    }
  );
});

// Abrir caja
router.post('/open', [
  authMiddleware,
  body('opening_amount').isFloat({ min: 0 }).withMessage('Monto inicial debe ser positivo')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { opening_amount, notes } = req.body;
  const db = database.getDatabase();
  
  // VALIDACIÓN CRÍTICA: Verificar que NO haya NINGUNA caja abierta en el sistema
  db.get(
    'SELECT cr.id, cr.user_id, u.name as user_name FROM cash_registers cr LEFT JOIN users u ON cr.user_id = u.id WHERE cr.status = "open"',
    [],
    (err, existingCash) => {
      if (err) {
        return res.status(500).json({ error: 'Error verificando cajas abiertas en el sistema' });
      }
      
      if (existingCash) {
        // Si hay una caja abierta pero no es del usuario actual, denegar acceso
        if (existingCash.user_id !== req.user.id) {
          return res.status(403).json({ 
            error: `No se puede abrir una nueva caja. ${existingCash.user_name} ya tiene una caja abierta.`,
            details: {
              hasOpenCash: true,
              openByUser: existingCash.user_name,
              openByUserId: existingCash.user_id
            }
          });
        } else {
          // Si es del mismo usuario, informar que ya tiene una abierta
          return res.status(400).json({ 
            error: 'Ya tienes una caja abierta.',
            details: {
              hasOpenCash: true,
              cashRegisterId: existingCash.id
            }
          });
        }
      }
      
      // SOLO si no hay ninguna caja abierta, proceder a abrir nueva caja
      db.run(
        'INSERT INTO cash_registers (user_id, opening_amount, notes) VALUES (?, ?, ?)',
        [req.user.id, opening_amount, notes || null],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Error abriendo caja' });
          }
          
          // Registrar actividad en logs
          db.run(
            'INSERT INTO activity_logs (user_id, action, module, description) VALUES (?, ?, ?, ?)',
            [req.user.id, 'OPEN_CASH', 'CASH_REGISTER', `Caja abierta con monto inicial: $${opening_amount}`],
            (logErr) => {
              if (logErr) console.error('Error registrando log de apertura:', logErr);
            }
          );
          
          res.status(201).json({
            id: this.lastID,
            opening_amount,
            user_id: req.user.id,
            user_name: req.user.name,
            opened_at: new Date().toISOString(),
            message: 'Caja abierta correctamente'
          });
        }
      );
    }
  );
});

// Cerrar caja
router.post('/close', [
  authMiddleware,
  body('closing_amount').isFloat({ min: 0 }).withMessage('Monto de cierre debe ser positivo'),
  body('closing_amount').notEmpty().withMessage('El monto de cierre es obligatorio')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { closing_amount, notes, force_close } = req.body;
  const db = database.getDatabase();
  
  // Obtener caja abierta
  db.get(
    'SELECT * FROM cash_registers WHERE user_id = ? AND status = "open" ORDER BY opened_at DESC LIMIT 1',
    [req.user.id],
    (err, cashRegister) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo caja' });
      }
      
      if (!cashRegister) {
        return res.status(404).json({ error: 'No hay caja abierta para cerrar' });
      }
      
      // Calcular total de ventas en efectivo para esta caja
      db.get(
        `SELECT COALESCE(SUM(total), 0) as cash_sales 
         FROM sales 
         WHERE cash_register_id = ? AND status = 'completed' AND payment_method = 'cash'`,
        [cashRegister.id],
        (err, salesResult) => {
          if (err) {
            return res.status(500).json({ error: 'Error calculando ventas' });
          }
          
          // Calcular movimientos manuales (si existen)
          db.all(
            `SELECT type, COALESCE(SUM(amount), 0) as total 
             FROM cash_register_movements 
             WHERE cash_register_id = ? 
             GROUP BY type`,
            [cashRegister.id],
            (err, movements) => {
              if (err) {
                console.error('Error calculando movimientos (tabla podría no existir):', err);
                // Si la tabla no existe, continuar sin movimientos manuales
                movements = [];
              }
              
              const cash_sales = salesResult.cash_sales || 0;
              const manual_income = movements.find(m => m.type === 'manual_income')?.total || 0;
              const manual_expense = movements.find(m => m.type === 'manual_expense')?.total || 0;
              
              const expected_amount = cashRegister.opening_amount + cash_sales + manual_income - manual_expense;
              const difference = closing_amount - expected_amount;
              const difference_percentage = expected_amount > 0 ? Math.abs((difference / expected_amount) * 100) : 0;
              
              // VALIDACIÓN CRÍTICA: Si hay diferencia significativa, requerir confirmación
              if (!force_close && Math.abs(difference) > 0.01) {
                const warning_level = difference_percentage > 5 ? 'CRITICAL' : difference_percentage > 2 ? 'HIGH' : 'MODERATE';
                
                return res.status(409).json({
                  error: 'Diferencia detectada entre monto esperado y real',
                  requires_confirmation: true,
                  warning_level,
                  details: {
                    opening_amount: cashRegister.opening_amount,
                    cash_sales: cash_sales,
                    manual_income: manual_income,
                    manual_expense: manual_expense,
                    expected_amount: expected_amount,
                    declared_amount: closing_amount,
                    difference: difference,
                    difference_percentage: difference_percentage.toFixed(2),
                    is_shortage: difference < 0,
                    is_surplus: difference > 0
                  },
                  message: difference > 0 
                    ? `Hay un SOBRANTE de $${difference.toFixed(2)}. ¿Estás seguro de cerrar la caja?`
                    : `Hay un FALTANTE de $${Math.abs(difference).toFixed(2)}. ¿Estás seguro de cerrar la caja?`
                });
              }
              
              // Proceder con el cierre
              const close_notes = notes ? 
                `${notes}${difference !== 0 ? ` | DIFERENCIA: $${difference.toFixed(2)}` : ''}` : 
                (difference !== 0 ? `DIFERENCIA: $${difference.toFixed(2)}` : null);
              
              // Actualizar el total_sales en la caja y cerrarla
              db.run(
                'UPDATE cash_registers SET closing_amount = ?, total_sales = ?, status = "closed", closed_at = CURRENT_TIMESTAMP, notes = ? WHERE id = ?',
                [closing_amount, cash_sales, close_notes, cashRegister.id],
                function(err) {
                  if (err) {
                    return res.status(500).json({ error: 'Error cerrando caja' });
                  }
                  
                  // Registrar actividad en logs
                  db.run(
                    'INSERT INTO activity_logs (user_id, action, module, description) VALUES (?, ?, ?, ?)',
                    [req.user.id, 'CLOSE_CASH', 'CASH_REGISTER', 
                     `Caja cerrada - Esperado: $${expected_amount.toFixed(2)}, Real: $${closing_amount}, Diferencia: $${difference.toFixed(2)}`],
                    (logErr) => {
                      if (logErr) console.error('Error registrando log de cierre:', logErr);
                    }
                  );
                  
                  res.json({
                    message: 'Caja cerrada correctamente',
                    closure_type: difference === 0 ? 'EXACT' : difference > 0 ? 'SURPLUS' : 'SHORTAGE',
                    summary: {
                      opening_amount: cashRegister.opening_amount,
                      cash_sales: cash_sales,
                      manual_income: manual_income,
                      manual_expense: manual_expense,
                      expected_amount: expected_amount,
                      closing_amount: closing_amount,
                      difference: difference,
                      difference_percentage: difference_percentage.toFixed(2),
                      opened_at: cashRegister.opened_at,
                      closed_at: new Date().toISOString()
                    }
                  });
                }
              );
            }
          );
        }
      );
    }
  );
});

// Obtener historial de cajas
router.get('/history', authMiddleware, (req, res) => {
  const { limit = 20, offset = 0 } = req.query;
  const db = database.getDatabase();
  
  const query = req.user.role === 'admin' 
    ? 'SELECT cr.*, u.name as user_name FROM cash_registers cr LEFT JOIN users u ON cr.user_id = u.id ORDER BY cr.opened_at DESC LIMIT ? OFFSET ?'
    : 'SELECT cr.*, u.name as user_name FROM cash_registers cr LEFT JOIN users u ON cr.user_id = u.id WHERE cr.user_id = ? ORDER BY cr.opened_at DESC LIMIT ? OFFSET ?';
    
  const params = req.user.role === 'admin' 
    ? [parseInt(limit), parseInt(offset)]
    : [req.user.id, parseInt(limit), parseInt(offset)];
  
  db.all(query, params, (err, cashRegisters) => {
    if (err) {
      return res.status(500).json({ error: 'Error obteniendo historial de cajas' });
    }
    res.json(cashRegisters);
  });
});

// Registrar movimiento manual de caja
router.post('/movements', [
  authMiddleware,
  body('type').isIn(['manual_income', 'manual_expense']).withMessage('Tipo debe ser manual_income o manual_expense'),
  body('amount').isFloat({ min: 0.01 }).withMessage('Monto debe ser mayor a 0'),
  body('description').notEmpty().withMessage('Descripción es requerida')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { type, amount, description, category, payment_method } = req.body;
  const db = database.getDatabase();
  
  // Verificar que hay una caja abierta
  db.get(
    'SELECT id FROM cash_registers WHERE user_id = ? AND status = "open" ORDER BY opened_at DESC LIMIT 1',
    [req.user.id],
    (err, cashRegister) => {
      if (err) {
        return res.status(500).json({ error: 'Error verificando caja' });
      }
      
      if (!cashRegister) {
        return res.status(400).json({ error: 'No hay caja abierta' });
      }
      
      // Registrar el movimiento
      db.run(
        'INSERT INTO cash_register_movements (cash_register_id, user_id, type, amount, description, category, payment_method) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [cashRegister.id, req.user.id, type, amount, description, category || null, payment_method || 'cash'],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Error registrando movimiento' });
          }
          
          res.status(201).json({
            id: this.lastID,
            message: 'Movimiento registrado correctamente',
            movement: {
              id: this.lastID,
              type,
              amount,
              description,
              category,
              payment_method: payment_method || 'cash'
            }
          });
        }
      );
    }
  );
});

// Obtener movimientos de la caja actual
router.get('/movements', authMiddleware, (req, res) => {
  const db = database.getDatabase();
  
  // Obtener caja abierta
  db.get(
    'SELECT id FROM cash_registers WHERE user_id = ? AND status = "open" ORDER BY opened_at DESC LIMIT 1',
    [req.user.id],
    (err, cashRegister) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo caja' });
      }
      
      if (!cashRegister) {
        return res.status(404).json({ error: 'No hay caja abierta' });
      }
      
      // Obtener todos los movimientos de la caja
      db.all(
        `SELECT crm.*, u.name as user_name 
         FROM cash_register_movements crm 
         LEFT JOIN users u ON crm.user_id = u.id 
         WHERE crm.cash_register_id = ? 
         ORDER BY crm.created_at DESC`,
        [cashRegister.id],
        (err, movements) => {
          if (err) {
            return res.status(500).json({ error: 'Error obteniendo movimientos' });
          }
          
          res.json(movements || []);
        }
      );
    }
  );
});

// Obtener resumen de caja actual
router.get('/summary', authMiddleware, (req, res) => {
  const db = database.getDatabase();
  
  db.get(
    'SELECT * FROM cash_registers WHERE user_id = ? AND status = "open" ORDER BY opened_at DESC LIMIT 1',
    [req.user.id],
    (err, cashRegister) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo caja' });
      }
      
      if (!cashRegister) {
        return res.status(404).json({ error: 'No hay caja abierta' });
      }
      
      // Obtener ventas del día agrupadas por método de pago
      db.all(
        `SELECT payment_method, COUNT(*) as count, SUM(total) as total 
         FROM sales 
         WHERE cash_register_id = ? AND status = 'completed' 
         GROUP BY payment_method`,
        [cashRegister.id],
        (err, salesByMethod) => {
          if (err) {
            return res.status(500).json({ error: 'Error obteniendo resumen de ventas' });
          }
          
          // Obtener movimientos manuales agrupados por tipo
          db.all(
            `SELECT type, COUNT(*) as count, SUM(amount) as total 
             FROM cash_register_movements 
             WHERE cash_register_id = ? 
             GROUP BY type`,
            [cashRegister.id],
            (err, manualMovements) => {
              if (err) {
                return res.status(500).json({ error: 'Error obteniendo movimientos manuales' });
              }
              
              // Calcular totales
              const cashSales = salesByMethod.find(s => s.payment_method === 'cash')?.total || 0;
              const manualIncome = manualMovements.find(m => m.type === 'manual_income')?.total || 0;
              const manualExpense = manualMovements.find(m => m.type === 'manual_expense')?.total || 0;
              
              const expectedCashTotal = cashRegister.opening_amount + cashSales + manualIncome - manualExpense;
              
              // Actualizar el total_sales en la caja registradora
              db.run(
                'UPDATE cash_registers SET total_sales = ? WHERE id = ?',
                [cashSales, cashRegister.id],
                (updateErr) => {
                  if (updateErr) {
                    console.error('Error actualizando total_sales:', updateErr);
                  }
                  
                  res.json({
                    cashRegister: {
                      ...cashRegister,
                      total_sales: cashSales
                    },
                    salesByMethod: salesByMethod || [],
                    manualMovements: manualMovements || [],
                    summary: {
                      opening_amount: cashRegister.opening_amount,
                      cash_sales: cashSales,
                      manual_income: manualIncome,
                      manual_expense: manualExpense,
                      expected_cash_total: expectedCashTotal
                    }
                  });
                }
              );
            }
          );
        }
      );
    }
  );
});

module.exports = router;