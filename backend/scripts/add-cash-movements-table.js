const database = require('../config/database');

async function addCashMovementsTable() {
  try {
    await database.connect();
    const db = database.getDatabase();
    
    console.log('🔧 Agregando tabla de movimientos de caja...');
    
    // Crear tabla para movimientos de caja
    const createCashMovementsTable = `
      CREATE TABLE IF NOT EXISTS cash_register_movements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cash_register_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        type VARCHAR(20) NOT NULL, -- 'sale', 'manual_income', 'manual_expense'
        amount DECIMAL(10,2) NOT NULL,
        description TEXT NOT NULL,
        reference_id INTEGER, -- ID de la venta si es tipo 'sale'
        payment_method VARCHAR(50), -- 'cash', 'card', 'transfer', etc.
        category VARCHAR(50), -- categoría del movimiento manual
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (cash_register_id) REFERENCES cash_registers(id),
        FOREIGN KEY (user_id) REFERENCES users(id)
      )`;
    
    db.run(createCashMovementsTable, (err) => {
      if (err) {
        console.error('❌ Error creando tabla cash_register_movements:', err.message);
      } else {
        console.log('✅ Tabla cash_register_movements creada exitosamente');
      }
    });
    
    // Agregar índices para mejorar el rendimiento
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_cash_movements_register_id ON cash_register_movements(cash_register_id)',
      'CREATE INDEX IF NOT EXISTS idx_cash_movements_type ON cash_register_movements(type)',
      'CREATE INDEX IF NOT EXISTS idx_cash_movements_date ON cash_register_movements(created_at)'
    ];
    
    indexes.forEach((indexSQL, i) => {
      db.run(indexSQL, (err) => {
        if (err) {
          console.error(`❌ Error creando índice ${i + 1}:`, err.message);
        } else {
          console.log(`✅ Índice ${i + 1} creado exitosamente`);
        }
      });
    });
    
    console.log('🎉 Migración completada exitosamente');
    
  } catch (error) {
    console.error('❌ Error en la migración:', error);
  }
}

if (require.main === module) {
  addCashMovementsTable();
}

module.exports = addCashMovementsTable;