import React, { createContext, useContext, useState, useEffect } from 'react';
import settingsService from '../services/settingsService';

const SettingsContext = createContext();

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings debe usarse dentro de un SettingsProvider');
  }
  return context;
};

export const SettingsProvider = ({ children }) => {
  const [settings, setSettings] = useState({});
  const [businessName, setBusinessName] = useState('Mi Emprendimiento');
  const [loading, setLoading] = useState(true);

  // Cargar configuraciones al inicializar
  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const response = await settingsService.getSettings();
      
      // La API devuelve { success: true, data: { raw: [...], byCategory: {...} } }
      let settingsData = response;
      if (response && response.data && response.data.raw) {
        settingsData = response.data.raw;
      } else if (response && Array.isArray(response)) {
        settingsData = response;
      }
      
      // Convertir array de configuraciones a objeto para fácil acceso
      const settingsObj = {};
      settingsData.forEach(setting => {
        settingsObj[setting.key] = setting.value;
      });
      
      setSettings(settingsObj);
      
      // Establecer el nombre del negocio, con fallback a 'Mi Emprendimiento'
      setBusinessName(settingsObj.business_name || 'Mi Emprendimiento');
      
    } catch (error) {
      console.error('Error cargando configuraciones:', error);
      // En caso de error, usar valores por defecto
      setBusinessName('Mi Emprendimiento');
    } finally {
      setLoading(false);
    }
  };

  // Función para actualizar una configuración específica
  const updateSetting = async (key, value) => {
    try {
      await settingsService.updateSetting(key, value);
      
      // Actualizar estado local
      setSettings(prev => ({
        ...prev,
        [key]: value
      }));
      
      // Si se actualiza el nombre del negocio, actualizar también el estado específico
      if (key === 'business_name') {
        setBusinessName(value || 'Mi Emprendimiento');
      }
      
      return true;
    } catch (error) {
      console.error(`Error actualizando configuración ${key}:`, error);
      throw error;
    }
  };

  // Función para actualizar múltiples configuraciones
  const updateSettings = async (newSettings) => {
    try {
      await settingsService.updateSettings(newSettings);
      
      // Actualizar estado local
      const updatedSettings = { ...settings };
      newSettings.forEach(setting => {
        updatedSettings[setting.key] = setting.value;
      });
      setSettings(updatedSettings);
      
      // Si se actualizó el nombre del negocio
      const businessNameSetting = newSettings.find(s => s.key === 'business_name');
      if (businessNameSetting) {
        setBusinessName(businessNameSetting.value || 'Mi Emprendimiento');
      }
      
      return true;
    } catch (error) {
      console.error('Error actualizando configuraciones:', error);
      throw error;
    }
  };

  // Función para recargar configuraciones
  const refreshSettings = async () => {
    await loadSettings();
  };

  const value = {
    settings,
    businessName,
    loading,
    updateSetting,
    updateSettings,
    refreshSettings,
    // Funciones de utilidad para acceso rápido a configuraciones comunes
    getSetting: (key, defaultValue = null) => settings[key] || defaultValue,
    getBusinessName: () => businessName,
    getCurrency: () => settings.currency || 'ARS',
    getTaxRate: () => parseFloat(settings.tax_rate || 0),
    getBusinessAddress: () => settings.business_address || '',
    getBusinessPhone: () => settings.business_phone || '',
    getBusinessEmail: () => settings.business_email || ''
  };

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
};

export default SettingsContext;