const express = require('express');
const router = express.Router();
const database = require('../config/database');

// Obtener todas las transacciones financieras
router.get('/transactions', async (req, res) => {
  try {
    const { startDate, endDate, type, categoryId, accountId, page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;
    
    let query = `
      SELECT 
        ft.*,
        fc.name as category_name,
        fc.type as category_type,
        fa.name as account_name,
        u.name as created_by_name
      FROM financial_transactions ft
      LEFT JOIN financial_categories fc ON ft.category_id = fc.id
      LEFT JOIN financial_accounts fa ON ft.account_id = fa.id
      LEFT JOIN users u ON ft.created_by = u.id
      WHERE 1=1
    `;
    const params = [];

    if (startDate) {
      query += ` AND ft.transaction_date >= ?`;
      params.push(startDate);
    }
    if (endDate) {
      query += ` AND ft.transaction_date <= ?`;
      params.push(endDate);
    }
    if (type) {
      query += ` AND ft.type = ?`;
      params.push(type);
    }
    if (categoryId) {
      query += ` AND ft.category_id = ?`;
      params.push(categoryId);
    }
    if (accountId) {
      query += ` AND ft.account_id = ?`;
      params.push(accountId);
    }

    query += ` ORDER BY ft.transaction_date DESC, ft.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), offset);

    const db = database.getDatabase();
    db.all(query, params, (err, transactions) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      // Obtener el total de registros para paginación
      let countQuery = `
        SELECT COUNT(*) as total
        FROM financial_transactions ft
        WHERE 1=1
      `;
      const countParams = params.slice(0, -2); // Remover LIMIT y OFFSET

      if (startDate) countQuery += ` AND ft.transaction_date >= ?`;
      if (endDate) countQuery += ` AND ft.transaction_date <= ?`;
      if (type) countQuery += ` AND ft.type = ?`;
      if (categoryId) countQuery += ` AND ft.category_id = ?`;
      if (accountId) countQuery += ` AND ft.account_id = ?`;

      db.get(countQuery, countParams, (err, countResult) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }

        res.json({
          transactions,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: countResult.total,
            pages: Math.ceil(countResult.total / limit)
          }
        });
      });
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Crear nueva transacción financiera
router.post('/transactions', async (req, res) => {
  try {
    const {
      type,
      category_id,
      account_id,
      amount,
      description,
      transaction_date,
      reference_number,
      notes,
      created_by
    } = req.body;

    if (!type || !category_id || !account_id || !amount || !description || !transaction_date || !created_by) {
      return res.status(400).json({ error: 'Todos los campos requeridos deben ser proporcionados' });
    }

    const db = database.getDatabase();

    // Comenzar transacción
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');

      // Insertar la transacción
      const insertTransaction = `
        INSERT INTO financial_transactions (
          type, category_id, account_id, amount, description, 
          transaction_date, reference_number, notes, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      db.run(insertTransaction, [
        type, category_id, account_id, amount, description,
        transaction_date, reference_number, notes, created_by
      ], function(err) {
        if (err) {
          db.run('ROLLBACK');
          return res.status(500).json({ error: err.message });
        }

        const transactionId = this.lastID;

        // Obtener balance actual de la cuenta
        db.get('SELECT current_balance FROM financial_accounts WHERE id = ?', [account_id], (err, account) => {
          if (err) {
            db.run('ROLLBACK');
            return res.status(500).json({ error: err.message });
          }

          const currentBalance = parseFloat(account.current_balance) || 0;
          const transactionAmount = parseFloat(amount);
          
          // Calcular nuevo balance
          let newBalance;
          let movementType;
          
          if (type === 'income') {
            newBalance = currentBalance + transactionAmount;
            movementType = 'credit';
          } else {
            newBalance = currentBalance - transactionAmount;
            movementType = 'debit';
          }

          // Actualizar balance de la cuenta
          db.run('UPDATE financial_accounts SET current_balance = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', 
            [newBalance, account_id], (err) => {
            if (err) {
              db.run('ROLLBACK');
              return res.status(500).json({ error: err.message });
            }

            // Registrar movimiento de cuenta
            const insertMovement = `
              INSERT INTO account_movements (
                account_id, transaction_id, type, amount, 
                balance_before, balance_after, description
              ) VALUES (?, ?, ?, ?, ?, ?, ?)
            `;

            db.run(insertMovement, [
              account_id, transactionId, movementType, transactionAmount,
              currentBalance, newBalance, description
            ], (err) => {
              if (err) {
                db.run('ROLLBACK');
                return res.status(500).json({ error: err.message });
              }

              db.run('COMMIT');
              res.status(201).json({ 
                id: transactionId, 
                message: 'Transacción creada exitosamente',
                newBalance: newBalance
              });
            });
          });
        });
      });
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Actualizar transacción
router.put('/transactions/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      type,
      category_id,
      account_id,
      amount,
      description,
      transaction_date,
      reference_number,
      notes
    } = req.body;

    const db = database.getDatabase();

    // Obtener la transacción original para revertir el balance
    db.get('SELECT * FROM financial_transactions WHERE id = ?', [id], (err, originalTransaction) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (!originalTransaction) {
        return res.status(404).json({ error: 'Transacción no encontrada' });
      }

      db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        // Revertir el balance de la cuenta original
        db.get('SELECT current_balance FROM financial_accounts WHERE id = ?', [originalTransaction.account_id], (err, account) => {
          if (err) {
            db.run('ROLLBACK');
            return res.status(500).json({ error: err.message });
          }

          let revertedBalance = parseFloat(account.current_balance);
          if (originalTransaction.type === 'income') {
            revertedBalance -= parseFloat(originalTransaction.amount);
          } else {
            revertedBalance += parseFloat(originalTransaction.amount);
          }

          // Actualizar transacción
          const updateQuery = `
            UPDATE financial_transactions 
            SET type = ?, category_id = ?, account_id = ?, amount = ?, 
                description = ?, transaction_date = ?, reference_number = ?, 
                notes = ?, updated_at = CURRENT_TIMESTAMP 
            WHERE id = ?
          `;

          db.run(updateQuery, [
            type, category_id, account_id, amount, description,
            transaction_date, reference_number, notes, id
          ], (err) => {
            if (err) {
              db.run('ROLLBACK');
              return res.status(500).json({ error: err.message });
            }

            // Aplicar nuevo balance
            let finalBalance = revertedBalance;
            if (type === 'income') {
              finalBalance += parseFloat(amount);
            } else {
              finalBalance -= parseFloat(amount);
            }

            // Actualizar balance de cuenta
            db.run('UPDATE financial_accounts SET current_balance = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', 
              [finalBalance, account_id], (err) => {
              if (err) {
                db.run('ROLLBACK');
                return res.status(500).json({ error: err.message });
              }

              db.run('COMMIT');
              res.json({ message: 'Transacción actualizada exitosamente' });
            });
          });
        });
      });
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Eliminar transacción
router.delete('/transactions/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const db = database.getDatabase();

    // Obtener la transacción para revertir el balance
    db.get('SELECT * FROM financial_transactions WHERE id = ?', [id], (err, transaction) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (!transaction) {
        return res.status(404).json({ error: 'Transacción no encontrada' });
      }

      db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        // Revertir balance
        db.get('SELECT current_balance FROM financial_accounts WHERE id = ?', [transaction.account_id], (err, account) => {
          if (err) {
            db.run('ROLLBACK');
            return res.status(500).json({ error: err.message });
          }

          let newBalance = parseFloat(account.current_balance);
          if (transaction.type === 'income') {
            newBalance -= parseFloat(transaction.amount);
          } else {
            newBalance += parseFloat(transaction.amount);
          }

          // Actualizar balance
          db.run('UPDATE financial_accounts SET current_balance = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', 
            [newBalance, transaction.account_id], (err) => {
            if (err) {
              db.run('ROLLBACK');
              return res.status(500).json({ error: err.message });
            }

            // Eliminar movimientos de cuenta relacionados
            db.run('DELETE FROM account_movements WHERE transaction_id = ?', [id], (err) => {
              if (err) {
                db.run('ROLLBACK');
                return res.status(500).json({ error: err.message });
              }

              // Eliminar transacción
              db.run('DELETE FROM financial_transactions WHERE id = ?', [id], (err) => {
                if (err) {
                  db.run('ROLLBACK');
                  return res.status(500).json({ error: err.message });
                }

                db.run('COMMIT');
                res.json({ message: 'Transacción eliminada exitosamente' });
              });
            });
          });
        });
      });
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Obtener categorías financieras
router.get('/categories', (req, res) => {
  const { type } = req.query;
  let query = 'SELECT * FROM financial_categories WHERE active = 1';
  const params = [];

  if (type) {
    query += ' AND type = ?';
    params.push(type);
  }

  query += ' ORDER BY name';

  const db = database.getDatabase();
  db.all(query, params, (err, categories) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(categories);
  });
});

// Crear categoría financiera
router.post('/categories', (req, res) => {
  const { name, type, description } = req.body;

  if (!name || !type) {
    return res.status(400).json({ error: 'Nombre y tipo son requeridos' });
  }

  const db = database.getDatabase();
  const query = 'INSERT INTO financial_categories (name, type, description) VALUES (?, ?, ?)';

  db.run(query, [name, type, description], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.status(201).json({ id: this.lastID, message: 'Categoría creada exitosamente' });
  });
});

// Obtener cuentas financieras
router.get('/accounts', (req, res) => {
  const db = database.getDatabase();
  db.all('SELECT * FROM financial_accounts WHERE active = 1 ORDER BY name', (err, accounts) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(accounts);
  });
});

// Crear cuenta financiera
router.post('/accounts', (req, res) => {
  const { name, type, account_number, bank_name, initial_balance } = req.body;

  if (!name || !type) {
    return res.status(400).json({ error: 'Nombre y tipo son requeridos' });
  }

  const balance = parseFloat(initial_balance) || 0;
  const db = database.getDatabase();
  
  const query = `
    INSERT INTO financial_accounts (name, type, account_number, bank_name, initial_balance, current_balance) 
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  db.run(query, [name, type, account_number, bank_name, balance, balance], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.status(201).json({ id: this.lastID, message: 'Cuenta creada exitosamente' });
  });
});

// Obtener balance y resumen financiero
router.get('/summary', (req, res) => {
  const { startDate, endDate } = req.query;
  const db = database.getDatabase();

  let dateFilter = '';
  const params = [];

  if (startDate && endDate) {
    dateFilter = 'AND ft.transaction_date BETWEEN ? AND ?';
    params.push(startDate, endDate);
  }

  const summaryQuery = `
    SELECT 
      ft.type,
      SUM(ft.amount) as total_amount,
      COUNT(*) as transaction_count
    FROM financial_transactions ft
    WHERE 1=1 ${dateFilter}
    GROUP BY ft.type
  `;

  const accountsQuery = `
    SELECT 
      fa.*,
      COALESCE(SUM(CASE WHEN ft.type = 'income' THEN ft.amount ELSE 0 END), 0) as total_income,
      COALESCE(SUM(CASE WHEN ft.type = 'expense' THEN ft.amount ELSE 0 END), 0) as total_expenses
    FROM financial_accounts fa
    LEFT JOIN financial_transactions ft ON fa.id = ft.account_id ${dateFilter.replace('AND ft.', 'AND ft.')}
    WHERE fa.active = 1
    GROUP BY fa.id
    ORDER BY fa.name
  `;

  const categoryQuery = `
    SELECT 
      fc.name,
      fc.type,
      SUM(ft.amount) as total_amount,
      COUNT(*) as transaction_count
    FROM financial_categories fc
    LEFT JOIN financial_transactions ft ON fc.id = ft.category_id ${dateFilter.replace('AND ft.', 'AND ft.')}
    WHERE fc.active = 1
    GROUP BY fc.id
    ORDER BY total_amount DESC
  `;

  // Ejecutar consultas en paralelo
  db.all(summaryQuery, params, (err, summary) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    db.all(accountsQuery, params, (err, accounts) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      db.all(categoryQuery, params, (err, categories) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }

        const totalIncome = summary.find(s => s.type === 'income')?.total_amount || 0;
        const totalExpenses = summary.find(s => s.type === 'expense')?.total_amount || 0;
        const netBalance = totalIncome - totalExpenses;

        res.json({
          summary: {
            totalIncome,
            totalExpenses,
            netBalance,
            totalTransactions: summary.reduce((acc, s) => acc + s.transaction_count, 0)
          },
          accounts,
          categories: categories.filter(c => c.total_amount > 0)
        });
      });
    });
  });
});

// Obtener reportes por período
router.get('/reports/:period', (req, res) => {
  const { period } = req.params; // daily, weekly, monthly
  const { year, month } = req.query;
  
  const db = database.getDatabase();
  let query = '';
  let params = [];

  switch (period) {
    case 'daily':
      if (!year || !month) {
        return res.status(400).json({ error: 'Año y mes son requeridos para reporte diario' });
      }
      query = `
        SELECT 
          DATE(transaction_date) as period,
          type,
          SUM(amount) as total_amount,
          COUNT(*) as transaction_count
        FROM financial_transactions
        WHERE strftime('%Y', transaction_date) = ? AND strftime('%m', transaction_date) = ?
        GROUP BY DATE(transaction_date), type
        ORDER BY period
      `;
      params = [year, month.padStart(2, '0')];
      break;

    case 'weekly':
      if (!year) {
        return res.status(400).json({ error: 'Año es requerido para reporte semanal' });
      }
      query = `
        SELECT 
          strftime('%Y-W%W', transaction_date) as period,
          type,
          SUM(amount) as total_amount,
          COUNT(*) as transaction_count
        FROM financial_transactions
        WHERE strftime('%Y', transaction_date) = ?
        GROUP BY strftime('%Y-W%W', transaction_date), type
        ORDER BY period
      `;
      params = [year];
      break;

    case 'monthly':
      if (!year) {
        return res.status(400).json({ error: 'Año es requerido para reporte mensual' });
      }
      query = `
        SELECT 
          strftime('%Y-%m', transaction_date) as period,
          type,
          SUM(amount) as total_amount,
          COUNT(*) as transaction_count
        FROM financial_transactions
        WHERE strftime('%Y', transaction_date) = ?
        GROUP BY strftime('%Y-%m', transaction_date), type
        ORDER BY period
      `;
      params = [year];
      break;

    default:
      return res.status(400).json({ error: 'Período no válido. Use: daily, weekly, monthly' });
  }

  db.all(query, params, (err, results) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    // Organizar resultados por período
    const reportData = {};
    results.forEach(row => {
      if (!reportData[row.period]) {
        reportData[row.period] = { income: 0, expense: 0, transactions: 0 };
      }
      reportData[row.period][row.type] = parseFloat(row.total_amount);
      reportData[row.period].transactions += row.transaction_count;
    });

    res.json(reportData);
  });
});

module.exports = router;