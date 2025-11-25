const database = require('./backend/config/database');

async function updateDatabase() {
  try {
    await database.connect();
    const db = database.getDatabase();
    
    console.log('🔄 Actualizando base de datos para nuevo flujo de proveedores...');
    
    // 1. Agregar columna de estado para pagos si no existe
    try {
      await new Promise((resolve, reject) => {
        db.run('ALTER TABLE supplier_payments ADD COLUMN status VARCHAR(20) DEFAULT "confirmado"', (err) => {
          if (err && !err.message.includes('duplicate column')) {
            reject(err);
          } else {
            resolve();
          }
        });
      });
      console.log('✅ Columna status agregada a supplier_payments');
    } catch (err) {
      console.log('ℹ️  Columna status ya existe en supplier_payments');
    }
    
    // 2. Actualizar estados existentes
    const updates = [
      // Pedidos
      ['UPDATE pending_orders SET status = "pendiente" WHERE status = "pending"', 'Actualizando pedidos pending → pendiente'],
      ['UPDATE pending_orders SET status = "aprobado" WHERE status = "ordered"', 'Actualizando pedidos ordered → aprobado'],
      ['UPDATE pending_orders SET status = "cancelado" WHERE status = "cancelled"', 'Actualizando pedidos cancelled → cancelado'],
      ['UPDATE pending_orders SET status = "completado" WHERE status = "completed"', 'Actualizando pedidos completed → completado'],
      
      // Compras
      ['UPDATE purchases SET status = "recibida" WHERE status = "pending" OR status = "received"', 'Actualizando compras pending/received → recibida'],
      ['UPDATE purchases SET status = "pagada" WHERE status = "completed"', 'Actualizando compras completed → pagada'],
      ['UPDATE purchases SET status = "anulada" WHERE status = "cancelled"', 'Actualizando compras cancelled → anulada'],
      
      // Estados de pago en compras
      ['UPDATE purchases SET payment_status = "no_pagada" WHERE payment_status = "pending"', 'Actualizando payment_status pending → no_pagada'],
      ['UPDATE purchases SET payment_status = "parcial" WHERE payment_status = "partial"', 'Actualizando payment_status partial → parcial'],
      ['UPDATE purchases SET payment_status = "pagada" WHERE payment_status = "paid"', 'Actualizando payment_status paid → pagada'],
      
      // Pagos
      ['UPDATE supplier_payments SET status = "confirmado" WHERE status IS NULL OR status = ""', 'Actualizando pagos sin estado → confirmado'],
      
      // Numeración
      ['UPDATE pending_orders SET order_number = "PED-" || substr(order_number, 4) WHERE order_number LIKE "ORD%"', 'Actualizando numeración de pedidos'],
      ['UPDATE purchases SET purchase_number = "COM-" || substr(purchase_number, 4) WHERE purchase_number LIKE "PUR%"', 'Actualizando numeración de compras'],
      ['UPDATE supplier_payments SET payment_number = "PAG-" || substr(payment_number, 4) WHERE payment_number LIKE "PAY%"', 'Actualizando numeración de pagos']
    ];
    
    for (const [sql, description] of updates) {
      try {
        await new Promise((resolve, reject) => {
          db.run(sql, (err) => {
            if (err) {
              reject(err);
            } else {
              resolve();
            }
          });
        });
        console.log('✅', description);
      } catch (err) {
        console.log('⚠️', description, '- Error:', err.message);
      }
    }
    
    // 3. Verificar resultados
    console.log('\n📊 Verificando resultados...');
    
    const verifications = [
      ['SELECT "pending_orders" as tabla, status, COUNT(*) as cantidad FROM pending_orders GROUP BY status', 'Estados de pedidos'],
      ['SELECT "purchases" as tabla, status, COUNT(*) as cantidad FROM purchases GROUP BY status', 'Estados de compras'],
      ['SELECT "purchases_payment" as tabla, payment_status, COUNT(*) as cantidad FROM purchases GROUP BY payment_status', 'Estados de pago'],
      ['SELECT "supplier_payments" as tabla, status, COUNT(*) as cantidad FROM supplier_payments GROUP BY status', 'Estados de pagos']
    ];
    
    for (const [sql, description] of verifications) {
      try {
        const results = await new Promise((resolve, reject) => {
          db.all(sql, (err, rows) => {
            if (err) {
              reject(err);
            } else {
              resolve(rows);
            }
          });
        });
        console.log('\n' + description + ':');
        results.forEach(row => {
          console.log('  -', row.tabla || 'tabla', '/', row.status || row.payment_status, ':', row.cantidad);
        });
      } catch (err) {
        console.log('⚠️', description, '- Error:', err.message);
      }
    }
    
    console.log('\n🎉 ¡Actualización de base de datos completada!');
    
  } catch (error) {
    console.error('❌ Error actualizando base de datos:', error);
  } finally {
    database.close();
  }
}

updateDatabase();