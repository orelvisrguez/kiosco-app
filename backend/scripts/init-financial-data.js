const database = require('../config/database');

async function insertInitialFinancialData() {
  const db = database.getDatabase();
  
  // Categorías de Ingresos por defecto
  const incomeCategories = [
    { name: 'Ventas', type: 'income', description: 'Ingresos por ventas de productos' },
    { name: 'Servicios', type: 'income', description: 'Ingresos por servicios prestados' },
    { name: 'Alquileres', type: 'income', description: 'Ingresos por alquileres' },
    { name: 'Inversiones', type: 'income', description: 'Rendimientos de inversiones' },
    { name: 'Otros Ingresos', type: 'income', description: 'Otros tipos de ingresos' }
  ];

  // Categorías de Egresos por defecto
  const expenseCategories = [
    { name: 'Compras de Mercadería', type: 'expense', description: 'Compras para el inventario' },
    { name: 'Alquiler Local', type: 'expense', description: 'Alquiler del local comercial' },
    { name: 'Servicios Públicos', type: 'expense', description: 'Luz, gas, agua, internet' },
    { name: 'Salarios', type: 'expense', description: 'Salarios de empleados' },
    { name: 'Impuestos', type: 'expense', description: 'Pagos de impuestos' },
    { name: 'Marketing', type: 'expense', description: 'Gastos en publicidad y marketing' },
    { name: 'Mantenimiento', type: 'expense', description: 'Mantenimiento de equipos y local' },
    { name: 'Transporte', type: 'expense', description: 'Gastos de transporte y combustible' },
    { name: 'Otros Gastos', type: 'expense', description: 'Otros tipos de gastos' }
  ];

  // Cuentas por defecto
  const defaultAccounts = [
    {
      name: 'Caja Chica',
      type: 'cash',
      initial_balance: 0,
      current_balance: 0
    },
    {
      name: 'Cuenta Corriente Principal',
      type: 'bank',
      bank_name: 'Banco Nación',
      account_number: '',
      initial_balance: 0,
      current_balance: 0
    },
    {
      name: 'MercadoPago',
      type: 'digital',
      initial_balance: 0,
      current_balance: 0
    }
  ];

  try {
    console.log('Insertando categorías financieras iniciales...');

    // Verificar si ya existen categorías
    const existingCategories = await new Promise((resolve, reject) => {
      db.get('SELECT COUNT(*) as count FROM financial_categories', (err, result) => {
        if (err) reject(err);
        else resolve(result.count);
      });
    });

    if (existingCategories === 0) {
      // Insertar categorías de ingresos
      for (const category of incomeCategories) {
        await new Promise((resolve, reject) => {
          db.run(
            'INSERT INTO financial_categories (name, type, description) VALUES (?, ?, ?)',
            [category.name, category.type, category.description],
            function(err) {
              if (err) reject(err);
              else resolve(this.lastID);
            }
          );
        });
      }

      // Insertar categorías de egresos
      for (const category of expenseCategories) {
        await new Promise((resolve, reject) => {
          db.run(
            'INSERT INTO financial_categories (name, type, description) VALUES (?, ?, ?)',
            [category.name, category.type, category.description],
            function(err) {
              if (err) reject(err);
              else resolve(this.lastID);
            }
          );
        });
      }

      console.log('✅ Categorías financieras insertadas correctamente');
    } else {
      console.log('ℹ️ Las categorías financieras ya existen');
    }

    // Verificar si ya existen cuentas
    const existingAccounts = await new Promise((resolve, reject) => {
      db.get('SELECT COUNT(*) as count FROM financial_accounts', (err, result) => {
        if (err) reject(err);
        else resolve(result.count);
      });
    });

    if (existingAccounts === 0) {
      // Insertar cuentas por defecto
      for (const account of defaultAccounts) {
        await new Promise((resolve, reject) => {
          const query = `
            INSERT INTO financial_accounts (name, type, account_number, bank_name, initial_balance, current_balance) 
            VALUES (?, ?, ?, ?, ?, ?)
          `;
          db.run(
            query,
            [account.name, account.type, account.account_number || null, account.bank_name || null, 
             account.initial_balance, account.current_balance],
            function(err) {
              if (err) reject(err);
              else resolve(this.lastID);
            }
          );
        });
      }

      console.log('✅ Cuentas financieras insertadas correctamente');
    } else {
      console.log('ℹ️ Las cuentas financieras ya existen');
    }

    console.log('🎉 Datos financieros iniciales configurados exitosamente');

  } catch (error) {
    console.error('❌ Error insertando datos financieros iniciales:', error);
    throw error;
  }
}

// Ejecutar si se llama directamente
if (require.main === module) {
  database.connect().then(() => {
    insertInitialFinancialData()
      .then(() => {
        console.log('Proceso completado');
        process.exit(0);
      })
      .catch((error) => {
        console.error('Error:', error);
        process.exit(1);
      });
  });
}

module.exports = { insertInitialFinancialData };