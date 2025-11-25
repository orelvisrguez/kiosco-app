import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { getSettings, updateSettings, resetSettings } from '../../services/api';
import { useSettings } from '../../contexts/SettingsContext';

const Settings = () => {
  const [settings, setSettings] = useState({});
  const [originalSettings, setOriginalSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('general');
  const { refreshSettings, businessName, updateSettings: updateSettingsContext } = useSettings();

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const response = await getSettings();
      const settingsData = response.data.data.byCategory;
      setSettings(settingsData);
      setOriginalSettings(settingsData);
    } catch (error) {
      console.error('Error cargando configuraciones:', error);
      toast.error('Error cargando configuraciones');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (category, key, value) => {
    setSettings(prevSettings => ({
      ...prevSettings,
      [category]: {
        ...prevSettings[category],
        [key]: {
          ...prevSettings[category][key],
          value: value
        }
      }
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      
      // Convertir configuraciones a formato que espera la API
      const settingsArray = [];
      Object.keys(settings).forEach(category => {
        Object.keys(settings[category]).forEach(key => {
          settingsArray.push({
            key: key,
            value: settings[category][key].value
          });
        });
      });

      // Usar el contexto para actualizar configuraciones
      await updateSettingsContext(settingsArray);
      setOriginalSettings(settings);
      
      toast.success('Configuraciones guardadas correctamente');
    } catch (error) {
      console.error('Error guardando configuraciones:', error);
      toast.error('Error guardando configuraciones');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (window.confirm('¿Estás seguro de que quieres restablecer todas las configuraciones a sus valores por defecto?')) {
      try {
        setSaving(true);
        await resetSettings();
        await loadSettings();
        
        // Refrescar configuraciones globales para actualizar la UI
        await refreshSettings();
        
        toast.success('Configuraciones restablecidas a valores por defecto');
      } catch (error) {
        console.error('Error restableciendo configuraciones:', error);
        toast.error('Error restableciendo configuraciones');
      } finally {
        setSaving(false);
      }
    }
  };

  const hasChanges = () => {
    return JSON.stringify(settings) !== JSON.stringify(originalSettings);
  };

  const renderInputField = (category, key, setting) => {
    const { value, type, description } = setting;

    switch (type) {
      case 'boolean':
        return (
          <div className="form-check form-switch">
            <input
              className="form-check-input"
              type="checkbox"
              id={`${category}-${key}`}
              checked={value === 'true'}
              onChange={(e) => handleInputChange(category, key, e.target.checked ? 'true' : 'false')}
            />
            <label className="form-check-label" htmlFor={`${category}-${key}`}>
              {description}
            </label>
          </div>
        );
      
      case 'number':
        return (
          <div className="mb-3">
            <label htmlFor={`${category}-${key}`} className="form-label">
              {description}
            </label>
            <input
              type="number"
              className="form-control"
              id={`${category}-${key}`}
              value={value}
              onChange={(e) => handleInputChange(category, key, e.target.value)}
              step={key === 'tax_rate' ? '0.01' : '1'}
              min="0"
            />
          </div>
        );
      
      case 'color':
        return (
          <div className="mb-3">
            <label htmlFor={`${category}-${key}`} className="form-label">
              {description}
            </label>
            <div className="d-flex align-items-center">
              <input
                type="color"
                className="form-control form-control-color me-2"
                id={`${category}-${key}`}
                value={value}
                onChange={(e) => handleInputChange(category, key, e.target.value)}
                style={{ width: '56px', height: '38px' }}
              />
              <input
                type="text"
                className="form-control"
                value={value}
                onChange={(e) => handleInputChange(category, key, e.target.value)}
                placeholder="#000000"
              />
            </div>
          </div>
        );
      
      case 'text':
        return (
          <div className="mb-3">
            <label htmlFor={`${category}-${key}`} className="form-label">
              {description}
            </label>
            <textarea
              className="form-control"
              id={`${category}-${key}`}
              value={value}
              onChange={(e) => handleInputChange(category, key, e.target.value)}
              rows={3}
            />
          </div>
        );
      
      default:
        return (
          <div className="mb-3">
            <label htmlFor={`${category}-${key}`} className="form-label">
              {description}
            </label>
            <input
              type="text"
              className="form-control"
              id={`${category}-${key}`}
              value={value}
              onChange={(e) => handleInputChange(category, key, e.target.value)}
            />
          </div>
        );
    }
  };

  const categoryTabs = [
    { key: 'general', name: 'General', icon: 'fas fa-cog' },
    { key: 'financial', name: 'Financiero', icon: 'fas fa-dollar-sign' },
    { key: 'receipt', name: 'Recibos', icon: 'fas fa-receipt' },
    { key: 'inventory', name: 'Inventario', icon: 'fas fa-boxes' },
    { key: 'appearance', name: 'Apariencia', icon: 'fas fa-palette' },
    { key: 'system', name: 'Sistema', icon: 'fas fa-server' }
  ];

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center vh-100">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Cargando configuraciones...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="container-fluid p-4">
      <div className="row">
        <div className="col-12">
          <div className="d-flex justify-content-between align-items-center mb-4">
            <h2 className="mb-0">
              <i className="fas fa-cogs me-2"></i>
              Configuraciones de {businessName}
            </h2>
            <div>
              {hasChanges() && (
                <button
                  className="btn btn-outline-secondary me-2"
                  onClick={() => setSettings(originalSettings)}
                >
                  <i className="fas fa-undo me-1"></i>
                  Descartar Cambios
                </button>
              )}
              <button
                className="btn btn-outline-danger me-2"
                onClick={handleReset}
                disabled={saving}
              >
                <i className="fas fa-refresh me-1"></i>
                Restablecer
              </button>
              <button
                className="btn btn-primary"
                onClick={handleSave}
                disabled={saving || !hasChanges()}
              >
                {saving ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                    Guardando...
                  </>
                ) : (
                  <>
                    <i className="fas fa-save me-1"></i>
                    Guardar Cambios
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <ul className="nav nav-tabs card-header-tabs" id="settingsTabs" role="tablist">
                {categoryTabs.map(tab => (
                  <li className="nav-item" key={tab.key} role="presentation">
                    <button
                      className={`nav-link ${activeTab === tab.key ? 'active' : ''}`}
                      onClick={() => setActiveTab(tab.key)}
                      type="button"
                      role="tab"
                    >
                      <i className={`${tab.icon} me-1`}></i>
                      {tab.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card-body">
              <div className="tab-content" id="settingsTabContent">
                {categoryTabs.map(tab => (
                  <div
                    key={tab.key}
                    className={`tab-pane fade ${activeTab === tab.key ? 'show active' : ''}`}
                    role="tabpanel"
                  >
                    {settings[tab.key] && (
                      <div className="row">
                        <div className="col-lg-8">
                          <h5 className="mb-3">
                            <i className={`${tab.icon} me-2`}></i>
                            Configuraciones de {tab.name}
                          </h5>
                          
                          {Object.keys(settings[tab.key]).map(key => (
                            <div key={key}>
                              {renderInputField(tab.key, key, settings[tab.key][key])}
                            </div>
                          ))}
                        </div>
                        
                        <div className="col-lg-4">
                          <div className="card bg-light">
                            <div className="card-body">
                              <h6 className="card-title">
                                <i className="fas fa-info-circle me-1"></i>
                                Información
                              </h6>
                              <p className="card-text small text-muted">
                                {tab.key === 'general' && 'Configura la información básica de tu kiosco como nombre, dirección y contacto.'}
                                {tab.key === 'financial' && 'Establece la moneda, tasas de impuestos y otros parámetros financieros.'}
                                {tab.key === 'receipt' && 'Personaliza la información que aparece en los recibos de venta.'}
                                {tab.key === 'inventory' && 'Configura alertas de stock bajo y otros parámetros de inventario.'}
                                {tab.key === 'appearance' && 'Personaliza la apariencia visual de la aplicación.'}
                                {tab.key === 'system' && 'Configura parámetros del sistema como respaldos automáticos.'}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    
                    {!settings[tab.key] && (
                      <div className="text-center py-5">
                        <i className={`${tab.icon} fs-1 text-muted mb-3`}></i>
                        <p className="text-muted">No hay configuraciones disponibles para esta categoría.</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {hasChanges() && (
            <div className="alert alert-warning mt-3 d-flex align-items-center" role="alert">
              <i className="fas fa-exclamation-triangle me-2"></i>
              <div>
                Tienes cambios sin guardar. No olvides hacer clic en "Guardar Cambios" para aplicar las modificaciones.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;