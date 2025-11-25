const express = require('express');
const database = require('../config/database');
const { authMiddleware } = require('../middleware/auth');
const moment = require('moment');

const router = express.Router();

// Reporte de ventas por período
router.get('/sales', authMiddleware, (req, res) => {
  let { date_from, date_to, group_by = 'day' } = req.query;
  
  if (!date_from) date_from = moment().startOf('month').format('YYYY-MM-DD');
  if (!date_to) date_to = moment().format('YYYY-MM-DD');
  
  const db = database.getDatabase();
  
  let dateFormat;
  switch (group_by) {
    case 'hour':
      dateFormat = "%Y-%m-%d %H:00:00";
      break;
    case 'day':
      dateFormat = "%Y-%m-%d";
      break;
    case 'month':
      dateFormat = "%Y-%m";
      break;
    default:
      dateFormat = "%Y-%m-%d";
  }
  
  db.all(
    `SELECT 
       strftime(?, created_at) as period,
       COUNT(*) as total_sales,
       SUM(total) as total_amount,
       SUM(subtotal) as subtotal_amount,
       SUM(discount) as total_discount,
       AVG(total) as average_sale
     FROM sales 
     WHERE date(created_at) BETWEEN ? AND ? AND status = 'completed'
     GROUP BY strftime(?, created_at)
     ORDER BY period`,
    [dateFormat, date_from, date_to, dateFormat],
    (err, salesData) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo reporte de ventas' });
      }
      
      // Obtener totales generales
      db.get(
        `SELECT 
           COUNT(*) as total_transactions,
           SUM(total) as total_revenue,
           SUM(discount) as total_discounts,
           AVG(total) as average_transaction
         FROM sales 
         WHERE date(created_at) BETWEEN ? AND ? AND status = 'completed'`,
        [date_from, date_to],
        (err, totals) => {
          if (err) {
            return res.status(500).json({ error: 'Error obteniendo totales' });
          }
          
          res.json({
            period: { from: date_from, to: date_to },
            group_by,
            data: salesData,
            totals: totals || {}
          });
        }
      );
    }
  );
});

// Productos más vendidos
router.get('/top-products', authMiddleware, (req, res) => {
  let { date_from, date_to, limit = 10 } = req.query;
  
  if (!date_from) date_from = moment().startOf('month').format('YYYY-MM-DD');
  if (!date_to) date_to = moment().format('YYYY-MM-DD');
  
  const db = database.getDatabase();
  
  db.all(
    `SELECT 
       p.id, p.name, p.code, c.name as category_name,
       SUM(si.quantity) as total_quantity,
       SUM(si.total_price) as total_revenue,
       COUNT(DISTINCT s.id) as times_sold,
       AVG(si.unit_price) as average_price
     FROM sale_items si
     INNER JOIN products p ON si.product_id = p.id
     INNER JOIN sales s ON si.sale_id = s.id
     LEFT JOIN categories c ON p.category_id = c.id
     WHERE date(s.created_at) BETWEEN ? AND ? AND s.status = 'completed'
     GROUP BY p.id
     ORDER BY total_quantity DESC
     LIMIT ?`,
    [date_from, date_to, parseInt(limit)],
    (err, products) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo productos más vendidos' });
      }
      
      res.json({
        period: { from: date_from, to: date_to },
        products
      });
    }
  );
});

// Reporte de inventario
router.get('/inventory', authMiddleware, (req, res) => {
  const { category_id, low_stock_only } = req.query;
  const db = database.getDatabase();
  
  let query = `
    SELECT 
      p.id, p.code, p.name, p.stock, p.min_stock, p.cost_price, p.sale_price,
      c.name as category_name,
      (p.stock * p.cost_price) as inventory_value,
      CASE WHEN p.stock <= p.min_stock THEN 1 ELSE 0 END as is_low_stock
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.active = 1
  `;
  
  let params = [];
  
  if (category_id) {
    query += ` AND p.category_id = ?`;
    params.push(category_id);
  }
  
  if (low_stock_only === 'true') {
    query += ` AND p.stock <= p.min_stock`;
  }
  
  query += ` ORDER BY p.name`;
  
  db.all(query, params, (err, products) => {
    if (err) {
      return res.status(500).json({ error: 'Error obteniendo reporte de inventario' });
    }
    
    // Calcular totales
    const summary = products.reduce((acc, product) => {
      acc.total_products++;
      acc.total_value += parseFloat(product.inventory_value) || 0;
      if (product.is_low_stock) acc.low_stock_products++;
      return acc;
    }, {
      total_products: 0,
      total_value: 0,
      low_stock_products: 0
    });
    
    res.json({
      products,
      summary
    });
  });
});

// Reporte de métodos de pago
router.get('/payment-methods', authMiddleware, (req, res) => {
  let { date_from, date_to } = req.query;
  
  if (!date_from) date_from = moment().startOf('month').format('YYYY-MM-DD');
  if (!date_to) date_to = moment().format('YYYY-MM-DD');
  
  const db = database.getDatabase();
  
  db.all(
    `SELECT 
       payment_method,
       COUNT(*) as transaction_count,
       SUM(total) as total_amount,
       AVG(total) as average_amount
     FROM sales 
     WHERE date(created_at) BETWEEN ? AND ? AND status = 'completed'
     GROUP BY payment_method
     ORDER BY total_amount DESC`,
    [date_from, date_to],
    (err, paymentMethods) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo reporte de métodos de pago' });
      }
      
      res.json({
        period: { from: date_from, to: date_to },
        payment_methods: paymentMethods
      });
    }
  );
});

// Reporte de empleados/usuarios
router.get('/users', authMiddleware, (req, res) => {
  let { date_from, date_to } = req.query;
  
  if (!date_from) date_from = moment().startOf('month').format('YYYY-MM-DD');
  if (!date_to) date_to = moment().format('YYYY-MM-DD');
  
  const db = database.getDatabase();
  
  db.all(
    `SELECT 
       u.id, u.name, u.email,
       COUNT(s.id) as total_sales,
       SUM(s.total) as total_amount,
       AVG(s.total) as average_sale
     FROM users u
     LEFT JOIN sales s ON u.id = s.user_id AND date(s.created_at) BETWEEN ? AND ? AND s.status = 'completed'
     WHERE u.active = 1
     GROUP BY u.id
     ORDER BY total_amount DESC`,
    [date_from, date_to],
    (err, users) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo reporte de usuarios' });
      }
      
      res.json({
        period: { from: date_from, to: date_to },
        users
      });
    }
  );
});

// Dashboard - Resumen general
router.get('/dashboard', authMiddleware, (req, res) => {
  const db = database.getDatabase();
  const today = moment().format('YYYY-MM-DD');
  const yesterday = moment().subtract(1, 'day').format('YYYY-MM-DD');
  const thisMonth = moment().format('YYYY-MM');
  const lastMonth = moment().subtract(1, 'month').format('YYYY-MM');
  
  // Función para calcular ganancias netas
  const calculateNetProfit = (callback) => {
    db.get(
      `SELECT 
        COALESCE(SUM(si.quantity * si.unit_price), 0) as total_revenue,
        COALESCE(SUM(si.quantity * p.cost_price), 0) as total_cost
       FROM sales s
       JOIN sale_items si ON s.id = si.sale_id
       JOIN products p ON si.product_id = p.id
       WHERE date(s.created_at) = ? AND s.status = 'completed'`,
      [today],
      (err, profitData) => {
        if (err) return callback(err);
        const netProfit = (profitData.total_revenue || 0) - (profitData.total_cost || 0);
        callback(null, netProfit);
      }
    );
  };

  // Ventas de hoy vs ayer
  db.get(
    `SELECT COUNT(*) as count, COALESCE(SUM(total), 0) as total 
     FROM sales 
     WHERE date(created_at) = ? AND status = 'completed'`,
    [today],
    (err, todaySales) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo ventas de hoy' });
      }
      
      db.get(
        `SELECT COUNT(*) as count, COALESCE(SUM(total), 0) as total 
         FROM sales 
         WHERE date(created_at) = ? AND status = 'completed'`,
        [yesterday],
        (err, yesterdaySales) => {
          if (err) {
            return res.status(500).json({ error: 'Error obteniendo ventas de ayer' });
          }
          
          // Ventas del mes vs mes anterior
          db.get(
            `SELECT COUNT(*) as count, COALESCE(SUM(total), 0) as total 
             FROM sales 
             WHERE strftime('%Y-%m', created_at) = ? AND status = 'completed'`,
            [thisMonth],
            (err, monthSales) => {
              if (err) {
                return res.status(500).json({ error: 'Error obteniendo ventas del mes' });
              }
              
              db.get(
                `SELECT COUNT(*) as count, COALESCE(SUM(total), 0) as total 
                 FROM sales 
                 WHERE strftime('%Y-%m', created_at) = ? AND status = 'completed'`,
                [lastMonth],
                (err, lastMonthSales) => {
                  if (err) {
                    return res.status(500).json({ error: 'Error obteniendo ventas del mes anterior' });
                  }
                  
                  // Calcular ganancias netas
                  calculateNetProfit((err, netProfit) => {
                    if (err) {
                      return res.status(500).json({ error: 'Error calculando ganancias netas' });
                    }
                    
                    // Productos con stock bajo (detalles completos)
                    db.all(
                      `SELECT id, name, stock, min_stock, sale_price as price 
                       FROM products 
                       WHERE stock <= min_stock AND active = 1 
                       ORDER BY (stock - min_stock) ASC
                       LIMIT 10`,
                      [],
                      (err, lowStockProducts) => {
                        if (err) {
                          return res.status(500).json({ error: 'Error obteniendo productos con stock bajo' });
                        }
                        
                        // Total de productos
                        db.get(
                          'SELECT COUNT(*) as count FROM products WHERE active = 1',
                          [],
                          (err, totalProducts) => {
                            if (err) {
                              return res.status(500).json({ error: 'Error obteniendo total de productos' });
                            }
                            
                            // Tendencia de ventas diarias (últimos 30 días)
                            db.all(
                              `SELECT 
                                date(created_at) as date,
                                COUNT(*) as sales_count,
                                COALESCE(SUM(total), 0) as sales_total
                               FROM sales 
                               WHERE date(created_at) >= date('now', '-30 days') 
                                 AND status = 'completed'
                               GROUP BY date(created_at)
                               ORDER BY date(created_at)`,
                              [],
                              (err, salesTrend) => {
                                if (err) {
                                  return res.status(500).json({ error: 'Error obteniendo tendencia de ventas' });
                                }
                                
                                // Ventas por categoría (del mes)
                                db.all(
                                  `SELECT 
                                    c.name as category_name,
                                    '#' || SUBSTR('0123456789ABCDEF', (ABS(RANDOM()) % 16) + 1, 1) ||
                                    SUBSTR('0123456789ABCDEF', (ABS(RANDOM()) % 16) + 1, 1) ||
                                    SUBSTR('0123456789ABCDEF', (ABS(RANDOM()) % 16) + 1, 1) ||
                                    SUBSTR('0123456789ABCDEF', (ABS(RANDOM()) % 16) + 1, 1) ||
                                    SUBSTR('0123456789ABCDEF', (ABS(RANDOM()) % 16) + 1, 1) ||
                                    SUBSTR('0123456789ABCDEF', (ABS(RANDOM()) % 16) + 1, 1) as category_color,
                                    COUNT(DISTINCT s.id) as sales_count,
                                    COALESCE(SUM(si.quantity * si.unit_price), 0) as sales_total
                                   FROM categories c
                                   LEFT JOIN products p ON c.id = p.category_id
                                   LEFT JOIN sale_items si ON p.id = si.product_id
                                   LEFT JOIN sales s ON si.sale_id = s.id AND strftime('%Y-%m', s.created_at) = ?
                                   WHERE c.active = 1
                                   GROUP BY c.id, c.name
                                   HAVING sales_total > 0
                                   ORDER BY sales_total DESC`,
                                  [thisMonth],
                                  (err, categorySales) => {
                                    if (err) {
                                      return res.status(500).json({ error: 'Error obteniendo ventas por categoría' });
                                    }
                                    
                                    // Calcular porcentajes de cambio
                                    const todayChangePercent = yesterdaySales.total > 0 
                                      ? ((todaySales.total - yesterdaySales.total) / yesterdaySales.total * 100).toFixed(1)
                                      : (todaySales.total > 0 ? 100 : 0);
                                      
                                    const monthChangePercent = lastMonthSales.total > 0 
                                      ? ((monthSales.total - lastMonthSales.total) / lastMonthSales.total * 100).toFixed(1)
                                      : (monthSales.total > 0 ? 100 : 0);
                                    
                                    res.json({
                                      today: {
                                        sales_count: todaySales.count || 0,
                                        sales_total: todaySales.total || 0,
                                        change_percent: parseFloat(todayChangePercent),
                                        net_profit: netProfit || 0
                                      },
                                      month: {
                                        sales_count: monthSales.count || 0,
                                        sales_total: monthSales.total || 0,
                                        change_percent: parseFloat(monthChangePercent)
                                      },
                                      inventory: {
                                        total_products: totalProducts.count || 0,
                                        low_stock_alerts: lowStockProducts.length || 0,
                                        low_stock_products: lowStockProducts
                                      },
                                      charts: {
                                        sales_trend: salesTrend,
                                        category_sales: categorySales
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