import React, { useState, useEffect } from 'react';
import { getDashboardData, getTopProducts, getSalesReport } from '../../services/api';
import { formatCurrency } from '../../utils/helpers';
import { Line, Doughnut, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  BarElement,
} from 'chart.js';
import { useNavigate } from 'react-router-dom';

// Registrar los componentes de Chart.js
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  BarElement
);

const Dashboard = () => {
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] = useState({
    today: { sales_count: 0, sales_total: 0, change_percent: 0, net_profit: 0 },
    month: { sales_count: 0, sales_total: 0, change_percent: 0 },
    inventory: { total_products: 0, low_stock_alerts: 0, low_stock_products: [] },
    charts: { sales_trend: [], category_sales: [] }
  });
  const [topProducts, setTopProducts] = useState([]);
  const [hourlyData, setHourlyData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    loadDashboardData();
    loadAdditionalData();
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const dashboardResponse = await getDashboardData();
      setDashboardData(dashboardResponse.data);
    } catch (error) {
      console.error('Error cargando dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadAdditionalData = async () => {
    try {
      // Productos top del día
      const topProductsResponse = await getTopProducts({
        date_from: new Date().toISOString().split('T')[0],
        date_to: new Date().toISOString().split('T')[0],
        limit: 5
      });
      setTopProducts(topProductsResponse.data.products || []);

      // Ventas por hora del día
      const hourlyResponse = await getSalesReport({
        date_from: new Date().toISOString().split('T')[0],
        date_to: new Date().toISOString().split('T')[0],
        group_by: 'hour'
      });
      setHourlyData(hourlyResponse.data.data || []);
    } catch (error) {
      console.error('Error cargando datos adicionales:', error);
    }
  };

  // Configuración para el gráfico de línea de tendencia mensual
  const salesTrendChartData = React.useMemo(() => ({
    labels: dashboardData.charts.sales_trend.map(item => {
      const date = new Date(item.date);
      return date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
    }),
    datasets: [
      {
        label: 'Ventas Diarias',
        data: dashboardData.charts.sales_trend.map(item => item.sales_total),
        borderColor: '#4F46E5', // Indigo 600
        backgroundColor: 'rgba(79, 70, 229, 0.1)',
        borderWidth: 3,
        fill: true,
        tension: 0.4,
        pointBackgroundColor: '#4F46E5',
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
        pointRadius: 0, // Hide points by default for cleaner look
        pointHoverRadius: 6,
      },
    ],
  }), [dashboardData.charts.sales_trend]);

  const salesTrendChartOptions = React.useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: { display: false },
      tooltip: {
        backgroundColor: '#1F2937',
        titleColor: '#F9FAFB',
        bodyColor: '#F9FAFB',
        padding: 12,
        cornerRadius: 8,
        displayColors: false,
        callbacks: {
          label: function (context) {
            return `Ventas: ${formatCurrency(context.raw)}`;
          }
        }
      }
    },
    scales: {
      x: {
        display: true,
        grid: { display: false },
        ticks: {
          maxTicksLimit: 8,
          color: '#9CA3AF',
          font: { size: 11 }
        },
      },
      y: {
        display: true,
        grid: {
          color: '#F3F4F6',
          borderDash: [5, 5]
        },
        border: { display: false },
        ticks: {
          color: '#9CA3AF',
          font: { size: 11 },
          callback: function (value) {
            if (value >= 1000) return `$${value / 1000}k`;
            return `$${value}`;
          },
        },
      },
    },
  }), []);

  // Configuración para el gráfico de dona de categorías
  const categorySalesChartData = React.useMemo(() => ({
    labels: dashboardData.charts.category_sales.map(item => item.category_name),
    datasets: [
      {
        data: dashboardData.charts.category_sales.map(item => item.sales_total),
        backgroundColor: [
          '#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6',
          '#EC4899', '#6366F1', '#14B8A6', '#F97316', '#06B6D4'
        ],
        borderWidth: 0,
        hoverOffset: 4,
      },
    ],
  }), [dashboardData.charts.category_sales]);

  const categorySalesChartOptions = React.useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    cutout: '75%',
    plugins: {
      legend: {
        position: 'right',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          padding: 15,
          color: '#4B5563',
          font: { size: 12, family: 'Inter' },
          boxWidth: 8,
        },
      },
      tooltip: {
        backgroundColor: '#1F2937',
        padding: 12,
        cornerRadius: 8,
        callbacks: {
          label: function (context) {
            const value = formatCurrency(context.raw);
            return ` ${context.label}: ${value}`;
          },
        },
      },
    },
  }), []);

  // Configuración para ventas por hora
  const hourlyChartData = React.useMemo(() => ({
    labels: hourlyData.map(item => {
      const date = new Date(item.period);
      return date.getHours() + ':00';
    }),
    datasets: [
      {
        label: 'Ventas',
        data: hourlyData.map(item => item.total_amount),
        backgroundColor: '#818CF8', // Indigo 400
        hoverBackgroundColor: '#4F46E5', // Indigo 600
        borderRadius: 4,
        barThickness: 12,
      },
    ],
  }), [hourlyData]);

  const hourlyChartOptions = React.useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: { display: false },
      tooltip: {
        backgroundColor: '#1F2937',
        padding: 10,
        cornerRadius: 6,
        displayColors: false,
        callbacks: {
          label: function (context) {
            return formatCurrency(context.raw);
          }
        }
      }
    },
    scales: {
      x: {
        display: true,
        grid: { display: false },
        ticks: { color: '#9CA3AF', font: { size: 10 } }
      },
      y: {
        display: false, // Hide Y axis for cleaner look in small chart
        grid: { display: false },
      },
    },
  }), []);

  // Funciones utilitarias
  const formatPercentage = (value) => {
    const sign = value > 0 ? '+' : '';
    return `${sign}${value}%`;
  };

  const getTrendClass = (value) => {
    if (value > 0) return 'positive';
    if (value < 0) return 'negative';
    return 'neutral';
  };

  const calculateMargin = () => {
    if (dashboardData.today.sales_total > 0 && dashboardData.today.net_profit > 0) {
      return ((dashboardData.today.net_profit / dashboardData.today.sales_total) * 100).toFixed(1);
    }
    return 0;
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center vh-100 bg-light">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Cargando...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="modern-dashboard">
      {/* Header Premium */}
      <div className="dashboard-header-modern">
        <div className="title-section-modern">
          <h1>Panel de Control</h1>
          <p>Bienvenido de nuevo, aquí está lo que sucede hoy.</p>
        </div>
        <div className="time-section-modern">
          <div>
            <div className="time">{currentTime.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</div>
            <div className="date">{currentTime.toLocaleDateString('es-ES', {
              weekday: 'long',
              day: 'numeric',
              month: 'long'
            })}</div>
          </div>
        </div>
      </div>

      {/* KPI Grid Premium */}
      <div className="kpi-grid-modern">
        {/* Ventas Hoy */}
        <div className="kpi-card revenue">
          <div className="kpi-header">
            <div className="kpi-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>
            </div>
            <div className={`kpi-trend ${getTrendClass(dashboardData.today.change_percent)}`}>
              {dashboardData.today.change_percent > 0 ? '↑' : dashboardData.today.change_percent < 0 ? '↓' : '•'}
              {Math.abs(dashboardData.today.change_percent)}%
            </div>
          </div>
          <div className="kpi-value">{formatCurrency(dashboardData.today.sales_total)}</div>
          <div className="kpi-label">Ventas Totales (Hoy)</div>
        </div>

        {/* Ganancia Neta */}
        <div className="kpi-card profit">
          <div className="kpi-header">
            <div className="kpi-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z" /><line x1="16" y1="8" x2="2" y2="22" /><line x1="17.5" y1="15" x2="9" y2="15" /></svg>
            </div>
            <div className="kpi-trend positive">
              {calculateMargin()}% Margen
            </div>
          </div>
          <div className="kpi-value">{formatCurrency(dashboardData.today.net_profit)}</div>
          <div className="kpi-label">Ganancia Neta (Hoy)</div>
        </div>

        {/* Ventas Mes */}
        <div className="kpi-card monthly">
          <div className="kpi-header">
            <div className="kpi-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
            </div>
            <div className={`kpi-trend ${getTrendClass(dashboardData.month.change_percent)}`}>
              {dashboardData.month.change_percent > 0 ? '↑' : dashboardData.month.change_percent < 0 ? '↓' : '•'}
              {Math.abs(dashboardData.month.change_percent)}%
            </div>
          </div>
          <div className="kpi-value">{formatCurrency(dashboardData.month.sales_total)}</div>
          <div className="kpi-label">Ventas Mensuales</div>
        </div>

        {/* Inventario */}
        <div className="kpi-card inventory">
          <div className="kpi-header">
            <div className="kpi-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><polyline points="3.27 6.96 12 12.01 20.73 6.96" /><line x1="12" y1="22.08" x2="12" y2="12" /></svg>
            </div>
            {dashboardData.inventory.low_stock_alerts > 0 ? (
              <div className="kpi-trend negative">
                {dashboardData.inventory.low_stock_alerts} Alertas
              </div>
            ) : (
              <div className="kpi-trend positive">
                Óptimo
              </div>
            )}
          </div>
          <div className="kpi-value">{dashboardData.inventory.total_products}</div>
          <div className="kpi-label">Productos en Inventario</div>
        </div>
      </div>

      {/* Charts Section Premium */}
      <div className="charts-section-modern">
        {/* Tendencia de ventas */}
        <div className="chart-card-modern large">
          <div className="chart-header-modern">
            <div>
              <h3>Tendencia de Ventas</h3>
              <p>Rendimiento de los últimos 30 días</p>
            </div>
          </div>
          <div className="chart-container-modern">
            {dashboardData.charts.sales_trend.length > 0 ? (
              <Line data={salesTrendChartData} options={salesTrendChartOptions} />
            ) : (
              <div className="d-flex align-items-center justify-content-center h-100 text-muted">
                No hay datos disponibles
              </div>
            )}
          </div>
        </div>

        {/* Ventas por categoría */}
        <div className="chart-card-modern medium">
          <div className="chart-header-modern">
            <div>
              <h3>Categorías</h3>
              <p>Distribución de ingresos</p>
            </div>
          </div>
          <div className="chart-container-modern">
            {dashboardData.charts.category_sales.length > 0 ? (
              <Doughnut data={categorySalesChartData} options={categorySalesChartOptions} />
            ) : (
              <div className="d-flex align-items-center justify-content-center h-100 text-muted">
                No hay datos disponibles
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Additional Section */}
      <div className="additional-section">
        {/* Ventas por hora */}
        <div className="chart-card-modern">
          <div className="chart-header-modern">
            <div>
              <h3>Actividad Diaria</h3>
              <p>Ventas por hora</p>
            </div>
          </div>
          <div className="chart-container-modern" style={{ height: '250px' }}>
            {hourlyData.length > 0 ? (
              <Bar data={hourlyChartData} options={hourlyChartOptions} />
            ) : (
              <div className="d-flex align-items-center justify-content-center h-100 text-muted">
                Sin actividad hoy
              </div>
            )}
          </div>
        </div>

        {/* Top Productos */}
        <div className="chart-card-modern">
          <div className="chart-header-modern">
            <div>
              <h3>Productos Top</h3>
              <p>Los más vendidos hoy</p>
            </div>
          </div>
          <div className="products-list-modern">
            {topProducts.length > 0 ? (
              topProducts.map((product, index) => (
                <div key={product.id} className="product-item-modern">
                  <div className="product-rank">{index + 1}</div>
                  <div className="product-info">
                    <div className="product-name">{product.name}</div>
                    <div className="product-stats">
                      {product.total_quantity} unidades
                    </div>
                  </div>
                  <div className="product-price-display">
                    {formatCurrency(product.total_revenue)}
                  </div>
                </div>
              ))
            ) : (
              <div className="d-flex align-items-center justify-content-center h-100 text-muted">
                No hay ventas aún
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Alertas de Inventario */}
      {dashboardData.inventory.low_stock_alerts > 0 && (
        <div className="inventory-alerts-modern">
          <div className="alerts-header-modern">
            <div className="alerts-title-modern">
              <h3>⚠ Stock Crítico</h3>
              <p style={{ margin: 0, color: '#9A3412', fontSize: '0.9rem' }}>
                {dashboardData.inventory.low_stock_alerts} productos requieren atención inmediata
              </p>
            </div>
            <button className="action-button-modern" onClick={() => navigate('/inventory')}>
              Gestionar Inventario
            </button>
          </div>
          <div className="products-list-modern">
            {dashboardData.inventory.low_stock_products.slice(0, 3).map((product) => (
              <div key={product.id} className="product-item-modern" style={{ background: 'rgba(255,255,255,0.5)' }}>
                <div className="product-info">
                  <div className="product-name">{product.name}</div>
                  <div className="product-stats" style={{ color: '#EF4444', fontWeight: 600 }}>
                    Quedan {product.stock} (Mín: {product.min_stock})
                  </div>
                </div>
                <div className="product-price-display" style={{ fontSize: '0.9rem' }}>
                  {formatCurrency(product.price)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;